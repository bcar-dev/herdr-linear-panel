// What the panel's tests share: finding rows and icons, the pointer entering the panel, a click by id, a drag's
// carried issues, a panel without a key, and the sizes popups are built from
import { click, find, send, texts, walk } from "../host/elements.js";
import { at, startPanel } from "../fixtures.js";
import { MENU_RULE_HEIGHT_PX } from "../../mods/linear-panel/config.js";
import { heightFor as choicesHeightFor, leadFor as choicesLeadFor } from "../../mods/linear-panel/parts/commands.js";
import { Height } from "../../mods/linear-panel/style.js";

/** The key of the shared value that carries the popups' requests to the panel */
export const REQUESTS_KEY = "linear-panel.requests";
/** Longer than a spinner's shortest turn, shorter than a request's timeout */
export const SPIN_MS = 1000;
export function row(root, id) {
  return find(root, `issue-${id}`);
}
export function iconOf(node, name) {
  return [...walk(node)]
    .find((child) => child.$.kind === "svg" && child.$.args[0].endsWith(`/${name}.svg`));
}
export function identifiers(root) {
  return texts(find(root, "issues")).filter((piece) => /^[A-Z]+-\d+$/.test(piece));
}
export function updates(server) {
  return server.asked.filter((request) => request.kind === "update")
    .map((request) => request.variables);
}
/** Tells the panel where it is in the window, as the first move of the pointer over it does */
export function enter(panel) {
  const root = panel.draw();
  send(root, root, "on_mouse_move", at(950, 100), panel.context);
}
export function clickOn(panel, id, modifiers) {
  const root = panel.draw();
  click(root, find(root, id), panel.context, modifiers);
}
/** Starts a panel that has no key yet: it shows the header (the name of the tracker and Reload) over the setup */
export async function startWithoutKey(options) {
  const panel = await startPanel({ ...options, load: false, key: "" });
  panel.draw();
  await panel.context.idle();
  return panel;
}
/** Returns the issues a drag carries: each shows a second time, beside the pointer */
export function carried(root) {
  return texts(root)
    .filter((piece, nth, all) => /^[A-Z]+-\d+$/.test(piece) && all.indexOf(piece) < nth);
}
/** Returns what is carried once the pointer has moved on: nothing, unless an issue is still pressed */
export function carriedOnMove(panel) {
  const root = panel.draw();
  send(root, root, "on_mouse_move", at(950, 300), panel.context);
  return carried(panel.draw());
}

/**
 * The sizes popups are built from, as the mod computes them: a row, a rule, a property's choices without their rows
 * (the border, the padding, the search line and its rule), and the chip naming the issues above them
 */
export const ROW_PX = Height.MENU_ROW;
export const RULE_PX = MENU_RULE_HEIGHT_PX;
export const CHOICES_CHROME_PX = choicesHeightFor({ breaksPx: 0, hideIssueChip: true, visible: 0 });
export const CHIP_PX = choicesHeightFor({ breaksPx: 0, hideIssueChip: false, visible: 0 }) - CHOICES_CHROME_PX;
/** How far down a property's choices the middle of the first one is, without the chip */
export const FIRST_CHOICE_LEAD_PX = choicesLeadFor({ hideIssueChip: true });
