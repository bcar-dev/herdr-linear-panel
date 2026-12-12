import { describe, it } from "node:test";
import { find, focuses, hover, press, send, text, texts, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { FRAME, at, clickRow, startPanel } from "../fixtures.js";
import assert from "node:assert/strict";
import { row, identifiers, updates, enter, clickOn, carried, carriedOnMove } from "./panel-helpers.js";

describe("ticking", () => {
  it("shows how many issues are ticked and their points, counting the team's default for an unestimated one",
    async () => {
      const panel = await startPanel();
      clickOn(panel, "tick-back-1");
      clickOn(panel, "tick-back-2");
      const root = panel.draw();
      assert.match(text(root), /2 selected · 4 Actions/);
      assert.equal(row(root, "back-1").$.style.bg, "theme.accent");
    });

  it("shows a row's box only under the pointer or when it is ticked, and never moves the row for it", async () => {
    const panel = await startPanel();
    const isHidden = (id) => find(panel.draw(), `tick-${id}`).$.style.invisible === true;
    assert.deepEqual([isHidden("back-1"), isHidden("back-2")], [true, true]);
    hover(row(panel.draw(), "back-1"), true, panel.context);
    assert.deepEqual([isHidden("back-1"), isHidden("back-2")], [false, true]);
    /** The shown box. It is outlined in gray, in the accent only under the pointer itself, and filled once ticked. */
    const box = find(panel.draw(), "tick-back-1").$;
    assert.deepEqual([box.style.border_color, box.hover, box.style.bg],
      ["theme.input", { border_color: "theme.accent" }, "theme.background"]);
    clickOn(panel, "tick-back-1");
    hover(row(panel.draw(), "back-1"), false, panel.context);
    assert.deepEqual([isHidden("back-1"), isHidden("back-2")], [false, true]);
  });

  it("ticks and unticks the issue under the pointer on x", async () => {
    const panel = await startPanel();
    hover(row(panel.draw(), "back-2"), true, panel.context);
    press(panel.draw(), "x", panel.context);
    assert.match(text(panel.draw()), /1 selected/);
    press(panel.draw(), "x", panel.context);
    assert.equal(find(panel.draw(), "actions"), null);
  });

  it("ticks every issue from the last one ticked to the one under the pointer on Shift+x, across groups", async () => {
    const panel = await startPanel();
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "x", panel.context);
    hover(row(panel.draw(), "back-1"), false, panel.context);
    hover(row(panel.draw(), "back-3"), true, panel.context);
    press(panel.draw(), "x", panel.context, { shift: true });
    assert.match(text(panel.draw()), /3 selected/);
  });

  it("starts a new range after Escape: Shift+x then ticks only the issue under the pointer", async () => {
    const panel = await startPanel();
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "x", panel.context, { shift: true });
    press(panel.draw(), "escape", panel.context);
    hover(row(panel.draw(), "back-1"), false, panel.context);
    hover(row(panel.draw(), "back-3"), true, panel.context);
    press(panel.draw(), "x", panel.context, { shift: true });
    assert.match(text(panel.draw()), /1 selected/);
  });

  it("names the box and its key while the pointer is on it, one box at a time", async () => {
    const panel = await startPanel();
    enter(panel);
    /**
     * Returns a pointer move over a box at the height `y`. The fake app passes the box's bounds to the panel as the
     * panel's own, so `enter` gives the panel its own bounds again before the panel places the tooltip.
     */
    const moveAt = (y) => ({ ...at(915, y), bounds: { x: 908, y, width: 14, height: 14 } });
    const root = panel.draw();
    send(root, find(root, "tick-back-1"), "on_mouse_move", moveAt(150), panel.context);
    panel.context.elapse();
    assert.match(text(panel.draw()), /Select issue X$/);
    hover(find(root, "tick-back-1"), false, panel.context);
    send(root, find(root, "tick-back-2"), "on_mouse_move", moveAt(220), panel.context);
    panel.context.elapse();
    enter(panel);
    assert.equal(find(panel.draw(), "tooltip").$.style.top, 220 - FRAME.y + 14 + 6);
  });

  it("draws ticked rows that follow each other as one block, square where they meet", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    clickOn(panel, "tick-back-2");
    const corners = (id) => {
      const { rounded_t, rounded_b } = row(panel.draw(), id).$.style;
      return [rounded_t, rounded_b];
    };
    assert.deepEqual([corners("back-2"), corners("web-7")], [[7, 7], [7, 7]]);
    clickOn(panel, "tick-web-7");
    assert.deepEqual([corners("back-2"), corners("web-7"), corners("back-1")], [[7, 0], [0, 7], [7, 7]]);
  });

  it("ticks every issue between two boxes with Shift, across groups", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-1");
    clickOn(panel, "tick-back-3", { shift: true });
    assert.match(text(panel.draw()), /3 selected · 9/);
  });

  it("raises the pill from below: its strip is flat until an issue is ticked, and Herdr animates its height",
    async () => {
      const panel = await startPanel();
      assert.equal(find(panel.draw(), "island").$.style.h, 0);
      clickOn(panel, "tick-back-1");
      const { h, transition } = find(panel.draw(), "island").$.style;
      assert.deepEqual([h, transition], [58, ["height", { duration: 180, easing: "ease-out" }]]);
    });

  it("unticks everything on Escape and from the pill's cross", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-1");
    press(panel.draw(), "escape", panel.context);
    assert.equal(find(panel.draw(), "actions"), null);
    clickOn(panel, "tick-back-1");
    clickOn(panel, "untick");
    assert.equal(find(panel.draw(), "actions"), null);
  });

  it("unticks an issue that left the view, and the issues of a group that is folded", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-2");
    clickOn(panel, "tick-back-3");
    panel.server.issues.find((issue) => issue.id === "back-2").cycle = null;
    press(panel.draw(), "r", panel.context);
    await panel.context.idle();
    assert.match(text(panel.draw()), /1 selected/);
    clickOn(panel, "fold-back-done");
    assert.equal(find(panel.draw(), "actions"), null);
  });

  it("drops a tooltip whose control went away", async () => {
    const panel = await startPanel();
    enter(panel);
    clickOn(panel, "tick-back-1");
    const root = panel.draw();
    send(root, find(root, "untick"), "on_mouse_move",
      { ...at(1100, 700), bounds: { x: 1090, y: 690, width: 28, height: 28 } }, panel.context);
    panel.context.elapse();
    assert.match(text(panel.draw()), /Clear selected Esc$/);
    press(panel.draw(), "escape", panel.context);
    assert.doesNotMatch(text(panel.draw()), /Clear selected/);
    clickOn(panel, "tick-back-1");
    assert.equal(find(panel.draw(), "tooltip"), null);
  });

  it("unticks everything when the view changes", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-1");
    press(panel.draw(), "2", panel.context);
    assert.equal(find(panel.draw(), "actions"), null);
  });

  it("does not start a drag from a box", async () => {
    const panel = await startPanel();
    const root = panel.draw();
    send(root, find(root, "tick-back-1"), "on_mouse_down:left", at(920, 200), panel.context);
    assert.deepEqual(carriedOnMove(panel), []);
    assert.equal(focuses(panel.draw()), 1);
  });
});

describe("drag and drop", () => {
  /** Presses the row of `id`, carries it a little, and brings it over the row of `over`. */
  function carry(panel, id, over) {
    const root = panel.draw();
    send(root, row(root, id), "on_mouse_down:left", at(950, 200), panel.context);
    send(root, root, "on_mouse_move", at(950, 260), panel.context);
    send(root, row(root, over), "on_mouse_move", at(950, 260), panel.context);
    return panel.draw();
  }
  /** Returns the names of the groups outlined in the theme's accent, which marks the group a drag is over. */
  const outlined = (root) => find(root, "issues").$.children
    .filter((group) => group.$.style.border_color === "theme.accent")
    .map((group) => texts(group)[0]);

  it("carries the issue beside the pointer and fades its row", async () => {
    const panel = await startPanel();
    const root = carry(panel, "back-2", "back-1");
    assert.deepEqual(carried(root), ["BACK-2"]);
    assert.equal(row(root, "back-2").$.style.opacity, 0.5);
    assert.deepEqual(outlined(root), ["In Progress"]);
  });

  it("keeps the carried issue beside the pointer whatever the person's zoom", async () => {
    /**
     * A panel at zoom 2. The pointer is 50 by 220 window pixels inside the panel, which is half as much in a style's
     * pixels.
     */
    const zoomed = await startPanel({ app: { settings: { zoom: 2 } } });
    const beside = (root) =>
      [...walk(root)].find((node) => node.$.style.absolute && text(node).includes("BACK-2")).$.style;
    const twice = beside(carry(zoomed, "back-2", "back-1"));
    assert.deepEqual([twice.left, twice.top], [25 + 14, 110 + 10]);
    const once = beside(carry(await startPanel(), "back-2", "back-1"));
    assert.deepEqual([once.left, once.top], [50 + 14, 220 + 10]);
  });

  it("outlines the group whose heading the carried issue is over", async () => {
    const panel = await startPanel();
    const root = carry(panel, "back-2", "back-2");
    const heading = [...walk(find(root, "issues"))]
      .find((node) => node.$.handlers.on_mouse_move && node.$.children.includes(find(root, "fold-back-doing")));
    send(root, heading, "on_mouse_move", at(950, 180), panel.context);
    assert.deepEqual(outlined(panel.draw()), ["In Progress"]);
  });

  it("moves the issue to the status it is dropped on, then reloads", async () => {
    const panel = await startPanel();
    const root = carry(panel, "back-2", "back-1");
    send(root, row(root, "back-1"), "on_mouse_up:left", at(950, 260), panel.context);
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), [{ ids: ["back-2"], input: { stateId: "back-doing" } }]);
    assert.deepEqual(panel.server.kinds()
      .slice(-2), ["update", "issues"]);
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "BACK-2", "BACK-3"]);
    assert.deepEqual(carriedOnMove(panel), []);
  });

  it("moves nothing on a command-click on a ticked row, whatever else is ticked", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-1");
    clickOn(panel, "tick-back-2");
    await clickRow(panel, "back-1", { held: { platform: true } });
    assert.deepEqual(host.ran.at(-1).args, ["linear://tracker.test/issue/BACK-1"]);
    assert.deepEqual(updates(panel.server), []);
  });

  it("opens the row clicked after a drag whose release was never seen", async () => {
    const panel = await startPanel();
    const root = carry(panel, "back-2", "back-1");
    send(root, row(root, "back-3"), "on_mouse_down:left", at(950, 400), panel.context);
    send(root, row(root, "back-3"), "on_mouse_up:left", at(950, 400, { platform: true }), panel.context);
    await panel.context.idle();
    assert.deepEqual(host.ran.at(-1).args, ["linear://tracker.test/issue/BACK-3"]);
    assert.deepEqual(updates(panel.server), []);
  });

  it("moves every ticked issue with the one dragged", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-1");
    clickOn(panel, "tick-back-2");
    const root = carry(panel, "back-2", "back-3");
    assert.match(text(root), /\+1/);
    send(root, row(root, "back-3"), "on_mouse_up:left", at(950, 260), panel.context);
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), [{ ids: ["back-1", "back-2"], input: { stateId: "back-done" } }]);
  });

  it("changes nothing when dropped on its own group", async () => {
    const panel = await startPanel();
    const root = carry(panel, "back-2", "back-2");
    assert.deepEqual(outlined(root), []);
    send(root, row(root, "back-2"), "on_mouse_up:left", at(950, 260), panel.context);
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), []);
    assert.equal(host.ran.some((ran) => ran.command === "open"), false);
  });

  it("changes nothing when released off the groups or outside the panel", async () => {
    for (const release of ["on_mouse_up:left", "on_mouse_down_out"]) {
      const panel = await startPanel();
      const root = carry(panel, "back-2", "back-1");
      send(root, root, release, at(950, 600), panel.context);
      await panel.context.idle();
      assert.deepEqual(updates(panel.server), []);
      assert.deepEqual(carried(panel.draw()), []);
    }
  });

  it("forgets a drag whose release it never saw, at the next press in the panel", async () => {
    const panel = await startPanel();
    const root = carry(panel, "back-2", "back-1");
    send(root, root, "on_mouse_down:left", at(950, 600), panel.context);
    assert.deepEqual(carriedOnMove(panel), []);
  });
});
