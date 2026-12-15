import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import * as channel from "../channel.js";
import { icon } from "../config.js";
import { activeColor, roundButton } from "../controls.js";
import { Totals } from "../enums.js";
import { ElementRole, MouseButton } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { points } from "../lib/listing.js";
import { Height, ICON_PX, Radius, Space, Text } from "../style.js";

const NOTE_PADDING_X_PX = 16;
const TOTAL_HEIGHT_PX = 22;
const TOTAL_PADDING_X_PX = 5;

/**
 * The parts of the panel that a mark which brightens under the pointer uses.
 * @typedef {Pick<Panel, "hints" | "hoverControl" | "hoveredControl">} HoverPanel
 */
/**
 * The parts of the panel that a total uses.
 * @typedef {HoverPanel & Pick<Panel, "control" | "store" | "switchTotals" | "totals">} TotalPanel
 */
/**
 * @typedef {{ id: string, name: string, label: string, action: (context: Context) => void, caps?: string[],
 *   glyphPx?: number, size?: number, bordered?: boolean, side?: Tooltip["side"], tint?: Color | null,
 *   decorate?: (circle: NativeElement) => NativeElement }} IconButton
 */

/**
 * Makes an element a control of its own. A press on it gives the panel the keyboard and notes in `pressedBounds` where
 * it was pressed. The popups it opens go there. The press does not start a drag, and it cancels a drag that a release
 * outside the panel left unfinished. `action(context, event)` runs on a click. A screen reader announces the element as
 * `role`.
 * @param {Panel} panel
 * @param {NativeElement} element
 * @param {(context: Context, event: ClickEvent) => void} action
 * @param {Role} [role]
 */
export function pressable(panel, element, action, role = ElementRole.BUTTON) {
  return element
    .role(role)
    .on_mouse_down(MouseButton.LEFT,
      (event, context) => {
        context.stop_propagation();
        panel.hints.press(context);
        panel.handle.focus();
        if (panel.issuePage) panel.issuePage.commentHasKeyboard = false;
        panel.drag.cancel();
        panel.pressedAt = event.position;
        panel.pressedBounds = event.bounds;
      })
    .on_click((event, context) => { context.stop_propagation(); action(context, event); });
}

/**
 * Makes a round icon button. Under the pointer, the icon turns brighter and the circle around it stays as it is. A
 * hover style cannot recolor an icon, whose color is set when the element is built, so the panel notes in
 * `hoveredControl` which button is under the pointer. `tint`, when set, colors the circle's border and the icon in
 * place of the theme's colors, and `decorate` adds to the circle before the icon goes in.
 * @param {Panel} panel
 * @param {Theme} theme
 * @param {IconButton} button
 */
export function iconButton(panel, theme, { id, name, label, action, caps = [], glyphPx = ICON_PX,
  size = Height.ICON_BUTTON, bordered = true, side, tint = null, decorate = (circle) => circle }) {
  const circle = decorate(roundButton(id, size)
    .when(bordered, (element) => element.border_1()
      .border_color(tint ?? theme.border)));
  const hover = (/** @type {boolean} */ hovered, /** @type {Context} */ context) =>
    panel.hoverControl(id, hovered, context);
  return pressable(panel, panel.hints.on(circle, label, { caps, side, id, hover }), action)
    .child(svg(icon(name))
      .size(glyphPx)
      .text_color(tint ?? activeColor(theme, panel.hoveredControl === id || channel.popupAnchorId() === id)));
}

/**
 * Colors a small mark and brightens it under the pointer. A hover style recolors text but not an icon, because an
 * icon's color is set when the element is built. The panel therefore records the mark under the pointer in
 * `hoveredControl` and draws the mark again.
 * @param {HoverPanel} panel
 * @param {NativeElement} mark
 * @param {string} id
 * @param {Color} color
 * @param {Color} hoveredColor
 * @param {{
 *   popupOpen?: boolean, tooltip?: { label: string, caps: string[], body?: Tooltip["body"], name?: string },
 *   entered?: (context: Context) => void,
 * }} options
 */
export function brightenOnHover(panel, mark, id, color, hoveredColor, { popupOpen = false, tooltip, entered } = {}) {
  const colored = mark.id(id).text_color(panel.hoveredControl === id && !popupOpen ? hoveredColor : color);
  /** @type {(hovered: boolean, context: Context) => void} */
  const hover = (hovered, context) => {
    panel.hoverControl(id, hovered, context);
    if (hovered) entered?.(context);
  };
  return tooltip ? panel.hints.on(colored, tooltip.label,
    { caps: tooltip.caps, body: tooltip.body, id, hover, name: tooltip.name })
    : colored.on_hover(hover);
}

/**
 * Draws a total in the mode of every total: the number of issues as `countText`, or the sum of their estimates next to
 * the estimate icon. The total brightens under the pointer, and a click on it switches the mode of every total.
 * @param {TotalPanel} panel
 * @param {Theme} theme
 * @param {string} id
 * @param {Issue[]} issues
 * @param {string} countText
 */
export function totalFigure(panel, theme, id, issues, countText) {
  const counting = panel.totals === Totals.COUNT;
  const figure = brightenOnHover(panel, h_flex()
    .h(TOTAL_HEIGHT_PX)
    .px(TOTAL_PADDING_X_PX)
    .flex_none()
    .gap(Space.XS)
    .items_center()
    .rounded(Radius.CHIP)
    .cursor_pointer(),
  id, theme.muted, theme.foreground);
  return panel.control(figure, (context) => panel.switchTotals(context))
    .when(!counting, (element) => element.child(svg(icon(Icon.ESTIMATE))
      .size(ICON_PX)))
    .child(counting ? countText : String(points(issues, panel.store.teams)));
}

/**
 * Draws a line of small text across the panel, such as a failure's message.
 * @param {string} text
 * @param {Color} color
 */
export function note(text, color) {
  return div()
    .flex_none()
    .px(NOTE_PADDING_X_PX)
    .text_size(Text.SMALL)
    .text_color(color)
    .child(text);
}

/**
 * Draws the message of the work that failed last, which a click dismisses. Returns nothing while no work failed.
 * @param {Pick<Panel, "requests">} panel
 * @param {Theme} theme
 * @param {string} id
 * @return {NativeElement[]}
 */
export function failureNote(panel, theme, id) {
  const message = panel.requests.failureMessage;
  return message ? [note(message, theme.danger)
    .id(id)
    .cursor_pointer()
    .on_click((_event, context) => { panel.requests.failureMessage = null; context.notify(); })] : [];
}
