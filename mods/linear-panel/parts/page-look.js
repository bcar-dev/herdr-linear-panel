import { div } from "gpui-kit";
import { popupAnchorId } from "../channel.js";
import { pillRow } from "../controls.js";
import { ElementRole } from "../herdr-names.js";
import { face } from "../marks.js";
import { mix } from "../lib/color.js";
import { Height, Palette, Radius, Space, Text } from "../style.js";
import { PageText } from "./page-names.js";

export const AVATAR_PX = 18;
const EDGE_RAISED_MIX = 0.7;
const SURFACE_RAISED_MIX = 0.4;
export const ICON_COLUMN_PX = 20;
export const LINE_GAP_PX = Space.M;
/**
 * A line's horizontal padding. The line has a negative margin of the same size, so its icon lines up with the
 * headings.
 */
export const LINE_PADDING_X_PX = 10;
export const PAGE_BUTTON_GLYPH_PX = 13;
export const PAGE_BUTTON_PX = 24;

/**
 * @param {Pick<Member, "initials" | "avatarBackgroundColor"> | null | undefined} user
 * @param {number} size
 */
export function faceOf(user, size) {
  return face(user?.initials ?? PageText.UNKNOWN_INITIALS, user?.avatarBackgroundColor ?? Palette.UNKNOWN_USER_GREY,
    size);
}

/** @param {{ focus(): void }} state */
export function pressFocuses(state) {
  return (/** @type {MouseButtonEvent} */ _event, /** @type {Context} */ context) => {
    context.stop_propagation();
    state.focus();
  };
}

/** @param {NativeElement} mark */
export function iconColumn(mark) {
  return div()
    .w(ICON_COLUMN_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .child(mark);
}

/**
 * @param {Theme} theme
 * @param {string} text
 */
export function pageHeading(theme, text) {
  return div()
    .flex_none()
    .pt(14)
    .pb(5)
    .role(ElementRole.HEADING)
    .text_size(Text.SMALL)
    .text_color(theme.muted)
    .child(text);
}

/**
 * Builds a line of the page. `self_start` makes the line as wide as its content, so a tooltip beside the line sits at
 * the content's end.
 * @param {Theme} theme
 * @param {string} id
 */
export function pageLine(theme, id) {
  return pillRow(theme, id, Height.ROW, { px: LINE_PADDING_X_PX, gap: LINE_GAP_PX })
    .self_start()
    .max_w_full()
    .mx(-LINE_PADDING_X_PX)
    .text_size(Text.LARGE)
    .when(popupAnchorId() === id, (row) => row.bg(theme.hover));
}

/** @param {Theme} theme */
export function surfaceColor(theme) {
  return mix(theme.background, theme.raised, SURFACE_RAISED_MIX);
}

/** @param {Theme} theme */
export function edgeColor(theme) {
  return mix(surfaceColor(theme), theme.raised, EDGE_RAISED_MIX);
}

/**
 * @param {Theme} theme
 * @param {NativeElement} element
 */
export function pageBox(theme, element) {
  return element.rounded(Radius.CONTROL)
    .border_1()
    .border_color(edgeColor(theme))
    .bg(surfaceColor(theme))
    .shadow_sm();
}
