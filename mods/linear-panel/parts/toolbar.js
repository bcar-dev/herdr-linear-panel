import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { VIEWS, icon } from "../config.js";
import { ElementRole } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { activeColor, pillRow, shortcutCaps } from "../controls.js";
import { LIST_KEYS } from "../lib/keys.js";
import { textWidth } from "../lib/placement.js";
import { face } from "../marks.js";
import { totalFigure } from "./panel-controls.js";
import { Height, ICON_PX, Radius, Space, Text } from "../style.js";
import { ElementId, VIEW_ID_PREFIX, PanelText, IssueWord } from "./panel-text.js";
import { reloadButton } from "./panel-header.js";

/** @typedef {import("./panel-view.js").DrawnPanel} DrawnPanel */

/** The side padding of a tab in a row that also has custom views. */
const COMPACT_PADDING_PX = 7;
const DIVIDER_HEIGHT_PX = 20;
const DIVIDER_WIDTH_PX = 2;
const NEW_ISSUE_GLYPH_PX = 15;
const NUMBER_DISC_PX = 10;
/** How far a custom view's number reaches past its icon, to the right and below. */
const NUMBER_OVERHANG_PX = 3;
const NUMBER_TEXT_PX = 8;
/** A custom view's tab reduced to its icon. */
const CUSTOM_TAB_MIN_PX = 2 * COMPACT_PADDING_PX + ICON_PX + NUMBER_OVERHANG_PX;
const CHARACTER_WIDTH_PX = 7;
/** How much wider than the average character a capital is. */
const CAPITAL_EXTRA_PX = 2;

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
  const hasMore = Boolean(panel.store.hasMoreByView[panel.view]);
  return totalFigure(panel, theme, ElementId.TOTAL, issues, issueCount(issues.length, hasMore))
    .text_size(Text.SMALL);
}

/**
 * Draws a view's tab. In a row that also has custom views, the tabs have less padding and cut their labels when the row
 * is too narrow, while their tooltips show the labels whole.
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 * @param {{ id: string, label: string, mark: NativeElement, color?: Color }} entry
 * @param {number} nth
 */
function pill(panel, theme, { id: view, label, mark, color }, nth) {
  const compact = panel.customViews.length > 0;
  const isCurrent = panel.view === view;
  return panel.hints.on(
    pillRow(theme, `${VIEW_ID_PREFIX}${view}`, Height.ROW,
      { px: compact ? COMPACT_PADDING_PX : 11, gap: Space.S, hoverable: !isCurrent })
      .rounded(Radius.CONTROL)
      .text_size(Text.BODY)
      .bg(isCurrent ? theme.selected : theme.background)
      .text_color(color ?? activeColor(theme, isCurrent))
      .role(ElementRole.TAB)
      .aria_selected(isCurrent)
      .set_position(nth + 1, panel.views.length)
      .on_click((_event, context) => panel.show(view, context))
      .child(mark)
      .when(compact, (element) => element.flex_shrink(1)
        .min_w(0))
      .child(compact ? div()
        .min_w(0)
        .truncate()
        .child(label) : label),
    label, { caps: [String(nth + 1)] });
}

/** @param {string} name */
function viewMark(name) {
  return svg(icon(name))
    .size(ICON_PX)
    .flex_none();
}

/**
 * Draws a custom view's mark: the icon that all of them share, with the view's number in a disc over its corner. Both
 * take the view's color.
 * @param {Theme} theme
 * @param {Color} color
 * @param {number} number
 */
function customViewMark(theme, color, number) {
  return div()
    .relative()
    .w(ICON_PX + NUMBER_OVERHANG_PX)
    .h(ICON_PX)
    .flex_none()
    .child(viewMark(Icon.VIEW_CUSTOM)
      .text_color(color))
    .child(face(String(number), color, NUMBER_DISC_PX)
      .absolute()
      .right(0)
      .bottom(-NUMBER_OVERHANG_PX)
      .text_size(NUMBER_TEXT_PX)
      .text_color(theme.background)
      .font_semibold());
}

/**
 * Estimates the width of a custom view's tab that shows its whole name, because Herdr cannot measure text.
 * @param {string} name
 */
function wholeTabWidth(name) {
  const capitals = name.match(/\p{Lu}/gu)?.length ?? 0;
  return CUSTOM_TAB_MIN_PX + Space.S + textWidth(name, CHARACTER_WIDTH_PX) + capitals * CAPITAL_EXTRA_PX;
}

/**
 * Draws the tabs of the built-in views, then a thin line and the tabs of the tracker's custom views, when the settings
 * name any. The custom views share the width that the built-in ones leave: each grows from its icon up to its whole
 * name, so a short name stays whole and the long ones are cut alike. Once only their icons are left, the built-in tabs
 * shrink too. Until the tracker has given a custom view's name, its tab reads "Custom view"
 * and its number.
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 */
function tabs(panel, theme) {
  const compact = panel.customViews.length > 0;
  const custom = panel.customViews.map(({ id, color: chosen }, nth) => {
    const label = panel.store.viewNames[id] ?? `Custom view ${nth + 1}`;
    const color = chosen ?? activeColor(theme, panel.view === id);
    return pill(panel, theme, { id, label, mark: customViewMark(theme, color, nth + 1), color }, VIEWS.length + nth)
      .flex_basis(0)
      .flex_grow(1)
      .min_w(CUSTOM_TAB_MIN_PX)
      .max_w(wholeTabWidth(label));
  });
  return h_flex()
    .flex_1()
    .gap(compact ? Space.XXS : Space.XS)
    .items_center()
    .children(VIEWS.map(({ id, label, icon: name }, nth) =>
      pill(panel, theme, { id, label, mark: viewMark(name) }, nth)))
    .when(compact, (row) => row.min_w(0)
      .child(div()
        .id(ElementId.VIEWS_DIVIDER)
        .w(DIVIDER_WIDTH_PX)
        .h(DIVIDER_HEIGHT_PX)
        .mx(Space.XXS)
        .flex_none()
        .bg(theme.border))
      .children(custom));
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
    .child(tabs(panel, theme))
    .child(panel.iconButton(theme, {
      id: ElementId.NEW_ISSUE,
      label: PanelText.CREATE_ISSUE,
      caps: shortcutCaps(LIST_KEYS.COMPOSE),
      name: Icon.CREATE,
      glyphPx: NEW_ISSUE_GLYPH_PX,
      action: () => panel.openers.compose(),
    }))
    .child(panel.iconButton(theme, {
      id: ElementId.DISPLAY_OPTIONS,
      label: PanelText.DISPLAY_OPTIONS,
      caps: shortcutCaps(LIST_KEYS.DISPLAY),
      name: Icon.DISPLAY,
      action: () => panel.openers.displayOptions(),
    }))
    .child(reloadButton(panel, theme));
}
