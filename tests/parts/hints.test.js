import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { element } from "../host/elements.js";
import { fakeContext } from "../host/mount.js";
import { Hints } from "../../mods/linear-panel/parts/hints.js";

/** Moves the pointer on a control, as Herdr reports a move with the control's bounds. */
function move(node, context) {
  const bounds = { x: 0, y: 0, width: 10, height: 10 };
  for (const handler of node.$.handlers.on_mouse_move) {
    handler({ bounds }, context);
  }
}

describe("Hints.press, which a control's own handler calls", () => {
  const over = (node, on, context) => {
    for (const handler of node.$.handlers.on_hover) {
      handler(on, context);
    } 
  };

  it("keeps the tooltip of the control the pointer is on away, whichever handler of it runs first", () => {
    const context = fakeContext();
    const hints = new Hints();
    const node = hints.on(element("div"), "Label", { id: "k" });
    hints.begin();
    over(node, true, context);
    move(node, context);
    hints.press(context);
    context.elapse();
    assert.equal(hints.tooltip, null);
    over(node, false, context);
    move(node, context);
    context.elapse();
    assert.notEqual(hints.tooltip, null);
  });
});

describe("a tooltip that waits for its delay", () => {
  it("is dropped when a drawing leaves its control out, so the control's return alone does not bring it", () => {
    const context = fakeContext();
    const hints = new Hints();
    hints.begin();
    move(hints.on(element("div"), "Label", { id: "k" }), context);
    hints.begin();
    hints.shownTooltip();
    hints.begin();
    const again = hints.on(element("div"), "Label", { id: "k" });
    context.elapse();
    assert.equal(hints.shownTooltip(), null);
    move(again, context);
    context.elapse();
    assert.equal(hints.shownTooltip()?.label, "Label");
  });
});
