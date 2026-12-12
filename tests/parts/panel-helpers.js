import { click, find, send, texts, walk } from "../host/elements.js";
import { at, startPanel } from "../fixtures.js";
import { MENU_RULE_HEIGHT_PX } from "../../mods/linear-panel/config.js";
import { heightFor as choicesHeightFor, leadFor as choicesLeadFor }
  from "../../mods/linear-panel/parts/command-sizes.js";
import { Height } from "../../mods/linear-panel/style.js";

/** The key of the shared value that carries the popups' requests to the panel. */
export const REQUESTS_KEY = "linear-panel.requests";
/** A wait in milliseconds, longer than a spinner's shortest turn and shorter than a request's timeout. */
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
/** Gives the panel its place in the window, as the first move of the pointer over it does. */
export function enter(panel) {
  const root = panel.draw();
  send(root, root, "on_mouse_move", at(950, 100), panel.context);
}
export function clickOn(panel, id, modifiers) {
  const root = panel.draw();
  click(root, find(root, id), panel.context, modifiers);
}
/** Starts a panel that has no key yet. It shows the header, with the tracker's name and Reload, over the setup. */
export async function startWithoutKey(options) {
  const panel = await startPanel({ ...options, load: false, key: "" });
  panel.draw();
  await panel.context.idle();
  return panel;
}
/** Returns the issues a drag carries. Each one shows a second time, beside the pointer. */
export function carried(root) {
  return texts(root)
    .filter((piece, nth, all) => /^[A-Z]+-\d+$/.test(piece) && all.indexOf(piece) < nth);
}
/** Returns what is carried once the pointer has moved on. That is nothing, unless an issue is still pressed. */
export function carriedOnMove(panel) {
  const root = panel.draw();
  send(root, root, "on_mouse_move", at(950, 300), panel.context);
  return carried(panel.draw());
}

/** The height of a popup's row, from the mod's own sizes. */
export const ROW_PX = Height.MENU_ROW;
/** The height of a popup's rule, from the mod's own sizes. */
export const RULE_PX = MENU_RULE_HEIGHT_PX;
/**
 * The height of a property's choices without their rows, as the mod computes it. It holds the border, the padding,
 * the search line and its rule.
 */
export const CHOICES_CHROME_PX = choicesHeightFor({ breaksPx: 0, hideIssueChip: true, visible: 0 });
/** The height of the chip above a property's choices that names the issues, as the mod computes it. */
export const CHIP_PX = choicesHeightFor({ breaksPx: 0, hideIssueChip: false, visible: 0 }) - CHOICES_CHROME_PX;
/** How far down a property's choices the middle of the first one is, without the chip. */
export const FIRST_CHOICE_LEAD_PX = choicesLeadFor({ hideIssueChip: true });
