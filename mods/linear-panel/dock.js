// Where the panel sits in the layout: a child of the side panel's stack, beside the panels that ship with Herdr
import { layout, run, shared, setShared } from "herdr";
import { SLOT } from "./tracker.js";

/** The side panels that ship with Herdr, which the list starts from */
const DEFAULT_PANELS = ["files", "changes"];
const PANEL = "panel";
const PANELS = "workspace.panels";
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
  run("layout.select", { stack: STACK, child: SLOT });
  run("layout.show", { id: PANEL });
}

export function hide() {
  return run("layout.hide", { id: PANEL });
}

/**
 * Adds the panel to the tab bar's list of side panels. The tab bar restores a space's side panel only when that panel
 * is in this list
 */
export function register() {
  const panels = /** @type {string[]} */ (shared(PANELS)) ?? DEFAULT_PANELS;
  if (!panels.includes(SLOT)) setShared(PANELS, [...panels, SLOT]);
}
