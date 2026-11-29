// An issue's page, which slides in over the panel's list. The page holds its title field and draws its comments
// (comments.js). The panel owns the page: it makes every change and opens a property's choices and the label picker
import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input, InputState, ScrollHandle, Textarea } from "gpui-base";
import { popupAnchorId } from "../channel.js";
import { PROPERTY_COLUMNS, icon, pageCopies, priorityEntry } from "../config.js";
import { Property, RequestKind, Side } from "../enums.js";
import { NAME, openLink } from "../tracker.js";
import { ButtonTone, button, chordCaps, cycleMark, face, activeColor, mergeMark, pillRow, priorityMark, statusMark,
  teamMark, zoom } from "../ui.js";
import { mix } from "../lib/color.js";
import { cycleName, tense } from "../lib/cycles.js";
import { timeLabel } from "../lib/history.js";
import { clipped, merges, standing } from "../lib/merges.js";
import { toColumns } from "../lib/grid.js";
import { estimateText, memberName } from "../lib/teams.js";
import { PAGE_KEYS, propertyTooltip } from "../lib/keys.js";
import { textWidth } from "../lib/placement.js";
import { cycleCard, timeInStatus } from "./issue-list.js";
import { Comments, NEW_THREAD } from "./comments.js";
import { markdownView } from "./markdown-view.js";
import { mergeCard, mergeCardOf } from "./merge-card.js";
import { Height, ICON_PX, Palette, Radius, Space, Text } from "../style.js";

/**
 * The parts of the panel the issue page uses; the type check rejects any other
 * @typedef {Pick<Panel, "control" | "handle" | "hints" | "hoverControl" | "hoveredControl" | "iconButton"
 *   | "loadMergeDetails" | "loadPlannedPoints" | "loadStatusHistory" | "openers" | "requests" | "store">} PagePanel
 */

/** @typedef {import("gpui-base").TextareaState} Field */

const ADD_LABEL_BUTTON_ID = "page-add-label";
const ADD_LABEL_LINE_ID = "page-add";
const AVATAR_PX = 18;
const COMMENT_AVATAR_PX = 22;
const COMMENT_MENU_GLYPH_PX = 15;
const COMPOSER_AVATAR_PX = 20;
/** Set here rather than left to Herdr, so three lines add up exactly to the box's minimum height */
const COMPOSER_LINE_PX = 21;
const COMPOSER_MIN_LINES = 3;
const COMPOSER_PADDING_Y_PX = 6;
const DIFF_TITLE_MAX_CHARS = 48;
const DIFFS_SHOWN = 3;
const EDGE_RAISED_MIX = 0.7;
const ICON_COLUMN_PX = 20;
const LABEL_CHIP_HEIGHT_PX = 24;
/** A line's negative margin takes its padding back, so its icon lines up with the headings */
const LINE_PADDING_X_PX = 10;
const NAME_CHARACTER_WIDTH_PX = 7.6;
const PAGE_BUTTON_GLYPH_PX = 13;
const PAGE_BUTTON_PX = 24;
const PROPERTY_PADDING_PX = 8;
const SCROLL_ID = "page-scroll";
const SURFACE_RAISED_MIX = 0.4;
const TEAM_MARK_PX = 18;

export const SLIDE_MS = 220;

/** @param {Pick<Member, "initials" | "avatarBackgroundColor"> | null | undefined} user */
function faceOf(user, size = AVATAR_PX) {
  return face(user?.initials ?? "?", user?.avatarBackgroundColor ?? Palette.UNKNOWN_USER_GREY, size);
}
/** @param {PageComment} comment */
function authorName(comment) {
  return comment.user ? memberName(comment.user) : comment.botActor?.name || "Someone";
}
/** @param {{ focus(): void }} state */
function pressFocuses(state) {
  return (/** @type {MouseButtonEvent} */ _event, /** @type {Context} */ context) => {
    context.stop_propagation();
    state.focus();
  };
}

/** @param {NativeElement} mark */
function iconColumn(mark) {
  return div()
    .w(ICON_COLUMN_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .child(mark);
}

/** @param {Issue} issue */
export function addLabelsId(issue) {
  return issue.labels.nodes.length ? ADD_LABEL_BUTTON_ID : ADD_LABEL_LINE_ID;
}

export class IssuePage {
  // True slides the page in over the list, false slides it out past the panel's right edge
  shown = false;
  // True once the slide in has ended: the list behind is then not drawn, so nothing of it answers the pointer
  settled = false;
  // How many of the page's text fields have the keyboard: the panel leaves its own keys alone meanwhile
  focusedFieldCount = 0;
  commentHasKeyboard = false;
  // The widest property line, in pixels before zoom. Set by `properties`
  widestLinePx = 0;
  diffsOpen = false;
  /** Whether the page shows inline what the status, cycle and merge request tooltips tell (the D key) */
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
    this.title = InputState.new({ value: issue.title, placeholder: "Title" });
    this.trackFocus(this.title, (context) => this.saveTitle(context));
    this.title.on("submit", (_event, context) => { this.saveTitle(context); this.title.blur(); });
    this.comments = new Comments(panel, issue, (field, onBlur) => this.trackFocus(field, onBlur));
    this.comments.load(context);
  }

  /**
   * Counts the field in `focusedFieldCount` while it has the keyboard
   * @param {{ on: InputState["on"] }} field
   * @param {(context: Context) => void} [onBlur]
   */
  trackFocus(field, onBlur = () => {}) {
    let hasFocus = false;
    field.on("focus", (_event, context) => {
      if (!hasFocus) this.focusedFieldCount++;
      hasFocus = true;
      this.commentHasKeyboard = false;
      context.notify();
    });
    field.on("blur", (_event, context) => {
      if (hasFocus) this.focusedFieldCount = Math.max(0, this.focusedFieldCount - 1);
      hasFocus = false;
      onBlur(context);
      context.notify();
    });
  }

  /** The issue as of the last load, or the one the page opened with until a load includes it */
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
   * Shows or hides the details: the time in each status, the cycle's capacity and the merge requests' changes, which
   * the pointer otherwise reaches only through tooltips. Showing them asks the tracker for what is not loaded yet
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

  /**
   * The tooltips' cards, each in a box of its own, under a heading
   * @param {Theme} theme
   * @param {Issue} issue
   */
  details(theme, issue) {
    if (!this.detailsOpen) return [];
    const cards = [
      timeInStatus(this.panel, issue, theme),
      ...(issue.cycle ? [cycleCard(this.panel, issue, issue.cycle, theme)] : []),
      ...(merges(issue).length ? [mergeCard(this.panel, issue, theme)] : []),
    ];
    return [this.heading(theme, "Details"), ...cards.map((card, nth) => div()
      .id(`page-details-${nth}`)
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
        .child("Loading…")))];
  }

  release() {
    this.comments.release();
    this.title.release();
    this.scroll.release();
  }

  /**
   * Notes the element's bounds on every pointer move, so a key opens its control's popup where a click would. Herdr
   * reports an element's bounds only on a pointer event
   * @param {string} id
   */
  noteBounds(id) {
    return (/** @type {{ bounds: Bounds }} */ event) => {
      if (this.settled) this.notedBounds.set(id, { bounds: event.bounds, scrolled: this.scroll.offset().y });
    };
  }

  /**
   * The bounds noted for `id`, moved by the scroll since, or undefined when scrolled out of sight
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
      .role("heading")
      .text_size(Text.SMALL)
      .text_color(theme.muted)
      .child(text);
  }

  /**
   * @param {Theme} theme
   * @param {string} id
   * @param {NativeElement} mark
   * @param {string} label
   * @param {(context: Context) => void} action
   * @param {{ label: string, caps: string[], body?: Tooltip["body"], entered?: (context: Context) => void }} [tooltip]
   */
  propertyLine(theme, id, mark, label, action, tooltip) {
    const lineId = `page-${id}`;
    const base = this.pageLine(theme, lineId)
      .on_window_mouse_move(this.noteBounds(lineId))
      .text_color(theme.foreground);
    const row = tooltip ? this.panel.hints.on(base, tooltip.label, {
      caps: tooltip.caps,
      body: tooltip.body,
      side: this.tooltipSide(),
      id: lineId,
      name: `${tooltip.label}, ${label}`,
      hover: (hovered, context) => { if (hovered) tooltip.entered?.(context); },
    }) : base;
    return this.panel.control(row, action)
      .child(iconColumn(mark))
      .child(div()
        .min_w(0)
        .truncate()
        .child(label));
  }

  /**
   * As wide as its content (`self_start`), so a tooltip beside it sits at the content's end
   * @param {Theme} theme
   * @param {string} id
   */
  pageLine(theme, id) {
    return pillRow(theme, id, Height.ROW, { px: LINE_PADDING_X_PX, gap: Space.M })
      .self_start()
      .max_w_full()
      .mx(-LINE_PADDING_X_PX)
      .text_size(Text.LARGE)
      .when(popupAnchorId() === id, (row) => row.bg(theme.hover));
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   */
  diffs(theme, issue) {
    const linked = merges(issue);
    if (!linked.length) return [];
    const shown = this.diffsOpen ? linked : linked.slice(0, DIFFS_SHOWN);
    const more = linked.length > DIFFS_SHOWN ? [this.moreDiffsLine(theme, linked.length - DIFFS_SHOWN)] : [];
    return [this.heading(theme, "Diffs"), ...shown.map((merge) => this.diffLine(theme, issue, merge)), ...more];
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   * @param {Merge} merge
   * @private
   */
  diffLine(theme, issue, merge) {
    const id = `page-merge-${merge.url}`;
    const isHovered = this.panel.hoveredControl === id;
    const line = this.panel.hints.on(this.pageLine(theme, id), "", {
      id,
      side: Side.RIGHT,
      body: (theme) => mergeCardOf(this.panel, issue, merge, theme),
      hover: (hovered, context) => {
        this.panel.hoverControl(id, hovered, context);
        if (hovered) this.panel.loadMergeDetails(issue, context);
      },
    });
    return this.panel.control(line, () => { openLink(merge.url); })
      .child(iconColumn(mergeMark(standing(merge), ICON_PX)))
      .child(div()
        .flex_1()
        .min_w(0)
        .truncate()
        .child(isHovered ? merge.title : clipped(merge.title, DIFF_TITLE_MAX_CHARS)));
  }

  /**
   * @param {Theme} theme
   * @param {number} hiddenCount
   * @private
   */
  moreDiffsLine(theme, hiddenCount) {
    const line = this.pageLine(theme, "page-diffs-more")
      .text_color(theme.muted);
    return this.panel.control(line, (context) => { this.diffsOpen = !this.diffsOpen; context.notify(); })
      .child(iconColumn(svg(icon("unfold"))
        .size(ICON_PX)))
      .child(this.diffsOpen ? "Show less" : `Show ${hiddenCount} more`);
  }

  tooltipSide() {
    return this.columns > 1 ? Side.BELOW : Side.RIGHT;
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   */
  properties(theme, issue) {
    const { panel } = this;
    const team = panel.store.teams.get(issue.team.id);
    const { cycle } = issue;
    const estimate = estimateText(team, issue.estimate);
    /** @param {Property} page */
    const openPicker = (page) => () => panel.openers.pickBeside(issue, page);
    const priorityLabel = priorityEntry(issue.priority).label;
    const assigneeName = issue.assignee ? memberName(issue.assignee) : "Unassigned";
    const cycleLabel = cycle ? cycleName(cycle) : "No cycle";
    const lineLabels = [issue.state.name, issue.team.name, priorityLabel, assigneeName, estimate, cycleLabel];
    this.widestLinePx = PROPERTY_PADDING_PX + ICON_COLUMN_PX + PROPERTY_PADDING_PX
      + Math.max(...lineLabels.map((label) => textWidth(label, NAME_CHARACTER_WIDTH_PX)));
    /**
     * @param {string} name
     * @param {number} size
     */
    const mutedIcon = (name, size) => svg(icon(name))
      .size(size)
      .flex_none()
      .text_color(theme.muted);
    const assigneeMark = issue.assignee ? faceOf(issue.assignee, AVATAR_PX) : mutedIcon("no-assignee", AVATAR_PX);
    const estimateMark = mutedIcon(issue.estimate === null ? "estimate-none" : "estimate", ICON_PX);
    const cycleLineMark = cycle ? cycleMark(tense(cycle, team?.cycles ?? [], Date.now()), ICON_PX)
      : mutedIcon("cycle-none", ICON_PX);
    const cycleLine = this.propertyLine(theme, "cycle", cycleLineMark, cycleLabel, openPicker(Property.CYCLE));
    const lines = [
      this.propertyLine(theme, "status", statusMark(issue.state, team?.states), issue.state.name,
        openPicker(Property.STATUS), {
          ...propertyTooltip(Property.STATUS),
          body: (theme) => timeInStatus(panel, issue, theme),
          entered: (context) => panel.loadStatusHistory(issue, context),
        }),
      this.propertyLine(theme, "team", teamMark(issue.team, TEAM_MARK_PX), issue.team.name,
        () => panel.openers.pickTeam(issue), { label: PAGE_KEYS.TEAM.tooltip, caps: chordCaps(PAGE_KEYS.TEAM.caps) }),
      this.propertyLine(theme, "priority", priorityMark(theme, issue.priority, false), priorityLabel,
        openPicker(Property.PRIORITY), propertyTooltip(Property.PRIORITY)),
      this.propertyLine(theme, "assign", assigneeMark, assigneeName, openPicker(Property.ASSIGN),
        propertyTooltip(Property.ASSIGN)),
      this.propertyLine(theme, "estimate", estimateMark, estimate, openPicker(Property.ESTIMATE),
        propertyTooltip(Property.ESTIMATE)),
      cycle ? panel.hints.on(cycleLine, "", {
        id: "page-cycle",
        side: this.tooltipSide(),
        body: (theme) => cycleCard(panel, issue, cycle, theme),
        hover: (hovered, context) => {
          if (hovered && Date.parse(cycle.startsAt) > Date.now()) panel.loadPlannedPoints(cycle, context);
        },
      }) : cycleLine,
    ];
    // The lines fill the columns one after the other, each column down before the next
    return [this.heading(theme, "Properties"), h_flex()
      .w_full()
      .gap(Space.M)
      .items_start()
      .children(toColumns(lines, this.columns)
        .map((column) => v_flex()
          .flex_1()
          .min_w(0)
          .children(column)))];
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   */
  labels(theme, issue) {
    const { nodes } = issue.labels;
    const addId = addLabelsId(issue);
    const chooseLabels = (/** @type {Context} */ context) => this.panel.openers.chooseLabels(issue, context, addId);
    const tooltip = { caps: PAGE_KEYS.LABELS.caps, id: "page-add-labels", side: Side.RIGHT };
    const plus = this.panel.iconButton(theme, {
      id: ADD_LABEL_BUTTON_ID,
      name: "plus",
      label: PAGE_KEYS.LABELS.tooltip,
      caps: PAGE_KEYS.LABELS.caps,
      glyphPx: PAGE_BUTTON_GLYPH_PX,
      size: PAGE_BUTTON_PX,
      bordered: false,
      side: Side.RIGHT,
      action: chooseLabels,
    })
      .on_window_mouse_move(this.noteBounds(addId))
      .hover((style) => style.bg(theme.hover))
      .when(popupAnchorId() === addId, (button) => button.bg(theme.hover));
    const addLine = this.pageLine(theme, ADD_LABEL_LINE_ID)
      .on_window_mouse_move(this.noteBounds(ADD_LABEL_LINE_ID))
      .text_color(theme.muted);
    return [this.heading(theme, "Labels"),
      nodes.length ? h_flex()
        .flex_wrap()
        .gap(Space.S)
        .items_center()
        .children([...nodes.map((label) => this.labelChip(theme, issue, label)), plus])
      : this.panel.control(this.panel.hints.on(addLine, PAGE_KEYS.LABELS.tooltip, tooltip), chooseLabels)
        .child(svg(icon("label"))
          .size(ICON_PX)
          .flex_none())
        .child("Add label")];
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   * @param {IssueLabel} label
   * @private
   */
  labelChip(theme, issue, label) {
    const id = `page-label-${label.id}`;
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
    return this.panel.control(chip, (context) => this.panel.openers.chooseLabel(issue, label, context, id))
      .child(div()
        .size(9)
        .flex_none()
        .rounded(Radius.CHIP)
        .bg(label.color))
      .child(label.name)
      .when(Boolean(label.parent), (element) => element.child(svg(icon("caret-down"))
        .size(10)
        .flex_none()
        .text_color(theme.muted)));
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
   * @param {Theme} theme
   * @param {string} id
   * @param {Field} field
   * @param {string} replyTo the thread's first comment, or NEW_THREAD
   * @param {boolean} [withViewerFace]
   */
  composerRow(theme, id, field, replyTo, withViewerFace = false) {
    return h_flex()
      .flex_none()
      .px(12)
      .py(COMPOSER_PADDING_Y_PX)
      .min_h(COMPOSER_MIN_LINES * COMPOSER_LINE_PX + 2 * COMPOSER_PADDING_Y_PX)
      .gap(Space.M)
      .items_end()
      .on_mouse_down("left", pressFocuses(field))
      .children(withViewerFace ? [faceOf(this.panel.store.viewer, COMPOSER_AVATAR_PX)] : [])
      .child(Textarea.new(field)
        .flex_1()
        .min_w(0)
        .text_size(Text.BODY)
        .line_height(`${COMPOSER_LINE_PX}px`)
        .text_color(theme.foreground))
      .child(this.panel.iconButton(theme, {
        id: `${id}-send`,
        name: "send",
        label: "Send",
        glyphPx: PAGE_BUTTON_GLYPH_PX,
        size: PAGE_BUTTON_PX,
        bordered: false,
        action: (context) => this.comments.send(replyTo, context),
      }));
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   */
  identifier(theme, issue) {
    return div()
      .id("page-id")
      .flex_none()
      .px(4)
      .text_color(theme.muted)
      .text_size(Text.HEADLINE)
      .font_light()
      .child(issue.identifier);
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   */
  headerButtons(theme, issue) {
    return h_flex()
      .flex_none()
      .gap(Space.XS)
      .items_center()
      .children([
        ...pageCopies()
          .map(({ what, icon: name, label, keys }) => this.panel.iconButton(theme, {
            id: `page-copy-${what}`,
            name,
            label,
            glyphPx: PAGE_BUTTON_GLYPH_PX,
            size: PAGE_BUTTON_PX,
            caps: keys ? chordCaps(keys) : [],
            action: (context) => this.panel.requests.perform({ kind: RequestKind.COPY, ids: [issue.id], what },
              context),
          })),
        this.panel.iconButton(theme, {
          id: "page-open",
          name: "external-link",
          label: `Open in ${NAME}`,
          glyphPx: PAGE_BUTTON_GLYPH_PX,
          size: PAGE_BUTTON_PX,
          action: (context) => this.panel.requests.perform({ kind: RequestKind.OPEN, ids: [issue.id] }, context),
        }),
      ]);
  }

  /**
   * @param {Theme} theme
   * @param {PageComment} comment
   */
  commentBody(theme, comment) {
    const { edited } = this.comments;
    if (edited?.id !== comment.id) {
      return markdownView(`body-${comment.id}`, comment.body, true).on_mouse_down("left", (_event, context) => {
        context.stop_propagation();
        this.commentHasKeyboard = true;
        context.notify();
      });
    }
    const { field } = edited;
    return v_flex()
      .gap(Space.XL)
      .child(h_flex()
        .w_full()
        .on_mouse_down("left", pressFocuses(field))
        .child(Textarea.new(field)
          .flex_1()
          .min_w(0)
          .text_size(Text.BODY)
          .text_color(theme.foreground)))
      .child(h_flex()
        .gap(Space.M)
        .items_center()
        .justify_end()
        .child(button(theme, {
          id: "edit-cancel",
          label: "Cancel",
          tone: ButtonTone.QUIET,
          action: (_event, context) => this.comments.stopEdit(context),
        }))
        .child(button(theme, {
          id: "edit-save",
          label: "Save",
          action: (_event, context) => this.comments.saveEdit(context),
        })));
  }

  /**
   * @param {Theme} theme
   * @param {PageComment} comment
   * @param {boolean} isFirst
   */
  comment(theme, comment, isFirst) {
    return v_flex()
      .id(`comment-${comment.id}`)
      .flex_none()
      .px(12)
      .pt(isFirst ? 8 : 10)
      .pb(10)
      .gap(Space.M)
      .when(!isFirst, (element) => element.border_t(1)
        .border_color(this.edgeColor(theme)))
      .child(h_flex()
        .gap(Space.M)
        .items_center()
        .child(faceOf(comment.user, COMMENT_AVATAR_PX))
        .child(div()
          .font_medium()
          .text_size(Text.BODY)
          .child(authorName(comment)))
        .child(div()
          .text_size(Text.SMALL)
          .text_color(theme.dim)
          .child(`${timeLabel(Date.now() - Date.parse(comment.createdAt))} ago`))
        .when(Boolean(comment.resolvedAt),
          (element) => element.child(div()
            .text_size(Text.SMALL)
            .text_color(theme.dim)
            .child("Resolved")))
        .child(div()
          .flex_1())
        .children(this.comments.edited?.id === comment.id ? [] : [
          this.panel.iconButton(theme, {
            id: `more-${comment.id}`,
            name: "more",
            label: "Comment options",
            glyphPx: COMMENT_MENU_GLYPH_PX,
            bordered: false,
            action: () => this.panel.openers.commentMenu(comment),
          }),
        ]))
      .child(this.commentBody(theme, comment));
  }

  /**
   * @param {Theme} theme
   * @param {string} rootId
   * @param {PageComment[]} thread
   */
  thread(theme, rootId, thread) {
    const replyField = this.comments.replies.get(rootId);
    return this.box(theme, v_flex()
      .flex_none()
      .mt(10))
      .children(thread.map((comment, nth) => this.comment(theme, comment, nth === 0)))
      .children(replyField ? [div()
        .h(1)
        .flex_none()
        .bg(this.edgeColor(theme)), this.composerRow(theme, `reply-${rootId}`, replyField, rootId, true)] : []);
  }

  /**
   * @param {Theme} theme
   * @param {Issue} issue
   * @param {(context: Context) => void} close
   * @private
   */
  header(theme, issue, close) {
    const back = this.panel.control(pillRow(theme, "page-back", 32, { hoverable: false })
      .w(40)
      .justify_center()
      .border_1()
      .border_color(theme.muted)
      .bg(this.surfaceColor(theme)), close)
      .child(svg(icon("chevrons-right"))
        .size(16)
        .text_color(activeColor(theme, this.panel.hoveredControl === "page-back")));
    return v_flex()
      .flex_none()
      .border_b(1)
      .border_color(theme.border)
      .child(h_flex()
        .h(46)
        .flex_none()
        .px(8)
        .gap(Space.L)
        .items_center()
        .child(this.panel.hints.on(back, "Back to the issues", {
          caps: ["Esc"],
          id: "page-back",
          hover: (hovered, context) => this.panel.hoverControl("page-back", hovered, context),
        }))
        .child(this.identifier(theme, issue))
        .child(div()
          .flex_1())
        .child(this.headerButtons(theme, issue)))
      .child(div()
        .flex_none()
        .px(16)
        .pb(10)
        .on_mouse_down("left", pressFocuses(this.title))
        .child(Input.new(this.title)
          .w_full()
          .h(30)
          .text_size(Text.TITLE)
          .font_semibold()
          .text_color(theme.foreground)));
  }

  /**
   * The page is as wide as the panel, which can be resized while the page shows; `width` only places the hidden page
   * past the panel's right edge
   * @param {Theme} theme
   * @param {number} width
   * @param {(context: Context) => void} close
   */
  render(theme, width, close) {
    const issue = this.current();
    const layoutKey = [Boolean(this.panel.requests.failureMessage), this.diffsOpen, this.detailsOpen,
      merges(issue).length, zoom(),
      issue.labels.nodes.map((label) => label.id).join()].join("|");
    if (layoutKey !== this.layoutKey) {
      this.layoutKey = layoutKey;
      this.notedBounds.clear();
    }
    const roots = this.comments.posted.filter((comment) => !comment.parent);
    const body = v_flex()
      .id("page-body")
      .w_full()
      .text_size(Text.BODY)
      .children(this.comments.description ? [markdownView("description", this.comments.description)] : []);
    return v_flex()
      .id("issue-page")
      .absolute()
      .top(0)
      .bottom(0)
      .left(this.shown ? 0 : width)
      .w_full()
      .bg(theme.background)
      .transition("left", { duration: SLIDE_MS, easing: "ease-out" })
      // Gives the panel the keyboard. A press on a field never gets here: `pressFocuses` stops it
      .on_mouse_down("left", (_event, context) => {
        context.stop_propagation();
        this.commentHasKeyboard = false;
        this.panel.handle.focus();
      })
      .on_mouse_up("left", (_event, context) => context.stop_propagation())
      .child(this.header(theme, issue, close))
      .children(this.panel.requests.failureMessage ? [div()
        .id("page-failed")
        .flex_none()
        .px(16)
        .pt(6)
        .text_size(Text.SMALL)
        .text_color(theme.danger)
        .cursor_pointer()
        .on_click((_event, context) => { this.panel.requests.failureMessage = null; context.notify(); })
        .child(this.panel.requests.failureMessage)] : [])
      .child(v_flex()
        .id(SCROLL_ID)
        .on_window_mouse_move(this.noteBounds(SCROLL_ID))
        .flex_1()
        .min_h(0)
        .overflow_y_scrollbar()
        .track_scroll(this.scroll)
        .px(16)
        .pb(12)
        .children(this.diffs(theme, issue))
        .children(this.properties(theme, issue))
        .children(this.labels(theme, issue))
        .children(this.details(theme, issue))
        .child(div()
          .h(1)
          .mt(14)
          .flex_none()
          .bg(theme.border))
        .child(div()
          .flex_none()
          .mt(14)
          .child(body))
        .children(roots.map((root) => this.thread(theme, root.id,
          [root, ...this.comments.posted.filter((comment) => comment.parent?.id === root.id)])))
        .when(!this.comments.loaded, (element) => element.child(div()
          .pt(10)
          .text_size(Text.SMALL)
          .text_color(theme.dim)
          .child("Loading…")))
        .child(this.box(theme, v_flex()
          .flex_none()
          .mt(12))
          .child(this.composerRow(theme, "comment", this.comments.composer, NEW_THREAD))));
  }
}
