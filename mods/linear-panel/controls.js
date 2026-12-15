import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { herdrIcon, icon } from "./config.js";
import { ElementRole } from "./herdr-names.js";
import { HerdrIcon } from "./icon-names.js";
import { isMac } from "./tracker.js";
import { mix } from "./lib/color.js";
import { capsOf } from "./lib/keys.js";
import { Height, Palette, Radius, Space, Text } from "./style.js";

const CHEVRON_PX = 12;
export const GLYPH_SIZE_PX = 15;
const KEYCAP_HEIGHT_PX = 20;
const KEYCAP_LIT_WHITE_MIX = 0.22;
export const KEYCAP_MIN_WIDTH_PX = 20;
export const KEYCAP_SIDE_PADDING_PX = 5;
const PILL_SIDE_PADDING_PX = 10;
const BUTTON_HOVER_OPACITY = 0.88;

/**
 * @param {Theme} theme
 * @param {string[]} keys
 * @param {(key: string) => boolean} [isHeld] True for a key that is down now, which is drawn brighter.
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

/**
 * Returns the keycaps of a shortcut on this system.
 * @param {Shortcut} shortcut
 */
export function shortcutCaps(shortcut) {
  return capsOf(shortcut, isMac());
}

/**
 * Returns the tooltip of a control that a shortcut also runs: its label and the shortcut's keycaps.
 * @param {Shortcut & { tooltip: string }} shortcut
 */
export function shortcutTooltip(shortcut) {
  return { label: shortcut.tooltip, caps: shortcutCaps(shortcut) };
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
 * `QUIET` has no fill and takes the hover color under the pointer. `PLAIN` has a raised fill and a border. `DANGER` is
 * filled with the theme's danger color.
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
    .role(ElementRole.BUTTON)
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

/** @param {Theme} theme */
export function chevron(theme) {
  return svg(herdrIcon(HerdrIcon.CHEVRON_RIGHT))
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
 * @param {Theme} theme
 * @param {string} name
 * @param {number} [size]
 */
export function glyph(theme, name, size = GLYPH_SIZE_PX) {
  return svg(icon(name))
    .size(size)
    .text_color(theme.muted);
}
