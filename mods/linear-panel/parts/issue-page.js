import { div } from "gpui-kit";
import { v_flex, InputState, ScrollHandle } from "gpui-base";
import { popupAnchorId } from "../channel.js";
import { PROPERTY_COLUMNS } from "../config.js";
import { RequestKind, Side } from "../enums.js";
import { ElementRole, Easing, FieldEvent, Motion, MouseButton } from "../herdr-names.js";
import { pillRow } from "../controls.js";
import { zoom } from "../focus.js";
import { mix } from "../lib/color.js";
import { merges } from "../lib/merges.js";
import { Comments, NEW_THREAD } from "./comments.js";
import { markdownView } from "./markdown-view.js";
import { Height, Radius, Text } from "../style.js";
import { ElementId, PageText } from "./page-names.js";
import { LINE_GAP_PX, LINE_PADDING_X_PX } from "./page-look.js";
import { drawHeader } from "./page-header.js";
import { drawProperties, drawDetails, drawLabels } from "./page-properties.js";
import { drawDiffs } from "./page-diffs.js";
import { drawComposerRow, drawThread } from "./page-thread.js";

/**
 * The parts of the panel that the issue page uses. The type check rejects any other part.
 * @typedef {Pick<Panel, "control" | "handle" | "hints" | "hoverControl" | "hoveredControl" | "iconButton"
 *   | "loadMergeDetails" | "loadPlannedPoints" | "loadStatusHistory" | "openers" | "requests" | "store">} PagePanel
 */

/** @typedef {import("gpui-base").TextareaState} Field */

/**
 * This character joins the parts of the layout key. `render` compares that key with the last one and forgets the
 * noted bounds when the layout changes.
 */
const LAYOUT_KEY_SEPARATOR = "|";
const EDGE_RAISED_MIX = 0.7;
const SCROLL_ID = "page-scroll";
const SURFACE_RAISED_MIX = 0.4;
export const SLIDE_MS = 220;

/**
 * The page of one issue. It slides in over the panel's list. The page holds its title field and draws its comments,
 * whose data and fields are in comments.js. The panel owns the page. The panel makes every change and opens a
 * property's choices and the label picker.
 */
export class IssuePage {
  /** When true, the page slides in over the list. When false, it slides out past the panel's right edge. */
  shown = false;
  /**
   * True once the slide in has ended. The panel then stops drawing the list behind the page, so no part of the list
   * responds to the pointer.
   */
  settled = false;
  /**
   * The number of the page's text fields that have the keyboard. While any of them has the keyboard, the panel does
   * not act on its own keys.
   */
  focusedFieldCount = 0;
  commentHasKeyboard = false;
  /** The width of the widest property line, in pixels before zoom. `drawProperties` in page-properties.js sets it. */
  widestLinePx = 0;
  diffsOpen = false;
  /** True when the page shows inline what the status, cycle and merge request tooltips show. The D key toggles it. */
  detailsOpen = false;
  columns = PROPERTY_COLUMNS;
  lastSavedTitle = "";
  /** @type {Map<string, { bounds: Bounds, scrolled: number }>} */ notedBounds = new Map();
  layoutKey = "";
  scroll = ScrollHandle.new();

  /**
   * @param {PagePanel} panel
   * @param {Issue} issue
   * @param {Context} context
   */
  constructor(panel, issue, context) {
    this.panel = panel;
    this.issue = issue;
    this.title = InputState.new({ value: issue.title, placeholder: PageText.TITLE });
    this.trackFocus(this.title, (context) => this.saveTitle(context));
    this.title.on(FieldEvent.SUBMIT, (_event, context) => { this.saveTitle(context); this.title.blur(); });
    this.comments = new Comments(panel, issue, (field, onBlur) => this.trackFocus(field, onBlur));
    this.comments.load(context);
  }

  /**
   * Counts the field in `focusedFieldCount` while the field has the keyboard.
   * @param {{ on: InputState["on"] }} field
   * @param {(context: Context) => void} [onBlur]
   */
  trackFocus(field, onBlur = () => {}) {
    let hasFocus = false;
    field.on(FieldEvent.FOCUS, (_event, context) => {
      if (!hasFocus) this.focusedFieldCount++;
      hasFocus = true;
      this.commentHasKeyboard = false;
      context.notify();
    });
    field.on(FieldEvent.BLUR, (_event, context) => {
      if (hasFocus) this.focusedFieldCount = Math.max(0, this.focusedFieldCount - 1);
      hasFocus = false;
      onBlur(context);
      context.notify();
    });
  }

  /**
   * Returns the issue as of the last load. Until a load includes the issue, returns the issue the page opened with.
   */
  current() {
    return this.panel.store.issuesById()
      .get(this.issue.id) ?? this.issue;
  }

  /** @param {Context} context */
  saveTitle(context) {
    const issue = this.current();
    const title = this.title.value()
      .trim();
    if (!title) { this.title.set_value(issue.title); return; }
    if (title === issue.title || title === this.lastSavedTitle) return;
    this.lastSavedTitle = title;
    this.panel.requests.perform({ kind: RequestKind.UPDATE, ids: [issue.id], input: { title } }, context,
      () => { this.lastSavedTitle = ""; });
  }

  /**
   * Shows or hides the details: the time in each status, the cycle's capacity and the merge requests' changes.
   * Without the details, only tooltips show these facts. Showing the details requests what is not loaded yet from
   * the tracker.
   * @param {Context} context
   */
  toggleDetails(context) {
    this.detailsOpen = !this.detailsOpen;
    const issue = this.current();
    const { cycle } = issue;
    if (this.detailsOpen) {
      this.panel.loadStatusHistory(issue, context);
      if (merges(issue).length) this.panel.loadMergeDetails(issue, context);
      if (cycle && Date.parse(cycle.startsAt) > Date.now()) this.panel.loadPlannedPoints(cycle, context);
    }
    context.notify();
  }

  release() {
    this.comments.release();
    this.title.release();
    this.scroll.release();
  }

  /**
   * Notes the element's bounds on every pointer move, so a key opens its control's popup where a click would open
   * it. Herdr reports an element's bounds only on a pointer event.
   * @param {string} id
   */
  noteBounds(id) {
    return (/** @type {{ bounds: Bounds }} */ event) => {
      if (this.settled) this.notedBounds.set(id, { bounds: event.bounds, scrolled: this.scroll.offset().y });
    };
  }

  /**
   * Returns the bounds noted for `id`, shifted by the scroll since they were noted. Returns undefined when the
   * element has scrolled out of sight.
   * @param {string} id
   */
  visibleBounds(id) {
    const noted = this.notedBounds.get(id);
    const viewport = this.notedBounds.get(SCROLL_ID)?.bounds;
    if (!noted) return undefined;
    const bounds = { ...noted.bounds, y: noted.bounds.y - (this.scroll.offset().y - noted.scrolled) * zoom() };
    const isOutOfSight = viewport
      && (bounds.y + bounds.height <= viewport.y || bounds.y >= viewport.y + viewport.height);
    return isOutOfSight ? undefined : bounds;
  }

  /**
   * @param {Theme} theme
   * @param {string} text
   */
  heading(theme, text) {
    return div()
      .flex_none()
      .pt(14)
      .pb(5)
      .role(ElementRole.HEADING)
      .text_size(Text.SMALL)
      .text_color(theme.muted)
      .child(text);
  }

  /**
   * Builds a line of the page. `self_start` makes the line as wide as its content, so a tooltip beside the line sits
   * at the content's end.
   * @param {Theme} theme
   * @param {string} id
   */
  pageLine(theme, id) {
    return pillRow(theme, id, Height.ROW, { px: LINE_PADDING_X_PX, gap: LINE_GAP_PX })
      .self_start()
      .max_w_full()
      .mx(-LINE_PADDING_X_PX)
      .text_size(Text.LARGE)
      .when(popupAnchorId() === id, (row) => row.bg(theme.hover));
  }

  tooltipSide() {
    return this.columns > 1 ? Side.BELOW : Side.RIGHT;
  }

  /** @param {Theme} theme */
  surfaceColor(theme) {
    return mix(theme.background, theme.raised, SURFACE_RAISED_MIX);
  }

  /**
   * @param {Theme} theme
   * @param {NativeElement} element
   */
  box(theme, element) {
    return element.rounded(Radius.CONTROL)
      .border_1()
      .border_color(this.edgeColor(theme))
      .bg(this.surfaceColor(theme))
      .shadow_sm();
  }

  /** @param {Theme} theme */
  edgeColor(theme) {
    return mix(this.surfaceColor(theme), theme.raised, EDGE_RAISED_MIX);
  }

  /**
   * Forgets the noted bounds when anything that moves the page's lines changes.
   * @param {Issue} issue
   * @private
   */
  forgetBoundsOnNewLayout(issue) {
    const layoutKey = [Boolean(this.panel.requests.failureMessage), this.diffsOpen, this.detailsOpen,
      merges(issue).length, zoom(),
      issue.labels.nodes.map((label) => label.id).join()].join(LAYOUT_KEY_SEPARATOR);
    if (layoutKey !== this.layoutKey) {
      this.layoutKey = layoutKey;
      this.notedBounds.clear();
    }
  }

  /**
   * @param {Theme} theme
   * @private
   */
  failureLine(theme) {
    const message = this.panel.requests.failureMessage;
    return message ? [div()
      .id(ElementId.FAILED)
      .flex_none()
      .px(16)
      .pt(6)
      .text_size(Text.SMALL)
      .text_color(theme.danger)
      .cursor_pointer()
      .on_click((_event, context) => { this.panel.requests.failureMessage = null; context.notify(); })
      .child(message)] : [];
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   * @private
   */
  scrolledContent(theme, issue) {
    const roots = this.comments.posted.filter((comment) => !comment.parent);
    const body = v_flex()
      .id(ElementId.BODY)
      .w_full()
      .text_size(Text.BODY)
      .children(this.comments.description ? [markdownView(ElementId.DESCRIPTION, this.comments.description)] : []);
    return v_flex()
      .id(SCROLL_ID)
      .on_window_mouse_move(this.noteBounds(SCROLL_ID))
      .flex_1()
      .min_h(0)
      .overflow_y_scrollbar()
      .track_scroll(this.scroll)
      .px(16)
      .pb(12)
      .children(drawDiffs(this, theme, issue))
      .children(drawProperties(this, theme, issue))
      .children(drawLabels(this, theme, issue))
      .children(drawDetails(this, theme, issue))
      .child(div()
        .h(1)
        .mt(14)
        .flex_none()
        .bg(theme.border))
      .child(div()
        .flex_none()
        .mt(14)
        .child(body))
      .children(roots.map((root) => drawThread(this, theme, root.id,
        [root, ...this.comments.posted.filter((comment) => comment.parent?.id === root.id)])))
      .when(!this.comments.loaded, (element) => element.child(div()
        .pt(10)
        .text_size(Text.SMALL)
        .text_color(theme.dim)
        .child(PageText.LOADING)))
      .child(this.box(theme, v_flex()
        .flex_none()
        .mt(12))
        .child(drawComposerRow(this, theme, ElementId.COMPOSER, this.comments.composer, NEW_THREAD)));
  }

  /**
   * Draws the page. The page is as wide as the panel, and the panel can be resized while the page shows. `width`
   * only places the hidden page past the panel's right edge. A press on the page gives the panel the keyboard. A press
   * on a field never reaches the page, because `pressFocuses` stops its propagation.
   * @param {Theme} theme
   * @param {number} width
   * @param {(context: Context) => void} close
   */
  render(theme, width, close) {
    const issue = this.current();
    this.forgetBoundsOnNewLayout(issue);
    return v_flex()
      .id(ElementId.PAGE)
      .absolute()
      .top(0)
      .bottom(0)
      .left(this.shown ? 0 : width)
      .w_full()
      .bg(theme.background)
      .transition(Motion.LEFT, { duration: SLIDE_MS, easing: Easing.EASE_OUT })
      .on_mouse_down(MouseButton.LEFT, (_event, context) => {
        context.stop_propagation();
        this.commentHasKeyboard = false;
        this.panel.handle.focus();
      })
      .on_mouse_up(MouseButton.LEFT, (_event, context) => context.stop_propagation())
      .child(drawHeader(this, theme, issue, close))
      .children(this.failureLine(theme))
      .child(this.scrolledContent(theme, issue));
  }
}
