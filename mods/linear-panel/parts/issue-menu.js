import { closeOverlay } from "herdr";
import { copiesFor } from "../config.js";
import { readAppliedLabelIds, submit, writeAppliedLabelIds } from "../channel.js";
import { Property, RequestKind } from "../enums.js";
import { Icon } from "../icon-names.js";
import { openChoices, openCopyMenu, openLabels, openStartPrompt } from "../popups.js";
import { NAME, isMac } from "../tracker.js";
import { glyph, shortcutCaps } from "../controls.js";
import { takeKeyboard } from "../focus.js";
import { Keycap, PAGE_KEYS, PROPERTIES, commandCap, copyShortcut, matches } from "../lib/keys.js";
import { changeable } from "../lib/teams.js";
import { issuesCaption } from "../lib/text.js";
import { caption, entry, frame, rule } from "./menu.js";
import { SubmenuHost } from "./submenu-host.js";

const MenuId = Object.freeze({ COPY: "copy-menu", ISSUE: "issue-menu" });
/** The ids of the issue menu's entries that are not a property's page. */
const EntryId = Object.freeze({ COPY: "copy", LABELS: "labels", OPEN: "open", START: "start" });
const COPY_LABEL = "Copy";
const LABELS_LABEL = "Labels";
/** @type {readonly Property[]} */
const BEFORE_LABELS = Object.freeze([Property.STATUS, Property.PRIORITY, Property.ASSIGN]);

/** The menu of one issue, which a right-click on its row opens, or of the ticked issues together. */
export class IssueMenu {
  /** @type {Issue[]} */ issues;
  /** @type {Team[]} */ teams;
  /** @type {string} */ myId;
  /** @type {string | null} */ agentName;
  /** @type {Bounds | undefined} */ frame;
  /** @type {Point | undefined} */ origin;
  /** @type {Bounds | undefined} */ row;
  /** @type {OfferedLabels | undefined} */ labels;
  /** @type {string} */ overlay;
  /** True when the menu closed to open another popup, so that the keyboard does not go back to the panel. */
  replaced = false;

  /**
   * `teams` are the teams loaded. Without any, only the priority can be changed. `frame` is the panel's bounds, and the
   * pages opened from this menu stay inside them. `origin` is where the menu itself opened in the panel.
   * @param {Opened<IssueMenuProps>} props
   * @param {Context} context
   */
  constructor({ issues, teams, myId, agentName, frame, origin, row, labels, overlay }, context) {
    this.issues = issues;
    this.teams = teams;
    this.myId = myId;
    this.agentName = agentName ?? null;
    this.frame = frame;
    this.origin = origin;
    this.row = row;
    this.labels = labels;
    this.overlay = overlay;
    this.handle = context.focus_handle();
    this.pages = new SubmenuHost();
    const [issue] = issues;
    if (labels && issue) writeAppliedLabelIds(issue.id, issue.labels.nodes.map((label) => label.id));
    takeKeyboard(this.handle, context);
  }

  properties() {
    const offered = changeable(this.teams);
    return PROPERTIES.filter(({ page }) => offered.includes(page));
  }

  /** @param {(where: Where) => string} open */
  replaceWith(open) {
    this.replaced = true;
    this.pages.close();
    closeOverlay(this.overlay);
    open({ point: this.origin, frame: this.frame });
  }

  /**
   * @param {KeyEvent} event
   * @param {Context} context
   */
  key(event, context) {
    const property = this.properties()
      .find((entry) => matches(event, entry, isMac()));
    if (property) {
      context.stop_propagation();
      this.replaceWith((where) => openChoices(this.issues, this.teams, property.page, this.myId, where));
    } else if (this.labels && matches(event, PAGE_KEYS.LABELS, isMac())) {
      const { labels } = this;
      context.stop_propagation();
      this.replaceWith((where) => this.openPicker(labels, where));
    }
  }

  /**
   * Opens the label picker on the labels the issue has now. The menu's own issue dates from the menu's opening, and an
   * earlier visit to the picker from this menu may have changed its labels.
   * @param {OfferedLabels} labels
   * @param {Where} where
   * @param {string} [parent]
   * @private
   */
  openPicker({ offered, frequent }, where, parent) {
    const issue = /** @type {Issue} */ (this.issues[0]);
    const applied = readAppliedLabelIds(issue.id) ?? [];
    const nodes = offered.filter((label) => applied.includes(label.id));
    return openLabels({ ...issue, labels: { ...issue.labels, nodes } }, offered, frequent, where, { parent });
  }

  /**
   * Returns where a page opens beside the entry at `bounds`. Without the entry's bounds, the page opens at the pointer.
   * @param {Bounds} [bounds]
   * @return {Where}
   * @private
   */
  besideEntry(bounds) {
    return bounds ? { beside: bounds, frame: this.frame, gap: 0 } : { frame: this.frame };
  }

  /**
   * Draws an entry that opens a page beside the menu on a click, or once the pointer rests on the entry.
   * @param {Theme} theme
   * @param {string} id
   * @param {NativeElement} icon
   * @param {string} label
   * @param {string[] | null} caps
   * @param {(bounds?: Bounds) => string} openPage
   * @private
   */
  pageEntry(theme, id, icon, label, caps, openPage) {
    return entry(theme, id, icon, label, { caps, arrow: true, highlighted: this.pages.highlightedEntryId() === id })
      .on_mouse_move((event, context) => this.pages.rest(id, event.bounds, openPage, context))
      .on_click((_event, context) => this.pages.turnTo(id, openPage, context));
  }

  /**
   * Draws an entry that runs `action` on a click.
   * @param {Theme} theme
   * @param {string} id
   * @param {NativeElement} icon
   * @param {string} label
   * @param {OnClick} action
   * @param {string[]} [caps]
   * @private
   */
  actionEntry(theme, id, icon, label, action, caps) {
    return entry(theme, id, icon, label, { caps, highlighted: this.pages.highlightedEntryId() === id })
      .on_mouse_move((event, context) => this.pages.rest(id, event.bounds, null, context))
      .on_click(action);
  }

  /**
   * Draws a rule, then the entry that starts an agent on the issue.
   *
   * shortcut: The Start prompt opens under the place the row had at the right-click. After a reload that moved the
   * row, the prompt opens where the row was. Get the row's current place from the panel if users notice.
   * @param {Theme} theme
   * @param {Issue} issue
   * @param {string} agentName
   * @private
   */
  startEntries(theme, issue, agentName) {
    return [
      rule(theme),
      this.actionEntry(theme, EntryId.START, glyph(theme, Icon.BOT), `Start with ${agentName}…`,
        () => this.replaceWith((where) =>
          openStartPrompt(issue, this.row ? { below: this.row, frame: this.frame, gap: 0 } : where, agentName))),
    ];
  }

  /**
   * Draws the properties' entries, with Labels after Assignee as in Linear's own menu.
   * @param {Theme} theme
   * @private
   */
  propertyEntries(theme) {
    const { issues, teams, myId, labels, overlay } = this;
    const entries = this.properties()
      .map((property) =>
        this.pageEntry(theme, property.page, glyph(theme, property.icon), property.label, shortcutCaps(property),
          (bounds) => openChoices(issues, teams, property.page, myId, this.besideEntry(bounds), { parent: overlay })));
    if (labels) {
      const afterAssignee = this.properties().filter(({ page }) => BEFORE_LABELS.includes(page)).length;
      entries.splice(afterAssignee, 0, this.pageEntry(theme, EntryId.LABELS, glyph(theme, Icon.LABEL), LABELS_LABEL,
        shortcutCaps(PAGE_KEYS.LABELS), (bounds) => this.openPicker(labels, this.besideEntry(bounds), overlay)));
    }
    return entries;
  }

  /** @param {Theme} theme */
  render(theme) {
    const { issues, agentName, overlay } = this;
    const [issue] = issues;
    const isSingle = issue !== undefined && issues.length === 1;
    return frame(theme, MenuId.ISSUE, this.handle)
      .on_mouse_move(this.pages.noteMenuBounds)
      .on_size_change((_size, context) => this.pages.followZoom(context))
      .on_hover((hovered, context) => { if (!hovered) this.pages.leave(context); })
      .on_key_down((event, context) => this.key(event, context))
      .child(caption(theme, issuesCaption(issues)))
      .children(this.propertyEntries(theme))
      .child(rule(theme))
      .child(this.pageEntry(theme, EntryId.COPY, glyph(theme, Icon.CLIPBOARD), COPY_LABEL, null,
        (bounds) => openCopyMenu(issues, this.besideEntry(bounds), overlay)))
      .when(isSingle, (element) => element
        .child(this.actionEntry(theme, EntryId.OPEN, glyph(theme, Icon.EXTERNAL_LINK), `Open in ${NAME}`, () => {
          this.pages.close();
          submit({ overlay }, issues, { kind: RequestKind.OPEN });
        }, [commandCap(isMac()), Keycap.CLICK])))
      .children(isSingle && agentName !== null ? this.startEntries(theme, issue, agentName) : []);
  }
}

/** The issue menu's Copy page. */
export class CopyMenu {
  /**
   * @param {Opened<CopyMenuProps>} props
   * @param {Context} context
   */
  constructor(props, context) {
    this.props = props;
    this.entries = copiesFor(props.issues.length);
    this.handle = context.focus_handle();
    takeKeyboard(this.handle, context);
  }

  /** @param {CopyWhat} what */
  copy(what) {
    submit(this.props, this.props.issues, { kind: RequestKind.COPY, what });
  }

  /**
   * @param {KeyEvent} event
   * @param {Context} context
   */
  key(event, context) {
    const what = copyShortcut(event, isMac());
    if (!what || !this.entries.some((offered) => offered.what === what)) return;
    context.stop_propagation();
    this.copy(what);
  }

  /** @param {Theme} theme */
  render(theme) {
    return frame(theme, MenuId.COPY, this.handle)
      .on_key_down((event, context) => this.key(event, context))
      .children(this.entries.map(({ what, icon: name, label, shortcut }) =>
        entry(theme, what, glyph(theme, name), label, { caps: shortcutCaps(shortcut) })
          .on_click(() => this.copy(what))));
  }
}
