import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { herdrIcon, icon } from "../config.js";
import { Mark, Property } from "../enums.js";
import { ElementRole } from "../herdr-names.js";
import { HerdrIcon, Icon } from "../icon-names.js";
import { glyph, keycaps, pillRow } from "../controls.js";
import { FACE_SIZE_PX, cycleMark, face, priorityMark, statusMark } from "../marks.js";
import { Height, Radius, Space, Text } from "../style.js";

const CYCLE_MARK_SIZE_PX = 15;
const ICON_COLUMN_WIDTH_PX = 18;
const MONOSPACE_FONT = "Menlo";
export const SINGLE_DIGIT = /^\d$/;

/** A row shows this mark when some of the issues have its value and others do not. */
const SOME_MARK = "–";

/** A row's id is this prefix followed by the row's position in the list. */
const ROW_ID_PREFIX = "command-";

/**
 * @param {Theme} theme
 * @param {import("../lib/choices.js").ChoiceValue} value
 * @param {WorkflowState[]} [states]
 */
export function rowIcon(theme, value, states) {
  switch (value.property) {
    case Property.STATUS: return statusMark(value.state, states);
    case Property.PRIORITY: return priorityMark(theme, value.priority, true);
    case Property.ESTIMATE: return glyph(theme, value.estimate === null ? Icon.ESTIMATE_NONE : Icon.ESTIMATE);
    case Property.ASSIGN: return value.member
      ? face(value.member.initials ?? "", value.member.avatarBackgroundColor ?? theme.raised)
      : svg(icon(Icon.NO_ASSIGNEE))
        .size(FACE_SIZE_PX)
        .text_color(theme.muted);
    default: return "tense" in value ? cycleMark(value.tense, CYCLE_MARK_SIZE_PX, theme.muted)
      : svg(icon(Icon.CYCLE_NONE))
        .size(CYCLE_MARK_SIZE_PX)
        .text_color(theme.muted);
  }
}

/**
 * Draws a row's shortcut. A digit without caps shows as plain text, and any other shortcut shows as keycaps.
 * @param {Theme} theme
 * @param {string} key
 * @param {string[] | undefined} caps
 */
function shortcut(theme, key, caps) {
  if (caps || !SINGLE_DIGIT.test(key)) return keycaps(theme, caps ?? [key.toUpperCase()]);
  return div()
    .flex_none()
    .text_size(Text.SMALL)
    .text_color(theme.dim)
    .font_family(MONOSPACE_FONT)
    .child(key);
}

/**
 * @param {import("./commands.js").Commands} commands
 * @param {Theme} theme
 * @param {Choice} row
 * @param {number} nth
 */
export function commandLine(commands, theme, row, nth) {
  return pillRow(theme, `${ROW_ID_PREFIX}${nth}`, Height.MENU_ROW, { hoverable: false })
    .rounded(Radius.ROW)
    .role(ElementRole.LIST_BOX_OPTION)
    .aria_selected(row.mark === Mark.ALL)
    .when(nth === commands.highlightedRow, (element) => element.bg(theme.selected)
      .aria_active_descendant())
    .on_mouse_move((_event, context) => {
      if (commands.highlightedRow === nth) return;
      commands.highlightedRow = nth;
      context.notify();
    })
    .on_click((_event, context) => { row.run(); context.notify(); })
    .child(div()
      .w(ICON_COLUMN_WIDTH_PX)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .child(row.icon))
    .child(row.note ? h_flex()
      .flex_1()
      .min_w(0)
      .gap(Space.M)
      .child(div()
        .flex_none()
        .child(row.label))
      .child(div()
        .min_w(0)
        .truncate()
        .text_color(theme.dim)
        .child(row.note))
    : div()
      .flex_1()
      .min_w(0)
      .truncate()
      .child(row.label))
    .when(row.mark === Mark.ALL, (element) =>
      element.child(svg(herdrIcon(HerdrIcon.CHECK))
        .size(13)
        .flex_none()
        .text_color(theme.muted)))
    .when(row.mark === Mark.SOME, (element) => element.child(div()
      .flex_none()
      .text_color(theme.muted)
      .child(SOME_MARK)))
    .children(row.key ? [shortcut(theme, row.key, row.caps)] : []);
}
