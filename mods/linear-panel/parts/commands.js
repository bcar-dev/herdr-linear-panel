// The command window on one or several issues: a list of actions, and a page of choices for each action that ends
// in "…". It shows as a dialog with every page, or as a popup opened straight at one page
import { div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, ScrollHandle } from "gpui-base";
import { MENU_RULE_HEIGHT_PX, MOD, PICK_MAX_ROWS, herdrIcon, icon } from "../config.js";
import { closeWithParent, dismiss, projectMembersOf, submit } from "../channel.js";
import { Mark, Page, Property, RequestKind } from "../enums.js";
import { FACE_SIZE_PX, cycleMark, face, glyph, keycaps, pillRow, priorityMark, statusMark,
  takeKeyboard } from "../ui.js";
import { choiceRows } from "../lib/choices.js";
import { noChordModifier, propertyKey, typedKey } from "../lib/keys.js";
import { commonCycles, commonEstimates } from "../lib/teams.js";
import { issuesName } from "../lib/text.js";
import { boxed, caption, rule, searchField } from "./menu.js";
import { Height, Radius, Space, Text } from "../style.js";

/**
 * Herdr closes a popup or a dialog on Escape before the mod sees the key. A binding of the mod's own, in a context
 * only this window declares, comes first: Escape can then go back one page instead of closing everything
 */
const KEY_CONTEXT = "IssueCommands";
const ESCAPE_ACTION = `${MOD.replace(/-/g, "_")}_escape`;

const BORDER_PX = 1;
const CAPTION_HEIGHT_PX = 28;
const CYCLE_MARK_SIZE_PX = 15;
const GROUP_TITLE_HEIGHT_PX = 26;
const ROOM_UNDER_RULE_PX = 6;
const RULE_THICKNESS_PX = 1;
const HEAD_RULE_PX = RULE_THICKNESS_PX + ROOM_UNDER_RULE_PX;
const ICON_COLUMN_WIDTH_PX = 18;
const MONOSPACE_FONT = "Menlo";
/** @type {Partial<Record<Page, string>>} */
const NO_MATCH = {
  [Property.CYCLE]: "No cycle matches",
  [Property.ESTIMATE]: "No estimate matches",
  [Property.PRIORITY]: "No priority matches",
  [Property.STATUS]: "No status matches",
};
/** @type {Page[]} */
const NUMBERED = [Property.STATUS, Property.PRIORITY, Property.ASSIGN, Property.CYCLE];
const INSET_PX = 5;
const SINGLE_DIGIT = /^\d$/;

/**
 * @param {{ group?: number, title?: string }[]} rows
 * @param {number} nth
 */
function hasBreakBefore(rows, nth) {
  return nth === 0 ? Boolean(rows[0]?.title) : rows[nth]?.group !== rows[nth - 1]?.group;
}

/** @param {{ group?: number, title?: string }[]} rows */
export function breaksHeight(rows) {
  return rows.reduce((sum, row, nth) =>
    sum + (!hasBreakBefore(rows, nth) ? 0 : row.title ? GROUP_TITLE_HEIGHT_PX : MENU_RULE_HEIGHT_PX), 0);
}

/**
 * Returns the popup's height, border included: a shorter popup squeezes its list
 * @param {{ breaksPx: number, hideIssueChip: boolean, visible: number }} props
 */
export function heightFor({ breaksPx, hideIssueChip, visible }) {
  return 2 * (BORDER_PX + INSET_PX) + Height.FIELD
  + HEAD_RULE_PX + breaksPx + (hideIssueChip ? 0 : CAPTION_HEIGHT_PX) + visible * Height.MENU_ROW;
}

/**
 * Returns how far down the popup the middle of its first choice is
 * @param {{ hideIssueChip: boolean }} props
 */
export function leadFor({ hideIssueChip }) {
  return BORDER_PX + INSET_PX + (hideIssueChip ? 0 : CAPTION_HEIGHT_PX)
  + Height.FIELD
  + HEAD_RULE_PX + Height.MENU_ROW / 2;
}

/**
 * @param {Theme} theme
 * @param {import("../lib/choices.js").ChoiceValue} value
 * @param {WorkflowState[]} [states]
 */
function rowIcon(theme, value, states) {
  switch (value.property) {
    case Property.STATUS: return statusMark(value.state, states);
    case Property.PRIORITY: return priorityMark(theme, value.priority, true);
    case Property.ESTIMATE: return glyph(theme, value.estimate === null ? "estimate-none" : "estimate");
    case Property.ASSIGN: return value.member
      ? face(value.member.initials ?? "", value.member.avatarBackgroundColor ?? theme.raised)
      : svg(icon("no-assignee"))
        .size(FACE_SIZE_PX)
        .text_color(theme.muted);
    default: return "tense" in value ? cycleMark(value.tense, CYCLE_MARK_SIZE_PX, theme.muted)
      : svg(icon("cycle-none"))
        .size(CYCLE_MARK_SIZE_PX)
        .text_color(theme.muted);
  }
}

export class Commands {
  /** @type {Opened<CommandsProps>} */ props;
  /** @type {Issue[]} */ targets;
  /** @type {Team[]} */ teams;
  /** @type {string} */ myId;
  /** @type {boolean | undefined} */ asPopup;
  /** @type {boolean | undefined} */ hideIssueChip;
  /** @type {Page} */ page = Page.ACTIONS;
  /** @type {Choice[]} */ rows = [];
  /** @type {number} -1 when no row is highlighted */ highlightedRow = -1;
  scroll = ScrollHandle.new();

  /**
   * `page` is "actions" or the page to open at; `asPopup` shows one property's page in a popup
   * @param {Opened<CommandsProps>} props
   * @param {Context} context
   */
  constructor(props, context) {
    const { targets, teams, page, myId, asPopup, hideIssueChip } = props;
    this.props = props;
    this.targets = targets;
    this.teams = teams;
    this.myId = myId;
    this.asPopup = asPopup;
    this.hideIssueChip = hideIssueChip;
    // Escape on a page goes back to the actions when the window opened at them, and closes a window opened at a page
    this.openedAtActions = page === Page.ACTIONS;
    this.handle = context.focus_handle();
    /**
     * The pages filtered by typing, each with a field of its own: a field takes its placeholder only when it is made
     * @type {Partial<Record<Page, ReturnType<typeof InputState.new>>>}
     */
    this.fields = {
      [Property.STATUS]: this.field("Change status…"),
      [Property.PRIORITY]: this.field(`${this.verb("priority")} priority to…`),
      [Property.ESTIMATE]: this.field(`${this.verb("estimate")} estimate to…`),
      [Property.ASSIGN]: this.field("Assign to…"),
      [Property.CYCLE]: this.field("Move to cycle…"),
    };
    // The keymap is Herdr's: each window asks again for its binding
    try {
      context.bind_keys([{ keystroke: "escape", action: ESCAPE_ACTION, context: KEY_CONTEXT }]);
    } catch {
      // Without the binding, Escape closes the window, which is Herdr's own behaviour
    }
    this.open(page);
    takeKeyboard(this, context);
  }

  release() {
    this.scroll.release();
    for (const field of Object.values(this.fields)) {
      field?.release();
    }
  }

  /** @param {string} placeholder */
  field(placeholder) {
    const input = InputState.new({ placeholder });
    input.on("change", (_event, context) => {
      this.highlightedRow = 0;
      this.scroll.scroll_to_item(0);
      context.notify();
    });
    input.on("submit", () => this.rows[this.highlightedRow]?.run());
    return input;
  }

  /** Returns what is typed in the page's field, or null on a page without one */
  typed() {
    return this.fields[this.page]?.value()
      .trim()
      .toLowerCase() ?? null;
  }

  focus() {
    const field = this.fields[this.page];
    if (field) {
      field.focus();
    } else {
      this.handle.focus();
    }
  }

  /** @param {Page} page */
  open(page) {
    this.page = page;
    const field = this.fields[page];
    if (field?.value()) field.set_value("");
    const rows = page === Page.ACTIONS ? [] : this.rowsOf(page);
    const currentRow = rows.findIndex((row) => row.mark === Mark.ALL);
    this.highlightedRow = currentRow >= 0 ? currentRow : this.asPopup ? -1 : 0;
    this.reveal(rows);
    this.focus();
  }

  /** @param {Property} page */
  rowsOf(page) {
    const { targets, teams, myId } = this;
    return choiceRows(page, { targets, teams, myId, projectMembers: projectMembersOf(targets) });
  }

  /**
   * Scrolls the highlighted row into view. The list's children include the rules and titles between blocks of rows
   * @param {{ group?: number, title?: string }[]} rows
   */
  reveal(rows) {
    if (this.highlightedRow < 0) return;
    const breaksBefore = rows.slice(0, this.highlightedRow + 1).filter((_row, nth) => hasBreakBefore(rows, nth)).length;
    this.scroll.scroll_to_item(this.highlightedRow + breaksBefore);
  }

  /** @param {Ask} request */
  send(request) {
    submit(this.props, this.targets, request);
  }

  /** @param {"priority" | "estimate"} field */
  verb(field) {
    return this.targets.every((issue) => !issue[field]) ? "Set" : "Change";
  }

  /**
   * @param {Theme} theme
   * @return {Choice[]}
   */
  choices(theme) {
    const { teams } = this;
    /** @param {IssueUpdate} input */
    const update = (input) => () => this.send({ kind: RequestKind.UPDATE, input });
    if (this.page !== Page.ACTIONS) {
      const query = this.typed() ?? "";
      return this.rowsOf(this.page)
        .filter((row) => row.searchText.toLowerCase()
          .includes(query))
        .map((row) => ({
          label: row.label,
          note: row.note,
          key: row.key,
          mark: row.mark,
          group: row.group,
          title: row.title,
          icon: rowIcon(theme, row.value, teams[0]?.states),
          run: () => (row.mark === Mark.ALL ? closeWithParent(this.props) : this.send(row.request)),
        }));
    }
    return [
      {
        label: "Assign to…",
        icon: glyph(theme, "assign"),
        ...propertyKey(Property.ASSIGN),
        run: () => this.open(Property.ASSIGN),
      },
      {
        label: "Un-assign from me",
        icon: glyph(theme, "unassign"),
        key: "i",
        run: update({ assigneeId: null }),
      },
      {
        label: "Change status…",
        icon: glyph(theme, "status"),
        ...propertyKey(Property.STATUS),
        run: () => this.open(Property.STATUS),
      },
      {
        label: `${this.verb("priority")} priority…`,
        icon: glyph(theme, "priority-2"),
        ...propertyKey(Property.PRIORITY),
        run: () => this.open(Property.PRIORITY),
      },
      // An estimate scale belongs to a team: issues of several teams are offered the estimates all their scales have
      ...(commonEstimates(teams).length ? [{
        label: `${this.verb("estimate")} estimate…`,
        icon: glyph(theme, "estimate"),
        ...propertyKey(Property.ESTIMATE),
        run: () => this.open(Property.ESTIMATE),
      }] : []),
      ...(commonCycles(teams).length ? [{
        label: "Move to cycle…",
        icon: glyph(theme, "cycle"),
        ...propertyKey(Property.CYCLE),
        run: () => this.open(Property.CYCLE),
      }] : []),
    ];
  }

  /** @param {Context} context */
  escape(context) {
    if (!this.openedAtActions || this.page === Page.ACTIONS) return dismiss(this.props.overlay);
    this.open(Page.ACTIONS);
    context.notify();
  }

  /**
   * @param {KeyEvent} event
   * @param {Context} context
   */
  key(event, context) {
    const rows = this.rows;
    const modifiers = event.modifiers;
    const row = rows.find((candidate) => candidate.key === typedKey(event));
    if (event.key === "down") {
      this.highlightedRow = (this.highlightedRow + 1) % Math.max(1, rows.length);
      this.reveal(rows);
    } else if (event.key === "up") {
      this.highlightedRow = (Math.max(this.highlightedRow, 0) + rows.length - 1) % Math.max(1, rows.length);
      this.reveal(rows);
    } else if (event.key === "enter") {
      rows[this.highlightedRow]?.run();
    } else if ((this.typed() === null || (NUMBERED.includes(this.page) && SINGLE_DIGIT.test(event.key)))
      && noChordModifier(modifiers) && row) {
      // Typing in a page with a field filters it: its letters are not shortcuts. The digits of pages that number rows
      // still are
      row.run();
    } else {
      return;
    }
    context.stop_propagation();
    context.notify();
  }

  /**
   * @param {Theme} theme
   * @param {Choice} row
   * @param {number} nth
   * @private
   */
  line(theme, row, nth) {
    return pillRow(theme, `command-${nth}`, Height.MENU_ROW, { hoverable: false })
      .rounded(Radius.ROW)
      .role("list_box_option")
      .aria_selected(row.mark === Mark.ALL)
      .when(nth === this.highlightedRow, (element) => element.bg(theme.selected)
        .aria_active_descendant())
      .on_mouse_move((_event, context) => {
        if (this.highlightedRow === nth) return;
        this.highlightedRow = nth;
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
        element.child(svg(herdrIcon("check"))
          .size(13)
          .flex_none()
          .text_color(theme.muted)))
      .when(row.mark === Mark.SOME, (element) => element.child(div()
        .flex_none()
        .text_color(theme.muted)
        .child("–")))
      .children(row.key ? [this.shortcut(theme, row.key, row.caps)] : []);
  }

  /**
   * A digit without caps shows as plain text, any other shortcut as keycaps
   * @param {Theme} theme
   * @param {string} key
   * @param {string[] | undefined} caps
   * @private
   */
  shortcut(theme, key, caps) {
    if (caps || !SINGLE_DIGIT.test(key)) return keycaps(theme, caps ?? [key.toUpperCase()]);
    return div()
      .flex_none()
      .text_size(Text.SMALL)
      .text_color(theme.dim)
      .font_family(MONOSPACE_FONT)
      .child(key);
  }

  /** @private @param {Theme} theme */
  issueChip(theme) {
    const [only] = this.targets;
    return h_flex()
      .flex_none()
      .min_w(0)
      .px(6)
      .pt(4)
      .child(div()
        .min_w(0)
        .truncate()
        .px(8)
        .py(2)
        .rounded(Radius.ROW)
        .bg(theme.raised)
        .text_size(Text.SMALL)
        .text_color(theme.muted)
        .child(only && this.targets.length === 1 ? `${only.identifier} · ${only.title}` : issuesName(this.targets)));
  }

  /** @param {Theme} theme */
  render(theme) {
    this.rows = this.choices(theme);
    const rows = this.rows;
    if (this.highlightedRow >= rows.length) this.highlightedRow = 0;
    const field = this.fields[this.page];
    const besideMenu = Boolean(this.props.parent);
    const heading = field ? searchField(theme, field) : div()
      .child("Actions");
    // A dialog has a height to fill and its list takes what is left. A popup is as tall as its content, where a list
    // that only flexes collapses to nothing: there it gets its own height
    const list = v_flex()
      .id("commands-list")
      .overflow_y_scroll()
      .track_scroll(this.scroll);
    const sized = this.asPopup
      ? list.flex_none()
        .h(Math.min(rows.length, this.props.visible ?? PICK_MAX_ROWS) * Height.MENU_ROW + breaksHeight(rows)
          || Height.MENU_ROW)
      : list.flex_1()
        .min_h(0);
    return boxed(theme, v_flex()
      .id("commands")
      .role("dialog")
      .track_focus(this.handle)
      .w_full()
      .when(!this.asPopup, (element) => element.h_full())
      .min_h(0)
      .p(INSET_PX))
      .text_size(Text.BODY)
      .text_color(theme.foreground)
      .key_context(KEY_CONTEXT)
      .on_action(ESCAPE_ACTION, (_event, context) => this.escape(context))
      .on_key_down((event, context) => this.key(event, context))
      .when(!this.hideIssueChip, (element) => element.child(this.issueChip(theme)))
      .child(h_flex()
        .h(Height.FIELD)
        .flex_none()
        .px(8)
        .gap(Space.M)
        .items_center()
        .text_color(theme.dim)
        .child(heading)
        .children(field && this.page !== Page.ACTIONS && !besideMenu
          ? [keycaps(theme, propertyKey(/** @type {Property} */ (this.page)).caps)]
          : []))
      // Through the box's padding, edge to edge
      .child(div()
        .id("commands-rule")
        .h(RULE_THICKNESS_PX)
        .mx(-INSET_PX)
        .mb(ROOM_UNDER_RULE_PX)
        .flex_none()
        .bg(theme.border))
      .child(sized
        .children(rows.flatMap((row, nth) => [
          ...(!hasBreakBefore(rows, nth) ? [] : [row.title ? caption(theme, row.title)
            .h(GROUP_TITLE_HEIGHT_PX) : rule(theme)]),
          this.line(theme, row, nth),
        ]))
        .when(!rows.length, (element) => element.child(div()
          .p(8)
          .text_color(theme.dim)
          .child(NO_MATCH[this.page] ?? "No one matches"))));
  }
}
