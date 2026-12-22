import { PAGE_COPY_ORDER, copiesFor } from "../config.js";
import { KeyAction, RequestKind } from "../enums.js";
import { KeyName, PAGE_KEYS, copyShortcut, pageShortcut, panelKey, propertyOf } from "../lib/keys.js";
import { isMac } from "../tracker.js";

/**
 * The parts of the panel its keys use. The type check rejects any other.
 * @typedef {Pick<Panel, "closeIssuePage" | "highlightedId" | "moveCursor" | "openIssuePage" | "openers" | "refresh"
 *   | "requests" | "selection" | "show" | "store" | "tick" | "view" | "views" | "visibleIds">} KeysPanel
 */

/**
 * Handles a key while the issue page is open. It stops the propagation of each key it handles.
 * @param {KeysPanel} panel
 * @param {import("./issue-page.js").IssuePage} page
 * @param {KeyEvent} event
 * @param {Context} context
 */
export function issuePageKey(panel, page, event, context) {
  const mac = isMac();
  const isTyping = page.focusedFieldCount > 0;
  const issue = page.current();
  const copyWhat = copyShortcut(event, mac);
  const property = propertyOf(event, mac);
  const shortcut = pageShortcut(event, mac);
  if (event.key === KeyName.ESCAPE && !isTyping) {
    panel.closeIssuePage(context);
  } else if (shortcut === PAGE_KEYS.TEAM) {
    panel.openers.pickTeamByKey(issue);
  } else if (!isTyping && copyWhat && PAGE_COPY_ORDER.includes(copyWhat)) {
    panel.requests.perform({ kind: RequestKind.COPY, ids: [page.issue.id], what: copyWhat }, context);
  } else if (!isTyping && property) {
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
 * Handles a key on the list, while no issue page is open. It stops the propagation of each key it handles.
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
    viewCount: panel.views.length,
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
    case KeyAction.VIEW: panel.show(panel.views[action.nth]?.id ?? panel.view, context); break;
    case KeyAction.CHOOSE: if (highlighted) panel.openers.chooseByKey(highlighted, action.page); break;
    case KeyAction.LABELS: {
      const [only] = targetIds;
      const issue = only !== undefined && targetIds.length === 1 ? store.issuesById().get(only) : undefined;
      if (issue) panel.openers.chooseLabelsByKey(issue, context);
      break;
    }
    case KeyAction.UNASSIGN:
      panel.requests.perform({ kind: RequestKind.UPDATE, ids: targetIds, input: { assigneeId: null } }, context);
      break;
    case KeyAction.UNTICK: selection.clear(); break;
    case KeyAction.TICK: if (highlighted) panel.tick(highlighted, action.extend, context); break;
    case KeyAction.MOVE: panel.moveCursor(action.by, context); break;
    default: {
      /**
       * The one action left is OPEN. A new action fails this type check until it has a case of its own.
       * @type {KeyActions["OPEN"]}
       */
      const _open = action.do;
      if (highlighted) panel.openIssuePage(highlighted, context);
    }
  }
  context.stop_propagation();
  context.notify();
}
