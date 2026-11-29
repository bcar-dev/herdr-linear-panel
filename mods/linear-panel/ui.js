// Small pieces of the mod's look and feel, shared by its parts
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { settings } from "herdr";
import { Priority, herdrIcon, icon, priorityEntry } from "./config.js";
import { drawnColor, isMac } from "./tracker.js";
import { isDark, mix } from "./lib/color.js";
import { CycleTense, cycleIcon } from "./lib/cycles.js";
import { Keycap } from "./lib/keys.js";
import { MergeStanding, MergeTint } from "./lib/merges.js";
import { required } from "./lib/required.js";
import { statusIcon } from "./lib/teams.js";
import { Height, ICON_PX, Palette, Radius, Space, Text } from "./style.js";

const CHEVRON_PX = 12;
const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f)+$/u;
const EMOJI_TEXT_RATIO = 0.85;
export const FACE_SIZE_PX = 18;
// shortcut: Herdr hands the keyboard around (a popup closing, a field showing) a few milliseconds later, at a moment it
// does not tell, so a focus asked once may be lost and is asked again after each of these delays; drop them once Herdr
// gives the keyboard back itself when an overlay closes, and focuses a new field or popup the first time it is asked
export const FOCUS_RETRY_MS = [1, 8, 30, 120, 250];
export const GLYPH_SIZE_PX = 15;
const INITIALS_TEXT_RATIO = 0.45;
const KEYCAP_HEIGHT_PX = 20;
const KEYCAP_LIT_WHITE_MIX = 0.22;
export const KEYCAP_MIN_WIDTH_PX = 20;
export const KEYCAP_SIDE_PADDING_PX = 5;
const LABEL_DOT_PX = 9;
const PILL_SIDE_PADDING_PX = 10;
const BUTTON_HOVER_OPACITY = 0.88;

/**
 * Returns how many window pixels one pixel of a style takes: the person's zoom. Herdr scales every length a mod gives
 * it, and tells where the pointer and an element are in window pixels: a place read from an event is divided by this
 * before it is given back as a length, and a length is multiplied by it before it is compared with such a place
 */
export function zoom() {
  return Number(settings().zoom) || 1;
}

/**
 * @param {Theme} theme
 * @param {string[]} keys
 * @param {(key: string) => boolean} [isHeld] whether a key is down now: it is drawn brighter
 */
export function keycaps(theme, keys, isHeld = () => false) {
  return h_flex()
    .flex_none()
    .gap(Space.XS)
    .items_center()
    .children(keys.map((key) => {
      const isKeyHeld = isHeld(key);
      return div()
        .min_w(KEYCAP_MIN_WIDTH_PX)
        .h(KEYCAP_HEIGHT_PX)
        .px(KEYCAP_SIDE_PADDING_PX)
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .rounded(Radius.CHIP)
        .border_1()
        .border_color(theme.border)
        .bg(isKeyHeld ? mix(theme.raised, Palette.WHITE, KEYCAP_LIT_WHITE_MIX) : theme.raised)
        .text_size(Text.CAPTION)
        .text_color(isKeyHeld ? theme.foreground : theme.muted)
        .child(key);
    }));
}

/** @param {string[]} keys */
export function chordCaps(keys) {
  if (isMac()) return [Keycap.COMMAND, ...keys];
  return [Keycap.CTRL, ...keys.map((key) => (key === Keycap.OPTION ? Keycap.ALT : key))];
}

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
 * Draws a state's icon in its color. `states`, the states of its team, set how full a started state's pie is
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
export const MERGE_COLORS = {
  [MergeStanding.CLOSED]: Palette.CLOSED_RED,
  [MergeStanding.DRAFT]: Palette.NEUTRAL_GREY,
  [MergeStanding.MERGED]: Palette.CYCLE_BLUE,
  [MergeStanding.OPEN]: Palette.OPEN_GREEN,
};

/**
 * Each standing has an icon of its own, so that color is not the only thing that tells them apart
 * @type {Record<MergeStanding, string>}
 */
export const MERGE_ICONS = {
  [MergeStanding.CLOSED]: "git-pull-request-closed",
  [MergeStanding.DRAFT]: "git-pull-request-draft",
  [MergeStanding.MERGED]: "git-merge",
  [MergeStanding.OPEN]: "git-pull-request",
};

/**
 * When some merge requests are merged and some open, the mark is the open icon with its left half in the merged color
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
 * Draws initials in a colored circle: a mod cannot show a picture from an address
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

/**
 * @param {Theme} theme
 * @param {string} id
 * @param {number} height
 * @param {{ px?: number, gap?: number, hoverable?: boolean }} [options]
 */
export function pillRow(theme, id, height,
  { px = PILL_SIDE_PADDING_PX, gap = Space.M, hoverable = true } = {}) {
  return h_flex()
    .id(id)
    .h(height)
    .flex_none()
    .px(px)
    .gap(gap)
    .items_center()
    .rounded_full()
    .cursor_pointer()
    .when(hoverable, (row) => row.hover((style) => style.bg(theme.hover)));
}

/**
 * `QUIET` has no fill and lights under the pointer, `PLAIN` has a raised fill and a border, `DANGER` is filled with the
 * theme's danger color
 */
export const ButtonTone = Object.freeze({ DANGER: "danger", PLAIN: "plain", QUIET: "quiet" });
/** @typedef {typeof ButtonTone[keyof typeof ButtonTone]} ButtonTone */

/**
 * @param {Theme} theme
 * @param {{ id: string, label: string, tone?: ButtonTone, action: OnClick }} options
 */
export function button(theme, { id, label, tone = ButtonTone.PLAIN, action }) {
  const base = h_flex()
    .id(id)
    .h(Height.BUTTON)
    .px(Space.XL)
    .flex_none()
    .items_center()
    .rounded_full()
    .cursor_pointer()
    .role("button")
    .text_size(Text.LARGE)
    .on_click(action)
    .child(label);
  if (tone === ButtonTone.QUIET) {
    return base.text_color(theme.foreground).hover((style) => style.bg(theme.hover));
  }
  const isDanger = tone === ButtonTone.DANGER;
  return base.bg(isDanger ? theme.danger : theme.raised)
    .text_color(isDanger ? theme.background : theme.foreground)
    .border_1()
    .border_color(isDanger ? theme.danger : theme.border)
    .hover((style) => style.opacity(BUTTON_HOVER_OPACITY));
}

/**
 * @param {string} id
 * @param {number} size
 */
export function roundButton(id, size) {
  return div()
    .id(id)
    .size(size)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded_full()
    .cursor_pointer();
}

/** @param {{ color: Color, isGroup?: boolean }} label */
export function labelMark(label) {
  return label.isGroup
    ? svg(icon("label-group"))
      .size(ICON_PX)
      .flex_none()
      .text_color(label.color)
    : div()
      .size(LABEL_DOT_PX)
      .flex_none()
      .rounded(Radius.CHIP)
      .bg(label.color);
}

/** @param {Theme} theme */
export function chevron(theme) {
  return svg(herdrIcon("chevron-right"))
    .size(CHEVRON_PX)
    .flex_none()
    .text_color(theme.dim);
}

/**
 * @param {Theme} theme
 * @param {boolean} isOn
 */
export function activeColor(theme, isOn) {
  return isOn ? theme.foreground : theme.muted;
}

/**
 * Draws the team's emoji, else its initial. The tracker gives its other icons as names from its own set, and a custom
 * emoji as a picture: the mod can draw neither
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

/**
 * @param {Theme} theme
 * @param {string} name
 */
export function glyph(theme, name) {
  return svg(icon(name))
    .size(GLYPH_SIZE_PX)
    .text_color(theme.muted);
}

/**
 * @param {Context} context
 * @param {() => void} focus
 * @param {(context: Context) => void} [done]
 */
export function focusSoon(context, focus, done) {
  for (const delay of FOCUS_RETRY_MS) {
    context.timer.after(delay, focus);
  }
  if (done) context.timer.after(required(FOCUS_RETRY_MS.at(-1), "the last focus delay"), done);
}

/**
 * Gives a popup the keyboard at once, and again in case it was not ready
 * @param {{ focus(): void }} target
 * @param {Context} context
 */
export function takeKeyboard(target, context) {
  target.focus();
  focusSoon(context, () => target.focus());
}
