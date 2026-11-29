// The panel's list: a group per status with its heading and rows, and the issue a drag carries.
// Drawing only. What the list shows is read from the panel; every press, release and click is handed back to it
import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { Priority, herdrIcon, icon, priorityEntry } from "../config.js";
import { Property, StateType, Totals } from "../enums.js";
import { drawnColor, openCycle, openLink } from "../tracker.js";
import { cycleMark, mergeMark, priorityColor, priorityMark, statusMark, zoom } from "../ui.js";
import { completedNote, isFinished, points } from "../lib/listing.js";
import { chipLabel, merges, tint as tinted } from "../lib/merges.js";
import { brighten, withAlpha } from "../lib/color.js";
import { CycleTense, TENSE_LABELS, cycleName, dateRange, progressIcon, tense, weekdaysLeft } from "../lib/cycles.js";
import { timeInStatuses, timeLabel } from "../lib/history.js";
import { propertyTooltip } from "../lib/keys.js";
import { fitWidth, textWidth } from "../lib/placement.js";
import { mergeCard } from "./merge-card.js";
import { estimateLabel, estimateText, statusIcon } from "../lib/teams.js";
import { Height, ICON_PX, Palette, Radius, Space, Text } from "../style.js";

/**
 * The parts of the panel a status's or cycle's tooltip reads
 * @typedef {Pick<Panel, "store">} TooltipPanel
 */

/**
 * The parts of the panel the list uses; the type check rejects any other
 * @typedef {Pick<Panel, "aim" | "control" | "display" | "drag" | "drop" | "fold" | "folded" | "handle"
 *   | "highlightedId" | "hints" | "hover" | "hoverControl" | "hoveredControl" | "loadMergeDetails"
 *   | "loadPlannedPoints" | "loadStatusHistory" | "openers" | "release" | "selection" | "store" | "switchTotals"
 *   | "tick" | "totals">} ListPanel
 */

const CARRIED_OPACITY = 0.5;
const CYCLE_CARD_HEIGHT_PX = 76;
const CYCLE_CARD_MAX_WIDTH_PX = 320;
const CYCLE_CARD_PADDING_PX = 12;
const CYCLE_CARD_ROW_HEIGHT_PX = 22;
const CYCLE_FACT_GAP_PX = Space.XL;
const CYCLE_FIGURE_GAP_PX = Space.XS;
const CYCLE_TITLE_INDENT_PX = 22;
const DESCRIPTION_LINE_HEIGHT_PX = 20;
const FOLD_BUTTON_HEIGHT_PX = 18;
const FOLD_BUTTON_WIDTH_PX = 15;
const GHOST_MAX_WIDTH_PX = 320;
const GHOST_OFFSET_X_PX = 14;
const GHOST_OFFSET_Y_PX = 10;
const PERCENT = 100;
const ROW_MARK_PX = 13;
/**
 * The smallest target size WCAG 2.2 asks for. A negative margin would win back the width, but in a group sized by its
 * content Herdr then lays the group out as if it were empty, and the title draws over the identifier
 */
const STATUS_BUTTON_PX = 24;
const STATUS_HOVER_BRIGHTNESS = 0.32;
const STATUS_TIP_HEIGHT_PX = 36;
/** Beside a status's name: its icon, the time and the gaps between them */
const STATUS_TIP_LABEL_REST_PX = 64;
const STATUS_TIP_MAX_WIDTH_PX = 260;
const STATUS_TIP_MIN_WIDTH_PX = 170;
const STATUS_TIP_ROW_HEIGHT_PX = 24;
const TICKED_ALPHA = 0.2;
const TICKED_HOVER_ALPHA = 0.3;
/** Muted between the done percentage and the scope, which stand out */
const WORD_BEFORE_SCOPE = "of";

/**
 * Colors a small mark and brightens it under the pointer. A hover style recolors text but not an icon, whose color is
 * set when the element is built, so the panel notes the mark under the pointer (`hoveredControl`) and draws again
 * @param {ListPanel} panel
 * @param {NativeElement} mark
 * @param {string} id
 * @param {Color} color
 * @param {Color} hoveredColor
 * @param {{
 *   popupOpen?: boolean, tooltip?: { label: string, caps: string[], body?: Tooltip["body"], name?: string },
 *   entered?: (context: Context) => void,
 * }} options
 */
export function brightenOnHover(panel, mark, id, color, hoveredColor, { popupOpen = false, tooltip, entered } = {}) {
  const colored = mark.id(id).text_color(panel.hoveredControl === id && !popupOpen ? hoveredColor : color);
  /** @type {(hovered: boolean, context: Context) => void} */
  const hover = (hovered, context) => {
    panel.hoverControl(id, hovered, context);
    if (hovered) entered?.(context);
  };
  return tooltip ? panel.hints.on(colored, tooltip.label,
    { caps: tooltip.caps, body: tooltip.body, id, hover, name: tooltip.name })
    : colored.on_hover(hover);
}

/**
 * Returns a property's tooltip, and the name a screen reader gives its mark: the action, then the issue's current value
 * @param {Property} property
 * @param {string} value
 */
function valued(property, value) {
  const tooltip = propertyTooltip(property);
  return { ...tooltip, name: `${tooltip.label}, ${value}` };
}

/**
 * @param {ListPanel} panel
 * @param {Theme} theme
 * @param {string} id
 * @param {Parameters<typeof brightenOnHover>[5]} options
 */
function chip(panel, theme, id, options) {
  return brightenOnHover(panel,
    h_flex()
      .h(20)
      .px(6)
      .gap(Space.XS)
      .flex_none()
      .items_center()
      .rounded(Radius.BOX)
      .border_1()
      .border_color(theme.border)
      .text_size(Text.CAPTION),
    id, theme.muted, theme.foreground, options);
}

/**
 * Returns the element and its size, which places the tooltip, or null until the tracker answers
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
      .child("Time in status"))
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
 * The first line of a cycle's description is where a team writes its capacity
 * @param {TooltipPanel} panel
 * @param {Issue} issue
 * @param {IssueCycle} cycle
 * @param {Theme} theme
 * @return {TooltipBody}
 */
export function cycleCard(panel, issue, cycle, theme) {
  const now = Date.now();
  const cycleTense = tense(cycle, panel.store.teams.get(issue.team.id)?.cycles ?? [], now);
  const daysLeft = weekdaysLeft(cycle, now);
  const timeFact = cycleTense === CycleTense.CURRENT
    ? `${daysLeft} ${daysLeft === 1 ? "weekday" : "weekdays"} left` : dateRange(cycle);
  const facts = [TENSE_LABELS[cycleTense] ?? "", timeFact].filter(Boolean);
  // An upcoming cycle has nothing done yet: it shows the points planned in it, once the tracker answers
  const isUpcoming = Date.parse(cycle.startsAt) > now;
  const figures = isUpcoming ? [String(panel.store.plannedPointsByCycleId.get(cycle.id) ?? "…")]
    : [`${Math.round(cycle.progress * PERCENT)}%`, WORD_BEFORE_SCOPE, String(cycle.scopeHistory.at(-1) ?? 0)];
  const name = cycleName(cycle);
  const descriptionLine = cycle.description?.split("\n")[0]?.trim() ?? "";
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
    .child(h_flex()
      .h(CYCLE_CARD_ROW_HEIGHT_PX)
      .flex_none()
      .gap(Space.XL)
      .items_center()
      .child(h_flex()
        .flex_none()
        .gap(Space.XS)
        .items_center()
        .child(svg(icon(isUpcoming ? "estimate" : progressIcon(cycle.progress)))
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
        .child(fact))));
  return { element: card, width, height: CYCLE_CARD_HEIGHT_PX + (descriptionLine ? DESCRIPTION_LINE_HEIGHT_PX : 0) };
}

/**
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
 * The figure is the group's estimate points (with the estimate icon) or its issue count. A click on any group's figure
 * switches every group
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
  `total-${group.state.id}`, theme.muted, theme.foreground);
  const arrow = brightenOnHover(panel, div()
    .w(FOLD_BUTTON_WIDTH_PX)
    .h(FOLD_BUTTON_HEIGHT_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded(Radius.MARK)
    .cursor_pointer(),
  `fold-${group.state.id}`, theme.dim, theme.foreground);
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
    .on_mouse_up("left", (_event, context) => panel.drop(group, context))
    .child(panel.control(arrow, (context) => panel.fold(group, context))
      .accessibility_label(`${panel.folded.has(group.state.name) ? "Show" : "Hide"} ${group.state.name}`)
      .child(svg(icon(panel.folded.has(group.state.name) ? "caret-right" : "caret-down"))
        .size(12)))
    .child(statusMark(group.state, panel.store.teams.get(group.issues[0]?.team.id ?? "")?.states))
    .child(div()
      .child(group.state.name))
    .child(panel.control(figure, (context) => panel.switchTotals(context))
      .when(!counting, (element) => element.child(svg(icon("estimate"))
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

/**
 * Draws a row's checkbox, which shows only on the highlighted row (under the pointer or reached with the arrow keys) or
 * once ticked. Its space is always kept, so the row never shifts
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @param {boolean} popupOpen
 */
function tickBox(panel, issue, theme, popupOpen) {
  const ticked = panel.selection.has(issue.id);
  const shows = ticked || (!popupOpen && panel.highlightedId === issue.id);
  const box = div()
    .id(`tick-${issue.id}`)
    .size(ICON_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded(Radius.MARK)
    .border_1()
    .border_color(ticked ? theme.accent : theme.input)
    .bg(ticked ? theme.accent : theme.background);
  const hinted = panel.hints.on((popupOpen ? box : box.hover((style) => style.border_color(theme.accent)))
    .when(!shows, (element) => element.invisible()),
  "Select issue", { caps: ["X"], id: `tick-${issue.id}`, name: `Select ${issue.identifier}` });
  // Adding 2 px to the row's gap puts the box and the priority mark 24 px apart, center to center. WCAG 2.2 accepts
  // targets smaller than 24 px when no other target is that close
  return panel.control(hinted, (context, event) => panel.tick(issue, event.modifiers.shift, context), "check_box")
    .checked(ticked)
    .mr(Space.XXS)
    .when(ticked, (element) => element.child(svg(herdrIcon("check"))
      .size(10)
      .text_color(theme.accent_foreground)));
}

/**
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @param {boolean} popupOpen
 */
function priorityControl(panel, issue, theme, popupOpen) {
  const finished = isFinished(issue);
  const urgent = issue.priority === Priority.URGENT && !finished;
  const color = priorityColor(theme, issue.priority, finished);
  const box = brightenOnHover(panel, div()
    .size(ICON_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center(),
  `priority-${issue.id}`, color, urgent ? color : theme.foreground,
  { popupOpen, tooltip: valued(Property.PRIORITY, priorityEntry(issue.priority).label) });
  return panel.control(box, () => panel.openers.pick(issue, Property.PRIORITY))
    .child(svg(icon(priorityEntry(issue.priority).icon))
      .size(ICON_PX));
}

/**
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @param {boolean} popupOpen
 * @param {Team | undefined} team
 */
function statusControl(panel, issue, theme, popupOpen, team) {
  const stateColor = drawnColor(issue.state.color);
  const box = brightenOnHover(panel, div()
    .size(STATUS_BUTTON_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center(),
  `status-${issue.id}`, stateColor, brighten(stateColor, STATUS_HOVER_BRIGHTNESS), {
    popupOpen,
    tooltip: {
      ...valued(Property.STATUS, issue.state.name),
      body: (theme) => timeInStatus(panel, issue, theme),
    },
    entered: (context) => panel.loadStatusHistory(issue, context),
  });
  return panel.control(box, () => panel.openers.pick(issue, Property.STATUS))
    .child(svg(icon(statusIcon(issue.state, team?.states)))
      .size(ICON_PX));
}

/**
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @param {boolean} popupOpen
 * @param {Team | undefined} team
 * @param {number} estimateWidth
 */
function chips(panel, issue, theme, popupOpen, team, estimateWidth) {
  const estimate = estimateLabel(team, issue.estimate);
  const { cycle } = issue;
  const linked = merges(issue);
  const estimateChip = brightenOnHover(panel, h_flex()
    .h(20)
    .pr(4)
    .gap(Space.XS)
    .flex_none()
    .items_center()
    .rounded(Radius.CHIP)
    .text_size(Text.CAPTION),
  `estimate-${issue.id}`, theme.muted, theme.foreground,
  { popupOpen, tooltip: valued(Property.ESTIMATE, estimateText(team, issue.estimate ?? null)) });
  const cycleChip = cycle && chip(panel, theme, `cycle-${issue.id}`, {
    popupOpen,
    tooltip: {
      label: "",
      caps: [],
      body: (theme) => cycleCard(panel, issue, cycle, theme),
      name: `Open ${cycleName(cycle)}`,
    },
    entered: (context) => { if (Date.parse(cycle.startsAt) > Date.now()) panel.loadPlannedPoints(cycle, context); },
  });
  const mergesChip = linked.length > 0 && chip(panel, theme, `merges-${issue.id}`, {
    popupOpen,
    tooltip: {
      label: "",
      caps: [],
      body: (theme) => mergeCard(panel, issue, theme),
      name: linked.length === 1 ? "Open the merge request" : `Open the ${linked.length} merge requests`,
    },
    entered: (context) => panel.loadMergeDetails(issue, context),
  });
  return h_flex()
    .flex_none()
    .gap(Space.XS)
    .items_center()
    .children(mergesChip ? [panel.control(mergesChip, () => {
      for (const merge of linked) {
        openLink(merge.url);
      } 
    })
      .on_mouse_down("right", (_event, context) => context.stop_propagation())
      .child(mergeMark(tinted(linked), ROW_MARK_PX))
      .child(chipLabel(linked))] : [])
    .children(cycleChip && cycle ? [panel.control(cycleChip, () => openCycle(issue, cycle))
      .on_mouse_down("right", (event, context) => {
        context.stop_propagation();
        panel.handle.focus();
        panel.openers.pick(issue, Property.CYCLE, event.bounds);
      })
      .child(cycleMark(tense(cycle, team?.cycles ?? [], Date.now()), ROW_MARK_PX))
      .child(String(cycle.number))] : [])
    .children(estimate === null ? [] : [panel.control(estimateChip, () => panel.openers.pick(issue, Property.ESTIMATE))
      .child(div()
        .w(ROW_MARK_PX)
        .flex_none()
        .flex()
        .justify_center()
        .child(svg(icon("estimate"))
          .size(ROW_MARK_PX)))
      .child(div()
        .w(estimateWidth)
        .flex_none()
        .text_center()
        .child(estimate))]);
}

/**
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {StatusGroup} group
 * @param {Look} look
 * @param {{ above: boolean, below: boolean }} joined
 */
function row(panel, issue, group, { theme, identifierWidth, estimateWidth, popupIssueId }, joined) {
  const { selection, drag } = panel;
  const team = panel.store.teams.get(issue.team.id);
  const ticked = selection.has(issue.id);
  const popupOpen = popupIssueId !== null;
  const { pressed } = drag;
  const isCarried = drag.isCarrying() && pressed !== null
    && (pressed === issue.id || (ticked && selection.has(pressed)));
  return h_flex()
    .id(`issue-${issue.id}`)
    .h(Height.ROW)
    .flex_none()
    .px(8)
    .gap(Space.M)
    .items_center()
    .cursor_pointer()
    .rounded_t(joined.above ? 0 : Radius.CONTROL)
    .rounded_b(joined.below ? 0 : Radius.CONTROL)
    .when(ticked, (element) => element.bg(withAlpha(theme.accent, TICKED_ALPHA)))
    .when(popupIssueId === issue.id && !ticked, (element) => element.bg(theme.hover))
    // The arrow keys move the highlight too (`highlightedId`) and only one row is highlighted, so the row has no hover
    // style
    .when(!popupOpen && panel.highlightedId === issue.id,
      (element) => element.bg(ticked ? withAlpha(theme.accent, TICKED_HOVER_ALPHA) : theme.hover))
    .when(isCarried, (element) => element.opacity(CARRIED_OPACITY))
    .on_hover((hovered, context) => panel.hover(issue, hovered, context))
    .on_mouse_down("left", (event) => drag.press(issue.id, event.position))
    .on_mouse_move((_event, context) => {
      panel.hover(issue, true, context);
      panel.aim(group, context);
    })
    .on_mouse_up("left", (event, context) => panel.release(issue, group, context, event))
    .on_mouse_down("right", (event, context) => {
      context.stop_propagation();
      panel.openers.openMenu(issue, event.position, event.bounds);
    })
    .child(tickBox(panel, issue, theme, popupOpen))
    .child(priorityControl(panel, issue, theme, popupOpen))
    .child(h_flex()
      .flex_none()
      .gap(Space.XXS)
      .items_center()
      .child(div()
        .w(identifierWidth)
        .flex_none()
        .text_size(Text.CAPTION)
        .text_color(theme.dim)
        .child(issue.identifier))
      .child(statusControl(panel, issue, theme, popupOpen, team)))
    .child(div()
      .flex_1()
      .min_w(0)
      .truncate()
      .child(issue.title))
    .child(chips(panel, issue, theme, popupOpen, team, estimateWidth));
}

/**
 * Draws the carried issue beside the pointer, so the group beneath still gets the release
 * @param {ListPanel} panel
 * @param {Theme} theme
 */
export function carriedIssue(panel, theme) {
  const { selection } = panel;
  const { pressed, ghost } = panel.drag;
  // Both are set while an issue is carried, which is when this is drawn
  if (pressed === null || ghost === null) return div();
  const issue = panel.store.issuesById()
    .get(pressed);
  if (!issue) return div();
  const others = selection.has(pressed) ? selection.count() - 1 : 0;
  // The pointer's place comes in window pixels
  const scale = zoom();
  return h_flex()
    .absolute()
    .left(ghost.x / scale + GHOST_OFFSET_X_PX)
    .top(ghost.y / scale + GHOST_OFFSET_Y_PX)
    .h(30)
    .max_w(GHOST_MAX_WIDTH_PX)
    .px(9)
    .gap(Space.M)
    .items_center()
    .rounded(Radius.CARD)
    .bg(theme.popover)
    .border_1()
    .border_color(theme.accent)
    .shadow_md()
    .text_size(Text.BODY)
    .child(priorityMark(theme, issue.priority, isFinished(issue)))
    .child(div()
      .flex_none()
      .text_size(Text.CAPTION)
      .text_color(theme.dim)
      .child(issue.identifier))
    .child(div()
      .min_w(0)
      .truncate()
      .child(issue.title))
    .when(others > 0, (element) => element.child(div()
      .flex_none()
      .px(5)
      .rounded(Radius.CARD)
      .bg(theme.accent)
      .text_size(Text.CAPTION)
      .text_color(theme.accent_foreground)
      .child(`+${others}`)));
}
