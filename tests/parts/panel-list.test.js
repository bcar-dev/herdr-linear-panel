import { describe, it } from "node:test";
import { click, find, focuses, hover, icons, press, send, text, texts, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { mountOverlay } from "../host/mount.js";
import { BACK, FRAME, at, clickRow, sampleIssues, settled, startPanel } from "../fixtures.js";
import assert from "node:assert/strict";
import { CHOICES_CHROME_PX, ROW_PX, RULE_PX, carriedOnMove, clickOn, enter, iconOf, identifiers, row,
  updates } from "./panel-helpers.js";
import { MENU_CHROME_PX } from "../../mods/linear-panel/parts/sizes.js";

describe("views", () => {
  it("switches to the My issues view on a click, and remembers it", async () => {
    const panel = await startPanel();
    clickOn(panel, "view-all");
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "BACK-2", "WEB-7", "BACK-10", "BACK-3"]);
    assert.equal(host.stored.view, "all");
  });

  it("switches on the digit of a view's place", async () => {
    const panel = await startPanel({ app: { stored: { totals: "count" } } });
    press(panel.draw(), "2", panel.context);
    assert.match(text(panel.draw()), /5 issues/);
    press(panel.draw(), "1", panel.context);
    assert.match(text(panel.draw()), /3 issues/);
  });

  it("gives each view its icon", async () => {
    const root = (await startPanel()).draw();
    assert.deepEqual([icons(find(root, "view-cycle")), icons(find(root, "view-all"))], [["view-cycle"], ["view-all"]]);
  });

  it("starts on the view it was left on", async () => {
    const panel = await startPanel({ app: { stored: { view: "all", totals: "count" } } });
    assert.match(text(panel.draw()), /5 issues/);
  });
});

describe("rows", () => {
  it("marks an urgent issue in orange until it is finished", async () => {
    const root = (await startPanel()).draw();
    assert.equal(find(root, "priority-back-1").$.style.text_color, "#f2793a");
    assert.equal(find(root, "priority-back-3").$.style.text_color, "theme.muted");
  });

  it("draws each status as the icon of its type, in its own color, on the rows and on the headings", async () => {
    const root = (await startPanel()).draw();
    const marks = [...walk(find(root, "issues"))]
      .filter((node) => node.$.kind === "svg" && node.$.args[0].includes("/status-"));
    assert.deepEqual(marks.map((node) => node.$.args[0].split("/")
      .pop()), [
      "status-started-4.svg", "status-started-4.svg", "status-unstarted.svg", "status-unstarted.svg",
      "status-completed.svg", "status-completed.svg",
    ]);
    assert.ok(iconOf(find(root, "status-back-1"), "status-started-4"));
    assert.equal(find(root, "status-back-1").$.style.text_color, "#started");
  });

  it("opens the priorities from the row's priority mark, as its estimate opens the estimates", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    click(root, find(root, "priority-back-2"), panel.context, {}, { x: 940, y: 240 });
    const [priorities] = host.overlays;
    const { page, hideIssueChip, targets } = priorities.props;
    assert.deepEqual([page, hideIssueChip, targets.map((target) => target.id), priorities.at],
      ["priority", true, ["back-2"], { x: 940, y: 240 }]);
    assert.deepEqual(carriedOnMove(panel), []);
    assert.deepEqual(updates(panel.server), []);
  });

  it("brightens the priority, the estimate, the fold arrow and the group figure under the pointer, with no background",
    async () => {
      const panel = await startPanel();
      const textColor = (id) => find(panel.draw(), id).$.style.text_color;
      for (const [id, plain] of [["priority-back-2", "theme.muted"], ["estimate-back-1", "theme.muted"],
        ["fold-back-todo", "theme.dim"], ["total-back-todo", "theme.muted"]]) {
        assert.equal(textColor(id), plain);
        hover(find(panel.draw(), id), true, panel.context);
        assert.equal(textColor(id), "theme.foreground");
        assert.deepEqual([find(panel.draw(), id).$.hover, find(panel.draw(), id).$.style.bg], [null, undefined]);
        hover(find(panel.draw(), id), false, panel.context);
        assert.equal(textColor(id), plain);
      }
    });

  it("brightens a row's status under the pointer, in its own color and with no background", async () => {
    const issues = sampleIssues();
    issues[0].state = { ...issues[0].state, color: "#336699" };
    const panel = await startPanel({ issues });
    assert.equal(find(panel.draw(), "status-back-1").$.style.text_color, "#336699");
    hover(find(panel.draw(), "status-back-1"), true, panel.context);
    const { style, hover: hovered } = find(panel.draw(), "status-back-1").$;
    assert.deepEqual([style.text_color, style.bg, hovered], ["#4387ca", undefined, null]);
  });

  it("draws the tracker's default green as its own app does, on the rows and on the headings", async () => {
    const issues = sampleIssues();
    issues[2].state = { ...issues[2].state, color: "#0f783c" };
    const root = (await startPanel({ issues })).draw();
    const heading = [...walk(find(root, "issues"))]
      .filter((node) => node.$.kind === "svg" && node.$.args[0].endsWith("/status-completed.svg"))[0];
    assert.deepEqual([find(root, "status-back-3").$.style.text_color, heading.$.style.text_color],
      ["#27a644", "#27a644"]);
  });

  it("keeps an urgent mark orange under the pointer, and brightens no mark while a popup is open", async () => {
    const panel = await startPanel();
    hover(find(panel.draw(), "priority-back-1"), true, panel.context);
    assert.equal(find(panel.draw(), "priority-back-1").$.style.text_color, "#f2793a");
    assert.equal(find(panel.draw(), "priority-back-3").$.style.text_color, "theme.muted");
    host.shared["linear-panel.open"] = { issue: "back-1", owner: "overlay-1" };
    hover(find(panel.draw(), "estimate-back-1"), true, panel.context);
    assert.equal(find(panel.draw(), "estimate-back-1").$.style.text_color, "theme.muted");
  });

  it("gives every estimate the width of the longest one, each figure centered in it, so triangles and figures line up",
    async () => {
      const issues = sampleIssues();
      issues[0].estimate = 13;
      const root = (await startPanel({ issues, app: { stored: { view: "all" } } })).draw();
      const figures = ["back-1", "back-3", "back-10"].map((id) => find(root, `estimate-${id}`).$.children[1].$.style);
      assert.deepEqual(figures.map((style) => [style.w, style.text_center]), [[14, true], [14, true], [14, true]]);
    });

  it("shows an estimate only on the issues that have one", async () => {
    const root = (await startPanel()).draw();
    assert.equal(text(find(root, "estimate-back-1")), "3");
    assert.equal(find(root, "estimate-back-2"), null);
  });

  it("opens the issue in the tracker's app on a command-click", async () => {
    const panel = await startPanel();
    await clickRow(panel, "back-1", { held: { platform: true } });
    assert.deepEqual(host.ran.at(-1), { command: "open", args: ["linear://tracker.test/issue/BACK-1"], options: {} });
    assert.deepEqual(updates(panel.server), []);
  });

  it("opens the issue in the browser when no app takes it", async () => {
    const panel = await startPanel();
    host.exec = (command, args) => (command === "open" && args[0].startsWith("linear://") ? { code: 1 } : {});
    await clickRow(panel, "back-1", { held: { platform: true }, wait: false });
    await settled();
    assert.deepEqual(host.ran.at(-1).args, ["https://tracker.test/issue/BACK-1"]);
  });

  it("opens the issue's menu on a right-click, inside the panel, and keeps that row lit", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    send(root, row(root, "back-1"), "on_mouse_down:right", at(1250, 700), panel.context);
    /** The issue menu. It draws its own box, so Herdr's frame is left out. */
    const [menu] = host.overlays;
    assert.deepEqual({ mod: menu.mod, kind: menu.kind, frame: menu.frame, width: menu.width, height: menu.height,
      at: menu.at },
    { mod: "linear-panel", kind: "popup", frame: "none", width: 228, height: 335, at: { x: 1072, y: 405 } });
    assert.equal(menu.props.part, "issue-menu");
    assert.deepEqual(menu.props.issues.map((issue) => issue.identifier), ["BACK-1"]);
    assert.deepEqual(menu.props.teams.map((team) => team.id), [BACK.id]);
    assert.deepEqual(menu.props.frame, FRAME);
    assert.equal(focuses(panel.draw()), 1);
    const drawn = panel.draw();
    assert.equal(row(drawn, "back-1").$.style.bg, "theme.hover");
    hover(row(drawn, "back-2"), true, panel.context);
    assert.equal(row(panel.draw(), "back-2").$.style.bg, undefined);
  });

  it("names in the menu the agent Start will run: the one most picked, or the one the settings name", async () => {
    const menuOf = async (given) => {
      const panel = await startPanel(given);
      const root = panel.draw();
      send(root, row(root, "back-1"), "on_mouse_down:right", at(950, 200), panel.context);
      return host.overlays[0];
    };
    assert.equal((await menuOf()).props.agentName, "Claude Code");
    assert.equal((await menuOf({ settings: { agent: "codex" } })).props.agentName, "Codex");
    /** The menu when there is no agent. It has no Start, and it is shorter by that entry and its rule. */
    const noAgent = await menuOf({ app: { agents: [] } });
    assert.deepEqual([noAgent.props.agentName, noAgent.height], [null, 335 - ROW_PX - RULE_PX]);
  });

  it("opens the menu on every ticked issue when one of them is right-clicked, in the order of the list", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    clickOn(panel, "tick-web-7");
    clickOn(panel, "tick-back-1");
    const root = panel.draw();
    send(root, row(root, "web-7"), "on_mouse_down:right", at(950, 300), panel.context);
    send(root, row(root, "back-2"), "on_mouse_down:right", at(950, 300), panel.context);
    const [together, alone] = host.overlays;
    assert.deepEqual(together.props.issues.map((issue) => issue.identifier), ["BACK-1", "WEB-7"]);
    assert.deepEqual(together.props.teams.map((team) => team.key), ["BACK", "WEB"]);
    assert.equal(together.height, 4 * ROW_PX + MENU_CHROME_PX);
    assert.deepEqual(alone.props.issues.map((issue) => issue.identifier), ["BACK-2"]);
  });

  it("responds to the pointer again once the popup has closed", async () => {
    const panel = await startPanel();
    const root = panel.draw();
    send(root, row(root, "back-1"), "on_mouse_down:right", at(950, 200), panel.context);
    mountOverlay().view.close();
    hover(row(panel.draw(), "back-2"), true, panel.context);
    assert.equal(row(panel.draw(), "back-2").$.style.bg, "theme.hover");
  });

  it("takes clicks on a row's status over 24 px, with no negative margin to collapse the identifier beside it",
    async () => {
      const panel = await startPanel();
      const { style } = find(panel.draw(), "status-back-1").$;
      assert.deepEqual([style.size, style.mx], [24, undefined]);
    });

  it("moves one light through the rows with the arrow keys and the pointer, and opens the lit issue on Enter",
    async () => {
      /** A started panel. Its list scrolls the lit row's group into view. */
      const panel = await startPanel();
      const highlightedRows = () => identifiers(panel.draw())
        .filter((id) => row(panel.draw(), id.toLowerCase()).$.style.bg === "theme.hover");
      press(panel.draw(), "down", panel.context);
      assert.deepEqual(highlightedRows(), ["BACK-1"]);
      press(panel.draw(), "down", panel.context);
      press(panel.draw(), "down", panel.context);
      assert.deepEqual(highlightedRows(), ["BACK-3"]);
      assert.equal(panel.view.part.scroll.revealed, 2);
      press(panel.draw(), "up", panel.context);
      assert.deepEqual(highlightedRows(), ["BACK-2"]);
      const root = panel.draw();
      send(root, row(root, "back-1"), "on_mouse_move", at(950, 200), panel.context);
      assert.deepEqual(highlightedRows(), ["BACK-1"]);
      press(panel.draw(), "enter", panel.context);
      assert.equal(panel.view.part.issuePage?.issue.id, "back-1");
    });

  it("lights the last row on Up while no row is lit", async () => {
    const panel = await startPanel();
    press(panel.draw(), "up", panel.context);
    assert.equal(row(panel.draw(), "back-3").$.style.bg, "theme.hover");
    assert.equal(panel.view.part.scroll.revealed, 2);
  });

  it("lights nothing and scrolls nowhere on the arrow keys in an empty list", async () => {
    const panel = await startPanel({ issues: [] });
    press(panel.draw(), "down", panel.context);
    press(panel.draw(), "up", panel.context);
    assert.equal(panel.view.part.highlightedId, null);
    assert.equal(panel.view.part.scroll.revealed, null);
  });

  it("opens the statuses from the row's status mark and the estimates from its estimate, without naming the issue",
    async () => {
      const panel = await startPanel();
      enter(panel);
      const root = panel.draw();
      click(root, find(root, "status-back-1"), panel.context, {}, { x: 960, y: 210 });
      click(root, find(root, "estimate-back-1"), panel.context, {}, { x: 960, y: 210 });
      const [statuses, sizes] = host.overlays;
      assert.deepEqual({ ...statuses.props, targets: statuses.props.targets.map((target) => target.id),
        teams: statuses.props.teams.map((team) => team.id) },
      { part: "commands", targets: ["back-1"], teams: ["team-back"], page: "status", myId: "me", asPopup: true,
        hideIssueChip: true, parent: undefined, visible: 5 });
      assert.deepEqual([statuses.width, statuses.height, statuses.at],
        [208, CHOICES_CHROME_PX + 5 * ROW_PX, { x: 960, y: 210 }]);
      assert.deepEqual([sizes.props.page, sizes.height], ["estimate", CHOICES_CHROME_PX + 6 * ROW_PX]);
    });
});

describe("a property's choices from a row", () => {
  it("open right below the control pressed, and at the pointer on a right-click", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    const control = find(root, "estimate-back-1");
    const bounds = { x: 1262, y: 190, width: 30, height: 20 };
    send(root, control, "on_mouse_down:left", { ...at(1270, 200), bounds }, panel.context);
    send(root, control, "on_click", at(1270, 200), panel.context);
    const popup = host.overlays.at(-1);
    assert.equal(popup.props.page, "estimate");
    assert.equal(popup.at.y, bounds.y + bounds.height + 6);
    assert.ok(popup.at.x <= bounds.x);
  });
});

describe("folding a group", () => {
  it("hides the issues of a group on its arrow, keeps its heading, and shows them again", async () => {
    const panel = await startPanel();
    assert.deepEqual(icons(find(panel.draw(), "fold-back-todo")), ["caret-down"]);
    clickOn(panel, "fold-back-todo");
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "BACK-3"]);
    assert.match(text(find(panel.draw(), "issues")), /Todo/);
    assert.deepEqual(icons(find(panel.draw(), "fold-back-todo")), ["caret-right"]);
    clickOn(panel, "fold-back-todo");
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "BACK-2", "BACK-3"]);
  });

  it("remembers the folded groups", async () => {
    const panel = await startPanel();
    clickOn(panel, "fold-back-done");
    assert.equal(host.stored.folded, '["Done"]');
    const again = await startPanel({ app: { stored: { folded: '["Done"]' } } });
    assert.deepEqual(identifiers(again.draw()), ["BACK-1", "BACK-2"]);
    const broken = await startPanel({ app: { stored: { folded: "not a list" } } });
    assert.deepEqual(identifiers(broken.draw()), ["BACK-1", "BACK-2", "BACK-3"]);
    const notAList = await startPanel({ app: { stored: { folded: '{"Done":true}' } } });
    assert.deepEqual(identifiers(notAList.draw()), ["BACK-1", "BACK-2", "BACK-3"]);
  });

  it("leaves the issues of a folded group out of a range of ticks", async () => {
    const panel = await startPanel();
    clickOn(panel, "fold-back-todo");
    clickOn(panel, "tick-back-1");
    clickOn(panel, "tick-back-3", { shift: true });
    assert.match(text(panel.draw()), /2 selected/);
  });

  it("still takes a drop on its heading while folded", async () => {
    const panel = await startPanel();
    clickOn(panel, "fold-back-done");
    const root = panel.draw();
    send(root, row(root, "back-2"), "on_mouse_down:left", at(950, 200), panel.context);
    send(root, root, "on_mouse_move", at(950, 260), panel.context);
    const heading = [...walk(find(root, "issues"))]
      .find((node) => node.$.handlers["on_mouse_up:left"] && node.$.children.includes(find(root, "fold-back-done")));
    send(root, heading, "on_mouse_up:left", at(950, 400), panel.context);
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), [{ ids: ["back-2"], input: { stateId: "back-done" } }]);
  });
});

describe("the view pills", () => {
  it("light up under the pointer, except the selected one", async () => {
    const root = (await startPanel()).draw();
    assert.equal(find(root, "view-cycle").$.hover, null);
    assert.deepEqual(find(root, "view-all").$.hover, { bg: "theme.hover" });
  });
});

describe("the total of the view", () => {
  const total = (panel) => find(panel.draw(), "total-view");

  it("is under the view pills, in the groups' mode: the number of issues, or their estimates", async () => {
    const counting = await startPanel({ app: { stored: { totals: "count" } } });
    const pieces = texts(counting.draw());
    assert.ok(pieces.indexOf("3 issues") > pieces.indexOf("My issues"));
    assert.equal(text(total(counting)), "3 issues");
    assert.deepEqual(icons(total(counting)), []);
    /**
     * A panel that counts points. The cycle's three issues count 3, the team's default of 1 for the one without an
     * estimate, and 5.
     */
    const points = await startPanel();
    assert.deepEqual([text(total(points)), icons(total(points))], ["9", ["estimate"]]);
  });

  it("switches the mode of the total and of every group on a click, and brightens under the pointer", async () => {
    const panel = await startPanel();
    const figureColor = () => find(panel.draw(), "total-view").$.style.text_color;
    assert.equal(figureColor(), "theme.muted");
    hover(find(panel.draw(), "total-view"), true, panel.context);
    assert.equal(figureColor(), "theme.foreground");
    clickOn(panel, "total-view");
    assert.equal(text(find(panel.draw(), "total-view")), "3 issues");
    assert.match(text(find(panel.draw(), "issues")), /In Progress 1/);
    clickOn(panel, "total-view");
    assert.equal(text(find(panel.draw(), "total-view")), "9");
  });
});

describe("the addresses of links", () => {
  it("lets only web addresses and the tracker's reach the system's opener", async () => {
    const panel = await startPanel();
    const { openLink } = await import("../../mods/linear-panel/tracker.js");
    for (const address of ["file:///Applications/Calculator.app", "smb://host/share", "javascript:alert(1)",
      "C:\\Windows\\System32\\calc.exe", "mailto:a@b.c", "ssh://host"]) {
      await openLink(address);
    }
    assert.deepEqual(host.ran.filter((ran) => ran.command === "open"), []);
    await openLink("https://example.com/x");
    assert.deepEqual(host.ran.filter((ran) => ran.command === "open")
      .map((ran) => ran.args[0]),
    ["https://example.com/x"]);
    assert.ok(panel);
  });
});
