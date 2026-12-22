import { MENU_RULE_HEIGHT_PX, copiesFor } from "../config.js";
import { shownLabels, appliedRows } from "../lib/labels.js";
import { changeable } from "../lib/teams.js";
import { FRAME_CHROME_PX } from "./menu.js";
import { Height } from "../style.js";

const MIN_LIST_ROWS = 4;
const ROOT_CHROME_PX = 52;
const ROOT_EXTRA_PX = 60;
const SEARCH_CHROME_PX = 55;
export const MENU_CHROME_PX = 47;
export const START_CHROME_PX = 56;

/**
 * Returns the issue menu's height. Under its caption come the properties and Labels, then Copy after a rule, Open for
 * a single issue, and Start under a rule of its own when there is an agent to start.
 *
 * The file popups.js needs the heights of the issue menu, its Copy page and the label picker before it opens them.
 * These heights live in this file, apart from those parts, because the parts import popups.js, which therefore cannot
 * import them.
 * @param {{ issues: Issue[], teams: Team[], agentName: string | null, labels?: OfferedLabels }} props
 */
export function menuHeightFor({ issues, teams, agentName, labels }) {
  const isSingle = issues.length === 1;
  const canStart = isSingle && agentName !== null;
  const rows = changeable(teams).length + (labels ? 1 : 0) + 1 + (isSingle ? 1 : 0) + (canStart ? 1 : 0);
  return rows * Height.MENU_ROW + (canStart ? START_CHROME_PX : MENU_CHROME_PX);
}

/** @param {{ issues: Issue[] }} props */
export function copyHeightFor({ issues }) {
  return copiesFor(issues.length).length * Height.MENU_ROW + FRAME_CHROME_PX;
}

/**
 * Returns the label picker's height outside its list. This height covers the frame, plus a search line on a group page
 * opened from an issue label.
 * @param {{ group?: string, standalone: boolean }} props
 */
export function chromeFor({ group, standalone }) {
  return group ? (standalone ? SEARCH_CHROME_PX : FRAME_CHROME_PX) : ROOT_CHROME_PX;
}

/**
 * @param {{ issue: Issue, labels: AnyLabel[], frequent: string[], group?: string }} props
 * @param {number} availableHeight
 */
export function listHeightFor({ issue, labels, frequent, group }, availableHeight) {
  const rows = shownLabels(labels, group).length + (group || !frequent.length ? 0 : frequent.length + 1);
  const appliedCount = group ? 0 : appliedRows(labels, issue.labels.nodes.map((label) => label.id)).length;
  const appliedHeight = appliedCount ? appliedCount * Height.MENU_ROW + MENU_RULE_HEIGHT_PX : 0;
  const fullHeight = rows * Height.MENU_ROW + (group ? 0 : ROOT_EXTRA_PX) + appliedHeight;
  return Math.min(fullHeight, Math.max(MIN_LIST_ROWS * Height.MENU_ROW, Math.floor(availableHeight)));
}
