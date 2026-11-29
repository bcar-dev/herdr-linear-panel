// The panel: the signed-in user's issues by view, grouped by status, and what can be done to them. It holds what is
// shown and answers the clicks and keys; panel-view.js draws it, and requests.js runs the changes. The popups
// (popups.js) send their requests through channel.js
import { svg } from "gpui-kit";
import { ScrollHandle } from "gpui-base";
import * as api from "../api.js";
import * as channel from "../channel.js";
import * as dock from "../dock.js";
import { checking, knownAgents } from "herdr";
import { COMPLETED, ORDERINGS, RELOAD_EVERY_MS, VIEWS, icon } from "../config.js";
import { Completed, Ordering, RequestKind, Totals, ViewKey } from "../enums.js";
import { isMac, openPage } from "../tracker.js";
import { focusSoon, activeColor, roundButton } from "../ui.js";
import { readSetting, writeSetting } from "../lib/cache.js";
import { Drag } from "../lib/drag.js";
import { filters, groups } from "../lib/listing.js";
import { commandDown } from "../lib/keys.js";
import { Selection } from "../lib/selection.js";
import { pickAgent } from "../lib/start.js";
import { Hints } from "./hints.js";
import { Loader } from "./loader.js";
import { IssuePage, SLIDE_MS } from "./issue-page.js";
import { Openers } from "./openers.js";
import { drawPanel } from "./panel-view.js";
import { issuePageKey, listKey } from "./panel-keys.js";
import { Requests } from "./requests.js";
import { Setup } from "./setup.js";
import { Store } from "./store.js";
import { Height, ICON_PX } from "../style.js";

const PAGE_APPEAR_DELAY_MS = 30;
const PAGE_RELEASE_DELAY_MS = SLIDE_MS + 60;
const PAGE_SETTLE_DELAY_MS = SLIDE_MS + 40;

const StoredBoolean = Object.freeze({ OFF: "0", ON: "1" });
/** @typedef {typeof StoredBoolean[keyof typeof StoredBoolean]} StoredBoolean */

/**
 * Returns the stored setting when it is the id of one of the options
 * @template {string} T
 * @param {string} name
 * @param {NamedOption<T>[]} options
 */
function stored(name, options) {
  return options.find(({ id }) => id === readSetting(name))?.id;
}

/** @param {string} name */
function storedNames(name) {
  try {
    const names = JSON.parse(readSetting(name) ?? "[]");
    return Array.isArray(names) ? names.filter((entry) => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

export class Panel {
  /** @type {Agent[]} the programs the user can start. Read once: Herdr asks a shell for them */
  agents = [];
  /** @type {Bounds | undefined} the panel's bounds in the window, as of the last pointer move */
  frame;
  /** @type {IssuePage | null} */
  issuePage = null;
  /** @type {string | null} */
  hoveredControl = null;
  /** @type {string | null} */
  highlightedId = null;
  /** @type {Point | undefined} */
  pointer;
  /** @type {Point | undefined} */
  pressedAt;
  /** @type {Bounds | undefined} */
  pressedBounds;
  // The panel keeps its focused look while it takes the keyboard back from a popup
  retaking = false;
  /** @type {string[]} the issues in the order drawn, for a Shift+click to span: not those of a folded group */
  visibleIds = [];
  scroll = ScrollHandle.new();
  loader = new Loader((context) => this.load(context));

  /**
   * @param {PanelProps} settings
   * @param {Context} context
   */
  constructor(settings, context) {
    this.settings = settings;
    this.requests = new Requests(this);
    api.configure(settings.api, (ms) => new Promise((resolve) => context.timer.after(ms, () => resolve())));
    this.view = stored("view", VIEWS) ?? ViewKey.CYCLE;
    this.display = {
      by: stored("order", ORDERINGS) ?? Ordering.PRIORITY,
      reversed: readSetting("reversed") === StoredBoolean.ON,
      recency: readSetting("recency") !== StoredBoolean.OFF,
      completed: stored("completed", COMPLETED) ?? Completed.WEEK,
    };
    this.totals = readSetting("totals") === Totals.COUNT ? Totals.COUNT : Totals.POINTS;
    this.folded = new Set(storedNames("folded"));
    this.store = new Store();
    this.openers = new Openers(this);
    this.selection = new Selection();
    this.drag = new Drag();
    this.hints = new Hints(() => channel.popups().length > 0);
    this.setup = new Setup();
    this.handle = context.focus_handle();
    channel.reset();
    this.keyboardAt = channel.keyboardGivenBackAt();
    // `herdr-app check` draws the panel once and ends: work started now would outlive it
    if (checking()) return;
    context.spawn(async (context) => {
      try {
        this.agents = await knownAgents();
      } catch (error) {
        this.requests.fail("Could not list the agents", error);
      }
      context.notify();
    });
    this.poll(context);
    context.timer.every(RELOAD_EVERY_MS, (context) => this.poll(context));
  }

  /**
   * Loads the issues while the panel shows. The first load shows a spinner, a catch-up does not
   * @param {Context} context
   */
  poll(context) {
    if (!dock.isShown() || Date.now() < this.loader.pausedUntil) return;
    if (this.loader.loadedAt === 0) {
      this.loader.reload(context);
    } else {
      this.loader.reloadQuietly(context);
    }
  }

  ticked() {
    const loaded = this.store.issuesById();
    return this.selection.list()
      .flatMap((id) => loaded.get(id) ?? []);
  }

  sections() {
    return groups(this.store.issues[this.view], this.display);
  }

  /** @param {Issue[]} issues */
  inListOrder(issues) {
    const order = this.sections()
      .flatMap((group) => group.issues.map((issue) => issue.id));
    return [...issues].sort((first, second) => order.indexOf(first.id) - order.indexOf(second.id));
  }

  /**
   * Reloads at the user's request (R or the reload button), including what the panel otherwise loads once per run: the
   * teams, projects and labels
   * @param {Context} context
   */
  refresh(context) {
    this.store.askAgainWhenNeeded();
    this.loader.reload(context);
  }

  /** @param {Context} context */
  async load(context) {
    const { store } = this;
    const viewer = await api.issues(filters(this.display.completed, Date.now()));
    store.apply(viewer);
    this.selection.keepOnly(new Set(store.issues[this.view].map((issue) => issue.id)));
    this.requests.settle(store.loadProjects(), "the projects", context);
    this.requests.settle(store.loadAllIssueLabels(), "the labels of an issue", context);
    // Issues wait for a team never loaded before. Otherwise they show with the cached teams, updated when the answer
    // comes
    const unseen = store.hasUnseenTeams();
    const teams = store.loadTeams();
    if (!teams) return;
    if (unseen) return teams;
    this.requests.settle(teams, "the teams", context);
  }

  /**
   * Takes the keyboard back once a popup opened from the panel has gone (channel.js), unless another popup is still
   * open. Herdr hands the keyboard to the terminal a few milliseconds after a popup closes, whoever had it before:
   * the panel takes it again right after, several times because the moment is not known (`focusSoon`). It cannot take
   * it here, while drawing. Meanwhile it keeps its focused look (`retaking`), so its outline does not blink
   * @param {Context} context
   */
  retake(context) {
    const at = channel.keyboardGivenBackAt();
    if (!at || at === this.keyboardAt) return;
    this.keyboardAt = at;
    this.retaking = true;
    // The panel never heard the keys let go while the popup had the keyboard
    this.hints.forgetKeys();
    const take = () => { if (!channel.popups().length && !this.issuePage?.comments.edited) this.handle.focus(); };
    focusSoon(context, take, (context) => {
      this.retaking = false;
      context.notify();
    });
  }

  /**
   * @param {Partial<Display>} change
   * @param {Context} context
   */
  redisplay(change, context) {
    Object.assign(this.display, change);
    writeSetting("order", this.display.by);
    writeSetting("reversed", this.display.reversed ? StoredBoolean.ON : StoredBoolean.OFF);
    writeSetting("recency", this.display.recency ? StoredBoolean.ON : StoredBoolean.OFF);
    writeSetting("completed", this.display.completed);
    if (change.completed) this.loader.reload(context);
  }

  /**
   * @param {ViewKey} view
   * @param {Context} context
   */
  show(view, context) {
    this.view = view;
    this.selection = new Selection();
    this.highlightedId = null;
    this.hoveredControl = null;
    this.hints.clear();
    writeSetting("view", view);
    context.notify();
  }

  agent() {
    return pickAgent(this.agents, this.settings.agent);
  }

  /**
   * @param {KeyEvent} event
   * @param {Context} context
   */
  key(event, context) {
    if (this.loader.needsKey) return;
    if (this.issuePage) {
      issuePageKey(this, this.issuePage, event, context);
    } else {
      listKey(this, event, context);
    }
  }

  /**
   * @param {Issue} issue
   * @param {boolean} hovered
   * @param {Context} context
   */
  hover(issue, hovered, context) {
    const highlightedId = hovered ? issue.id : this.highlightedId === issue.id ? null : this.highlightedId;
    if (highlightedId === this.highlightedId) return;
    this.highlightedId = highlightedId;
    context.notify();
  }

  /**
   * @param {Issue} issue
   * @param {boolean} extend
   * @param {Context} context
   */
  tick(issue, extend, context) {
    this.selection.click(issue.id, extend, this.visibleIds);
    context.notify();
  }

  // shortcut: Herdr scrolls to a child of the list only, which is a group, so in a group taller than the list the
  // highlighted row can stay out of sight; reveal the row itself if Herdr ever scrolls to a nested child
  /**
   * @param {1 | -1} by
   * @param {Context} context
   */
  moveCursor(by, context) {
    const ids = this.visibleIds;
    if (!ids.length) return;
    const from = this.highlightedId === null ? -1 : ids.indexOf(this.highlightedId);
    const to = from < 0 ? (by > 0 ? 0 : ids.length - 1) : Math.min(ids.length - 1, Math.max(0, from + by));
    const id = ids[to] ?? null;
    this.highlightedId = id;
    this.scroll.scroll_to_item(this.sections()
      .findIndex((group) => group.issues.some((issue) => issue.id === id)));
    context.notify();
  }

  /**
   * @param {string} id
   * @param {boolean} hovered
   * @param {Context} context
   */
  hoverControl(id, hovered, context) {
    const hoveredControl = hovered ? id : this.hoveredControl === id ? null : this.hoveredControl;
    if (hoveredControl === this.hoveredControl) return;
    this.hoveredControl = hoveredControl;
    context.notify();
  }

  /**
   * Loads how long the issue stayed in each status, for the status mark's tooltip
   * @param {Issue} issue
   * @param {Context} context
   */
  loadStatusHistory(issue, context) {
    this.requests.settle(this.store.loadStatusHistory(issue), "the status history", context);
  }

  /**
   * Loads the points planned in an upcoming cycle, for its tooltip
   * @param {Cycle} cycle
   * @param {Context} context
   */
  loadPlannedPoints(cycle, context) {
    this.requests.settle(this.store.loadPlannedPoints(cycle, this.loader.loadedAt), "the planned points", context);
  }

  /**
   * Loads what the issue's merge requests changed and who reviewed them, for their tooltip
   * @param {Issue} issue
   * @param {Context} context
   */
  loadMergeDetails(issue, context) {
    this.requests.settle(this.store.loadMergeDetails(issue, this.loader.loadedAt), "the merge request details",
      context);
  }

  /**
   * Until the labels arrive, a press that wants the label picker only asks for them and opens nothing
   * @param {string} teamId
   * @param {Context} context
   */
  loadLabels(teamId, context) {
    this.requests.settle(this.store.loadLabels(teamId), "the labels", context);
  }

  /**
   * @param {StatusGroup} group
   * @param {Context} context
   */
  fold(group, context) {
    const name = group.state.name;
    if (!this.folded.delete(name)) {
      this.folded.add(name);
      this.selection.untick(group.issues.map((issue) => issue.id));
    }
    writeSetting("folded", JSON.stringify([...this.folded]));
    context.notify();
  }

  /** @param {Context} context */
  switchTotals(context) {
    this.totals = this.totals === Totals.COUNT ? Totals.POINTS : Totals.COUNT;
    writeSetting("totals", this.totals);
    context.notify();
  }

  /**
   * Makes an element a control of its own: a press on it gives the panel the keyboard, notes where it was pressed
   * (`pressedBounds`, where the popups it opens go), is not the start of a drag, and ends one left hanging by a release
   * outside the panel. `action(context, event)` runs on a click. `role` is what a screen reader announces it as
   * @param {NativeElement} element
   * @param {(context: Context, event: ClickEvent) => void} action
   * @param {Role} [role]
   */
  control(element, action, role = "button") {
    return element
      .role(role)
      .on_mouse_down("left",
        (event, context) => {
          context.stop_propagation();
          this.hints.press(context);
          this.handle.focus();
          if (this.issuePage) this.issuePage.commentHasKeyboard = false;
          this.drag.cancel();
          this.pressedAt = event.position;
          this.pressedBounds = event.bounds;
        })
      .on_click((event, context) => { context.stop_propagation(); action(context, event); });
  }

  /**
   * @param {StatusGroup} group
   * @param {Context} context
   */
  aim(group, context) {
    if (this.drag.pressed === null) return;
    const isOwnGroup = this.store.issuesById()
      .get(this.drag.pressed)?.state.name === group.state.name;
    if (this.drag.aim(group.state.name, isOwnGroup)) context.notify();
  }

  /**
   * Ends a press on a row. On the pressed row, before anything was carried, it ends a click: it opens the issue's page,
   * or the issue in the tracker with the command key held. Otherwise it is a drop
   * @param {Issue} issue
   * @param {StatusGroup} group
   * @param {Context} context
   * @param {MouseButtonEvent} event
   */
  release(issue, group, context, event) {
    if (!this.drag.clicked(issue.id)) return this.drop(group, context);
    this.drag.cancel();
    if (commandDown(event.modifiers, isMac())) {
      openPage(issue.url);
    } else {
      this.openIssuePage(issue, context);
    }
  }

  /**
   * Slides the issue's page in from the right: it is drawn first at the panel's edge, and a moment later where it
   * stays, which is what the page's transition animates
   * @param {Issue} issue
   * @param {Context} context
   */
  openIssuePage(issue, context) {
    this.hints.clear();
    const page = new IssuePage(this, issue, context);
    this.issuePage = page;
    this.loadLabels(issue.team.id, context);
    context.notify();
    context.timer.after(PAGE_APPEAR_DELAY_MS, (context) => {
      if (this.issuePage !== page) return;
      page.shown = true;
      context.notify();
      context.timer.after(PAGE_SETTLE_DELAY_MS, (context) => {
        if (this.issuePage !== page || !page.shown) return;
        page.settled = true;
        this.highlightedId = null;
        this.hoveredControl = null;
        context.notify();
      });
    });
  }

  // shortcut: a comment's text tells no blur, so `commentHasKeyboard` ends on a press elsewhere only, not when a key of
  // Herdr moves the keyboard away; track its focus if Herdr ever reports it
  pageHasKeyboard() {
    return Boolean(this.issuePage && (this.issuePage.focusedFieldCount > 0 || this.issuePage.commentHasKeyboard));
  }

  /** @param {Context} context */
  closeIssuePage(context) {
    const page = this.issuePage;
    if (!page?.shown) return;
    page.shown = false;
    page.settled = false;
    this.hints.clear();
    context.notify();
    context.timer.after(PAGE_RELEASE_DELAY_MS, (context) => {
      if (this.issuePage !== page || page.shown) return;
      page.release();
      this.issuePage = null;
      context.notify();
    });
  }

  /**
   * @param {StatusGroup} group
   * @param {Context} context
   */
  drop(group, context) {
    const pressed = this.drag.drop();
    const loaded = this.store.issuesById();
    context.notify();
    if (pressed === null) return;
    const dragged = this.selection.has(pressed) ? this.selection.list() : [pressed];
    const ids = dragged.filter((id) => loaded.get(id)?.state.name !== group.state.name);
    if (ids.length) this.requests.perform({ kind: RequestKind.STATUS, ids, name: group.state.name }, context);
  }

  /**
   * Under the pointer the icon goes brighter and the circle around it stays as it is. A hover style does not recolor an
   * icon, whose color is set when the element is built, so the panel notes which button is under the pointer
   * (`hoveredControl`)
   * @param {Theme} theme
   * @param {{ id: string, name: string, label: string, action: (context: Context) => void, caps?: string[],
   *   glyphPx?: number, size?: number, bordered?: boolean, side?: Tooltip["side"] }} button
   */
  iconButton(theme, { id, name, label, action, caps = [], glyphPx = ICON_PX,
    size = Height.ICON_BUTTON, bordered = true, side }) {
    const circle = roundButton(id, size)
      .when(bordered, (element) => element.border_1()
        .border_color(theme.border));
    const hover = (/** @type {boolean} */ hovered, /** @type {Context} */ context) =>
      this.hoverControl(id, hovered, context);
    return this.control(this.hints.on(circle, label, { caps, side, id, hover }), action)
      .child(svg(icon(name))
        .size(glyphPx)
        .text_color(activeColor(theme, this.hoveredControl === id || channel.popupAnchorId() === id)));
  }

  /**
   * @param {Theme} theme
   * @param {Context} context
   */
  render(theme, context) {
    this.hints.begin();
    // A popup open over the panel takes the pointer: no tooltip stays up or comes up meanwhile, since the control it
    // hangs from is never told the pointer left
    if (channel.popups().length) this.hints.clear();
    this.requests.serveRequests(context);
    this.retake(context);
    const sections = this.sections();
    this.visibleIds = sections.filter((group) => !this.folded.has(group.state.name))
      .flatMap((group) => group.issues.map((issue) => issue.id));
    return drawPanel(this, theme, sections);
  }
}
