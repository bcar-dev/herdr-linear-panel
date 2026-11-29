// What the panel's keys do: on the issue page when one is open, on the list otherwise. Each handler stops the
// propagation of the keys it handles
import { VIEWS, PAGE_COPY_ORDER, copiesFor } from "../config.js";
import { KeyAction, RequestKind } from "../enums.js";
import { PAGE_KEYS, copyShortcut, pageShortcut, panelKey, propertyOf } from "../lib/keys.js";
import { isMac } from "../tracker.js";

/**
 * The parts of the panel its keys use; the type check rejects any other
 * @typedef {Pick<Panel, "closeIssuePage" | "highlightedId" | "moveCursor" | "openIssuePage" | "openers" | "refresh"
 *   | "requests" | "selection" | "show" | "store" | "tick" | "view" | "visibleIds">} KeysPanel
 */

/**
 * @param {KeysPanel} panel
 * @param {import("./issue-page.js").IssuePage} page
 * @param {KeyEvent} event
 * @param {Context} context
 */
export function issuePageKey(panel, page, event, context) {
  const { modifiers } = event;
  const mac = isMac();
  const isTyping = page.focusedFieldCount > 0;
  const issue = page.current();
  const copyWhat = copyShortcut(event, mac);
  const property = propertyOf(event);
  const shortcut = pageShortcut(event, mac);
  if (event.key === "escape" && !isTyping) {
    panel.closeIssuePage(context);
  } else if (shortcut === PAGE_KEYS.TEAM) {
    panel.openers.pickTeamByKey(issue);
  } else if (!isTyping && copyWhat && PAGE_COPY_ORDER.includes(copyWhat)) {
    panel.requests.perform({ kind: RequestKind.COPY, ids: [page.issue.id], what: copyWhat }, context);
  } else if (!isTyping && !modifiers.control && !modifiers.alt && !modifiers.platform && property) {
    panel.openers.pickByKey(issue, property);
  } else if (!isTyping && shortcut === PAGE_KEYS.LABELS) {
    panel.openers.chooseLabelsByKey(issue, context);
  } else if (!isTyping && shortcut === PAGE_KEYS.DETAILS) {
    page.toggleDetails(context);
  } else {
    return;
  }
  context.stop_propagation();
}

/**
 * @param {KeysPanel} panel
 * @param {KeyEvent} event
 * @param {Context} context
 */
export function listKey(panel, event, context) {
  const { selection, highlightedId } = panel;
  const store = panel.store;
  const hasTicked = selection.count() > 0;
  const highlighted = highlightedId !== null && panel.visibleIds.includes(highlightedId) ? store.issuesById()
    .get(highlightedId) : null;
  const targetIds = hasTicked ? selection.list() : highlighted ? [highlighted.id] : [];
  const action = panelKey(event, {
    mac: isMac(),
    viewCount: VIEWS.length,
    hasTicked,
    hasHighlighted: Boolean(highlighted),
    canCopy: targetIds.length > 0,
  });
  if (!action) return;
  switch (action.do) {
    case KeyAction.COMMANDS: panel.openers.commands(action.page); break;
    case KeyAction.COPY:
      if (copiesFor(targetIds.length).some((entry) => entry.what === action.what)) {
        panel.requests.perform({ kind: RequestKind.COPY, ids: targetIds, what: action.what }, context);
      }
      break;
    case KeyAction.COMPOSE: panel.openers.compose(); break;
    case KeyAction.RELOAD: panel.refresh(context); break;
    case KeyAction.DISPLAY: panel.openers.displayOptions(); break;
    case KeyAction.VIEW: panel.show(VIEWS[action.nth]?.id ?? panel.view, context); break;
    case KeyAction.CHOOSE: if (highlighted) panel.openers.chooseByKey(highlighted, action.page); break;
    case KeyAction.UNASSIGN:
      panel.requests.perform({ kind: RequestKind.UPDATE, ids: targetIds, input: { assigneeId: null } }, context);
      break;
    case KeyAction.UNTICK: selection.clear(); break;
    case KeyAction.TICK: if (highlighted) panel.tick(highlighted, action.extend, context); break;
    case KeyAction.MOVE: panel.moveCursor(action.by, context); break;
    case KeyAction.OPEN: if (highlighted) panel.openIssuePage(highlighted, context); break;
    default: {
      /** @type {never} */
      const unhandled = action;
      throw new Error(`No handler for the key action ${JSON.stringify(unhandled)}`);
    }
  }
  context.stop_propagation();
  context.notify();
}
