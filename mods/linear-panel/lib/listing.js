// What the list shows: which issues are asked for, how they are grouped and ordered, and what a group adds up to
import { Completed, Ordering, StateType } from "../enums.js";
import { DAY_MS } from "./history.js";
import { compareText } from "./text.js";

const DAYS_IN_MONTH = 30;
const DAYS_IN_WEEK = 7;
const NO_PRIORITY_URGENCY = 5;

const COMPLETED_PERIOD_MS = {
  [Completed.DAY]: DAY_MS, [Completed.WEEK]: DAYS_IN_WEEK * DAY_MS, [Completed.MONTH]: DAYS_IN_MONTH * DAY_MS,
};
/** @type {Record<string, string>} */
const COMPLETED_PERIODS = {
  [Completed.WEEK]: "in the past week", [Completed.MONTH]: "in the past month",
  [Completed.CYCLE]: "during the current cycle",
};
/** @type {string[]} */
const FINISHED = [StateType.COMPLETED, StateType.CANCELED, StateType.DUPLICATE];
/** @type {string[]} */
const GROUP_ORDER = [
  StateType.STARTED, StateType.UNSTARTED, StateType.BACKLOG, StateType.TRIAGE, StateType.COMPLETED,
  StateType.CANCELED, StateType.DUPLICATE,
];
const IN_ACTIVE_CYCLE = { cycle: { isActive: { eq: true } } };
const UNFINISHED = { state: { type: { nin: FINISHED } } };

/** @param {Issue} issue */
export function isFinished(issue) {
  return FINISHED.includes(issue.state.type);
}

/**
 * Returns where a character sorts: a space first, then punctuation, then a digit, then a letter. The mod runtime's
 * localeCompare compares code units (no ICU, options ignored), so the tracker's order is spelled out
 * @param {string} character
 */
function rank(character) {
  return /\s/u.test(character) ? 0 : /\p{L}/u.test(character) ? 3 : /\p{N}/u.test(character) ? 2 : 1;
}

/**
 * Sorts titles ignoring case: spaces, then punctuation, then digits, then letters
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
 * Orders issues by team key, then by number taken as a number, so BACK-9 comes before BACK-100
 * @param {Issue} first
 * @param {Issue} second
 */
function byIdentifier(first, second) {
  const [firstKey = "", firstNumber] = first.identifier.split("-");
  const [secondKey = "", secondNumber] = second.identifier.split("-");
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
/** @type {Record<string, (first: Issue, second: Issue) => number>} */
const WITHIN_GROUP = {
  [Ordering.PRIORITY]: byUrgency,
  [Ordering.TITLE]: (first, second) => byTitle(first.title, second.title) || byIdentifier(first, second),
};

/** @param {Issue} issue */
function finishedAt(issue) {
  return issue.completedAt ?? issue.canceledAt ?? "";
}
/**
 * Orders issues most recently finished first. ISO dates compare as text
 * @param {Issue} first
 * @param {Issue} second
 */
function byRecency(first, second) {
  return compareText(finishedAt(second), finishedAt(first)) || byIdentifier(first, second);
}

/**
 * Returns the "Completed issues" option as an API filter on finished issues: "all", "day", "week", "month" (finished
 * since then), "cycle" (those of the active cycle) or "none". Unfinished issues always pass. Null lets every issue
 * through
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
    .join(" · ");
}

/**
 * Adds up the issues' estimate points. An issue without an estimate counts for its team's default
 * @param {Pick<Issue, "estimate" | "team">[]} issues
 * @param {Map<string, Team>} teams
 */
export function points(issues, teams) {
  return issues.reduce((sum, issue) =>
    sum + (issue.estimate ?? teams.get(issue.team.id)?.defaultIssueEstimate ?? 0), 0);
}

/**
 * Groups the issues by status, and orders the groups and the issues in each. `by` orders the issues inside a group
 * ("priority": most urgent first, "title": A to Z) or the groups themselves ("status": in progress first); `reversed`
 * flips only that one. With `recency`, finished groups ignore both and list their most recently finished issue first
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
