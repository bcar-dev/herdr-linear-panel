import { svg } from "gpui-kit";
import * as channel from "../channel.js";
import { icon } from "../config.js";
import { activeColor, roundButton } from "../controls.js";
import { ElementRole, MouseButton } from "../herdr-names.js";
import { ReloadPhase, phaseColor, phaseGlyph, reloadHalo } from "./reload-look.js";
import { Height, ICON_PX } from "../style.js";

/**
 * @typedef {{ id: string, name: string, label: string, action: (context: Context) => void, caps?: string[],
 *   glyphPx?: number, size?: number, bordered?: boolean, side?: Tooltip["side"], phase?: string }} IconButton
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
 * `hoveredControl` which button is under the pointer. `phase`, a ReloadPhase, gives the reload button its look while
 * the panel works and once it is done. The file reload-look.js draws those looks.
 * @param {Panel} panel
 * @param {Theme} theme
 * @param {IconButton} button
 */
export function iconButton(panel, theme, { id, name, label, action, caps = [], glyphPx = ICON_PX,
  size = Height.ICON_BUTTON, bordered = true, side, phase = ReloadPhase.IDLE }) {
  const tint = phaseColor(theme, phase);
  const circle = roundButton(id, size)
    .when(bordered, (element) => element.border_1()
      .border_color(tint ?? theme.border))
    .when(phase === ReloadPhase.BUSY && tint !== null, (element) => element.relative()
      .child(reloadHalo(/** @type {Color} */ (tint), size)));
  const hover = (/** @type {boolean} */ hovered, /** @type {Context} */ context) =>
    panel.hoverControl(id, hovered, context);
  return pressable(panel, panel.hints.on(circle, label, { caps, side, id, hover }), action)
    .child(svg(icon(phaseGlyph(phase, name)))
      .size(glyphPx)
      .text_color(tint ?? activeColor(theme, panel.hoveredControl === id || channel.popupAnchorId() === id)));
}
