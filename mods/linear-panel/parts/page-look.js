import { div } from "gpui-kit";
import { face } from "../marks.js";
import { Palette, Space } from "../style.js";
import { PageText } from "./page-names.js";

export const AVATAR_PX = 18;
export const ICON_COLUMN_PX = 20;
export const LINE_GAP_PX = Space.M;
/**
 * A line's horizontal padding. The line has a negative margin of the same size, so its icon lines up with the
 * headings.
 */
export const LINE_PADDING_X_PX = 10;
export const PAGE_BUTTON_GLYPH_PX = 13;
export const PAGE_BUTTON_PX = 24;

/** @param {Pick<Member, "initials" | "avatarBackgroundColor"> | null | undefined} user */
export function faceOf(user, size = AVATAR_PX) {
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
