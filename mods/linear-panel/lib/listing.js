import { Completed, Ordering, StateType } from "../enums.js";
import { DAY_MS } from "./history.js";
import { DOT_SEPARATOR, compareText } from "./text.js";

const DAYS_IN_MONTH = 30;
const DAYS_IN_WEEK = 7;
const NO_PRIORITY_URGENCY = 5;
/** An identifier is the team's key, this separator, then the issue's number. */
const IDENTIFIER_SEPARATOR = "-";

const COMPLETED_PERIOD_MS = Object.freeze({
  [Completed.DAY]: DAY_MS, [Completed.WEEK]: DAYS_IN_WEEK * DAY_MS, [Completed.MONTH]: DAYS_IN_MONTH * DAY_MS,
});
/** @type {Lookup<string>} */
const COMPLETED_PERIODS = Object.freeze({
  [Completed.WEEK]: "in the past week", [Completed.MONTH]: "in the past month",
  [Completed.CYCLE]: "during the current cycle",
});
/** @type {readonly string[]} */
const FINISHED = Object.freeze([StateType.COMPLETED, StateType.CANCELED, StateType.DUPLICATE]);
/** @type {readonly string[]} */
const GROUP_ORDER = Object.freeze([
  StateType.STARTED, StateType.UNSTARTED, StateType.BACKLOG, StateType.TRIAGE, StateType.COMPLETED,
  StateType.CANCELED, StateType.DUPLICATE,
]);
const IN_ACTIVE_CYCLE = Object.freeze({ cycle: { isActive: { eq: true } } });
const UNFINISHED = Object.freeze({ state: { type: { nin: FINISHED } } });

/** @param {Issue} issue */
export function isFinished(issue) {
  return FINISHED.includes(issue.state.type);
}

/**
 * Returns where a character sorts, in this order: a space, punctuation, a digit, then a letter. The mod runtime has no
 * ICU, so its localeCompare compares code units and ignores its options. This function encodes the tracker's order
 * instead.
 * @param {string} character
 */
function rank(character) {
  return /\s/u.test(character) ? 0 : /\p{L}/u.test(character) ? 3 : /\p{N}/u.test(character) ? 2 : 1;
}

/**
 * Compares titles without regard to case. Spaces sort first, then punctuation, then digits, then letters.
 * @param {string} first
 * @param {string} second
 */
export function byTitle(first, second) {
  const lowerFirst = first.toLowerCase();
  const lowerSecond = second.toLowerCase();
  for (let nth = 0; nth < lowerFirst.length && nth < lowerSecond.length; nth++) {
    const one = lowerFirst.charAt(nth);
    const other = lowerSecond.charAt(nth);
    if (one !== other) return rank(one) - rank(other) || (one < other ? -1 : 1);
  }
  return lowerFirst.length - lowerSecond.length;
}

/**
 * Orders issues by team key, then by the value of their number, so BACK-9 comes before BACK-100.
 * @param {Issue} first
 * @param {Issue} second
 */
function byIdentifier(first, second) {
  const [firstKey = "", firstNumber] = first.identifier.split(IDENTIFIER_SEPARATOR);
  const [secondKey = "", secondNumber] = second.identifier.split(IDENTIFIER_SEPARATOR);
  return compareText(firstKey, secondKey) || Number(firstNumber) - Number(secondNumber);
}

/** @param {Issue} issue */
function urgency(issue) {
  return issue.priority || NO_PRIORITY_URGENCY;
}
/**
 * @param {Issue} first
 * @param {Issue} second
 */
function byUrgency(first, second) {
  return urgency(first) - urgency(second) || byIdentifier(first, second);
}
/** @type {Lookup<(first: Issue, second: Issue) => number>} */
const WITHIN_GROUP = Object.freeze({
  [Ordering.PRIORITY]: byUrgency,
  [Ordering.TITLE]: (first, second) => byTitle(first.title, second.title) || byIdentifier(first, second),
});

/** @param {Issue} issue */
function finishedAt(issue) {
  return issue.completedAt ?? issue.canceledAt ?? "";
}
/**
 * Orders issues with the most recently finished first. ISO dates compare as text.
 * @param {Issue} first
 * @param {Issue} second
 */
function byRecency(first, second) {
  return compareText(finishedAt(second), finishedAt(first)) || byIdentifier(first, second);
}

/**
 * Returns the "Completed issues" option as an API filter on finished issues. The option is one of "all", "day",
 * "week", "month", "cycle" and "none". With "day", "week" or "month", the filter keeps the issues finished in the
 * last day, week or month. With "cycle", it keeps those of the active cycle. Unfinished issues always pass. A null
 * filter lets every issue through.
 * @param {Completed} completed
 * @param {number} now
 */
function completedFilter(completed, now) {
  if (completed === Completed.ALL) return null;
  if (completed === Completed.NONE) return UNFINISHED;
  if (completed === Completed.CYCLE) return { or: [UNFINISHED, IN_ACTIVE_CYCLE] };
  const since = new Date(now - COMPLETED_PERIOD_MS[completed]).toISOString();
  return { or: [UNFINISHED, { completedAt: { gte: since } }, { canceledAt: { gte: since } }] };
}

/**
 * @param {Completed} completed
 * @param {number} now
 */
export function filters(completed, now) {
  const finished = completedFilter(completed, now);
  return { cycle: finished ? { and: [IN_ACTIVE_CYCLE, finished] } : IN_ACTIVE_CYCLE, all: finished };
}

/**
 * @param {Completed} completed
 * @param {boolean} recency
 */
export function completedNote(completed, recency) {
  const period = COMPLETED_PERIODS[completed];
  return [period && `Showing issues completed ${period}`, recency && "Recent first"].filter(Boolean)
    .join(DOT_SEPARATOR);
}

/**
 * Adds up the issues' estimate points. An issue without an estimate counts as its team's default estimate.
 * @param {Pick<Issue, "estimate" | "team">[]} issues
 * @param {Map<string, Team>} teams
 */
export function points(issues, teams) {
  return issues.reduce((sum, issue) =>
    sum + (issue.estimate ?? teams.get(issue.team.id)?.defaultIssueEstimate ?? 0), 0);
}

/**
 * Groups the issues by status, and orders the groups and the issues in each. `by` orders either the issues inside a
 * group or the groups themselves. "priority" puts the most urgent issue first, and "title" sorts the issues
 * alphabetically. "status" orders the groups, with the groups in progress first. `reversed` flips only the order that
 * `by` sets. With `recency`, finished groups list their most recently finished issue first, and `by` and `reversed`
 * do not apply to them.
 * @param {Issue[]} issues
 * @param {Partial<Display>} display
 */
export function groups(issues, { by = Ordering.PRIORITY, reversed = false, recency = false } = {}) {
  /** @type {Map<string, StatusGroup>} */
  const byState = new Map();
  for (const issue of issues) {
    let group = byState.get(issue.state.name);
    if (!group) byState.set(issue.state.name, group = { state: issue.state, issues: [] });
    group.issues.push(issue);
  }
  const byStatus = by === Ordering.STATUS;
  const flip = reversed ? -1 : 1;
  const inside = byStatus ? 1 : flip;
  const across = byStatus ? flip : 1;
  const within = WITHIN_GROUP[by] ?? byUrgency;
  for (const group of byState.values()) {
    const inGroup = (/** @type {Issue} */ first, /** @type {Issue} */ second) => inside * within(first, second);
    group.issues.sort(recency && FINISHED.includes(group.state.type) ? byRecency : inGroup);
  }
  /** @param {StatusGroup} group */
  const place = (group) => GROUP_ORDER.indexOf(group.state.type);
  return [...byState.values()].sort((first, second) =>
    across * (place(first) - place(second) || second.state.position - first.state.position));
}
