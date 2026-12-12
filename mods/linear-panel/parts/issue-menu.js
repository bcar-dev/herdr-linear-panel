import { closeOverlay } from "herdr";
import { copiesFor } from "../config.js";
import { submit } from "../channel.js";
import { RequestKind } from "../enums.js";
import { Icon } from "../icon-names.js";
import { openChoices, openCopyMenu, openStartPrompt } from "../popups.js";
import { NAME, isMac } from "../tracker.js";
import { chordCaps, glyph } from "../controls.js";
import { takeKeyboard } from "../focus.js";
import { Keycap, PROPERTIES, copyShortcut, noChordModifier, typedKey } from "../lib/keys.js";
import { changeable } from "../lib/teams.js";
import { issuesName } from "../lib/text.js";
import { caption, entry, frame, rule } from "./menu.js";
import { SubmenuHost } from "./submenu-host.js";

const MenuId = Object.freeze({ COPY: "copy-menu", ISSUE: "issue-menu" });
/** The ids of the issue menu's entries that are not a property's page. */
const EntryId = Object.freeze({ COPY: "copy", OPEN: "open", START: "start" });
const COPY_LABEL = "Copy";
/** The text between an issue's identifier and its title in the menu's caption. */
const CAPTION_SEPARATOR = " · ";

/** The menu of one issue, which a right-click on its row opens, or of the ticked issues together. */
export class IssueMenu {
  /** @type {Issue[]} */ issues;
  /** @type {Team[]} */ teams;
  /** @type {string} */ myId;
  /** @type {string | null} */ agentName;
  /** @type {Bounds | undefined} */ frame;
  /** @type {Point | undefined} */ origin;
  /** @type {Bounds | undefined} */ row;
  /** @type {string} */ overlay;
  /** True when the menu closed to open another popup, so that the keyboard does not go back to the panel. */
  replaced = false;

  /**
   * `teams` are the teams loaded. Without any, only the priority can be changed. `frame` is the panel's bounds, and the
   * pages opened from this menu stay inside them. `origin` is where the menu itself opened in the panel.
   * @param {Opened<IssueMenuProps>} props
   * @param {Context} context
   */
  constructor({ issues, teams, myId, agentName, frame, origin, row, overlay }, context) {
    this.issues = issues;
    this.teams = teams;
    this.myId = myId;
    this.agentName = agentName ?? null;
    this.frame = frame;
    this.origin = origin;
    this.row = row;
    this.overlay = overlay;
    this.handle = context.focus_handle();
    this.pages = new SubmenuHost();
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
    const modifiers = event.modifiers;
    const property = this.properties()
      .find(({ key }) => key === typedKey(event));
    if (property && noChordModifier(modifiers)) {
      context.stop_propagation();
      this.replaceWith((where) => openChoices(this.issues, this.teams, property.page, this.myId, where));
    }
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

  /** @param {Theme} theme */
  render(theme) {
    const { issues, teams, myId, agentName, overlay } = this;
    const [issue] = issues;
    const isSingle = issue !== undefined && issues.length === 1;
    return frame(theme, MenuId.ISSUE, this.handle)
      .on_mouse_move(this.pages.noteMenuBounds)
      .on_size_change((_size, context) => this.pages.followZoom(context))
      .on_hover((hovered, context) => { if (!hovered) this.pages.leave(context); })
      .on_key_down((event, context) => this.key(event, context))
      .child(caption(theme, isSingle ? [issue.identifier, issue.title].join(CAPTION_SEPARATOR) : issuesName(issues)))
      .children(this.properties()
        .map(({ page, icon: name, label, caps }) =>
          this.pageEntry(theme, page, glyph(theme, name), label, caps,
            (bounds) => openChoices(issues, teams, page, myId, this.besideEntry(bounds), { parent: overlay }))))
      .child(rule(theme))
      .child(this.pageEntry(theme, EntryId.COPY, glyph(theme, Icon.CLIPBOARD), COPY_LABEL, null,
        (bounds) => openCopyMenu(issues, this.besideEntry(bounds), overlay)))
      .when(isSingle, (element) => element
        .child(this.actionEntry(theme, EntryId.OPEN, glyph(theme, Icon.EXTERNAL_LINK), `Open in ${NAME}`, () => {
          this.pages.close();
          submit({ overlay }, issues, { kind: RequestKind.OPEN });
        }, chordCaps([Keycap.CLICK]))))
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
      .children(this.entries.map(({ what, icon: name, label, keys }) =>
        entry(theme, what, glyph(theme, name), label, { caps: keys && chordCaps(keys) })
          .on_click(() => this.copy(what))));
  }
}
