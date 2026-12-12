import { layout, run, shared, setShared } from "herdr";
import { HerdrCommand } from "./herdr-names.js";
import { SLOT } from "./tracker.js";

/** The side panels that ship with Herdr. The tab bar's list of side panels starts from them when it is not set. */
const DEFAULT_PANELS = Object.freeze(["files", "changes"]);
const PANEL = "panel";
const PANELS = "workspace.panels";
/** The side panel's stack. The panel is one child of it, beside the panels that ship with Herdr. */
const STACK = "panel-body";

/**
 * @param {LayoutNode} node
 * @param {string} id
 * @return {LayoutNode | null}
 */
function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

export function isShown() {
  const root = /** @type {LayoutNode} */ (layout());
  const panel = find(root, PANEL);
  return panel !== null && !panel.hidden && find(root, STACK)?.active === SLOT;
}

export function show() {
  run(HerdrCommand.LAYOUT_SELECT, { stack: STACK, child: SLOT });
  run(HerdrCommand.LAYOUT_SHOW, { id: PANEL });
}

export function hide() {
  return run(HerdrCommand.LAYOUT_HIDE, { id: PANEL });
}

/**
 * Adds the panel to the tab bar's list of side panels. The tab bar restores a space's side panel only when that panel
 * is in this list.
 */
export function register() {
  const panels = /** @type {string[]} */ (shared(PANELS)) ?? DEFAULT_PANELS;
  if (!panels.includes(SLOT)) setShared(PANELS, [...panels, SLOT]);
}
