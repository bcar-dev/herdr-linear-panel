import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { icon } from "../config.js";
import { Icon } from "../icon-names.js";
import { cycleMark, statusMark } from "../marks.js";
import { CycleTense, TENSE_LABELS, cycleName, dateRange, progressIcon, tense, weekdaysLeft } from "../lib/cycles.js";
import { timeInStatuses, timeLabel } from "../lib/history.js";
import { fitWidth, textWidth } from "../lib/placement.js";
import { ICON_PX, Palette, Space } from "../style.js";

/**
 * The parts of the panel that the status tooltip and the cycle tooltip read.
 * @typedef {Pick<Panel, "store">} TooltipPanel
 */

const TIME_IN_STATUS_TITLE = "Time in status";
const CYCLE_CARD_HEIGHT_PX = 76;
const CYCLE_CARD_MAX_WIDTH_PX = 320;
const CYCLE_CARD_PADDING_PX = 12;
const CYCLE_CARD_ROW_HEIGHT_PX = 22;
const CYCLE_FACT_GAP_PX = Space.XL;
const CYCLE_FIGURE_GAP_PX = Space.XS;
const CYCLE_TITLE_INDENT_PX = 22;
const DESCRIPTION_LINE_HEIGHT_PX = 20;
const PERCENT = 100;
const STATUS_TIP_HEIGHT_PX = 36;
/** The width a status row uses besides the name: the icon, the time and the gaps between them. */
const STATUS_TIP_LABEL_REST_PX = 64;
const STATUS_TIP_MAX_WIDTH_PX = 260;
const STATUS_TIP_MIN_WIDTH_PX = 170;
const STATUS_TIP_ROW_HEIGHT_PX = 24;

/** The word between the done percentage and the scope. It is muted, so the two figures stand out. */
const WORD_BEFORE_SCOPE = "of";

/** The word after the number of weekdays left in a cycle is singular for one day and plural for any other number. */
const WeekdayWord = Object.freeze({ ONE: "weekday", MANY: "weekdays" });
/** An upcoming cycle shows this in place of its planned points until the tracker's response arrives. */
const PENDING_FIGURE = "…";
const PERCENT_SIGN = "%";
const LINE_BREAK = "\n";

/**
 * Returns the tooltip of the time an issue spent in each status, as an element and its size. The panel uses the size
 * to place the tooltip. Returns null until the tracker's response arrives.
 * @param {TooltipPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @return {TooltipBody | null}
 */
export function timeInStatus(panel, issue, theme) {
  const spans = panel.store.historyByIssueId.get(issue.id);
  const states = panel.store.teams.get(issue.team.id)?.states;
  if (!spans) return null;
  const times = timeInStatuses(spans, Date.now());
  const width = fitWidth(times.map(({ state }) => state.name), STATUS_TIP_LABEL_REST_PX, STATUS_TIP_MIN_WIDTH_PX,
    STATUS_TIP_MAX_WIDTH_PX);
  const card = v_flex()
    .w(width)
    .pt(7)
    .pb(5)
    .child(div()
      .h(STATUS_TIP_ROW_HEIGHT_PX)
      .flex_none()
      .flex()
      .items_center()
      .child(TIME_IN_STATUS_TITLE))
    .children(times.map(({ state, ms, current }) => h_flex()
      .h(STATUS_TIP_ROW_HEIGHT_PX)
      .flex_none()
      .gap(Space.M)
      .items_center()
      .text_color(current ? theme.foreground : theme.muted)
      .child(statusMark(state, states))
      .child(div()
        .flex_1()
        .min_w(0)
        .truncate()
        .child(state.name))
      .child(div()
        .flex_none()
        .child(timeLabel(ms)))));
  return { element: card, width, height: STATUS_TIP_HEIGHT_PX + STATUS_TIP_ROW_HEIGHT_PX * times.length };
}

/**
 * Returns the cycle's tense and a time fact. A current cycle's time fact is the number of weekdays it has left, and
 * any other cycle's time fact is its date range.
 * @param {IssueCycle} cycle
 * @param {CycleTense} cycleTense
 * @param {number} now
 */
function cycleFacts(cycle, cycleTense, now) {
  const daysLeft = weekdaysLeft(cycle, now);
  const timeFact = cycleTense === CycleTense.CURRENT
    ? `${daysLeft} ${daysLeft === 1 ? WeekdayWord.ONE : WeekdayWord.MANY} left` : dateRange(cycle);
  return [TENSE_LABELS[cycleTense] ?? "", timeFact].filter(Boolean);
}

/**
 * Returns the cycle's figures. An upcoming cycle has nothing done yet, so its figure is the points planned in it,
 * shown once the tracker's response arrives. Any other cycle's figures are the done percentage and the scope.
 * @param {TooltipPanel} panel
 * @param {IssueCycle} cycle
 * @param {boolean} isUpcoming
 */
function cycleFigures(panel, cycle, isUpcoming) {
  return isUpcoming ? [String(panel.store.plannedPointsByCycleId.get(cycle.id) ?? PENDING_FIGURE)]
    : [`${Math.round(cycle.progress * PERCENT)}${PERCENT_SIGN}`, WORD_BEFORE_SCOPE,
      String(cycle.scopeHistory.at(-1) ?? 0)];
}

/**
 * Draws the card's last row: the progress icon, the figures and the facts.
 * @param {Theme} theme
 * @param {IssueCycle} cycle
 * @param {boolean} isUpcoming
 * @param {string[]} figures
 * @param {string[]} facts
 */
function cycleFiguresRow(theme, cycle, isUpcoming, figures, facts) {
  return h_flex()
    .h(CYCLE_CARD_ROW_HEIGHT_PX)
    .flex_none()
    .gap(Space.XL)
    .items_center()
    .child(h_flex()
      .flex_none()
      .gap(Space.XS)
      .items_center()
      .child(svg(icon(isUpcoming ? Icon.ESTIMATE : progressIcon(cycle.progress)))
        .size(ICON_PX)
        .flex_none()
        .text_color(isUpcoming ? theme.muted : Palette.CYCLE_BLUE))
      .children(figures.map((figure) => div()
        .flex_none()
        .when(figure === WORD_BEFORE_SCOPE,
          (element) => element.text_color(theme.muted))
        .child(figure))))
    .children(facts.map((fact) => div()
      .flex_none()
      .child(fact)));
}

/**
 * Returns the tooltip of an issue's cycle. The card shows the first line of the cycle's description, because that
 * line is where a team writes its capacity.
 * @param {TooltipPanel} panel
 * @param {Issue} issue
 * @param {IssueCycle} cycle
 * @param {Theme} theme
 * @return {TooltipBody}
 */
export function cycleCard(panel, issue, cycle, theme) {
  const now = Date.now();
  const cycleTense = tense(cycle, panel.store.teams.get(issue.team.id)?.cycles ?? [], now);
  const facts = cycleFacts(cycle, cycleTense, now);
  const isUpcoming = Date.parse(cycle.startsAt) > now;
  const figures = cycleFigures(panel, cycle, isUpcoming);
  const name = cycleName(cycle);
  const descriptionLine = cycle.description?.split(LINE_BREAK)[0]?.trim() ?? "";
  const lastRowWidth = ICON_PX + figures.reduce((sum, figure) => sum + CYCLE_FIGURE_GAP_PX + textWidth(figure), 0)
    + facts.reduce((sum, fact) => sum + CYCLE_FACT_GAP_PX + textWidth(fact), 0);
  const width = Math.ceil(Math.min(CYCLE_CARD_MAX_WIDTH_PX, CYCLE_CARD_PADDING_PX
    + Math.max(CYCLE_TITLE_INDENT_PX + textWidth(name), textWidth(descriptionLine), lastRowWidth)));
  const card = v_flex()
    .w(width)
    .px(6)
    .pt(9)
    .pb(8)
    .child(h_flex()
      .h(CYCLE_CARD_ROW_HEIGHT_PX)
      .flex_none()
      .gap(Space.M)
      .items_center()
      .child(cycleMark(cycleTense, ICON_PX, theme.muted))
      .child(div()
        .flex_1()
        .min_w(0)
        .truncate()
        .child(name)))
    .children(descriptionLine ? [div()
      .h(DESCRIPTION_LINE_HEIGHT_PX)
      .flex_none()
      .truncate()
      .text_color(theme.muted)
      .child(descriptionLine)] : [])
    .child(div()
      .h(1)
      .my(7)
      .flex_none()
      .bg(theme.border))
    .child(cycleFiguresRow(theme, cycle, isUpcoming, figures, facts));
  return { element: card, width, height: CYCLE_CARD_HEIGHT_PX + (descriptionLine ? DESCRIPTION_LINE_HEIGHT_PX : 0) };
}
