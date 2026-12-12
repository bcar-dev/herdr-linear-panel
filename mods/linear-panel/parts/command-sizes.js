import { MENU_RULE_HEIGHT_PX } from "../config.js";
import { Height } from "../style.js";

const BORDER_PX = 1;
const CAPTION_HEIGHT_PX = 28;
export const GROUP_TITLE_HEIGHT_PX = 26;
export const ROOM_UNDER_RULE_PX = 6;
export const RULE_THICKNESS_PX = 1;
const HEAD_RULE_PX = RULE_THICKNESS_PX + ROOM_UNDER_RULE_PX;
export const INSET_PX = 5;

/**
 * @param {{ group?: number, title?: string }[]} rows
 * @param {number} nth
 */
export function hasBreakBefore(rows, nth) {
  return nth === 0 ? Boolean(rows[0]?.title) : rows[nth]?.group !== rows[nth - 1]?.group;
}

/** @param {{ group?: number, title?: string }[]} rows */
export function breaksHeight(rows) {
  return rows.reduce((sum, row, nth) =>
    sum + (!hasBreakBefore(rows, nth) ? 0 : row.title ? GROUP_TITLE_HEIGHT_PX : MENU_RULE_HEIGHT_PX), 0);
}

/**
 * Returns the popup's height, border included. A shorter popup squeezes its list.
 * @param {{ breaksPx: number, hideIssueChip: boolean, visible: number }} props
 */
export function heightFor({ breaksPx, hideIssueChip, visible }) {
  return 2 * (BORDER_PX + INSET_PX) + Height.FIELD
  + HEAD_RULE_PX + breaksPx + (hideIssueChip ? 0 : CAPTION_HEIGHT_PX) + visible * Height.MENU_ROW;
}

/**
 * Returns the distance from the popup's top edge to the middle of its first choice.
 * @param {{ hideIssueChip: boolean }} props
 */
export function leadFor({ hideIssueChip }) {
  return BORDER_PX + INSET_PX + (hideIssueChip ? 0 : CAPTION_HEIGHT_PX)
  + Height.FIELD
  + HEAD_RULE_PX + Height.MENU_ROW / 2;
}
