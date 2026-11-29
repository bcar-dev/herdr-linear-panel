// The menu of one issue (a right-click on its row), or of the ticked issues together, and its Copy page
import { svg } from "gpui-kit";
import { closeOverlay } from "herdr";
import { copiesFor, shipped } from "../config.js";
import { submit } from "../channel.js";
import { RequestKind } from "../enums.js";
import { openChoices, openCopyMenu, openStartPrompt } from "../popups.js";
import { NAME, isMac } from "../tracker.js";
import { GLYPH_SIZE_PX, chordCaps, glyph, takeKeyboard } from "../ui.js";
import { PROPERTIES, copyShortcut, spelled, noChordModifier } from "../lib/keys.js";
import { changeable } from "../lib/teams.js";
import { issuesName } from "../lib/text.js";
import { caption, entry, frame, rule } from "./menu.js";
import { SubmenuHost } from "./submenu-host.js";

export class IssueMenu {
  /** @type {Issue[]} */ issues;
  /** @type {Team[]} */ teams;
  /** @type {string} */ myId;
  /** @type {string | null} */ agentName;
  /** @type {Bounds | undefined} */ frame;
  /** @type {Point | undefined} */ origin;
  /** @type {Bounds | undefined} */ row;
  /** @type {string} */ overlay;
  // Set when the menu only made way for another page: the keyboard does not go back to the panel
  replaced = false;

  /**
   * `teams` are those loaded: without any, only the priority can be changed. `frame` is the panel's bounds, which the
   * pages opened from here stay inside, and `origin` where the menu itself opened in it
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
      .find(({ key }) => key === spelled(event));
    if (property && noChordModifier(modifiers)) {
      context.stop_propagation();
      this.replaceWith((where) => openChoices(this.issues, this.teams, property.page, this.myId, where));
    }
  }

  /** @param {Theme} theme */
  render(theme) {
    const { issues, teams, myId, agentName, overlay } = this;
    const [issue] = issues;
    const single = issue !== undefined && issues.length === 1;
    /**
     * Without the entry's bounds, the page opens at the pointer
     * @param {Bounds} [bounds]
     */
    const beside = (bounds) => (bounds ? { beside: bounds, frame: this.frame, gap: 0 } : { frame: this.frame });
    /**
     * @param {string} id
     * @param {NativeElement} icon
     * @param {string} label
     * @param {string[] | null} caps
     * @param {(bounds?: Bounds) => string} opens
     */
    const paged = (id, icon, label, caps, opens) =>
      entry(theme, id, icon, label, { caps, arrow: true, lit: this.pages.litEntryId() === id })
        .on_mouse_move((event, context) => this.pages.rest(id, event.bounds, opens, context))
        .on_click((_event, context) => this.pages.turnTo(id, opens, context));
    /**
     * @param {string} id
     * @param {NativeElement} icon
     * @param {string} label
     * @param {OnClick} action
     * @param {string[]} [caps]
     */
    const plain = (id, icon, label, action, caps) =>
      entry(theme, id, icon, label, { caps, lit: this.pages.litEntryId() === id })
        .on_mouse_move((event, context) => this.pages.rest(id, event.bounds, null, context))
        .on_click(action);
    return frame(theme, "issue-menu", this.handle)
      .on_mouse_move(this.pages.noteMenuBounds)
      .on_size_change((_size, context) => this.pages.followZoom(context))
      .on_hover((hovered, context) => { if (!hovered) this.pages.leave(context); })
      .on_key_down((event, context) => this.key(event, context))
      .child(caption(theme, single ? `${issue.identifier} · ${issue.title}` : issuesName(issues)))
      .children(this.properties()
        .map(({ page, icon: name, label, caps }) =>
          paged(page, glyph(theme, name), label, caps,
            (bounds) => openChoices(issues, teams, page, myId, beside(bounds), { parent: overlay }))))
      .child(rule(theme))
      .child(paged("copy", glyph(theme, "clipboard"), "Copy", null,
        (bounds) => openCopyMenu(issues, beside(bounds), overlay)))
      .when(single, (element) => element
        .child(plain("open", glyph(theme, "external-link"), `Open in ${NAME}`,
          () => { this.pages.close(); submit({ overlay }, issues, { kind: RequestKind.OPEN }); },
          chordCaps(["Click"]))))
      .children(single && agentName !== null ? [
        rule(theme),
        plain("start", svg(shipped("terminal"))
          .size(GLYPH_SIZE_PX)
          .text_color(theme.muted), `Start with ${agentName}…`,
        // shortcut: the row's place is the one at the right-click, so a list that reloads meanwhile and moves the row
        // opens the field where the row was; ask the panel for the row's place then if it shows
        () => this.replaceWith((where) =>
          openStartPrompt(issue, this.row ? { below: this.row, frame: this.frame, gap: 0 } : where, agentName))),
      ] : []);
  }
}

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
    if (what && this.entries.some((offered) => offered.what === what)) { context.stop_propagation(); this.copy(what); }
  }

  /** @param {Theme} theme */
  render(theme) {
    return frame(theme, "copy-menu", this.handle)
      .on_key_down((event, context) => this.key(event, context))
      .children(this.entries.map(({ what, icon: name, label, keys }) =>
        entry(theme, what, glyph(theme, name), label, { caps: keys && chordCaps(keys) })
          .on_click(() => this.copy(what))));
  }
}
