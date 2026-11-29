// What the issue page's tests share: the made-up comments and labels, and a page opened on BACK-1
import { click, find, send } from "../host/elements.js";
import { BACK, CURRENT_CYCLE, at, clickRow, issue, mergeRequest, startPanel } from "../fixtures.js";

export const COMMENTS = [
  { id: "c1", body: "Seen it too", createdAt: "2026-11-21T10:00:00.000Z", parent: null, botActor: null,
    url: "https://tracker.test/c1", resolvedAt: null,
    user: { id: "ada", name: "Ada Lovelace", displayName: "ada", initials: "AL", avatarBackgroundColor: null } },
  { id: "c2", body: "Same here", createdAt: "2026-11-21T11:00:00.000Z", parent: { id: "c1" }, botActor: null,
    url: "u2", resolvedAt: null, user: null },
];
/** @type {AnyLabel[]} */
export const LABELS = [
  { id: "l-okr", name: "OKR", color: "#f2c94c", isGroup: false, parent: null, team: null },
  { id: "l-type", name: "Ticket type", color: "#f2c94c", isGroup: true, parent: null, team: { id: "team-back" } },
  { id: "l-spec", name: "Spec", color: "#f2c94c", isGroup: false, parent: { id: "l-type" }, team: { id: "team-back" } },
  { id: "l-disc", name: "Discovery", color: "#f4c7c3", isGroup: false, parent: { id: "l-type" },
    team: { id: "team-back" } },
];
/** Returns BACK-1, the issue whose page the tests open, with one open merge request */
export function fixLogin() {
  return issue("BACK-1", "Fix login", BACK, "In Progress", {
    priority: 1, estimate: 3, cycle: CURRENT_CYCLE,
    attachments: { nodes: [mergeRequest("gitlab", "acme/app", 12, "open")] } });
}

export function slideIn(panel) { panel.context.elapse(); return panel.draw(); }

/**
 * Starts a panel with these issues and opens BACK-1's page by a plain click on its row, with everything the page reads.
 * The page is slid in when `slide` is set, and its read is not waited for when `wait` is false
 */
export async function openPage(issues, { slide = false, wait = true } = {}) {
  const panel = await startPanel({ issues });
  panel.server.comments = COMMENTS;
  panel.server.labels = LABELS;
  await clickRow(panel, "back-1", { wait });
  if (slide) slideIn(panel);
  return panel;
}
export function openFixLoginPage() {
  return openPage([fixLogin()]);
}

export function clickOn(panel, id) {
  const root = panel.draw();
  click(root, find(root, id), panel.context);
}

export const OKR = { id: "l-okr", name: "OKR", color: "#f2c94c", parent: null };
export const SPEC = { id: "l-spec", name: "Spec", color: "#f2c94c", parent: { id: "l-type" } };
/** Opens the page of an issue with these labels, slid in */
export function openPageWithLabels(...labels) {
  return openPage([issue("BACK-1", "Fix login", BACK, "In Progress",
    { cycle: CURRENT_CYCLE, labels: { nodes: labels } })], { slide: true });
}
/** Presses a label of the issue's page, as a click with the control's place */
export function pressLabel(panel, id) {
  const root = panel.draw();
  const chip = find(root, `page-label-${id}`);
  send(root, chip, "on_mouse_down:left", { ...at(950, 410), bounds: { x: 940, y: 400, width: 90, height: 24 } },
    panel.context);
  send(root, chip, "on_click", at(950, 410), panel.context);
}
