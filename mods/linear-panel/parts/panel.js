import { ScrollHandle } from "gpui-base";
import * as api from "../api.js";
import * as channel from "../channel.js";
import * as dock from "../dock.js";
import { checking, knownAgents } from "herdr";
import { RELOAD_EVERY_MS, VIEWS } from "../config.js";
import { RequestKind, Totals } from "../enums.js";
import { isMac, openPage } from "../tracker.js";
import { focusSoon } from "../focus.js";
import { isUpcoming } from "../lib/cycles.js";
import { readCustomViews } from "../lib/custom-views.js";
import { Drag } from "../lib/drag.js";
import { filters, groups } from "../lib/listing.js";
import { commandDown } from "../lib/keys.js";
import { Selection } from "../lib/selection.js";
import { pickAgent } from "../lib/start.js";
import { Hints } from "./hints.js";
import { Keyboard } from "./keyboard.js";
import { Loader } from "./loader.js";
import { Openers } from "./openers.js";
import { drawPanel } from "./panel-view.js";
import { issuePageKey, listKey } from "./panel-keys.js";
import { Requests } from "./requests.js";
import { Setup } from "./setup.js";
import { Store } from "./store.js";
import { savedChoices, saveDisplay, saveFolded, saveTotals, saveView } from "./panel-settings.js";
import { iconButton, pressable } from "./panel-controls.js";
import { slideIn, slideOut } from "./page-slide.js";

const LoadName = Object.freeze({
  ISSUE_LABELS: "the labels of an issue",
  LABELS: "the labels",
  MERGE_DETAILS: "the merge request details",
  PLANNED_POINTS: "the planned points",
  PROJECTS: "the projects",
  STATUS_HISTORY: "the status history",
  TEAMS: "the teams",
  VIEW_NAMES: "the names of the custom views",
});
const AGENTS_FAILED = "Could not list the agents";

/**
 * The panel shows the signed-in user's issues by view, grouped by status, and the actions that change them. It holds
 * what is shown and handles the clicks and keys. `drawPanel` in panel-view.js draws it, and requests.js runs the
 * changes. The popups of popups.js send their requests through channel.js.
 */
export class Panel {
  /** @type {Agent[]} The programs the user can start. Read once, because Herdr runs a shell to list them. */
  agents = [];
  /** @type {Bounds | undefined} The panel's bounds in the window, as of the last pointer move. */
  frame;
  /** @type {import("./issue-page.js").IssuePage | null} */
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
  /** True while the panel takes the keyboard back from a popup. The panel keeps its focused look meanwhile. */
  retaking = false;
  /** @type {string[]} The ids of the issues in drawn order, for a Shift+click to span. Folded groups add none. */
  visibleIds = [];
  scroll = ScrollHandle.new();
  loader = new Loader((context) => this.load(context));

  /**
   * Under `herdr-app check`, which draws the panel once and ends, the constructor starts no background work, because
   * that work would outlive the check.
   * @param {PanelProps} settings
   * @param {Context} context
   */
  constructor(settings, context) {
    this.settings = settings;
    this.requests = new Requests(this);
    api.configure(settings.api, (ms) => new Promise((resolve) => context.timer.after(ms, () => resolve())));
    const { views, problem } = readCustomViews(settings.custom_views);
    this.customViews = views;
    this.settingsProblem = problem;
    /** The views in the order of their digit shortcuts. @type {readonly { id: string }[]} */
    this.views = [...VIEWS, ...views];
    const saved = savedChoices(this.views);
    this.view = saved.view;
    this.display = saved.display;
    this.totals = saved.totals;
    this.folded = saved.folded;
    this.store = new Store();
    this.openers = new Openers(this);
    this.selection = new Selection();
    this.drag = new Drag();
    this.hints = new Hints(() => channel.popups().length > 0);
    this.setup = new Setup();
    this.handle = context.focus_handle();
    this.keyboard = new Keyboard(this.handle, () => channel.popups().length > 0 || this.pageHasKeyboard());
    channel.reset();
    this.keyboardAt = channel.keyboardGivenBackAt();
    if (checking()) return;
    context.spawn(async (context) => {
      try {
        this.agents = await knownAgents();
      } catch (error) {
        this.requests.fail(AGENTS_FAILED, error);
      }
      context.notify();
    });
    this.poll(context);
    context.timer.every(RELOAD_EVERY_MS, (context) => this.poll(context));
  }

  /**
   * Loads the issues while the panel shows. The first load shows the busy look, and each later load runs without it.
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

  /** Returns the ticked issues. Each one is loaded, because every load unticks the issues it no longer has. */
  ticked() {
    const loaded = this.store.issuesById();
    return this.selection.list()
      .map((id) => /** @type {Issue} */ (loaded.get(id)));
  }

  sections() {
    return groups(this.store.issuesIn(this.view), this.display);
  }

  /** @param {Issue[]} issues */
  inListOrder(issues) {
    const order = this.sections()
      .flatMap((group) => group.issues.map((issue) => issue.id));
    return [...issues].sort((first, second) => order.indexOf(first.id) - order.indexOf(second.id));
  }

  /**
   * Reloads when the user presses R or the reload button. This reload also fetches again what the panel otherwise
   * loads once per run: the teams, projects and labels.
   * @param {Context} context
   */
  refresh(context) {
    this.store.askAgainWhenNeeded();
    this.loader.reload(context);
  }

  /** Returns whether the open view is one of the tracker's custom views, which list other people's issues too. */
  showsCustomView() {
    return this.customViews.some((entry) => entry.id === this.view);
  }

  /** @param {Context} context */
  async load(context) {
    const { store } = this;
    const asked = filters(this.display.completed, Date.now());
    const [viewer, opened] = await Promise.all([api.issues(asked),
      this.showsCustomView() ? store.loadCustomView(this.view, asked.all) : undefined]);
    store.apply(viewer, opened);
    this.selection.keepOnly(new Set(store.issuesIn(this.view).map((issue) => issue.id)));
    for (const { id } of this.customViews) {
      if (id !== opened?.id) this.requests.settle(store.loadViewName(id), LoadName.VIEW_NAMES, context);
    }
    this.requests.settle(store.loadProjects(), LoadName.PROJECTS, context);
    this.requests.settle(store.loadAllIssueLabels(), LoadName.ISSUE_LABELS, context);
    /**
     * True when an issue belongs to a team never loaded before. The issues then wait for the teams. Otherwise they
     * show with the cached teams, and the teams update when the answer arrives.
     */
    const unseen = store.hasUnseenTeams();
    const teams = store.loadTeams();
    for (const teamId of new Set([...store.issuesById().values()].map((issue) => issue.team.id))) {
      this.loadLabels(teamId, context);
    }
    if (!teams) return;
    if (unseen) return teams;
    this.requests.settle(teams, LoadName.TEAMS, context);
  }

  /**
   * Takes the keyboard back once a popup opened from the panel has closed, unless another popup is still open. The
   * closing popup records a time stamp with `channel.giveKeyboardBack`. Herdr gives the keyboard to the terminal a few
   * milliseconds after a popup closes, whichever element had it before. The panel then takes it back with
   * `focusSoon`, several times, because Herdr does not report the moment. It cannot take the keyboard here, while
   * drawing. Meanwhile `retaking` keeps the panel's focused look, so its outline does not blink. The panel also forgets
   * the held keys, because it receives no key release while a popup has the keyboard.
   * @param {Context} context
   */
  retake(context) {
    const at = channel.keyboardGivenBackAt();
    if (!at || at === this.keyboardAt) return;
    this.keyboardAt = at;
    this.retaking = true;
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
    saveDisplay(this.display);
    if (change.completed) this.loader.reload(context);
  }

  /**
   * Shows a view. A custom view loads only while it is open, so it shows its last issues and reloads.
   * @param {string} view
   * @param {Context} context
   */
  show(view, context) {
    this.view = view;
    this.selection = new Selection();
    this.highlightedId = null;
    this.hoveredControl = null;
    this.hints.clear();
    saveView(view);
    if (this.showsCustomView()) this.loader.reload(context);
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

  /**
   * shortcut: Herdr scrolls only to a direct child of the list, which is a group. In a group taller than the list, the
   * highlighted row can stay out of sight. Scroll to the row itself if Herdr ever scrolls to a nested child.
   * @param {1 | -1} by
   * @param {Context} context
   */
  moveCursor(by, context) {
    const ids = this.visibleIds;
    const from = this.highlightedId === null ? -1 : ids.indexOf(this.highlightedId);
    const to = from < 0 ? (by > 0 ? 0 : ids.length - 1) : Math.min(ids.length - 1, Math.max(0, from + by));
    /** `to` is a row of the list, so only an empty list has no row there. */
    const id = ids[to];
    if (id === undefined) return;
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
   * Loads how long the issue stayed in each status, for the tooltip of its status mark.
   * @param {Issue} issue
   * @param {Context} context
   */
  loadStatusHistory(issue, context) {
    this.requests.settle(this.store.loadStatusHistory(issue), LoadName.STATUS_HISTORY, context);
  }

  /**
   * Loads the points planned in an upcoming cycle, for the cycle's tooltip. A cycle that has started shows its progress
   * instead, so nothing loads for it.
   * @param {Cycle} cycle
   * @param {Context} context
   */
  loadPlannedPoints(cycle, context) {
    if (!isUpcoming(cycle, Date.now())) return;
    this.requests.settle(this.store.loadPlannedPoints(cycle, this.loader.loadedAt), LoadName.PLANNED_POINTS,
      context);
  }

  /**
   * Loads what the issue's merge requests changed and who reviewed them, for their tooltip.
   * @param {Issue} issue
   * @param {Context} context
   */
  loadMergeDetails(issue, context) {
    this.requests.settle(this.store.loadMergeDetails(issue, this.loader.loadedAt), LoadName.MERGE_DETAILS, context);
  }

  /**
   * Loads the labels a team offers. Until they arrive, a press that would open the label picker only requests them
   * and opens nothing.
   * @param {string} teamId
   * @param {Context} context
   */
  loadLabels(teamId, context) {
    this.requests.settle(this.store.loadLabels(teamId), LoadName.LABELS, context);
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
    saveFolded(this.folded);
    context.notify();
  }

  /** @param {Context} context */
  switchTotals(context) {
    this.totals = this.totals === Totals.COUNT ? Totals.POINTS : Totals.COUNT;
    saveTotals(this.totals);
    context.notify();
  }

  /**
   * @param {NativeElement} element
   * @param {(context: Context, event: ClickEvent) => void} action
   * @param {Role} [role]
   */
  control(element, action, role) {
    return pressable(this, element, action, role);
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
   * Ends a press on a row. A release on the pressed row, before any issue was carried, is a click. The click opens the
   * issue's page, or opens the issue in the tracker when the command key is held. Any other release is a drop.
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
   * Slides the issue's page in from the right with `slideIn` of page-slide.js.
   * @param {Issue} issue
   * @param {Context} context
   */
  openIssuePage(issue, context) {
    slideIn(this, issue, context);
  }

  /**
   * Returns whether a text field or a comment of the issue page has the keyboard.
   *
   * shortcut: The text of a comment has no blur event, so `commentHasKeyboard` turns false only on a press elsewhere.
   * It stays true when a Herdr key moves the keyboard away. Track the comment's focus if Herdr ever reports it.
   */
  pageHasKeyboard() {
    return Boolean(this.issuePage && (this.issuePage.focusedFieldCount > 0 || this.issuePage.commentHasKeyboard));
  }

  /** @param {Context} context */
  closeIssuePage(context) {
    slideOut(this, context);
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
   * @param {Theme} theme
   * @param {import("./panel-controls.js").IconButton} button
   */
  iconButton(theme, button) {
    return iconButton(this, theme, button);
  }

  /**
   * While a popup is open over the panel, the popup receives the pointer, and the control under a tooltip gets no
   * event when the pointer leaves it. Each render then clears the tooltips, so none stays up or comes up.
   * @param {Theme} theme
   * @param {Context} context
   */
  render(theme, context) {
    this.hints.begin();
    if (channel.popups().length) this.hints.clear();
    this.requests.serveRequests(context);
    this.retake(context);
    const sections = this.sections();
    this.visibleIds = sections.filter((group) => !this.folded.has(group.state.name))
      .flatMap((group) => group.issues.map((issue) => issue.id));
    return drawPanel(this, theme, sections);
  }
}
