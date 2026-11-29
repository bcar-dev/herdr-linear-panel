import { describe, it } from "node:test";
import { find, hover, icons, press, send, text, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { ask } from "../../mods/linear-panel/channel.js";
import { mountOverlay } from "../host/mount.js";
import { at, partial, settled, startPanel } from "../fixtures.js";
import assert from "node:assert/strict";
import { CHIP_PX, CHOICES_CHROME_PX, REQUESTS_KEY, ROW_PX, SPIN_MS, clickOn, enter, identifiers, row,
  updates } from "./panel-helpers.js";
import { FRAME_CHROME_PX } from "../../mods/linear-panel/parts/menu.js";
import { START_CHROME_PX } from "../../mods/linear-panel/parts/sizes.js";
import { CHROME_PX as TEAMS_CHROME_PX } from "../../mods/linear-panel/parts/team-picker.js";

describe("a popup and the panel together", () => {
  it("changes a status from the keyboard: the key on a row, a digit in the popup, the update, the reload", async () => {
    const panel = await startPanel();
    enter(panel);
    hover(row(panel.draw(), "back-2"), true, panel.context);
    press(panel.draw(), "s", panel.context);
    const popup = mountOverlay();
    press(popup.draw(), "3", popup.context);
    popup.view.close();
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), [{ ids: ["back-2"], input: { stateId: "back-doing" } }]);
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "BACK-2", "BACK-3"]);
    assert.deepEqual(host.closed, ["overlay-1"]);
  });

  it("opens each popup as tall as what its part draws", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    enter(panel);
    const drawnCount = (popup, pattern) =>
      [...walk(popup.draw())].filter((node) => pattern.test(node.$.id ?? "")).length;
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "s", panel.context);
    const choices = mountOverlay();
    assert.equal(choices.overlay.height, CHOICES_CHROME_PX + find(choices.draw(), "commands-list").$.style.h + CHIP_PX);
    clickOn(panel, "estimate-back-1");
    const bare = mountOverlay();
    assert.equal(bare.overlay.height, CHOICES_CHROME_PX + find(bare.draw(), "commands-list").$.style.h);
    const root = panel.draw();
    send(root, row(root, "back-1"), "on_mouse_down:right", at(950, 200), panel.context);
    const menu = mountOverlay();
    assert.equal(menu.overlay.height, drawnCount(menu, /^entry-/) * ROW_PX + START_CHROME_PX);
    const entries = menu.draw();
    send(entries, find(entries, "entry-copy"), "on_click", {}, menu.context);
    const copies = mountOverlay();
    assert.equal(copies.overlay.height, drawnCount(copies, /^entry-/) * ROW_PX + FRAME_CHROME_PX);
    press(panel.draw(), "c", panel.context);
    const teams = mountOverlay();
    assert.equal(teams.overlay.height, drawnCount(teams, /^item-/) * ROW_PX + TEAMS_CHROME_PX);
  });
});

describe("requests from the popups", () => {
  it("makes the change once, then reloads", async () => {
    const panel = await startPanel();
    ask({ ids: ["back-1", "back-2"], kind: "update", input: { priority: 3 } });
    panel.draw();
    await panel.context.idle();
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), [{ ids: ["back-1", "back-2"], input: { priority: 3 } }]);
    assert.deepEqual(panel.server.kinds()
      .slice(-2), ["update", "issues"]);
  });

  it("gives each issue its own team's status of the name asked", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    ask({ ids: ["back-2", "web-7", "back-1"], kind: "status", name: "In Progress" });
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(updates(panel.server),
      [{ ids: ["back-2"], input: { stateId: "back-doing" } }, { ids: ["web-7"], input: { stateId: "web-doing" } }]);
  });

  it("copies with the description when the entry needs it", async () => {
    const panel = await startPanel();
    ask({ ids: ["back-1"], kind: "copy", what: "prompt" });
    panel.draw();
    await panel.context.idle();
    const copied = panel.context.clipboard;
    assert.ok(copied.startsWith("Work on Linear issue BACK-1.\n\nhttps://tracker.test/issue/BACK-1\n\n"));
    assert.ok(copied.endsWith("\n\n```text\nFix login\n\nSteps to reproduce\n```"));
    assert.deepEqual(panel.server.kinds()
      .slice(-1), ["description"]);
  });

  it("keeps the clipboard and notifies when the issue has no diff to copy", async () => {
    const panel = await startPanel();
    panel.context.clipboard = "kept";
    ask({ ids: ["back-1"], kind: "copy", what: "diffs" });
    panel.draw();
    await panel.context.idle();
    assert.equal(panel.context.clipboard, "kept");
    assert.deepEqual(host.notes, [{ title: "No diffs to copy · BACK-1", timeout: 1500 }]);
  });

  it("copies everything with the comments", async () => {
    const panel = await startPanel();
    panel.server.comments = partial([
      { body: "Seen it too", createdAt: "2026-11-21T10:00:00.000Z", user: { name: "Ada" } },
    ]);
    ask({ ids: ["back-1"], kind: "copy", what: "everything" });
    panel.draw();
    await panel.context.idle();
    assert.match(panel.context.clipboard, /## Comments\n\n\*\*Ada\*\* \(2026-11-21\):\n\nSeen it too$/);
    assert.match(host.notes[0].title, /^Copied everything as Markdown/);
  });

  it("copies several issues as Markdown, reading each one's description", async () => {
    const panel = await startPanel();
    ask({ ids: ["back-2", "back-1"], kind: "copy", what: "markdown" });
    panel.draw();
    await panel.context.idle();
    assert.equal(panel.context.clipboard,
      "# Fix login\n\nSteps to reproduce\n\n---\n\n# Add audit log\n\nSteps to reproduce");
    assert.deepEqual(panel.server.kinds()
      .slice(-2), ["description", "description"]);
    assert.match(host.notes[0].title, /^Copied issues as Markdown/);
  });

  it("opens an issue's page, and the composer of a team, when a popup asks", async () => {
    const panel = await startPanel();
    panel.context.elapse();
    ask({ ids: ["back-2"], kind: "open" });
    panel.draw();
    await panel.context.idle();
    ask({ ids: [], kind: "compose", team: partial({ key: "WEB", name: "Website" }) });
    panel.draw();
    await settled();
    assert.deepEqual(host.ran.slice(-2).map((ran) => ran.args[0]),
      ["linear://tracker.test/issue/BACK-2", "linear://linear.app/team/WEB/new?assignee=me"]);
    assert.ok(!icons(panel.draw()).includes("spinner"));
    assert.deepEqual(panel.server.kinds(), ["issues", "teams"]);
  });

  it("serves a request made while another one is still under way", async () => {
    const panel = await startPanel();
    ask({ ids: ["back-1"], kind: "update", input: { priority: 3 } });
    panel.draw();
    ask({ ids: ["back-2"], kind: "update", input: { priority: 4 } });
    await panel.context.idle();
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(updates(panel.server).map((update) => update.ids), [["back-1"], ["back-2"]]);
  });

  it("keeps the spinner of a change while a quiet reload ends", async () => {
    const panel = await startPanel();
    panel.context.elapse();
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    const trackerFetch = host.fetch;
    host.fetch = async (url, options) => {
      if (JSON.parse(options.body).query.includes("issueBatchUpdate")) await held;
      return trackerFetch(url, options);
    };
    ask({ ids: ["back-1"], kind: "update", input: { priority: 3 } });
    panel.draw();
    panel.context.tick();
    await settled();
    await settled();
    panel.context.elapse(SPIN_MS);
    assert.ok(icons(panel.draw()).includes("spinner"));
    release();
    await panel.context.idle();
    panel.context.elapse();
    assert.ok(!icons(panel.draw()).includes("spinner"));
  });

  it("gives up a change that does not answer, shows the failure, and stops its spinner", async () => {
    const panel = await startPanel();
    panel.context.elapse();
    const trackerFetch = host.fetch;
    host.fetch = (url, options) => (JSON.parse(options.body).query.includes("issueBatchUpdate")
      ? new Promise(() => {}) : trackerFetch(url, options));
    ask({ ids: ["back-1"], kind: "update", input: { priority: 3 } });
    panel.draw();
    await panel.context.idle();
    assert.ok(icons(panel.draw()).includes("spinner"));
    panel.context.elapse();
    await panel.context.idle();
    panel.context.elapse();
    const root = panel.draw();
    assert.match(text(root), /BACK-1: Linear did not answer in time/);
    assert.ok(!icons(root).includes("spinner"));
  });

  it("shows what failed for which issue, until the line is clicked", async () => {
    const panel = await startPanel();
    panel.server.error = "Rate limited";
    ask({ ids: ["back-1"], kind: "update", input: { priority: 3 } });
    panel.draw();
    await panel.context.idle();
    assert.equal(text(find(panel.draw(), "failed")), "BACK-1: Rate limited");
    clickOn(panel, "failed");
    assert.equal(find(panel.draw(), "failed"), null);
  });

  it("ignores a request for issues it does not have", async () => {
    const panel = await startPanel();
    ask({ ids: ["gone"], kind: "update", input: { priority: 3 } });
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), []);
  });

  it("serves every request sent before it drew, not only the last", async () => {
    const panel = await startPanel();
    ask({ ids: ["back-1"], kind: "update", input: { priority: 3 } });
    ask({ ids: ["back-2"], kind: "update", input: { priority: 4 } });
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(updates(panel.server).map(({ ids }) => ids), [["back-1"], ["back-2"]]);
    panel.draw();
    await panel.context.idle();
    assert.equal(updates(panel.server).length, 2);
  });

  it("does not replay a request left from before it started", async () => {
    const left = { at: 5, ids: ["back-1"], kind: "update", input: { priority: 4 } };
    const panel = await startPanel({ app: { shared: { [REQUESTS_KEY]: [left] } } });
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), []);
  });

  it("reorders the list on a display change, and remembers it, without reloading", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    ask({ ids: [], kind: "display", change: { by: "title", reversed: true } });
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "WEB-7", "BACK-2", "BACK-10", "BACK-3"]);
    await panel.context.idle();
    assert.deepEqual([host.stored.order, host.stored.reversed, host.stored.recency, host.stored.completed],
      ["title", "1", "1", "week"]);
    assert.deepEqual(panel.server.kinds(), ["issues", "teams"]);
  });

  it("reloads with the new filter when the Completed issues option changes", async () => {
    const panel = await startPanel();
    ask({ ids: [], kind: "display", change: { completed: "none" } });
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(panel.server.asked.at(-1).variables.all,
      { state: { type: { nin: ["completed", "canceled", "duplicate"] } } });
    assert.equal(host.stored.completed, "none");
  });
});
