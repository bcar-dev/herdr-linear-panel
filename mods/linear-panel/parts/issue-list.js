import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { icon } from "../config.js";
import { StateType, Totals } from "../enums.js";
import { MouseButton } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { statusMark } from "../marks.js";
import { completedNote, points } from "../lib/listing.js";
import { ICON_PX, Radius, Space, Text } from "../style.js";
import { IdPrefix, brightenOnHover, row } from "./issue-row.js";

/**
 * The parts of the panel that the list uses. The type check rejects any other part.
 * @typedef {Pick<Panel, "aim" | "control" | "display" | "drag" | "drop" | "fold" | "folded" | "handle"
 *   | "highlightedId" | "hints" | "hover" | "hoverControl" | "hoveredControl" | "loadMergeDetails"
 *   | "loadPlannedPoints" | "loadStatusHistory" | "openers" | "release" | "selection" | "store" | "switchTotals"
 *   | "tick" | "totals">} ListPanel
 */

const FOLD_BUTTON_HEIGHT_PX = 18;
const FOLD_BUTTON_WIDTH_PX = 15;

/** The label of a group's fold button names what a click does to the group. */
const FoldWord = Object.freeze({ HIDE: "Hide", SHOW: "Show" });

/**
 * Draws one status group of the panel's list, with its heading and its rows. This file only draws. The list reads
 * what it shows from the panel and passes every press, release and click back to the panel.
 * @param {ListPanel} panel
 * @param {StatusGroup} group
 * @param {Look} look
 */
export function section(panel, group, look) {
  const { theme } = look;
  /** @param {number} nth */
  const ticked = (nth) => panel.selection.has(group.issues[nth]?.id ?? "");
  /** @param {number} nth */
  const joined = (nth) => ({ above: ticked(nth) && ticked(nth - 1), below: ticked(nth) && ticked(nth + 1) });
  const rows = panel.folded.has(group.state.name) ? []
    : group.issues.map((issue, nth) => row(panel, issue, group, look, joined(nth)));
  return v_flex()
    .flex_none()
    .mt(6)
    .rounded(Radius.CARD)
    .border_1()
    .border_color(panel.drag.targetGroup === group.state.name ? theme.accent : theme.background)
    .child(heading(panel, group, theme))
    .children(rows);
}

/**
 * Draws a group's heading. Its figure is either the group's estimate points, next to the estimate icon, or the
 * group's issue count. A click on any group's figure switches the figure of every group.
 * @param {ListPanel} panel
 * @param {StatusGroup} group
 * @param {Theme} theme
 */
function heading(panel, group, theme) {
  const counting = panel.totals === Totals.COUNT;
  const note = group.state.type === StateType.COMPLETED
    ? completedNote(panel.display.completed, panel.display.recency) : "";
  const figure = brightenOnHover(panel, h_flex()
    .h(22)
    .px(5)
    .flex_none()
    .gap(Space.XS)
    .items_center()
    .rounded(Radius.CHIP)
    .cursor_pointer(),
  `${IdPrefix.TOTAL}${group.state.id}`, theme.muted, theme.foreground);
  const arrow = brightenOnHover(panel, div()
    .w(FOLD_BUTTON_WIDTH_PX)
    .h(FOLD_BUTTON_HEIGHT_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded(Radius.MARK)
    .cursor_pointer(),
  `${IdPrefix.FOLD}${group.state.id}`, theme.dim, theme.foreground);
  /** A group gathers loaded issues, so it holds one at least. */
  const team = panel.store.teams.get(/** @type {Issue} */ (group.issues[0]).team.id);
  return h_flex()
    .h(30)
    .flex_none()
    .px(8)
    .gap(Space.M)
    .items_center()
    .rounded(Radius.CONTROL)
    .text_size(Text.BODY)
    .font_semibold()
    .text_color(theme.foreground)
    .on_mouse_move((_event, context) => panel.aim(group, context))
    .on_mouse_up(MouseButton.LEFT, (_event, context) => panel.drop(group, context))
    .child(panel.control(arrow, (context) => panel.fold(group, context))
      .accessibility_label(`${panel.folded.has(group.state.name) ? FoldWord.SHOW : FoldWord.HIDE} ${group.state.name}`)
      .child(svg(icon(panel.folded.has(group.state.name) ? Icon.CARET_RIGHT : Icon.CARET_DOWN))
        .size(12)))
    .child(statusMark(group.state, team?.states))
    .child(div()
      .child(group.state.name))
    .child(panel.control(figure, (context) => panel.switchTotals(context))
      .when(!counting, (element) => element.child(svg(icon(Icon.ESTIMATE))
        .size(ICON_PX)))
      .child(String(counting ? group.issues.length : points(group.issues, panel.store.teams))))
    .child(div()
      .flex_1()
      .min_w(0)
      .truncate()
      .text_size(Text.CAPTION)
      .font_normal()
      .text_color(theme.dim)
      .child(note));
}
