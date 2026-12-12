import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { Priority, icon, priorityEntry } from "./config.js";
import { Icon } from "./icon-names.js";
import { drawnColor } from "./tracker.js";
import { isDark } from "./lib/color.js";
import { CycleTense, cycleIcon } from "./lib/cycles.js";
import { MergeStanding, MergeTint } from "./lib/merges.js";
import { statusIcon } from "./lib/teams.js";
import { ICON_PX, Palette, Radius } from "./style.js";

const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f)+$/u;
const EMOJI_TEXT_RATIO = 0.85;
export const FACE_SIZE_PX = 18;
const INITIALS_TEXT_RATIO = 0.45;
const LABEL_DOT_PX = 9;

/**
 * @param {Theme} theme
 * @param {number} priority
 * @param {boolean} finished
 * @return {Color}
 */
export function priorityColor(theme, priority, finished) {
  return priority !== Priority.URGENT || finished ? theme.muted
    : isDark(theme.background) ? Palette.URGENT_ORANGE : Palette.URGENT_ORANGE_ON_LIGHT;
}

/**
 * @param {Theme} theme
 * @param {number} priority
 * @param {boolean} finished
 */
export function priorityMark(theme, priority, finished) {
  return svg(icon(priorityEntry(priority).icon))
    .size(ICON_PX)
    .flex_none()
    .text_color(priorityColor(theme, priority, finished));
}

/**
 * Draws a state's icon in its color. `states`, the states of its team, set how full a started state's pie is.
 * @param {WorkflowState} state
 * @param {WorkflowState[]} [states]
 */
export function statusMark(state, states) {
  return svg(icon(statusIcon(state, states)))
    .size(ICON_PX)
    .flex_none()
    .text_color(drawnColor(state.color));
}

/**
 * @param {CycleTense} tense
 * @param {number} size
 * @param {Color} [color]
 */
export function cycleMark(tense, size, color) {
  const mark = svg(icon(cycleIcon(tense)))
    .size(size)
    .flex_none();
  const tint = tense === CycleTense.CURRENT ? Palette.CYCLE_BLUE : color;
  return tint ? mark.text_color(tint) : mark;
}

/** @type {Record<MergeStanding, Color>} */
export const MERGE_COLORS = Object.freeze({
  [MergeStanding.CLOSED]: Palette.CLOSED_RED,
  [MergeStanding.DRAFT]: Palette.NEUTRAL_GREY,
  [MergeStanding.MERGED]: Palette.CYCLE_BLUE,
  [MergeStanding.OPEN]: Palette.OPEN_GREEN,
});

/**
 * Each standing has an icon of its own, so that color is not the only difference between them.
 * @type {Record<MergeStanding, string>}
 */
export const MERGE_ICONS = Object.freeze({
  [MergeStanding.CLOSED]: "git-pull-request-closed",
  [MergeStanding.DRAFT]: "git-pull-request-draft",
  [MergeStanding.MERGED]: "git-merge",
  [MergeStanding.OPEN]: "git-pull-request",
});

/**
 * When some merge requests are merged and some open, the mark is the open icon with its left half in the merged color.
 * @param {MergeTint} tint
 * @param {number} size
 */
export function mergeMark(tint, size) {
  if (tint !== MergeTint.MIXED) {
    return svg(icon(MERGE_ICONS[tint]))
      .size(size)
      .flex_none()
      .text_color(MERGE_COLORS[tint]);
  }
  const mark = () => svg(icon(MERGE_ICONS[MergeStanding.OPEN]))
    .size(size)
    .flex_none();
  const half = size / 2;
  return h_flex()
    .w(size)
    .h(size)
    .flex_none()
    .child(div()
      .w(half)
      .h(size)
      .overflow_hidden()
      .child(mark()
        .text_color(MERGE_COLORS[MergeStanding.MERGED])))
    .child(div()
      .w(half)
      .h(size)
      .overflow_hidden()
      .child(mark()
        .ml(-half)
        .text_color(MERGE_COLORS[MergeStanding.OPEN])));
}

/**
 * Draws initials in a colored circle, because a mod cannot show a picture from an address.
 * @param {string} initials
 * @param {Color} color
 * @param {number} [size]
 */
export function face(initials, color, size = FACE_SIZE_PX) {
  return div()
    .size(size)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded_full()
    .bg(color)
    .text_size(size * INITIALS_TEXT_RATIO)
    .text_color(Palette.WHITE)
    .child(initials);
}

/** @param {{ color: Color, isGroup?: boolean }} label */
export function labelMark(label) {
  return label.isGroup
    ? svg(icon(Icon.LABEL_GROUP))
      .size(ICON_PX)
      .flex_none()
      .text_color(label.color)
    : div()
      .size(LABEL_DOT_PX)
      .flex_none()
      .rounded(Radius.CHIP)
      .bg(label.color);
}

/**
 * Draws the team's emoji, else its initial. The tracker gives its other icons as names from its own set, and a custom
 * emoji as a picture. The mod can draw neither.
 * @param {{ name: string, icon: string | null, color: Color | null }} team
 * @param {number} size
 */
export function teamMark(team, size) {
  if (team.icon && EMOJI.test(team.icon)) {
    return div()
      .size(size)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .text_size(size * EMOJI_TEXT_RATIO)
      .child(team.icon);
  }
  return face(team.name.slice(0, 1).toUpperCase(), drawnColor(team.color), size);
}
