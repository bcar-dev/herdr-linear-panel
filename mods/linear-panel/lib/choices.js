import { PRIORITIES } from "../config.js";
import { Property, RequestKind } from "../enums.js";
import { assigneeRows } from "./assignees.js";
import { CycleTense, cycleName, cycleNote, pickable, tense } from "./cycles.js";
import { commonCycles, commonEstimates, commonStates, estimateText, markFor, memberName } from "./teams.js";

const DIGIT_KEYS_MAX = 9;

/**
 * The value a row sets, tagged with its property. The command window draws the row's icon from it.
 * @typedef {{ property: typeof Property.STATUS, state: WorkflowState }
 *   | { property: typeof Property.PRIORITY, priority: number }
 *   | { property: typeof Property.ESTIMATE, estimate: number | null }
 *   | { property: typeof Property.ASSIGN, member: Member | null }
 *   | { property: typeof Property.CYCLE, cycle: null }
 *   | { property: typeof Property.CYCLE, cycle: Cycle, tense: CycleTense }} ChoiceValue
 */

/**
 * A choice before the command window adds its icon and its action. `Choice` documents the fields the two types share.
 * @typedef {object} ChoiceRow
 * @property {string} label
 * @property {string} [note]
 * @property {string | null} [key]
 * @property {Choice["mark"]} mark
 * @property {number} group
 * @property {string} [title]
 * @property {string} searchText
 * @property {ChoiceValue} value
 * @property {Ask} request The request sent when the row is picked.
 */

/**
 * @typedef {object} ChoiceContext
 * @property {Issue[]} targets
 * @property {Team[]} teams
 * @property {string} myId
 * @property {Member[]} projectMembers
 * @property {number} now
 */

/**
 * @param {Omit<ChoiceRow, "group" | "searchText"> & { group?: number, searchText?: string }} row
 * @return {ChoiceRow}
 */
function choice(row) {
  return {
    group: 0,
    ...row,
    searchText: row.searchText ?? [row.label, row.note].filter(Boolean).join(" "),
  };
}

/**
 * @param {IssueUpdate} input
 * @return {Ask}
 */
function update(input) {
  return { kind: RequestKind.UPDATE, input };
}

/** @param {ChoiceContext} context */
function statusRows({ targets, teams }) {
  const stateNames = targets.map((issue) => issue.state.name);
  return commonStates(teams).map((state, nth) => choice({
    label: state.name,
    key: nth < DIGIT_KEYS_MAX ? String(nth + 1) : null,
    mark: markFor(stateNames, state.name),
    value: { property: Property.STATUS, state },
    request: { kind: RequestKind.STATUS, name: state.name },
  }));
}

/** @param {ChoiceContext} context */
function priorityRows({ targets }) {
  const priorities = targets.map((issue) => issue.priority);
  return PRIORITIES.map(({ id, label }) => choice({
    label,
    key: String(id),
    mark: markFor(priorities, id),
    value: { property: Property.PRIORITY, priority: id },
    request: update({ priority: id }),
  }));
}

/** @param {ChoiceContext} context */
function estimateRows({ targets, teams }) {
  const estimates = targets.map((issue) => issue.estimate ?? null);
  return [null, ...commonEstimates(teams)].map((estimate) => choice({
    label: estimateText(teams[0], estimate),
    mark: markFor(estimates, estimate),
    value: { property: Property.ESTIMATE, estimate },
    request: update({ estimate }),
  }));
}

/** @param {ChoiceContext} context */
function assigneeChoiceRows({ targets, teams, myId, projectMembers }) {
  const assigneeIds = targets.map((issue) => issue.assignee?.id ?? null);
  return assigneeRows(targets, teams, projectMembers, myId).map(({ member, group, title }) => (member
    ? choice({
      label: memberName(member),
      group,
      title,
      searchText: `${member.name} ${member.displayName}`,
      mark: markFor(assigneeIds, member.id),
      value: { property: Property.ASSIGN, member },
      request: update({ assigneeId: member.id }),
    })
    : choice({
      label: "No assignee",
      key: "0",
      group,
      mark: markFor(assigneeIds, null),
      value: { property: Property.ASSIGN, member: null },
      request: update({ assigneeId: null }),
    })));
}

/** @param {ChoiceContext} context */
function cycleRows({ targets, teams, now }) {
  const cycles = commonCycles(teams);
  const cycleIds = targets.map((issue) => issue.cycle?.id ?? null);
  const noCycle = choice({
    label: "No cycle",
    key: "0",
    mark: markFor(cycleIds, null),
    value: { property: Property.CYCLE, cycle: null },
    request: update({ cycleId: null }),
  });
  return [noCycle, ...pickable(cycles, now).map((cycle) => {
    const when = tense(cycle, cycles, now);
    return choice({
      label: cycleName(cycle),
      note: cycleNote(cycle, cycles, now),
      group: when === CycleTense.PREVIOUS ? 1 : 0,
      mark: markFor(cycleIds, cycle.id),
      value: { property: Property.CYCLE, cycle, tense: when },
      request: update({ cycleId: cycle.id }),
    });
  })];
}

/** @type {Record<Property, (context: ChoiceContext) => ChoiceRow[]>} */
const ROWS = Object.freeze({
  [Property.STATUS]: statusRows,
  [Property.PRIORITY]: priorityRows,
  [Property.ESTIMATE]: estimateRows,
  [Property.ASSIGN]: assigneeChoiceRows,
  [Property.CYCLE]: cycleRows,
});

/**
 * Returns the choices of a property for the issues in `context.targets`, one row per choice. The property is one of
 * status, priority, estimate, assignee and cycle.
 * @param {Property} property
 * @param {Omit<ChoiceContext, "now"> & { now?: number }} context
 * @return {ChoiceRow[]}
 */
export function choiceRows(property, { now = Date.now(), ...context }) {
  return ROWS[property]({ ...context, now });
}
