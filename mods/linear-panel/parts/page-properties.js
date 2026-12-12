import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { popupAnchorId } from "../channel.js";
import { icon, priorityEntry } from "../config.js";
import { Property, Side } from "../enums.js";
import { Icon } from "../icon-names.js";
import { chordCaps } from "../controls.js";
import { cycleMark, priorityMark, statusMark, teamMark } from "../marks.js";
import { cycleName, tense } from "../lib/cycles.js";
import { merges } from "../lib/merges.js";
import { toColumns } from "../lib/grid.js";
import { estimateText, memberName } from "../lib/teams.js";
import { PAGE_KEYS, propertyTooltip } from "../lib/keys.js";
import { textWidth } from "../lib/placement.js";
import { cycleCard, timeInStatus } from "./list-tooltips.js";
import { mergeCard } from "./merge-card.js";
import { ICON_PX, Radius, Space, Text } from "../style.js";
import { ADD_LABEL_BUTTON_ID, ADD_LABEL_LINE_ID, PageLine, ElementId, IdPrefix, PageText, lineId,
  addLabelsId } from "./page-names.js";
import { AVATAR_PX, ICON_COLUMN_PX, LINE_GAP_PX, LINE_PADDING_X_PX, PAGE_BUTTON_GLYPH_PX, PAGE_BUTTON_PX, faceOf,
  iconColumn } from "./page-look.js";

export const Heading = Object.freeze({
  DETAILS: "Details", DIFFS: "Diffs", LABELS: "Labels", PROPERTIES: "Properties",
});

const LABEL_CHIP_HEIGHT_PX = 24;
const NAME_CHARACTER_WIDTH_PX = 7.6;
const TEAM_MARK_PX = 18;

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {string} id
 * @param {NativeElement} mark
 * @param {string} label
 * @param {(context: Context) => void} action
 * @param {{ label: string, caps: string[], body?: Tooltip["body"], entered?: (context: Context) => void }} [tooltip]
 */
function drawPropertyLine(page, theme, id, mark, label, action, tooltip) {
  const elementId = lineId(id);
  const base = page.pageLine(theme, elementId)
    .on_window_mouse_move(page.noteBounds(elementId))
    .text_color(theme.foreground);
  const row = tooltip ? page.panel.hints.on(base, tooltip.label, {
    caps: tooltip.caps,
    body: tooltip.body,
    side: page.tooltipSide(),
    id: elementId,
    name: `${tooltip.label}, ${label}`,
    hover: (hovered, context) => { if (hovered) tooltip.entered?.(context); },
  }) : base;
  return page.panel.control(row, action)
    .child(iconColumn(mark))
    .child(div()
      .min_w(0)
      .truncate()
      .child(label));
}

/**
 * @param {Theme} theme
 * @param {string} name
 * @param {number} size
 */
function mutedIcon(theme, name, size) {
  return svg(icon(name))
    .size(size)
    .flex_none()
    .text_color(theme.muted);
}

/**
 * Draws the cycle's line. When the issue is in a cycle, the line's tooltip is the cycle's card.
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 * @param {Team | undefined} team
 * @param {string} cycleLabel
 */
function cycleLineOf(page, theme, issue, team, cycleLabel) {
  const { panel } = page;
  const { cycle } = issue;
  const cycleLineMark = cycle ? cycleMark(tense(cycle, team?.cycles ?? [], Date.now()), ICON_PX)
    : mutedIcon(theme, Icon.CYCLE_NONE, ICON_PX);
  const cycleLine = drawPropertyLine(page, theme, PageLine.CYCLE, cycleLineMark, cycleLabel,
    () => panel.openers.pickBeside(issue, Property.CYCLE));
  return cycle ? panel.hints.on(cycleLine, "", {
    id: lineId(PageLine.CYCLE),
    side: page.tooltipSide(),
    body: (theme) => cycleCard(panel, issue, cycle, theme),
    hover: (hovered, context) => {
      if (hovered && Date.parse(cycle.startsAt) > Date.now()) panel.loadPlannedPoints(cycle, context);
    },
  }) : cycleLine;
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 */
export function drawProperties(page, theme, issue) {
  const { panel } = page;
  const team = panel.store.teams.get(issue.team.id);
  const { cycle } = issue;
  const estimate = estimateText(team, issue.estimate);
  /** @param {Property} property */
  const openPicker = (property) => () => panel.openers.pickBeside(issue, property);
  const priorityLabel = priorityEntry(issue.priority).label;
  const assigneeName = issue.assignee ? memberName(issue.assignee) : PageText.UNASSIGNED;
  const cycleLabel = cycle ? cycleName(cycle) : PageText.NO_CYCLE;
  const lineLabels = [issue.state.name, issue.team.name, priorityLabel, assigneeName, estimate, cycleLabel];
  page.widestLinePx = 2 * LINE_PADDING_X_PX + ICON_COLUMN_PX + LINE_GAP_PX
    + Math.max(...lineLabels.map((label) => textWidth(label, NAME_CHARACTER_WIDTH_PX)));
  const assigneeMark = issue.assignee ? faceOf(issue.assignee, AVATAR_PX)
    : mutedIcon(theme, Icon.NO_ASSIGNEE, AVATAR_PX);
  const estimateMark = mutedIcon(theme, issue.estimate === null ? Icon.ESTIMATE_NONE : Icon.ESTIMATE, ICON_PX);
  const cycleLine = cycleLineOf(page, theme, issue, team, cycleLabel);
  const lines = [
    drawPropertyLine(page, theme, PageLine.STATUS, statusMark(issue.state, team?.states), issue.state.name,
      openPicker(Property.STATUS), {
        ...propertyTooltip(Property.STATUS),
        body: (theme) => timeInStatus(panel, issue, theme),
        entered: (context) => panel.loadStatusHistory(issue, context),
      }),
    drawPropertyLine(page, theme, PageLine.TEAM, teamMark(issue.team, TEAM_MARK_PX), issue.team.name,
      () => panel.openers.pickTeam(issue), { label: PAGE_KEYS.TEAM.tooltip, caps: chordCaps(PAGE_KEYS.TEAM.caps) }),
    drawPropertyLine(page, theme, PageLine.PRIORITY, priorityMark(theme, issue.priority, false), priorityLabel,
      openPicker(Property.PRIORITY), propertyTooltip(Property.PRIORITY)),
    drawPropertyLine(page, theme, PageLine.ASSIGN, assigneeMark, assigneeName, openPicker(Property.ASSIGN),
      propertyTooltip(Property.ASSIGN)),
    drawPropertyLine(page, theme, PageLine.ESTIMATE, estimateMark, estimate, openPicker(Property.ESTIMATE),
      propertyTooltip(Property.ESTIMATE)),
    cycleLine,
  ];
  return [page.heading(theme, Heading.PROPERTIES), h_flex()
    .w_full()
    .gap(Space.M)
    .items_start()
    .children(toColumns(lines, page.columns)
      .map((column) => v_flex()
        .flex_1()
        .min_w(0)
        .children(column)))];
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 */
export function drawDetails(page, theme, issue) {
  if (!page.detailsOpen) return [];
  const cards = [
    timeInStatus(page.panel, issue, theme),
    ...(issue.cycle ? [cycleCard(page.panel, issue, issue.cycle, theme)] : []),
    ...(merges(issue).length ? [mergeCard(page.panel, issue, theme)] : []),
  ];
  return [page.heading(theme, Heading.DETAILS), ...cards.map((card, nth) => div()
    .id(`${IdPrefix.DETAILS}${nth}`)
    .mb(Space.M)
    .px(Space.L)
    .flex_none()
    .rounded(Radius.CARD)
    .border_1()
    .border_color(theme.border)
    .text_size(Text.SMALL)
    .child(card ? card.element : div()
      .py(Space.M)
      .text_color(theme.dim)
      .child(PageText.LOADING)))];
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 */
export function drawLabels(page, theme, issue) {
  const { nodes } = issue.labels;
  const addId = addLabelsId(issue);
  const chooseLabels = (/** @type {Context} */ context) => page.panel.openers.chooseLabels(issue, context, addId);
  const tooltip = { caps: PAGE_KEYS.LABELS.caps, id: ElementId.ADD_LABELS_TOOLTIP, side: Side.RIGHT };
  const plus = page.panel.iconButton(theme, {
    id: ADD_LABEL_BUTTON_ID,
    name: Icon.PLUS,
    label: PAGE_KEYS.LABELS.tooltip,
    caps: PAGE_KEYS.LABELS.caps,
    glyphPx: PAGE_BUTTON_GLYPH_PX,
    size: PAGE_BUTTON_PX,
    bordered: false,
    side: Side.RIGHT,
    action: chooseLabels,
  })
    .on_window_mouse_move(page.noteBounds(addId))
    .hover((style) => style.bg(theme.hover))
    .when(popupAnchorId() === addId, (button) => button.bg(theme.hover));
  const addLine = page.pageLine(theme, ADD_LABEL_LINE_ID)
    .on_window_mouse_move(page.noteBounds(ADD_LABEL_LINE_ID))
    .text_color(theme.muted);
  return [page.heading(theme, Heading.LABELS),
    nodes.length ? h_flex()
      .flex_wrap()
      .gap(Space.S)
      .items_center()
      .children([...nodes.map((label) => drawLabelChip(page, theme, issue, label)), plus])
    : page.panel.control(page.panel.hints.on(addLine, PAGE_KEYS.LABELS.tooltip, tooltip), chooseLabels)
      .child(svg(icon(Icon.LABEL))
        .size(ICON_PX)
        .flex_none())
      .child(PageText.ADD_LABEL)];
}

/**
 * @param {import("./issue-page.js").IssuePage} page
 * @param {Theme} theme
 * @param {Issue} issue
 * @param {IssueLabel} label
 */
function drawLabelChip(page, theme, issue, label) {
  const id = `${IdPrefix.LABEL}${label.id}`;
  const chip = h_flex()
    .id(id)
    .h(LABEL_CHIP_HEIGHT_PX)
    .flex_none()
    .px(9)
    .gap(Space.S)
    .items_center()
    .rounded_full()
    .border_1()
    .border_color(theme.border)
    .text_size(Text.BODY)
    .cursor_pointer()
    .hover((style) => style.bg(theme.hover))
    .when(popupAnchorId() === id, (element) => element.bg(theme.hover));
  return page.panel.control(chip, (context) => page.panel.openers.chooseLabel(issue, label, context, id))
    .child(div()
      .size(9)
      .flex_none()
      .rounded(Radius.CHIP)
      .bg(label.color))
    .child(label.name)
    .when(Boolean(label.parent), (element) => element.child(svg(icon(Icon.CARET_DOWN))
      .size(10)
      .flex_none()
      .text_color(theme.muted)));
}
