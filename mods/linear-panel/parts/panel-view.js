import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import * as api from "../api.js";
import * as channel from "../channel.js";
import { ViewKey } from "../enums.js";
import { MouseButton } from "../herdr-names.js";
import { zoom } from "../focus.js";
import { textWidth } from "../lib/placement.js";
import { estimateLabel } from "../lib/teams.js";
import { carriedIssue } from "./carried-issue.js";
import { section } from "./issue-list.js";
import { Palette, Radius, Text } from "../style.js";
import { ElementId, PanelText } from "./panel-text.js";
import { header } from "./panel-header.js";
import { island } from "./island.js";
import { failureNote, note } from "./panel-controls.js";
import { totalButton, toolbar } from "./toolbar.js";

/**
 * The parts of the panel that its drawing reads. The type check rejects any other part.
 * @typedef {import("./issue-list.js").ListPanel & Pick<Panel, "closeIssuePage" | "customViews" | "frame"
 *   | "iconButton" | "issuePage" | "key" | "keyboard" | "loader" | "pageHasKeyboard" | "pointer" | "refresh"
 *   | "requests" | "retaking" | "scroll" | "settings" | "settingsProblem" | "setup" | "show" | "showsCustomView"
 *   | "ticked" | "view" | "views">} DrawnPanel
 */

const COLUMN_CHARACTER_WIDTH_PX = 7;
const DEFAULT_PANEL_WIDTH_PX = 368;

/**
 * Returns the width of the longest text, in pixels before zoom.
 * @param {string[]} texts
 */
function widest(texts) {
  return textWidth(
    texts.reduce((longest, text) => (text.length > longest.length ? text : longest), ""), COLUMN_CHARACTER_WIDTH_PX);
}

/**
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 * @param {import("./issue-page.js").IssuePage} page
 */
function pageOf(panel, theme, page) {
  const width = panel.frame ? panel.frame.width / zoom() : DEFAULT_PANEL_WIDTH_PX;
  return page.render(theme, width, (context) => panel.closeIssuePage(context));
}

/**
 * Returns why the open view's issues could not load, or undefined.
 * @param {DrawnPanel} panel
 */
function loadProblem(panel) {
  return panel.loader.loadError ?? panel.store.viewErrors[panel.view];
}

/**
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 * @param {StatusGroup[]} sections
 */
function list(panel, theme, sections) {
  const { store } = panel;
  const issues = store.issuesIn(panel.view);
  const look = {
    theme,
    identifierWidth: widest(issues.map((issue) => issue.identifier)),
    estimateWidth: widest(issues.map((issue) => estimateLabel(store.teams.get(issue.team.id), issue.estimate) ?? "")),
    popupIssueId: channel.popupIssueId(),
    showsAssignee: panel.showsCustomView(),
  };
  const emptyText = panel.loader.loading ? PanelText.LOADING
    : panel.showsCustomView() ? PanelText.NO_VIEW_ISSUES
    : panel.view === ViewKey.CYCLE ? PanelText.NO_CYCLE_ISSUES : PanelText.NO_ASSIGNED_ISSUES;
  return v_flex()
    .id(ElementId.LIST)
    .flex_1()
    .min_h(0)
    .overflow_y_scrollbar()
    .track_scroll(panel.scroll)
    .px(6)
    .pb(6)
    .children(sections.map((group) => section(panel, group, look)))
    .when(!issues.length && !loadProblem(panel), (element) =>
      element.child(div()
        .p(8)
        .text_size(Text.SMALL)
        .text_color(theme.dim)
        .child(emptyText)))
    .when(Boolean(store.hasMoreByView[panel.view]), (element) => element.child(div()
      .p(8)
      .text_size(Text.CAPTION)
      .text_color(theme.dim)
      .child(`Showing the first ${api.ISSUES_PER_VIEW} issues`)));
}

/**
 * Passes each key press to the panel and passes the held keys to the tooltips.
 * @param {DrawnPanel} panel
 * @param {NativeElement} element
 */
function withKeys(panel, element) {
  return element
    .on_key_down((event, context) => {
      panel.hints.noteKeys(event.modifiers, event.key, context);
      panel.key(event, context);
    })
    .on_key_up((event, context) => panel.hints.noteKeys(event.modifiers, null, context))
    .on_modifiers_changed((event, context) => panel.hints.noteKeys(event.modifiers, null, context));
}

/**
 * Adds the panel's pointer handlers. A release, or a press outside the panel, ends a drag. A press gives the panel
 * the keyboard. A move records the pointer's position and moves the carried issue.
 * @param {DrawnPanel} panel
 * @param {NativeElement} element
 */
function withPointer(panel, element) {
  /**
   * @param {MouseButtonEvent} _event
   * @param {Context} context
   */
  const endDrag = (_event, context) => { if (panel.drag.cancel()) context.notify(); };
  return element
    .on_mouse_up(MouseButton.LEFT, endDrag)
    .on_mouse_down_out(endDrag)
    .on_mouse_down_out((_event, context) => {
      if (!panel.issuePage?.commentHasKeyboard) return;
      panel.issuePage.commentHasKeyboard = false;
      context.notify();
    })
    .on_mouse_down(MouseButton.LEFT, () => { panel.handle.focus(); panel.drag.settle(); })
    .on_mouse_down(MouseButton.RIGHT, () => panel.handle.focus())
    .on_hover((hovered, context) => panel.keyboard.hover(hovered, context))
    .on_mouse_move((event, context) => {
      panel.frame = event.bounds;
      panel.pointer = event.position;
      panel.hints.pointerMoved(event.modifiers, context);
      if (panel.drag.follow(event.position, event.local_position)) context.notify();
    });
}

/**
 * Returns the list's view: the toolbar, the total, the error lines, the list and the strip of ticked issues.
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 * @param {StatusGroup[]} sections
 * @return {NativeElement[]}
 */
function listView(panel, theme, sections) {
  const problem = loadProblem(panel);
  return [
    toolbar(panel, theme),
    h_flex()
      .flex_none()
      .px(11)
      .items_center()
      .child(totalButton(panel, theme, panel.store.issuesIn(panel.view))),
    ...(panel.settingsProblem ? [note(panel.settingsProblem, theme.danger)] : []),
    ...(problem ? [note(problem, theme.danger)] : []),
    ...failureNote(panel, theme, ElementId.FAILED),
    list(panel, theme, sections),
    island(panel, theme),
  ];
}

/**
 * Draws the panel: the bar of views and buttons, the total, the list, the strip of ticked issues, the issue page over
 * them and the tooltips. reload-look.js draws the reload button's look while the panel works. The panel holds what
 * is shown and handles every press and key. This file only draws.
 * @param {DrawnPanel} panel
 * @param {Theme} theme
 * @param {StatusGroup[]} sections
 */
export function drawPanel(panel, theme, sections) {
  /**
   * A page that has slid in covers the list, so the panel does not draw the list. A list drawn under the page would
   * still respond to the pointer.
   */
  const covered = Boolean(panel.issuePage?.settled);
  /**
   * A bare panel's right corners are the layout sheet's corners. The panel rounds them with the sheet's radius, so the
   * accent edge of focus stays whole there instead of being cut by the corner.
   */
  const bare = panel.settings.bare === true;
  /**
   * A popup opened from the panel has the keyboard for a moment. The panel keeps its focused look during that moment
   * and while it takes the keyboard back.
   */
  const framed = withKeys(panel, v_flex()
    .id(ElementId.PANEL)
    .relative()
    .track_focus(panel.handle)
    .focus((style) => style.border_color(theme.accent)))
    .size_full()
    .min_h(0)
    .when(!bare, (element) => element
      .rounded(Radius.BOX)
      .bg(theme.background))
    .when(bare, (element) => element.rounded_r(Radius.SHEET))
    .overflow_hidden()
    .border_1()
    .border_color(bare ? Palette.TRANSPARENT : theme.border)
    .text_color(theme.foreground)
    .text_size(Text.BODY)
    .when(channel.popups().length > 0 || panel.retaking || panel.pageHasKeyboard(),
      (element) => element.border_color(theme.accent));
  return withPointer(panel, framed)
    .when(panel.loader.needsKey, (element) => element.child(header(panel, theme)))
    .when(panel.loader.needsKey, (element) => element.child(panel.setup.render(theme)))
    .when(!panel.loader.needsKey && !covered, (element) => element.children(listView(panel, theme, sections)))
    .children(panel.issuePage ? [pageOf(panel, theme, panel.issuePage)] : [])
    .children(panel.hints.shownTooltip() && panel.frame ? [panel.hints.draw(theme, panel.frame)] : [])
    .when(panel.drag.isCarrying(), (element) => element.child(carriedIssue(panel, theme)));
}
