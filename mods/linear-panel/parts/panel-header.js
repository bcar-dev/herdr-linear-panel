import { div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { HEADER_HEIGHT_PX, logo } from "../config.js";
import { ReloadPhase } from "../enums.js";
import { Icon } from "../icon-names.js";
import { pillRow, shortcutCaps } from "../controls.js";
import { NAME, openApp } from "../tracker.js";
import { isDark } from "../lib/color.js";
import { LIST_KEYS } from "../lib/keys.js";
import { Height, ICON_PX, Space } from "../style.js";
import { ElementId, PanelText } from "./panel-text.js";
import { phaseColor, phaseGlyph, reloadHalo } from "./reload-look.js";

/** @typedef {import("./panel-view.js").DrawnPanel} DrawnPanel */

/**
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
export function reloadButton(panel, theme) {
  const { phase } = panel.loader;
  const tint = phaseColor(theme, phase);
  return panel.iconButton(theme, {
    id: ElementId.RELOAD,
    label: PanelText.RELOAD,
    caps: shortcutCaps(LIST_KEYS.RELOAD),
    name: phaseGlyph(phase, Icon.REFRESH),
    tint,
    decorate: (circle) => (phase === ReloadPhase.BUSY && tint ? circle.relative()
      .child(reloadHalo(tint, Height.ICON_BUTTON)) : circle),
    action: (context) => { panel.refresh(context); context.notify(); },
  });
}

/**
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
export function header(panel, theme) {
  const home = pillRow(theme, ElementId.HOME, Height.ROW, { px: 8, gap: Space.S })
    .font_semibold()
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
