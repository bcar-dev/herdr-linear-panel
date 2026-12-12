import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { VIEWS, icon } from "../config.js";
import { Totals } from "../enums.js";
import { ElementRole } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { LIST_KEYS } from "../lib/keys.js";
import { points } from "../lib/listing.js";
import { brightenOnHover } from "./issue-row.js";
import { Height, ICON_PX, Radius, Space, Text } from "../style.js";
import { ElementId, VIEW_ID_PREFIX, PanelText, IssueWord } from "./panel-text.js";
import { reloadButton } from "./panel-header.js";

/** @typedef {import("./panel-view.js").DrawnPanel} DrawnPanel */

const NEW_ISSUE_GLYPH_PX = 15;

/**
 * @param {number} count
 * @param {boolean} hasMore True when the view holds more issues than the panel loaded.
 */
function issueCount(count, hasMore) {
  return hasMore ? `${count}+ ${IssueWord.MANY}` : `${count} ${count === 1 ? IssueWord.ONE : IssueWord.MANY}`;
}

/**
 * Draws the view's total in the same mode as the groups' totals, either the number of issues or the sum of their
 * estimates. The total brightens under the pointer as a group's total does, and a click on it switches the mode of
 * every total.
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 * @param {Issue[]} issues
 */
export function totalButton(panel, theme, issues) {
  const counting = panel.totals === Totals.COUNT;
  const hasMore = Boolean(panel.store.hasMoreByView[panel.view]);
  const total = brightenOnHover(panel, h_flex()
    .h(22)
    .px(5)
    .flex_none()
    .gap(Space.XS)
    .items_center()
    .rounded(Radius.CHIP)
    .cursor_pointer()
    .text_size(Text.SMALL),
  ElementId.TOTAL, theme.muted, theme.foreground);
  return panel.control(total, (context) => panel.switchTotals(context))
    .when(!counting, (element) => element.child(svg(icon(Icon.ESTIMATE))
      .size(ICON_PX)))
    .child(counting ? issueCount(issues.length, hasMore) : String(points(issues, panel.store.teams)));
}

/**
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 * @param {typeof VIEWS[number]} entry
 * @param {number} nth
 */
function pill(panel, theme, { id: view, label, icon: name }, nth) {
  const isCurrent = panel.view === view;
  return panel.hints.on(
    h_flex()
      .id(`${VIEW_ID_PREFIX}${view}`)
      .h(Height.ROW)
      .px(11)
      .gap(Space.S)
      .flex_none()
      .items_center()
      .rounded(Radius.CONTROL)
      .cursor_pointer()
      .text_size(Text.BODY)
      .bg(isCurrent ? theme.selected : theme.background)
      .text_color(isCurrent ? theme.foreground : theme.muted)
      .when(!isCurrent, (element) => element.hover((style) => style.bg(theme.hover)))
      .role(ElementRole.TAB)
      .aria_selected(isCurrent)
      .set_position(nth + 1, VIEWS.length)
      .on_click((_event, context) => panel.show(view, context))
      .child(svg(icon(name))
        .size(ICON_PX)
        .flex_none())
      .child(label),
    label, { caps: [String(nth + 1)] });
}

/**
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
export function toolbar(panel, theme) {
  return h_flex()
    .flex_none()
    .px(8)
    .pt(8)
    .pb(6)
    .gap(Space.XS)
    .items_center()
    .children(VIEWS.map((entry, nth) => pill(panel, theme, entry, nth)))
    .child(div()
      .flex_1())
    .child(panel.iconButton(theme, {
      id: ElementId.NEW_ISSUE,
      label: PanelText.CREATE_ISSUE,
      caps: LIST_KEYS.COMPOSE.caps,
      name: Icon.CREATE,
      glyphPx: NEW_ISSUE_GLYPH_PX,
      action: () => panel.openers.compose(),
    }))
    .child(panel.iconButton(theme, {
      id: ElementId.DISPLAY_OPTIONS,
      label: PanelText.DISPLAY_OPTIONS,
      caps: LIST_KEYS.DISPLAY.caps,
      name: Icon.DISPLAY,
      action: () => panel.openers.displayOptions(),
    }))
    .child(reloadButton(panel, theme));
}
