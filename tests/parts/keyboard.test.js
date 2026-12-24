import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { HOVER_FOCUS_MS } from "../../mods/linear-panel/parts/keyboard.js";
import { focuses, hover, press } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { mountOverlay } from "../host/mount.js";
import { startPanel } from "../fixtures.js";
import { openFixLoginPage } from "./issue-page-helpers.js";
import { row } from "./panel-helpers.js";

/** Starts the panel beside a pane. `point` moves the pointer on or off it, and `rest` also waits for the delay. */
async function beside(focused = { pane: "p1", terminal: "t1" }) {
  const panel = await startPanel();
  host.focused = focused;
  host.commands.length = 0;
  const point = (/** @type {boolean} */ hovered) => hover(panel.draw(), hovered, panel.context);
  const rest = () => { point(true); panel.context.elapse(HOVER_FOCUS_MS); };
  return { panel, point, rest };
}

describe("the keyboard under the pointer", () => {
  it("goes to the panel once the pointer rests on it, and back to the pane when the pointer leaves", async () => {
    const { panel, point, rest } = await beside();
    point(true);
    assert.equal(focuses(panel.draw()), 0);
    rest();
    assert.equal(focuses(panel.draw()) > 0, true);
    point(false);
    assert.deepEqual(host.commands, [{ name: "pane.focus", args: { pane: "p1" } }]);
  });

  it("stays in the terminal when the pointer only crosses the panel", async () => {
    const { panel, point } = await beside();
    point(true);
    point(false);
    panel.context.elapse(HOVER_FOCUS_MS);
    assert.equal(focuses(panel.draw()), 0);
    assert.deepEqual(host.commands, []);
  });

  it("goes back to a terminal shown without a pane, and nowhere when there is none", async () => {
    const { point, rest } = await beside({ pane: null, terminal: "t1" });
    rest();
    point(false);
    assert.deepEqual(host.commands, [{ name: "pane.focus", args: { terminal: "t1" } }]);
    host.focused = null;
    point(false);
    assert.equal(host.commands.length, 1);
  });

  it("stays in a text field of an issue's page", async () => {
    const panel = await openFixLoginPage();
    host.focused = { pane: "p1", terminal: "t1" };
    host.commands.length = 0;
    panel.view.part.issuePage.focusedFieldCount = 1;
    const before = focuses(panel.draw());
    hover(panel.draw(), true, panel.context);
    panel.context.elapse(HOVER_FOCUS_MS);
    assert.equal(focuses(panel.draw()), before);
    hover(panel.draw(), false, panel.context);
    assert.deepEqual(host.commands, []);
  });

  it("stays in an open popup", async () => {
    const { panel, point, rest } = await beside();
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "p", panel.context);
    mountOverlay();
    const before = focuses(panel.draw());
    rest();
    assert.equal(focuses(panel.draw()), before);
    panel.view.part.handle.focus();
    point(false);
    assert.deepEqual(host.commands, []);
  });
});
