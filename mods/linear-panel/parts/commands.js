import { div } from "gpui-kit";
import { v_flex, h_flex, InputState, ScrollHandle } from "gpui-base";
import { MOD, PICK_MAX_ROWS } from "../config.js";
import { closeWithParent, dismiss, projectMembersOf, submit } from "../channel.js";
import { Mark, Page, Property, RequestKind } from "../enums.js";
import { ElementRole, FieldEvent } from "../herdr-names.js";
import { Icon } from "../icon-names.js";
import { glyph, keycaps } from "../controls.js";
import { takeKeyboard } from "../focus.js";
import { choiceRows } from "../lib/choices.js";
import { KeyName, LIST_KEYS, noChordModifier, propertyKey, typedKey } from "../lib/keys.js";
import { commonCycles, commonEstimates } from "../lib/teams.js";
import { issuesName } from "../lib/text.js";
import { boxed, caption, rule, searchField } from "./menu.js";
import { Height, Radius, Space, Text } from "../style.js";
import { GROUP_TITLE_HEIGHT_PX, ROOM_UNDER_RULE_PX, RULE_THICKNESS_PX, INSET_PX, hasBreakBefore,
  breaksHeight } from "./command-sizes.js";
import { SINGLE_DIGIT, rowIcon, commandLine } from "./command-rows.js";

/**
 * Herdr closes a popup or a dialog on Escape before the mod sees the key. A binding of the mod's own, in a key context
 * that only this window declares, takes precedence. Escape can then go back one page instead of closing everything.
 */
const KEY_CONTEXT = "IssueCommands";
const ESCAPE_ACTION = `${MOD.replace(/-/g, "_")}_escape`;

/** @type {Partial<Record<Page, string>>} */
const NO_MATCH = Object.freeze({
  [Property.CYCLE]: "No cycle matches",
  [Property.ESTIMATE]: "No estimate matches",
  [Property.PRIORITY]: "No priority matches",
  [Property.STATUS]: "No status matches",
});
/** @type {readonly Page[]} */
const NUMBERED = Object.freeze([Property.STATUS, Property.PRIORITY, Property.ASSIGN, Property.CYCLE]);

const NO_ONE_MATCHES = "No one matches";
const ACTIONS_HEADING = "Actions";

/** The separator between an issue's identifier and its title in the chip above the list. */
const CHIP_SEPARATOR = " · ";
const ElementId = Object.freeze({ LIST: "commands-list", RULE: "commands-rule", WINDOW: "commands" });

/** The labels of the actions whose wording does not depend on the issues. */
const ActionLabel = Object.freeze({
  ASSIGN: "Assign to…",
  CYCLE: "Move to cycle…",
  STATUS: "Change status…",
  UNASSIGN: "Un-assign from me",
});
/** The issue fields whose action labels start with "Set" when no issue has a value, and with "Change" otherwise. */
const VerbField = Object.freeze({ ESTIMATE: "estimate", PRIORITY: "priority" });
/** @typedef {typeof VerbField[keyof typeof VerbField]} VerbField */
const Verb = Object.freeze({ CHANGE: "Change", SET: "Set" });

/**
 * The command window on one or several issues. It has a list of actions and a page of choices for each action that
 * ends in "…". It shows as a dialog with every page, or as a popup opened straight at one page.
 */
export class Commands {
  /** @type {Opened<CommandsProps>} */ props;
  /** @type {Issue[]} */ targets;
  /** @type {Team[]} */ teams;
  /** @type {string} */ myId;
  /** @type {boolean | undefined} */ asPopup;
  /** @type {boolean | undefined} */ hideIssueChip;
  /** @type {Page} */ page = Page.ACTIONS;
  /** @type {Choice[]} */ rows = [];
  /** @type {number} The highlighted row, or -1 when no row is highlighted. */ highlightedRow = -1;
  scroll = ScrollHandle.new();

  /**
   * `page` is "actions" or the page to open at. `asPopup` shows one property's page in a popup. Herdr owns the keymap,
   * so each window binds Escape again.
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
    /**
     * Escape on a page goes back to the actions when the window opened at them, and closes a window that opened at a
     * page.
     */
    this.openedAtActions = page === Page.ACTIONS;
    this.handle = context.focus_handle();
    /**
     * The pages filtered by typing, each with a field of its own. A field's placeholder is set only when the field is
     * made.
     * @type {Partial<Record<Page, ReturnType<typeof InputState.new>>>}
     */
    this.fields = {
      [Property.STATUS]: this.field(ActionLabel.STATUS),
      [Property.PRIORITY]: this.field(`${this.verb(VerbField.PRIORITY)} priority to…`),
      [Property.ESTIMATE]: this.field(`${this.verb(VerbField.ESTIMATE)} estimate to…`),
      [Property.ASSIGN]: this.field(ActionLabel.ASSIGN),
      [Property.CYCLE]: this.field(ActionLabel.CYCLE),
    };
    try {
      context.bind_keys([{ keystroke: KeyName.ESCAPE, action: ESCAPE_ACTION, context: KEY_CONTEXT }]);
    } catch {
      /** Without the binding, Escape closes the window, which is Herdr's own behaviour. */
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
    input.on(FieldEvent.CHANGE, (_event, context) => {
      this.highlightedRow = 0;
      this.scroll.scroll_to_item(0);
      context.notify();
    });
    input.on(FieldEvent.SUBMIT, () => this.rows[this.highlightedRow]?.run());
    return input;
  }

  /** Returns what is typed in the page's field, or null on a page without a field. */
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
   * Scrolls the highlighted row into view. The list's children include the rules and titles between blocks of rows,
   * so the index of the row's item counts them too.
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

  /** @param {VerbField} field */
  verb(field) {
    return this.targets.every((issue) => !issue[field]) ? Verb.SET : Verb.CHANGE;
  }

  /**
   * Returns the rows of a property's page that match what is typed.
   * @param {Theme} theme
   * @param {Property} page
   * @return {Choice[]}
   * @private
   */
  pageChoices(theme, page) {
    /** Each property's page has a field, so its typed text is never null. */
    const query = /** @type {string} */ (this.typed());
    return this.rowsOf(page)
      .filter((row) => row.searchText.toLowerCase()
        .includes(query))
      .map((row) => ({
        label: row.label,
        note: row.note,
        key: row.key,
        mark: row.mark,
        group: row.group,
        title: row.title,
        icon: rowIcon(theme, row.value, this.teams[0]?.states),
        run: () => (row.mark === Mark.ALL ? closeWithParent(this.props) : this.send(row.request)),
      }));
  }

  /**
   * @param {Theme} theme
   * @return {Choice[]}
   */
  choices(theme) {
    return this.page === Page.ACTIONS ? this.actionChoices(theme) : this.pageChoices(theme, this.page);
  }

  /**
   * Returns the actions. Each action opens a property's page or changes the issues. An estimate scale belongs to a
   * team, so issues of several teams are offered only the estimates that all their scales have.
   * @param {Theme} theme
   * @return {Choice[]}
   * @private
   */
  actionChoices(theme) {
    const { teams } = this;
    /** @param {IssueUpdate} input */
    const update = (input) => () => this.send({ kind: RequestKind.UPDATE, input });
    return [
      {
        label: ActionLabel.ASSIGN,
        icon: glyph(theme, Icon.ASSIGN),
        ...propertyKey(Property.ASSIGN),
        run: () => this.open(Property.ASSIGN),
      },
      {
        label: ActionLabel.UNASSIGN,
        icon: glyph(theme, Icon.UNASSIGN),
        key: LIST_KEYS.UNASSIGN.key,
        run: update({ assigneeId: null }),
      },
      {
        label: ActionLabel.STATUS,
        icon: glyph(theme, Icon.STATUS),
        ...propertyKey(Property.STATUS),
        run: () => this.open(Property.STATUS),
      },
      {
        label: `${this.verb(VerbField.PRIORITY)} priority…`,
        icon: glyph(theme, Icon.PRIORITY_HIGH),
        ...propertyKey(Property.PRIORITY),
        run: () => this.open(Property.PRIORITY),
      },
      ...(commonEstimates(teams).length ? [{
        label: `${this.verb(VerbField.ESTIMATE)} estimate…`,
        icon: glyph(theme, Icon.ESTIMATE),
        ...propertyKey(Property.ESTIMATE),
        run: () => this.open(Property.ESTIMATE),
      }] : []),
      ...(commonCycles(teams).length ? [{
        label: ActionLabel.CYCLE,
        icon: glyph(theme, Icon.CYCLE),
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
   * Handles a key press in the window. Typing in a page with a field filters the page, so its letters are not
   * shortcuts. The digits of pages that number their rows are still shortcuts.
   * @param {KeyEvent} event
   * @param {Context} context
   */
  key(event, context) {
    const rows = this.rows;
    const modifiers = event.modifiers;
    const row = rows.find((candidate) => candidate.key === typedKey(event));
    if (event.key === KeyName.DOWN) {
      this.highlightedRow = (this.highlightedRow + 1) % Math.max(1, rows.length);
      this.reveal(rows);
    } else if (event.key === KeyName.UP) {
      this.highlightedRow = (Math.max(this.highlightedRow, 0) + rows.length - 1) % Math.max(1, rows.length);
      this.reveal(rows);
    } else if (event.key === KeyName.ENTER) {
      rows[this.highlightedRow]?.run();
    } else if ((this.typed() === null || (NUMBERED.includes(this.page) && SINGLE_DIGIT.test(event.key)))
      && noChordModifier(modifiers) && row) {
      row.run();
    } else {
      return;
    }
    context.stop_propagation();
    context.notify();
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
        .child(only && this.targets.length === 1 ? [only.identifier, only.title].join(CHIP_SEPARATOR)
        : issuesName(this.targets)));
  }

  /**
   * Draws the search field or the heading, with the page's keycaps.
   * @param {Theme} theme
   * @private
   */
  head(theme) {
    const field = this.fields[this.page];
    const besideMenu = Boolean(this.props.parent);
    const heading = field ? searchField(theme, field) : div()
      .child(ACTIONS_HEADING);
    return h_flex()
      .h(Height.FIELD)
      .flex_none()
      .px(8)
      .gap(Space.M)
      .items_center()
      .text_color(theme.dim)
      .child(heading)
      .children(field && this.page !== Page.ACTIONS && !besideMenu
        ? [keycaps(theme, propertyKey(/** @type {Property} */ (this.page)).caps)]
        : []);
  }

  /**
   * Draws the rows with a rule or a title between groups, or a line that says nothing matches.
   * @param {Theme} theme
   * @param {Choice[]} rows
   * @private
   */
  rowList(theme, rows) {
    const list = v_flex()
      .id(ElementId.LIST)
      .overflow_y_scroll()
      .track_scroll(this.scroll);
    /**
     * A dialog has a height to fill, and its list takes the height that is left. A popup is as tall as its content,
     * and a list that only flexes there collapses to nothing. In a popup, the list therefore gets its own height.
     */
    const sized = this.asPopup
      ? list.flex_none()
        .h(Math.min(rows.length, this.props.visible ?? PICK_MAX_ROWS) * Height.MENU_ROW + breaksHeight(rows)
          || Height.MENU_ROW)
      : list.flex_1()
        .min_h(0);
    return sized
      .children(rows.flatMap((row, nth) => [
        ...(!hasBreakBefore(rows, nth) ? [] : [row.title ? caption(theme, row.title)
          .h(GROUP_TITLE_HEIGHT_PX) : rule(theme)]),
        commandLine(this, theme, row, nth),
      ]))
      .when(!rows.length, (element) => element.child(div()
        .p(8)
        .text_color(theme.dim)
        .child(NO_MATCH[this.page] ?? NO_ONE_MATCHES)));
  }

  /**
   * Draws the window. The rule under the head crosses the box's padding, so the rule runs from edge to edge.
   * @param {Theme} theme
   */
  render(theme) {
    this.rows = this.choices(theme);
    const rows = this.rows;
    if (this.highlightedRow >= rows.length) this.highlightedRow = 0;
    return boxed(theme, v_flex()
      .id(ElementId.WINDOW)
      .role(ElementRole.DIALOG)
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
      .child(this.head(theme))
      .child(div()
        .id(ElementId.RULE)
        .h(RULE_THICKNESS_PX)
        .mx(-INSET_PX)
        .mb(ROOM_UNDER_RULE_PX)
        .flex_none()
        .bg(theme.border))
      .child(this.rowList(theme, rows));
  }
}
