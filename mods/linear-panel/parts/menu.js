import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input } from "gpui-base";
import { herdrIcon } from "../config.js";
import { ElementRole } from "../herdr-names.js";
import { HerdrIcon } from "../icon-names.js";
import { chevron, keycaps, pillRow } from "../controls.js";
import { BORDER_PX, Height, Radius, Space, Text } from "../style.js";

export const FRAME_INSET_PX = 5;
/** The height the frame adds around its rows. It is the padding and the border, at the top and at the bottom. */
export const FRAME_CHROME_PX = 2 * (FRAME_INSET_PX + BORDER_PX);
const SEARCH_ROW_HEIGHT_PX = 34;
const TICK_PX = 13;
/** A choice's id is ITEM followed by the id the menu gives it, and an entry's id is ENTRY followed by that id. */
const IdPrefix = Object.freeze({ ENTRY: "entry-", ITEM: "item-" });

/**
 * Draws the box around a popup. Herdr's own box has corners that cannot be made rounder.
 * @param {Theme} theme
 * @param {NativeElement} element
 */
export function boxed(theme, element) {
  return element.rounded(Radius.BOX)
    .border_1()
    .border_color(theme.border)
    .bg(theme.popover)
    .shadow_lg();
}

/**
 * @param {Theme} theme
 * @param {string} id
 * @param {FocusHandle} handle
 * @param {Role} [role] A menu of actions, a list box of choices, or a dialog.
 */
export function frame(theme, id, handle, role = ElementRole.MENU) {
  return boxed(theme, v_flex()
    .id(id)
    .role(role)
    .track_focus(handle)
    .w_full()
    .min_h(0)
    .p(FRAME_INSET_PX)
    .text_size(Text.BODY));
}

/**
 * @param {Theme} theme
 * @param {string} id
 * @param {NativeElement[]} label
 * @param {OnClick} action
 * @param {boolean} [isTicked]
 */
export function item(theme, id, label, action, isTicked) {
  return pillRow(theme, `${IdPrefix.ITEM}${id}`, Height.MENU_ROW)
    .rounded(Radius.ROW)
    .role(ElementRole.LIST_BOX_OPTION)
    .aria_selected(Boolean(isTicked))
    .text_color(theme.foreground)
    .on_click(action)
    .child(h_flex()
      .flex_1()
      .min_w(0)
      .gap(Space.M)
      .items_center()
      .children(label))
    .when(Boolean(isTicked), (element) => element.child(tick(theme)));
}

/**
 * Draws the check at the end of a row whose choice is ticked.
 * @param {Theme} theme
 */
export function tick(theme) {
  return svg(herdrIcon(HerdrIcon.CHECK))
    .size(TICK_PX)
    .flex_none()
    .text_color(theme.muted);
}

/**
 * Draws a menu's entry. When the menu passes `highlighted`, the menu sets which row is highlighted, and the row has no
 * hover light of its own.
 * @param {Theme} theme
 * @param {string} id
 * @param {NativeElement} icon
 * @param {string} label
 * @param {{ caps?: string[] | null, arrow?: boolean, highlighted?: boolean }} options
 */
export function entry(theme, id, icon, label, { caps, arrow, highlighted } = {}) {
  return pillRow(theme, `${IdPrefix.ENTRY}${id}`, Height.MENU_ROW, { hoverable: highlighted === undefined })
    .rounded(Radius.ROW)
    .role(ElementRole.MENU_ITEM)
    .text_color(theme.foreground)
    .when(Boolean(highlighted), (element) => element.bg(theme.selected))
    .child(div()
      .w(16)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .child(icon))
    .child(div()
      .flex_1()
      .min_w(0)
      .truncate()
      .child(label))
    .children(caps ? [keycaps(theme, caps)] : [])
    .when(Boolean(arrow), (element) => element.child(chevron(theme)));
}

/**
 * @param {Theme} theme
 * @param {string} text
 */
export function caption(theme, text) {
  return div()
    .px(8)
    .pt(4)
    .pb(6)
    .flex_none()
    .truncate()
    .text_size(Text.CAPTION)
    .text_color(theme.dim)
    .child(text);
}

/** @param {Theme} theme */
export function rule(theme) {
  return div()
    .mx(7)
    .my(4)
    .h(1)
    .flex_none()
    .bg(theme.border);
}

/**
 * @param {Theme} theme
 * @param {import("gpui-base").InputState} input
 * @param {number} [textSize]
 */
export function searchField(theme, input, textSize = Text.BODY) {
  return Input.new(input)
    .flex_1()
    .h_full()
    .text_size(textSize)
    .text_color(theme.foreground);
}

/**
 * Draws a popup's search line, which holds the field and then the keys that open the popup.
 * @param {Theme} theme
 * @param {import("gpui-base").InputState} input
 * @param {string[]} [caps]
 */
export function searchRow(theme, input, caps) {
  return h_flex()
    .h(SEARCH_ROW_HEIGHT_PX)
    .flex_none()
    .px(8)
    .items_center()
    .child(searchField(theme, input))
    .children(caps ? [keycaps(theme, caps)] : []);
}
