import { describe, it } from "node:test";
import { find, hover, press, send, text, texts, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { ask } from "../../mods/linear-panel/channel.js";
import { mountOverlay } from "../host/mount.js";
import { BACK, CURRENT_CYCLE, at, issue, partial, settled, startPanel } from "../fixtures.js";
import assert from "node:assert/strict";
import { CHIP_PX, CHOICES_CHROME_PX, FIRST_LOAD, REQUESTS_KEY, ROW_PX, BUSY_MS, clickOn, enter, identifiers, row,
  updates, working } from "./panel-helpers.js";
import { FRAME_CHROME_PX } from "../../mods/linear-panel/parts/menu.js";
import { START_CHROME_PX } from "../../mods/linear-panel/parts/sizes.js";
import { TextareaState } from "../host/gpui-base.js";
import { LABELS, openFixLoginPage, openPage, slideIn } from "./issue-page-helpers.js";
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

describe("the label picker opened from an issue's page", () => {
  /**
   * A label that the made-up issues carry, one of the team's labels that the page loads.
   * @type {IssueLabel}
   */
  const okr = { id: "l-okr", name: "OKR", color: "#f2c94c", parent: null };
  const labelled = (identifier, title, stateName) =>
    issue(identifier, title, BACK, stateName, { cycle: CURRENT_CYCLE, labels: { nodes: [okr] } });
  /** Opens the first issue's page among these issues, then its label picker on L, and returns the picker. */
  async function openPicker(issues) {
    const panel = await openPage(issues, { slide: true });
    press(panel.draw(), "l", panel.context);
    return host.overlays.at(-1);
  }

  it("lists first a label used on several issues, under a title, and grows by their two rows", async () => {
    const alone = await openPicker([labelled("BACK-1", "Fix login", "In Progress")]);
    const shared = await openPicker([labelled("BACK-1", "Fix login", "In Progress"),
      labelled("BACK-2", "Add audit log", "Todo")]);
    assert.deepEqual([alone.props.frequent, shared.props.frequent], [[], ["l-okr"]]);
    assert.equal(shared.height - alone.height, 2 * ROW_PX);
  });
});

describe("labels changed from the list", () => {
  const MENU_ENTRY = { x: 905, y: 300, width: 218, height: ROW_PX };
  const start = () => startPanel({ labels: LABELS });
  const openMenu = (panel) => {
    const root = panel.draw();
    send(root, row(root, "back-1"), "on_mouse_down:right", at(950, 200), panel.context);
    return mountOverlay();
  };
  /** Rests the pointer on an entry of the menu until the entry's page opens. */
  const restOn = (menu, id) => {
    const root = menu.draw();
    send(root, find(root, `entry-${id}`), "on_mouse_move", { bounds: MENU_ENTRY }, menu.context);
    menu.context.elapse();
  };
  const labelInputs = async (panel) => {
    panel.draw();
    await panel.context.idle();
    return updates(panel.server);
  };

  it("offers Labels after Assignee in a row's menu, and opens the picker beside the menu", async () => {
    const panel = await start();
    const menu = openMenu(panel);
    assert.deepEqual(texts(menu.draw()).slice(1, 9),
      ["Status", "S", "Priority", "P", "Assignee", "A", "Labels", "L"]);
    restOn(menu, "labels");
    const picker = mountOverlay();
    assert.deepEqual([picker.overlay.props.part, picker.overlay.props.parent], ["labels", menu.overlay.id]);
    clickOn(picker, "item-l-okr");
    assert.deepEqual(await labelInputs(panel), [{ ids: ["back-1"], input: { addedLabelIds: ["l-okr"] } }]);
  });

  it("opens the picker in the menu's place on L, and keeps the issue's row lit", async () => {
    const menu = openMenu(await start());
    press(menu.draw(), "l", menu.context);
    const picker = host.overlays.at(-1);
    assert.deepEqual(host.closed, [menu.overlay.id]);
    assert.deepEqual([picker.props.part, picker.props.parent], ["labels", undefined]);
    assert.deepEqual(host.shared["linear-panel.open"], { issue: "back-1", owner: picker.id });
  });

  it("still ticks a label added from the menu when the picker opens from it again", async () => {
    const menu = openMenu(await start());
    restOn(menu, "labels");
    clickOn(mountOverlay(), "item-l-okr");
    restOn(menu, "priority");
    restOn(menu, "labels");
    assert.ok(find(mountOverlay().draw(), "applied-l-okr"));
  });

  it("closes the page of a group of labels with the picker", async () => {
    const menu = openMenu(await start());
    restOn(menu, "labels");
    const picker = mountOverlay();
    const root = picker.draw();
    send(root, find(root, "label-l-type"), "on_mouse_move", { bounds: MENU_ENTRY }, picker.context);
    picker.context.elapse();
    const page = host.overlays.at(-1);
    assert.equal(page.props.group, "l-type");
    picker.view.close();
    assert.ok(host.closed.includes(page.id));
  });

  it("opens the picker on L for the issue under the pointer, or for the one ticked", async () => {
    const panel = await start();
    enter(panel);
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "l", panel.context);
    clickOn(panel, "tick-back-2");
    press(panel.draw(), "l", panel.context);
    assert.deepEqual(host.overlays.map(({ props }) => [props.part, props.issue.identifier]),
      [["labels", "BACK-1"], ["labels", "BACK-2"]]);
  });

  it("offers no labels for several ticked issues, in the menu or on L", async () => {
    const panel = await start();
    clickOn(panel, "tick-back-1");
    clickOn(panel, "tick-back-2");
    press(panel.draw(), "l", panel.context);
    assert.deepEqual(host.overlays, []);
    assert.equal(find(openMenu(panel).draw(), "entry-labels"), null);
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
    assert.ok(!working(panel.draw()));
    assert.deepEqual(panel.server.kinds(), FIRST_LOAD);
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

  it("keeps the busy look of a change while a quiet reload ends", async () => {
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
    panel.context.elapse(BUSY_MS);
    assert.ok(working(panel.draw()));
    release();
    await panel.context.idle();
    panel.context.elapse();
    assert.ok(!working(panel.draw()));
  });

  it("gives up a change that does not answer, shows the failure, and ends its busy look", async () => {
    const panel = await startPanel();
    panel.context.elapse();
    const trackerFetch = host.fetch;
    host.fetch = (url, options) => (JSON.parse(options.body).query.includes("issueBatchUpdate")
      ? new Promise(() => {}) : trackerFetch(url, options));
    ask({ ids: ["back-1"], kind: "update", input: { priority: 3 } });
    panel.draw();
    await panel.context.idle();
    assert.ok(working(panel.draw()));
    panel.context.elapse();
    await panel.context.idle();
    panel.context.elapse();
    const root = panel.draw();
    assert.match(text(root), /BACK-1: Linear did not answer in time/);
    assert.ok(!working(root));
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
    assert.deepEqual(panel.server.kinds(), FIRST_LOAD);
  });

  it("remembers that completed issues are no longer ordered by recency, for the next run", async () => {
    const panel = await startPanel();
    ask({ ids: [], kind: "display", change: { recency: false } });
    panel.draw();
    await panel.context.idle();
    assert.equal(host.stored.recency, "0");
    const again = await startPanel({ app: { stored: { recency: "0" } } });
    press(again.draw(), "v", again.context, { shift: true });
    assert.equal(host.overlays.at(-1).props.display.recency, false);
  });

  it("shows a failure for a request it does not know, such as one from a newer copy of the mod", async () => {
    const panel = await startPanel();
    ask(/** @type {PanelRequest} */ (/** @type {unknown} */ ({ ids: ["back-1"], kind: "archive" })));
    panel.draw();
    await panel.context.idle();
    assert.match(text(find(panel.draw(), "failed")),
      /^BACK-1: No handler for the request \{"at":\d+,"ids":\["back-1"\],"kind":"archive"\}$/);
  });

  it("ignores a comment's request while no issue page is open, as once the page has closed", async () => {
    const panel = await startPanel();
    ask({ ids: ["back-1"], kind: "comment", change: "confirm-delete", comment: "c1" });
    panel.draw();
    await panel.context.idle();
    assert.deepEqual([host.overlays, panel.server.kinds()], [[], FIRST_LOAD]);
  });

  it("shows the failure when Herdr cannot make the field to edit a comment in", async (testContext) => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    testContext.mock.method(TextareaState, "new", () => { throw new Error("No room for a field"); });
    ask({ ids: ["back-1"], kind: "comment", change: "start-edit", comment: "c1" });
    panel.draw();
    panel.context.elapse();
    assert.equal(text(find(panel.draw(), "page-failed")), "BACK-1: No room for a field");
    assert.equal(panel.view.part.issuePage.comments.edited, null);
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
