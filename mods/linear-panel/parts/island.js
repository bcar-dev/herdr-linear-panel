import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { icon } from "../config.js";
import { Side } from "../enums.js";
import { Easing, Motion } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { chordCaps } from "../controls.js";
import { Keycap, LIST_KEYS } from "../lib/keys.js";
import { points } from "../lib/listing.js";
import { Height, Space, Text } from "../style.js";
import { ElementId, PanelText, POINTS_SEPARATOR } from "./panel-text.js";

/** @typedef {import("./panel-view.js").DrawnPanel} DrawnPanel */


const CLEAR_BUTTON_GLYPH_PX = 13;
const CLEAR_BUTTON_SIZE_PX = 28;
const ISLAND_HEIGHT_PX = 58;
const ISLAND_SLIDE_MS = 180;

/**
 * Draws the button that opens the command menu on the ticked issues.
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
function actionsButton(panel, theme) {
  const actions = h_flex()
    .id(ElementId.ACTIONS)
    .h(Height.ROW)
    .px(11)
    .gap(Space.S)
    .flex_none()
    .items_center()
    .rounded_full()
    .cursor_pointer()
    .bg(theme.raised)
    .border_1()
    .border_color(theme.border)
    .text_color(theme.foreground)
    .hover((style) => style.bg(theme.hover))
    .on_click(() => panel.openers.commands());
  return panel.hints.on(actions, PanelText.OPEN_COMMANDS,
    { caps: chordCaps(LIST_KEYS.COMMANDS.caps), side: Side.ABOVE })
    .child(svg(icon(Icon.COMMAND))
      .size(13))
    .child(PanelText.ACTIONS);
}

/**
 * Draws the button that unticks every issue.
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
function untickButton(panel, theme) {
  return panel.iconButton(theme, {
    id: ElementId.UNTICK,
    name: Icon.CLOSE,
    label: PanelText.CLEAR_SELECTED,
    caps: [Keycap.ESCAPE],
    glyphPx: CLEAR_BUTTON_GLYPH_PX,
    size: CLEAR_BUTTON_SIZE_PX,
    bordered: false,
    side: Side.ABOVE,
    action: (context) => { panel.selection.clear(); panel.hints.clear(); context.notify(); },
  });
}

/**
 * Draws a separator, then the sum of the ticked issues' points.
 * @param {Theme} theme
 * @param {number} total
 * @return {NativeElement[]}
 */
function pointsTotal(theme, total) {
  return [div()
    .text_color(theme.dim)
    .child(POINTS_SEPARATOR), h_flex()
    .flex_none()
    .gap(Space.XS)
    .items_center()
    .text_color(theme.muted)
    .child(svg(icon(Icon.ESTIMATE))
      .size(13))
    .child(String(total))];
}

/**
 * Draws the pill of the ticked issues. The pill sits in its own strip under the list, so a click on the pill never
 * reaches a row behind it. The strip stays in the layout with a height of zero while nothing is ticked. Herdr animates
 * the strip's height, and the pill is aligned to the strip's top, so the pill rises from below as the strip grows.
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
export function island(panel, theme) {
  const hasTicked = panel.selection.count() > 0;
  const strip = h_flex()
    .id(ElementId.ISLAND)
    .flex_none()
    .h(hasTicked ? ISLAND_HEIGHT_PX : 0)
    .overflow_hidden()
    .items_start()
    .justify_center()
    .transition(Motion.HEIGHT, { duration: ISLAND_SLIDE_MS, easing: Easing.EASE_OUT });
  if (!hasTicked) return strip;
  const tickedIssues = panel.ticked();
  const total = points(tickedIssues, panel.store.teams);
  const actions = actionsButton(panel, theme);
  const untick = untickButton(panel, theme);
  return strip
    .child(h_flex()
      .h(42)
      .mt(8)
      .pl(16)
      .pr(7)
      .gap(Space.L)
      .items_center()
      .rounded_full()
      .bg(theme.popover)
      .border_1()
      .border_color(theme.border)
      .shadow_md()
      .text_size(Text.BODY)
      .child(div()
        .flex_none()
        .text_color(theme.foreground)
        .child(`${tickedIssues.length} ${PanelText.SELECTED}`))
      .when(total > 0, (element) => element.children(pointsTotal(theme, total)))
      .child(actions)
      .child(untick));
}
