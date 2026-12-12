import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { Priority, herdrIcon, icon, priorityEntry } from "../config.js";
import { Property } from "../enums.js";
import { ElementRole, MouseButton } from "../herdr-names.js";
import { HerdrIcon, Icon } from "../icon-names.js";
import { drawnColor, openCycle, openLink } from "../tracker.js";
import { cycleMark, mergeMark, priorityColor } from "../marks.js";
import { isFinished } from "../lib/listing.js";
import { chipLabel, merges, tint as tinted } from "../lib/merges.js";
import { brighten, withAlpha } from "../lib/color.js";
import { cycleName, tense } from "../lib/cycles.js";
import { LIST_KEYS, propertyTooltip } from "../lib/keys.js";
import { mergeCard } from "./merge-card.js";
import { estimateLabel, estimateText, statusIcon } from "../lib/teams.js";
import { Height, ICON_PX, Radius, Space, Text } from "../style.js";
import { timeInStatus, cycleCard } from "./list-tooltips.js";
import { CARRIED_OPACITY } from "./carried-issue.js";

/** @typedef {import("./issue-list.js").ListPanel} ListPanel */

const RowText = Object.freeze({ OPEN_MERGE: "Open the merge request", SELECT_ISSUE: "Select issue" });
const ROW_MARK_PX = 13;
/**
 * The status button's size, the smallest target size that the Web Content Accessibility Guidelines 2.2 ask for. A
 * negative margin could take back the extra width, but Herdr then lays out a group sized by its content as if the group
 * were empty, and the title overlaps the identifier.
 */
const STATUS_BUTTON_PX = 24;
const STATUS_HOVER_BRIGHTNESS = 0.32;
const TICKED_ALPHA = 0.2;
const TICKED_HOVER_ALPHA = 0.3;

/** The id of a row's control or a group's control is a prefix followed by the issue's id or the status's id. */
export const IdPrefix = Object.freeze({
  CYCLE: "cycle-",
  ESTIMATE: "estimate-",
  FOLD: "fold-",
  MERGES: "merges-",
  PRIORITY: "priority-",
  ROW: "issue-",
  STATUS: "status-",
  TICK: "tick-",
  TOTAL: "total-",
});

/**
 * Colors a small mark and brightens it under the pointer. A hover style recolors text but not an icon, because an
 * icon's color is set when the element is built. The panel therefore records the mark under the pointer in
 * `hoveredControl` and draws the mark again.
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
 * Returns a property's tooltip and the name that a screen reader reads for its mark. The name is the action followed
 * by the issue's current value.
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
 * Draws a row's checkbox. The checkbox shows only once ticked or on the highlighted row, which is the row under the
 * pointer or the row reached with the arrow keys. The row always keeps the checkbox's space, so the row never shifts.
 * The box's right margin of 2 pixels, added to the row's gap, puts the box and the priority mark 24 pixels apart,
 * center to center. The Web Content Accessibility Guidelines 2.2 accept targets smaller than 24 pixels when no other
 * target is that close.
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @param {boolean} popupOpen
 */
function tickBox(panel, issue, theme, popupOpen) {
  const ticked = panel.selection.has(issue.id);
  const shows = ticked || (!popupOpen && panel.highlightedId === issue.id);
  const box = div()
    .id(`${IdPrefix.TICK}${issue.id}`)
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
  RowText.SELECT_ISSUE, { caps: LIST_KEYS.TICK.caps, id: `${IdPrefix.TICK}${issue.id}`,
    name: `Select ${issue.identifier}` });
  return panel.control(hinted, (context, event) => panel.tick(issue, event.modifiers.shift, context),
    ElementRole.CHECK_BOX)
    .checked(ticked)
    .mr(Space.XXS)
    .when(ticked, (element) => element.child(svg(herdrIcon(HerdrIcon.CHECK))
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
  `${IdPrefix.PRIORITY}${issue.id}`, color, urgent ? color : theme.foreground,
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
  `${IdPrefix.STATUS}${issue.id}`, stateColor, brighten(stateColor, STATUS_HOVER_BRIGHTNESS), {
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
 * Returns the chip of the issue's estimate, or nothing when the issue has no estimate. The chip is built either way,
 * because `brightenOnHover` registers the chip's tooltip while it builds the chip.
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @param {boolean} popupOpen
 * @param {Team | undefined} team
 * @param {number} estimateWidth
 * @return {NativeElement[]}
 */
function estimateChipOf(panel, issue, theme, popupOpen, team, estimateWidth) {
  const estimate = estimateLabel(team, issue.estimate);
  const estimateChip = brightenOnHover(panel, h_flex()
    .h(20)
    .pr(4)
    .gap(Space.XS)
    .flex_none()
    .items_center()
    .rounded(Radius.CHIP)
    .text_size(Text.CAPTION),
  `${IdPrefix.ESTIMATE}${issue.id}`, theme.muted, theme.foreground,
  { popupOpen, tooltip: valued(Property.ESTIMATE, estimateText(team, issue.estimate ?? null)) });
  return estimate === null ? [] : [panel.control(estimateChip, () => panel.openers.pick(issue, Property.ESTIMATE))
    .child(div()
      .w(ROW_MARK_PX)
      .flex_none()
      .flex()
      .justify_center()
      .child(svg(icon(Icon.ESTIMATE))
        .size(ROW_MARK_PX)))
    .child(div()
      .w(estimateWidth)
      .flex_none()
      .text_center()
      .child(estimate))];
}

/**
 * Returns the chip of the issue's cycle, or nothing when the issue is in no cycle.
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @param {boolean} popupOpen
 * @param {Team | undefined} team
 * @return {NativeElement[]}
 */
function cycleChipOf(panel, issue, theme, popupOpen, team) {
  const { cycle } = issue;
  if (!cycle) return [];
  const cycleChip = chip(panel, theme, `${IdPrefix.CYCLE}${issue.id}`, {
    popupOpen,
    tooltip: {
      label: "",
      caps: [],
      body: (theme) => cycleCard(panel, issue, cycle, theme),
      name: `Open ${cycleName(cycle)}`,
    },
    entered: (context) => { if (Date.parse(cycle.startsAt) > Date.now()) panel.loadPlannedPoints(cycle, context); },
  });
  return [panel.control(cycleChip, () => openCycle(issue, cycle))
    .on_mouse_down(MouseButton.RIGHT, (event, context) => {
      context.stop_propagation();
      panel.handle.focus();
      panel.openers.pick(issue, Property.CYCLE, event.bounds);
    })
    .child(cycleMark(tense(cycle, team?.cycles ?? [], Date.now()), ROW_MARK_PX))
    .child(String(cycle.number))];
}

/**
 * Returns the chip of the issue's merge requests, or nothing when the issue has none.
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {Theme} theme
 * @param {boolean} popupOpen
 * @return {NativeElement[]}
 */
function mergesChipOf(panel, issue, theme, popupOpen) {
  const linked = merges(issue);
  if (!linked.length) return [];
  const mergesChip = chip(panel, theme, `${IdPrefix.MERGES}${issue.id}`, {
    popupOpen,
    tooltip: {
      label: "",
      caps: [],
      body: (theme) => mergeCard(panel, issue, theme),
      name: linked.length === 1 ? RowText.OPEN_MERGE : `Open the ${linked.length} merge requests`,
    },
    entered: (context) => panel.loadMergeDetails(issue, context),
  });
  return [panel.control(mergesChip, () => {
    for (const merge of linked) {
      openLink(merge.url);
    }
  })
    .on_mouse_down(MouseButton.RIGHT, (_event, context) => context.stop_propagation())
    .child(mergeMark(tinted(linked), ROW_MARK_PX))
    .child(chipLabel(linked))];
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
  const estimateChip = estimateChipOf(panel, issue, theme, popupOpen, team, estimateWidth);
  const cycleChip = cycleChipOf(panel, issue, theme, popupOpen, team);
  return h_flex()
    .flex_none()
    .gap(Space.XS)
    .items_center()
    .children(mergesChipOf(panel, issue, theme, popupOpen))
    .children(cycleChip)
    .children(estimateChip);
}

/**
 * Draws an issue's row. The row has no hover style, because the arrow keys also move the highlight in `highlightedId`
 * and only one row is highlighted at a time.
 * @param {ListPanel} panel
 * @param {Issue} issue
 * @param {StatusGroup} group
 * @param {Look} look
 * @param {{ above: boolean, below: boolean }} joined
 */
export function row(panel, issue, group, { theme, identifierWidth, estimateWidth, popupIssueId }, joined) {
  const { selection, drag } = panel;
  const team = panel.store.teams.get(issue.team.id);
  const ticked = selection.has(issue.id);
  const popupOpen = popupIssueId !== null;
  const { pressed } = drag;
  const isCarried = drag.isCarrying() && pressed !== null
    && (pressed === issue.id || (ticked && selection.has(pressed)));
  return h_flex()
    .id(`${IdPrefix.ROW}${issue.id}`)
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
    .when(!popupOpen && panel.highlightedId === issue.id,
      (element) => element.bg(ticked ? withAlpha(theme.accent, TICKED_HOVER_ALPHA) : theme.hover))
    .when(isCarried, (element) => element.opacity(CARRIED_OPACITY))
    .on_hover((hovered, context) => panel.hover(issue, hovered, context))
    .on_mouse_down(MouseButton.LEFT, (event) => drag.press(issue.id, event.position))
    .on_mouse_move((_event, context) => {
      panel.hover(issue, true, context);
      panel.aim(group, context);
    })
    .on_mouse_up(MouseButton.LEFT, (event, context) => panel.release(issue, group, context, event))
    .on_mouse_down(MouseButton.RIGHT, (event, context) => {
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
