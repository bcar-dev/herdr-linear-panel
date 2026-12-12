import { EstimateScale, Mark, Property, StateType } from "../enums.js";
import { byTitle } from "./listing.js";
import { required } from "./required.js";

const PIE_EIGHTHS = 8;

/** @type {readonly string[]} */
const WORKFLOW = Object.freeze([
  StateType.TRIAGE, StateType.BACKLOG, StateType.UNSTARTED, StateType.STARTED, StateType.COMPLETED,
  StateType.CANCELED, StateType.DUPLICATE,
]);

/** @param {WorkflowState[]} states */
export function workflow(states) {
  return [...states].sort((first, second) =>
    WORKFLOW.indexOf(first.type) - WORKFLOW.indexOf(second.type) || first.position - second.position);
}

/**
 * Returns the fraction of its pie a started state fills, by its place among the team's started states. The only started
 * state fills half. Of two, the first fills half and the second three quarters. With more, the fraction rises in even
 * steps. The fraction is half when the team's states are not known.
 * @param {WorkflowState} state
 * @param {WorkflowState[]} states
 */
function progress(state, states) {
  const started = workflow(states).filter((candidate) => candidate.type === StateType.STARTED);
  const nth = started.findIndex((candidate) => candidate.id === state.id);
  if (nth < 0 || started.length === 1) return 0.5;
  if (started.length === 2) return nth === 0 ? 0.5 : 0.75;
  return (nth + 1) / (started.length + 1);
}

/** Each status type's icon, except the started type. A started state's icon is a pie from STARTED_ICONS. */
export const StatusIcon = Object.freeze({
  BACKLOG: "status-backlog", CANCELED: "status-canceled", COMPLETED: "status-completed",
  DUPLICATE: "status-duplicate", TRIAGE: "status-triage", UNSTARTED: "status-unstarted",
});
/** @typedef {typeof StatusIcon[keyof typeof StatusIcon]} StatusIcon */

/** The started icons. Each is a pie, filled from one eighth to seven eighths. */
export const STARTED_ICONS = Object.freeze([
  "status-started-1", "status-started-2", "status-started-3", "status-started-4", "status-started-5",
  "status-started-6", "status-started-7",
]);

/** @type {Lookup<StatusIcon>} */
const STATUS_ICONS = Object.freeze({
  [StateType.BACKLOG]: StatusIcon.BACKLOG, [StateType.CANCELED]: StatusIcon.CANCELED,
  [StateType.COMPLETED]: StatusIcon.COMPLETED, [StateType.DUPLICATE]: StatusIcon.DUPLICATE,
  [StateType.TRIAGE]: StatusIcon.TRIAGE, [StateType.UNSTARTED]: StatusIcon.UNSTARTED,
});

/**
 * Returns the pie nearest to `fraction`. The pie is never empty or full, since those are the unstarted and completed
 * icons.
 * @param {number} fraction
 */
export function startedIcon(fraction) {
  const eighths = Math.min(PIE_EIGHTHS - 1, Math.max(1, Math.round(fraction * PIE_EIGHTHS) || 1));
  return required(STARTED_ICONS[eighths - 1], `the started icon of ${eighths} eighths`);
}

/**
 * Returns the icon of a state. `states` are the team's states. A started state's place among them sets how full its pie
 * is.
 * @param {WorkflowState} state
 * @param {WorkflowState[]} states
 */
export function statusIcon(state, states = []) {
  if (state.type === StateType.STARTED) return startedIcon(progress(state, states));
  return STATUS_ICONS[state.type] ?? StatusIcon.UNSTARTED;
}

/**
 * The values of each estimate scale, and the extra values of its extended form. T-shirt sizes are stored as Fibonacci
 * points.
 * @type {Partial<Record<EstimateScale, { values: number[], extended: number[] }>>}
 */
const SCALES = Object.freeze({
  [EstimateScale.FIBONACCI]: { values: [1, 2, 3, 5, 8], extended: [13, 21] },
  [EstimateScale.EXPONENTIAL]: { values: [1, 2, 4, 8, 16], extended: [32, 64] },
  [EstimateScale.LINEAR]: { values: [1, 2, 3, 4, 5], extended: [6, 7] },
  [EstimateScale.T_SHIRT]: { values: [1, 2, 3, 5, 8], extended: [13, 21] },
});
/** @type {Record<number, string>} */
const SHIRTS = Object.freeze({ 1: "XS", 2: "S", 3: "M", 5: "L", 8: "XL", 13: "XXL", 21: "XXXL" });

/** @param {Team} team */
function estimates(team) {
  const scale = SCALES[team?.issueEstimationType];
  if (!scale) return [];
  return [...(team.issueEstimationAllowZero ? [0] : []), ...scale.values,
    ...(team.issueEstimationExtended ? scale.extended : [])];
}

/**
 * @param {Team | undefined} team
 * @param {number | null} value
 */
export function estimateLabel(team, value) {
  if (value === null || value === undefined) return null;
  return (team?.issueEstimationType === EstimateScale.T_SHIRT && SHIRTS[value]) || String(value);
}

/**
 * Returns an estimate as text, for example "3 Points", "1 Point" or "No estimate". A size on a T-shirt scale shows as
 * it is, for example "M".
 * @param {Team | undefined} team
 * @param {number | null} value
 */
export function estimateText(team, value) {
  const label = estimateLabel(team, value);
  if (label === null) return "No estimate";
  return team?.issueEstimationType === EstimateScale.T_SHIRT ? label : `${label} ${value === 1 ? "Point" : "Points"}`;
}

/**
 * Returns the states every team has, matched by name, in the first team's order.
 * @param {Team[]} teams
 */
export function commonStates(teams) {
  return workflow(teams[0]?.states ?? [])
    .filter((state) => teams.every((team) => team.states.some((other) => other.name === state.name)));
}

/** @param {Pick<Member, "displayName" | "name">} member */
export function memberName(member) {
  return member.displayName || member.name;
}

/**
 * Returns the members every team has, matched by id, sorted by the name the panel shows.
 * @param {Team[]} teams
 */
export function commonMembers(teams) {
  return (teams[0]?.members ?? [])
    .filter((member) => teams.every((team) => team.members.some((other) => other.id === member.id)))
    .sort((first, second) => byTitle(memberName(first), memberName(second)));
}

/** @param {Team[]} teams */
export function commonEstimates([first, ...rest]) {
  return first ? estimates(first)
    .filter((value) => rest.every((team) => estimates(team)
      .includes(value))) : [];
}

/**
 * Returns the cycles the issues share. A cycle belongs to one team, so only issues of a single team share any.
 * @param {Team[]} teams
 */
export function commonCycles([first, ...rest]) {
  return first && !rest.length ? first.cycles ?? [] : [];
}

/**
 * Returns the properties the issues of these teams can change together. Without a team, because none is loaded yet,
 * it returns only the priority, which every issue has.
 * @param {Team[]} teams
 */
export function changeable(teams) {
  return [
    commonStates(teams).length > 0 && Property.STATUS,
    Property.PRIORITY,
    commonMembers(teams).length > 0 && Property.ASSIGN,
    commonEstimates(teams).length > 0 && Property.ESTIMATE,
    commonCycles(teams).length > 0 && Property.CYCLE,
  ].filter(Boolean);
}

/**
 * Returns `Mark.ALL` when all of `values` equal `value`, `Mark.SOME` when some do, and null when none do.
 * @param {unknown[]} values
 * @param {unknown} value
 * @return {Choice["mark"]}
 */
export function markFor(values, value) {
  const count = values.filter((other) => other === value).length;
  return count === 0 ? null : count === values.length ? Mark.ALL : Mark.SOME;
}

/**
 * Returns the issues to move to the status named `stateName`, grouped by each team's state of that name, as
 * `[[stateId, issueIds]]`. The result leaves out an issue already in that state, and an issue whose team has no such
 * state.
 * @param {Issue[]} issues
 * @param {Map<string, Team>} teams
 * @param {string} stateName
 */
export function moves(issues, teams, stateName) {
  /** @type {Map<string, string[]>} */
  const byState = new Map();
  for (const issue of issues) {
    const state = teams.get(issue.team.id)?.states.find((candidate) => candidate.name === stateName);
    if (state && state.id !== issue.state.id) byState.set(state.id, [...(byState.get(state.id) ?? []), issue.id]);
  }
  return [...byState];
}
