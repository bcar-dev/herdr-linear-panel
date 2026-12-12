import { div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { HEADER_HEIGHT_PX, logo } from "../config.js";
import { Icon } from "../icon-names.js";
import { NAME, openApp } from "../tracker.js";
import { isDark } from "../lib/color.js";
import { LIST_KEYS } from "../lib/keys.js";
import { Height, ICON_PX, Space } from "../style.js";
import { ElementId, PanelText } from "./panel-text.js";

/** @typedef {import("./panel-view.js").DrawnPanel} DrawnPanel */

/**
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
export function reloadButton(panel, theme) {
  return panel.iconButton(theme, {
    id: ElementId.RELOAD,
    label: PanelText.RELOAD,
    caps: LIST_KEYS.RELOAD.caps,
    name: Icon.REFRESH,
    action: (context) => { panel.refresh(context); context.notify(); },
    phase: panel.loader.reloadPhase(),
  });
}

/**
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
export function header(panel, theme) {
  const home = div()
    .id(ElementId.HOME)
    .h(Height.ROW)
    .px(8)
    .gap(Space.S)
    .flex_none()
    .flex()
    .items_center()
    .rounded_full()
    .cursor_pointer()
    .font_semibold()
    .hover((style) => style.bg(theme.hover))
    .on_click(() => { openApp(); });
  return h_flex()
    .h(HEADER_HEIGHT_PX)
    .flex_none()
    .pl(8)
    .pr(14)
    .gap(Space.M)
    .items_center()
    .border_b(1)
    .border_color(theme.border)
    .child(panel.hints.on(home, `Open ${NAME}`)
      .child(image(logo(isDark(theme.background)))
        .size(ICON_PX)
        .flex_none())
      .child(NAME))
    .child(div()
      .flex_1())
    .when(panel.loader.needsKey, (element) => element
      .child(reloadButton(panel, theme)));
}
