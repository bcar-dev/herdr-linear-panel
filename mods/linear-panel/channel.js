import { shared, setShared, closeOverlay } from "herdr";
import { MOD } from "./config.js";

const KEYBOARD = `${MOD}.keyboard`;
const LABELS = `${MOD}.labels`;
const OPEN_ON = `${MOD}.open`;
const POPUPS = `${MOD}.popups`;
const PROJECTS = `${MOD}.projects`;
const REQUESTS = `${MOD}.requests`;
const REQUESTS_KEPT = 20;

/**
 * Queues work for the panel in Herdr's shared state. Each popup and the panel is its own copy of the mod, so they pass
 * data through that state. A popup sends a `PanelRequest`, and types.d.ts lists the kinds of request. The panel does
 * the work, because a popup closes before the work ends and Herdr cancels a closing copy's tasks. `at` identifies
 * each request, so it grows by at least one even when two requests come within one millisecond.
 * @param {PanelRequest} request
 */
export function ask(request) {
  const at = Math.max(Date.now(), (latestRequest()?.at ?? 0) + 1);
  return setShared(REQUESTS, [...queue().slice(1 - REQUESTS_KEPT), { at, ...request }]);
}

/** @typedef {PanelRequest & { at: number }} SentRequest */
function queue() {
  return /** @type {SentRequest[]} */ (shared(REQUESTS)) ?? [];
}

/** @param {number} at */
export function requestsAfter(at) {
  return queue().filter((request) => request.at > at);
}

/**
 * Returns the overlay ids of the open popups. main.js adds each popup to the list as the popup starts, and removes it
 * as the popup closes. While a popup is open, the panel keeps its focused look, although the popup has the keyboard.
 */
export function popups() {
  return /** @type {string[]} */ (shared(POPUPS)) ?? [];
}
/** @param {string} overlay */
export function addOpenPopup(overlay) {
  return setShared(POPUPS, [...popups().filter((id) => id !== overlay), overlay]);
}
/** @param {string} overlay */
export function removeOpenPopup(overlay) {
  if (popups().includes(overlay)) setShared(POPUPS, popups().filter((id) => id !== overlay));
}

/**
 * Writes a stamp to shared state, and the panel takes the keyboard back when it reads a new stamp. Herdr gives the
 * keyboard to the terminal when a popup closes, and closes a popup on Escape by itself, so a popup gives the keyboard
 * back as it closes. main.js names the two exceptions. A popup cannot call the panel directly, because the panel's
 * code would then run in the popup's copy of the mod, where the panel's timers never fire. The panel reads the stamp
 * when it next draws. The stamp only has to differ from the last one, and it adds a random fraction to the time
 * because two popups can close within the same millisecond.
 */
export function giveKeyboardBack() {
  return setShared(KEYBOARD, Date.now() + Math.random());
}

export function keyboardGivenBackAt() {
  return /** @type {number} */ (shared(KEYBOARD));
}

/** @param {string} overlay */
export function dismiss(overlay) {
  removeOpenPopup(overlay);
  closeOverlay(overlay);
  giveKeyboardBack();
}

/**
 * @param {{ overlay: string, parent?: string }} popup
 * @param {Issue[]} issues
 * @param {Ask} request
 */
export function submit(popup, issues, request) {
  ask({ ids: issues.map((issue) => issue.id), ...request });
  closeWithParent(popup);
}

/** @param {{ overlay: string, parent?: string }} popup */
export function closeWithParent({ overlay, parent }) {
  dismiss(overlay);
  if (!parent) return;
  removeOpenPopup(parent);
  closeOverlay(parent);
}

export function latestRequest() {
  return queue().at(-1);
}

/**
 * Notes the issue a popup is open on, and the control of the issue's page that opened the popup. While a popup is open
 * on an issue, the panel keeps the issue's row highlighted and the pointer has no effect on the other rows. The popup
 * that highlighted the row clears the highlight as it closes, unless a later popup took the row over. When a control
 * of the issue's page opened the popup, `anchor` names that control, and the control stays highlighted too.
 * @param {Issue} issue
 * @param {string} overlay
 * @param {string} [anchor]
 */
export function markPopupIssue(issue, overlay, anchor) {
  return setShared(OPEN_ON, { issue: issue.id, owner: overlay, ...(anchor && { anchor }) });
}
export function popupIssueId() {
  return /** @type {OpenOn} */ (shared(OPEN_ON))?.issue ?? null;
}
export function popupAnchorId() {
  return /** @type {OpenOn} */ (shared(OPEN_ON))?.anchor ?? null;
}
/** @param {string} overlay */
export function clearPopupIssue(overlay) {
  if (/** @type {OpenOn} */ (shared(OPEN_ON))?.owner === overlay) setShared(OPEN_ON, null);
}

/** Clears what popups left in shared state when Herdr last stopped. */
export function reset() {
  if (shared(OPEN_ON)) setShared(OPEN_ON, null);
  if (popups().length) setShared(POPUPS, []);
}

/**
 * Returns the ids of the issue's labels as the label picker and the pages beside it last set them, before the panel
 * reloads the issue. Returns null for an issue they have not changed.
 * @param {string} issueId
 */
export function readAppliedLabelIds(issueId) {
  const applied = /** @type {{ issue: string, ids: string[] } | undefined} */ (shared(LABELS));
  return applied?.issue === issueId ? applied.ids : null;
}
/**
 * @param {string} issueId
 * @param {string[]} ids
 */
export function writeAppliedLabelIds(issueId, ids) {
  return setShared(LABELS, { issue: issueId, ids });
}

/** @param {Record<string, Member[]>} members */
export function writeProjectMembers(members) {
  return setShared(PROJECTS, members);
}

/** @param {Issue[]} issues */
export function projectMembersOf(issues) {
  const projectId = issues[0]?.project?.id;
  if (!projectId || issues.some((issue) => issue.project?.id !== projectId)) return [];
  return /** @type {Record<string, Member[]> | undefined} */ (shared(PROJECTS))?.[projectId] ?? [];
}
