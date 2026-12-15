import { describe, it } from "node:test";
import { find, hover, icons, press, send, text, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { addOpenPopup, removeOpenPopup } from "../../mods/linear-panel/channel.js";
import { mountOverlay } from "../host/mount.js";
import { BACK, CURRENT_CYCLE, NEXT_CYCLE, at, issue, mergeRequest, pullRequestDetails, sampleIssues, settled,
  startPanel } from "../fixtures.js";
import assert from "node:assert/strict";
import { CHOICES_CHROME_PX, ROW_PX, RULE_PX, clickOn, enter, iconOf, row, startWithoutKey } from "./panel-helpers.js";
import { TOOLTIP_DELAY_MS } from "../../mods/linear-panel/parts/hints.js";
import { KEYCAP_MIN_WIDTH_PX } from "../../mods/linear-panel/controls.js";

/** The reload button's bounds in the window, as Herdr reports them with a move of the pointer over it. */
const RELOAD_BOUNDS = { x: 1260, y: 48, width: 26, height: 26 };
const WEEK_MS = 7 * 86_400_000;

/**
 * Rests the pointer on a mark of a row, at `point` within `bounds`, as long as its tooltip waits, and returns the
 * tooltip. It waits for the tracker's answer first, unless `waiting` is true.
 * @param {string} id
 */
async function markTooltip(panel, id, point, bounds, { waiting = false } = {}) {
  enter(panel);
  const root = panel.draw();
  const mark = find(root, id);
  hover(mark, true, panel.context);
  send(root, mark, "on_mouse_move", { ...point, bounds }, panel.context);
  if (!waiting) await panel.context.idle();
  panel.context.elapse();
  return find(panel.draw(), "tooltip");
}

describe("header", () => {
  it("is only there while the key is being set up, and the list starts at the top of the panel", async () => {
    assert.equal(find((await startPanel()).draw(), "home"), null);
    assert.notEqual(find((await startWithoutKey()).draw(), "home"), null);
  });

  it("brings the tracker's app to the front from its name, its site when the app is missing", async () => {
    const panel = await startWithoutKey();
    host.exec = (command, args) => (args[0] === "-a" ? { code: 1 } : {});
    clickOn(panel, "home");
    await settled();
    assert.deepEqual(host.ran.slice(-2).map((ran) => ran.args), [["-a", "Linear"], ["https://linear.app/"]]);
  });

  it("shows the tracker's logo before its name, as a picture", async () => {
    const panel = await startWithoutKey();
    const [picture, name] = find(panel.draw(), "home").$.children;
    assert.deepEqual([picture.$.kind, picture.$.args[0], name],
      ["image", "mods/linear-panel/brand/logo-light.svg", "Linear"]);
  });

  it("opens the display options with what the list shows now, under the header by the panel's right edge", async () => {
    const panel = await startPanel();
    enter(panel);
    clickOn(panel, "display-options");
    const [options] = host.overlays;
    assert.deepEqual(options.props,
      { part: "display", display: { by: "priority", reversed: false, recency: true, completed: "week" } });
    assert.deepEqual([options.width, options.height, options.at], [280, 138, { x: 1012, y: 86 }]);
  });

  it("opens the display options on Shift+V, in the same place", async () => {
    const panel = await startPanel();
    enter(panel);
    press(panel.draw(), "v", panel.context, { shift: true });
    assert.deepEqual([host.overlays[0].props.part, host.overlays[0].at], ["display", { x: 1012, y: 86 }]);
  });

  it("shows a control's name and shortcut while the pointer is on it", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    const reload = find(root, "reload");
    send(root, reload, "on_mouse_move", { ...at(1270, 60), bounds: { x: 1260, y: 48, width: 26, height: 26 } },
      panel.context);
    assert.doesNotMatch(text(panel.draw()), /Reload R$/);
    assert.equal(panel.context.timers.at(-1).ms, 1000);
    panel.context.elapse();
    assert.match(text(panel.draw()), /Reload R$/);
    hover(reload, false, panel.context);
    assert.doesNotMatch(text(panel.draw()), /Reload R$/);
  });

  it("centers a tooltip under its control, and holds it against the panel's edge near one", async () => {
    const panel = await startPanel();
    enter(panel);
    /**
     * Rests the pointer on a control and returns its tooltip. The fake app sends one event, with the control's bounds,
     * to every element around the control, so `enter` gives the panel its own bounds again.
     */
    const tooltipFor = (id, bounds) => {
      const root = panel.draw();
      send(root, find(root, id), "on_mouse_move", { ...at(bounds.x, bounds.y), bounds }, panel.context);
      enter(panel);
      panel.context.elapse();
      return find(panel.draw(), "tooltip");
    };
    /**
     * The tooltip of a control in the middle of the panel. It sits in the middle of a row as wide as the nearer edge
     * allows on each side.
     */
    const centered = tooltipFor("view-all", { x: 1070, y: 90, width: 60, height: 28 });
    assert.deepEqual([centered.$.style.left, centered.$.style.w, centered.$.style.justify_center, centered.$.style.top],
      [0, 400, true, 84]);
    assert.equal(text(centered), "My issues 2");
    hover(find(panel.draw(), "view-all"), false, panel.context);
    const held = tooltipFor("reload", { x: 1260, y: 48, width: 26, height: 26 });
    assert.deepEqual([held.$.style.right, held.$.style.left, held.$.style.top, text(held)],
      [4, undefined, 40, "Reload R"]);
  });

  it("places a tooltip, a popup and the display options by the person's zoom", async () => {
    /**
     * A panel at zoom 2. It takes the same window pixels, and every length of a style counts double. The display
     * options open 92 window pixels under the panel's top, twice the 42 of the header and the 4 kept under it.
     */
    const panel = await startPanel({ app: { settings: { zoom: 2 } } });
    enter(panel);
    const root = panel.draw();
    send(root, find(root, "reload"), "on_mouse_move",
      { ...at(1270, 60), bounds: { x: 1260, y: 48, width: 26, height: 26 } }, panel.context);
    enter(panel);
    panel.context.elapse();
    /**
     * The reload button is 8 window pixels under the panel's top and 26 high, and the tooltip is 6 style units under
     * it. The tooltip's top is (8 + 26) / 2 + 6, which is 23.
     */
    const tooltip = find(panel.draw(), "tooltip");
    assert.deepEqual([tooltip.$.style.right, tooltip.$.style.top], [4, 23]);
    /**
     * The issue menu takes 456 by 608 window pixels. It is pulled back to the panel's left edge, and up from the
     * panel's bottom.
     */
    const drawn = panel.draw();
    send(drawn, row(drawn, "back-1"), "on_mouse_down:right", at(1250, 700), panel.context);
    assert.deepEqual(host.overlays[0].at, { x: 900, y: 132 });
    press(panel.draw(), "v", panel.context, { shift: true });
    assert.deepEqual(host.overlays[1].at, { x: 900, y: 132 });
  });

  it("waits a second for the first tooltip, then shows the next at once while hovering things in turn",
    async (testContext) => {
      testContext.mock.timers.enable({ apis: ["Date"], now: Date.now() });
      const panel = await startPanel();
      enter(panel);
      const rest = (id) => {
        const root = panel.draw();
        const bounds = { x: 1090, y: 190, width: 18, height: 18 };
        send(root, find(root, id), "on_mouse_move", { ...at(1100, 200), bounds }, panel.context);
        enter(panel);
      };
      const leave = (id) => hover(find(panel.draw(), id), false, panel.context);
      const shown = () => text(find(panel.draw(), "tooltip") ?? "");
      rest("priority-back-1");
      assert.equal(shown(), "");
      panel.context.elapse();
      assert.equal(shown(), "Change priority P");
      leave("priority-back-1");
      rest("priority-back-2");
      assert.equal(shown(), "Change priority P");
      assert.deepEqual(panel.context.timers.filter((timer) => timer.ms === TOOLTIP_DELAY_MS), []);
      leave("priority-back-2");
      testContext.mock.timers.tick(600);
      rest("priority-back-1");
      assert.equal(shown(), "");
      panel.context.elapse();
      assert.equal(shown(), "Change priority P");
    });

  it("hides a control's tooltip as soon as the control is pressed", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    const reload = find(root, "reload");
    send(root, reload, "on_mouse_move", { ...at(1270, 60), bounds: RELOAD_BOUNDS }, panel.context);
    panel.context.elapse();
    assert.match(text(panel.draw()), /Reload R$/);
    send(root, reload, "on_mouse_down:left", at(1270, 60), panel.context);
    assert.equal(find(panel.draw(), "tooltip"), null);
  });

  it("counts a tooltip's wait from the pointer's arrival on the control, however much the pointer moves on it",
    async () => {
      const panel = await startPanel();
      enter(panel);
      panel.context.elapse();
      const root = panel.draw();
      const reload = find(root, "reload");
      send(root, reload, "on_mouse_move", { ...at(1270, 60), bounds: RELOAD_BOUNDS }, panel.context);
      send(root, reload, "on_mouse_move", { ...at(1272, 61), bounds: RELOAD_BOUNDS }, panel.context);
      assert.equal(panel.context.timers.filter(({ ms }) => ms === TOOLTIP_DELAY_MS).length, 1);
      panel.context.elapse();
      assert.match(text(panel.draw()), /Reload R$/);
    });

  it("forgets the keys held once their shortcut opens a popup, which gets their release", async () => {
    const panel = await startPanel();
    enter(panel);
    hover(row(panel.draw(), "back-1"), true, panel.context);
    const bounds = { x: 1180, y: 190, width: 30, height: 20 };
    const rest = () => {
      const drawn = panel.draw();
      send(drawn, find(drawn, "estimate-back-1"), "on_mouse_move", { ...at(1190, 200), bounds }, panel.context);
      panel.context.elapse();
    };
    /** Returns the text colors of the tooltip's keycaps. A held key shows in the lit text color. */
    const keycapColors = () => [...walk(find(panel.draw(), "tooltip"))]
      .filter((node) => node.$.style.min_w === KEYCAP_MIN_WIDTH_PX)
      .map((node) => node.$.style.text_color);
    rest();
    assert.deepEqual(keycapColors(), ["theme.muted", "theme.muted"]);
    press(panel.draw(), "e", panel.context, { shift: true });
    assert.equal(host.overlays.at(-1).props.page, "estimate");
    mountOverlay().view.close();
    rest();
    assert.deepEqual(keycapColors(), ["theme.muted", "theme.muted"]);
    press(panel.draw(), "e", panel.context, { shift: true });
    const picker = mountOverlay();
    const drawn = picker.draw();
    send(drawn, drawn, "on_mouse_down_out", at(100, 100), picker.context);
    picker.view.close();
    rest();
    assert.deepEqual(keycapColors(), ["theme.muted", "theme.muted"]);
  });

  it("shows no tooltip on a control that was pressed, until the pointer has left it", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    const bounds = { x: 1090, y: 190, width: 18, height: 18 };
    const control = find(root, "priority-back-1");
    send(root, control, "on_mouse_down:left", at(1100, 200), panel.context);
    send(root, control, "on_mouse_move", { ...at(1100, 200), bounds }, panel.context);
    panel.context.elapse();
    assert.equal(find(panel.draw(), "tooltip"), null);
    hover(find(panel.draw(), "priority-back-1"), false, panel.context);
    send(root, control, "on_mouse_move", { ...at(1100, 200), bounds }, panel.context);
    panel.context.elapse();
    assert.notEqual(find(panel.draw(), "tooltip"), null);
  });

  it("keeps a pressed control's tooltip away while a popup covers it, and after the popup goes", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    const bounds = { x: 1090, y: 190, width: 18, height: 18 };
    /** The pressed control. When a popup opens over it, Herdr reports that the pointer left it. */
    const control = find(root, "priority-back-1");
    send(root, control, "on_mouse_down:left", at(1100, 200), panel.context);
    addOpenPopup("menu");
    hover(control, false, panel.context);
    removeOpenPopup("menu");
    send(root, control, "on_mouse_move", { ...at(1100, 200), bounds }, panel.context);
    panel.context.elapse();
    assert.equal(find(panel.draw(), "tooltip"), null);
  });

  it("names what a click on a row's estimate does, and its keys", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    send(root, find(root, "estimate-back-1"), "on_mouse_move",
      { ...at(1280, 200), bounds: { x: 1262, y: 190, width: 30, height: 20 } }, panel.context);
    panel.context.elapse();
    assert.equal(text(find(panel.draw(), "tooltip")), "Change estimate ⇧ E");
  });

  it("shows an issue's cycle, opens its page on a click and its choices on a right-click", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    enter(panel);
    const root = panel.draw();
    assert.equal(text(find(root, "cycle-back-1")), "12");
    assert.equal(iconOf(find(root, "cycle-back-1"), "view-cycle").$.style.text_color, "#5e6ad2");
    assert.equal(find(root, "cycle-web-7"), null);
    const bounds = { x: 1225, y: 190, width: 34, height: 20 };
    send(root, find(root, "cycle-back-1"), "on_mouse_down:right", { ...at(1250, 200), bounds }, panel.context);
    assert.deepEqual(host.overlays
      .map(({ props }) => [props.part, props.page, props.hideIssueChip, props.targets[0].id]),
    [["commands", "cycle", true, "back-1"]]);
    assert.equal(host.overlays[0].at.y, bounds.y + bounds.height + 6);
    clickOn(panel, "cycle-back-2");
    assert.deepEqual(host.ran.at(-1),
      { command: "open", args: ["linear://linear.app/team/BACK/cycle/12"], options: {} });
    assert.equal(host.overlays.length, 1);
    assert.equal(host.overlays[0].height, CHOICES_CHROME_PX + 5 * ROW_PX + RULE_PX);
  });

  it("shows in a row's cycle tooltip its capacity, its progress and the weekdays left", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    send(root, find(root, "cycle-back-1"), "on_mouse_move",
      { ...at(1240, 200), bounds: { x: 1225, y: 190, width: 34, height: 20 } }, panel.context);
    panel.context.elapse();
    const tooltip = find(panel.draw(), "tooltip");
    assert.match(text(tooltip), /^Cycle 12 Capacity: 20 pts 70% of 10 Current \d+ weekdays? left$/);
    assert.deepEqual(icons(tooltip), ["view-cycle", "status-started-6"]);
  });

  it("shows in a future cycle's tooltip the points planned in it, asked of the tracker, and its days", async () => {
    /**
     * The sample issues, with BACK-2 and BACK-10 moved to the next cycle. BACK-2 has no estimate, so it counts for the
     * team's default of 1.
     */
    const issues = sampleIssues();
    for (const id of ["back-2", "back-10"]) {
      issues.find((issue) => issue.id === id).cycle = NEXT_CYCLE;
    }
    const panel = await startPanel({ issues, app: { stored: { view: "all" } } });
    enter(panel);
    const root = panel.draw();
    const mark = find(root, "cycle-back-2");
    hover(mark, true, panel.context);
    send(root, mark, "on_mouse_move", { ...at(1240, 200), bounds: { x: 1225, y: 190, width: 34, height: 20 } },
      panel.context);
    await panel.context.idle();
    panel.context.elapse();
    const tooltip = find(panel.draw(), "tooltip");
    assert.match(text(tooltip), /^Cycle 13 3 Upcoming \w{3} \d+ - \w{3} \d+$/);
    assert.deepEqual(icons(tooltip), ["cycle", "estimate"]);
    assert.deepEqual(panel.server.kinds()
      .filter((kind) => kind === "planned"), ["planned"]);
  });

  /**
   * Rests the pointer on the cycle of an issue in the panel, as long as its tooltip waits, and returns the tooltip's
   * text.
   * @param {string} id
   */
  async function cycleTooltip(panel, id) {
    return text(await markTooltip(panel, `cycle-${id}`, at(1240, 200), { x: 1225, y: 190, width: 34, height: 20 }));
  }

  it("says one weekday is left on the current cycle's last weekday, in the singular", async (testContext) => {
    /** A Friday at noon, and a cycle that ends at the midnight after it. */
    testContext.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 11, 12).getTime() });
    const cycle = { ...CURRENT_CYCLE, startsAt: new Date(2026, 10, 30).toISOString(),
      endsAt: new Date(2026, 11, 12).toISOString() };
    const panel = await startPanel({ issues: [issue("BACK-1", "Fix login", BACK, "In Progress", { cycle })] });
    assert.match(await cycleTooltip(panel, "back-1"), / Current 1 weekday left$/);
  });

  it("shows a scope of 0 for a current cycle whose scope the tracker has not recorded yet", async () => {
    const cycle = { ...CURRENT_CYCLE, progress: 0, scopeHistory: [] };
    const panel = await startPanel({ issues: [issue("BACK-1", "Fix login", BACK, "In Progress", { cycle })] });
    assert.match(await cycleTooltip(panel, "back-1"), /^Cycle 12 Capacity: 20 pts 0% of 0 Current/);
  });

  it("names no tense in the tooltip of a cycle that comes after the next one", async () => {
    const later = (time) => new Date(Date.parse(time) + 2 * WEEK_MS).toISOString();
    const cycle = { ...NEXT_CYCLE, id: "cycle-14", number: 14, startsAt: later(NEXT_CYCLE.startsAt),
      endsAt: later(NEXT_CYCLE.endsAt) };
    const panel = await startPanel({ issues: [issue("BACK-1", "Fix login", BACK, "Todo", { cycle, estimate: 2 })] });
    assert.match(await cycleTooltip(panel, "back-1"), /^Cycle 14 2 \w{3} \d+ - \w{3} \d+$/);
  });

  const frontendMerge = mergeRequest("gitlab", "example/storefront-web", 3463, "merged");
  const authMerge = mergeRequest("gitlab", "example/auth", 599, "merged");
  const storefrontMerge = mergeRequest("github", "example-labs/storefront", 47, "open");
  /**
   * Returns the sample issues with merge requests. BACK-1 has one merged merge request, and BACK-2 has a merged one and
   * an open one.
   */
  function issuesWithMerges() {
    const issues = sampleIssues();
    issues[0].attachments.nodes = [frontendMerge];
    issues[1].attachments.nodes = [authMerge, storefrontMerge];
    return issues;
  }
  const iconColors = (node) => [...walk(node)].filter((child) => child.$.kind === "svg")
    .map((child) => child.$.style.text_color);

  it("shows an issue's MRs left of its cycle, colored by whether they are merged", async () => {
    const panel = await startPanel({ issues: issuesWithMerges(), app: { stored: { view: "all" } } });
    const root = panel.draw();
    assert.equal(text(find(root, "merges-back-1")), "!3463");
    assert.deepEqual(iconColors(find(root, "merges-back-1")), ["#5e6ad2"]);
    assert.equal(text(find(root, "merges-back-2")), "2 PRs");
    assert.deepEqual(iconColors(find(root, "merges-back-2")), ["#5e6ad2", "#4cb782"]);
    assert.deepEqual(icons(find(root, "merges-back-2")), ["git-pull-request", "git-pull-request"]);
    const ids = [...walk(row(root, "back-1"))].map((node) => node.$.id);
    assert.ok(ids.indexOf("merges-back-1") < ids.indexOf("cycle-back-1"));
    assert.equal(find(root, "merges-web-7"), null);
  });

  it("opens every MR of an issue in the browser on a click on its chip, and nothing else", async () => {
    const panel = await startPanel({ issues: issuesWithMerges(), app: { stored: { view: "all" } } });
    clickOn(panel, "merges-back-2");
    await settled();
    assert.deepEqual(host.ran.slice(-2), [authMerge, storefrontMerge]
      .map(({ metadata }) => ({ command: "open", args: [metadata.url], options: {} })));
    assert.equal(host.ran.some((ran) => ran.args[0]?.startsWith("linear://")), false);
    assert.equal(host.overlays.length, 0);
  });

  it("does nothing on a right-click on an issue's MRs: no issue menu", async () => {
    const panel = await startPanel({ issues: issuesWithMerges() });
    enter(panel);
    const root = panel.draw();
    send(root, find(root, "merges-back-1"), "on_mouse_down:right", at(1200, 200), panel.context);
    assert.equal(host.overlays.length, 0);
  });

  it("asks the tracker for an issue's MR details when the pointer comes on its chip, once per load",
    async (testContext) => {
      testContext.mock.timers.enable({ apis: ["Date"], now: Date.now() });
      /**
       * Each load stamps its answers with the time, to tell them from older ones, so the test lets a millisecond pass
       * before it reloads the panel.
       */
      const panel = await startPanel({ issues: issuesWithMerges() });
      const point = () => hover(find(panel.draw(), "merges-back-2"), true, panel.context);
      point();
      await panel.context.idle();
      point();
      await panel.context.idle();
      /**
       * Returns the requests for merge request details. They ask by number and repository, because numbers alone match
       * the merge requests of many other repositories.
       */
      const asked = () => panel.server.asked.filter((request) => request.kind === "merges");
      assert.deepEqual(asked()
        .map((request) => request.variables), [{ numbers: [599, 47], repos: ["auth", "storefront"] }]);
      testContext.mock.timers.tick(2);
      press(panel.draw(), "r", panel.context);
      await panel.context.idle();
      point();
      await panel.context.idle();
      assert.equal(asked().length, 2);
    });

  /**
   * Returns the tooltip of a row's merge requests. It waits for the tracker's answer first, unless `waiting` is true.
   */
  function mergeCard(panel, id, options) {
    return markTooltip(panel, `merges-${id}`, at(1200, 200), { x: 1180, y: 190, width: 50, height: 20 }, options);
  }

  it("shows in one MR's tooltip its title, author, repository, merge time, changes and reviewers", async () => {
    const panel = await startPanel({ issues: issuesWithMerges() });
    panel.server.details = [pullRequestDetails(frontendMerge.metadata.url)];
    const card = await mergeCard(panel, "back-1");
    assert.match(text(card), /^Change 3463 BE storefront-web!3463 Merged \d+\w+ ago · 6 files \+41 -4 KO$/);
    assert.deepEqual(icons(card), ["git-merge", "check"]);
  });

  it("shows in one MR's tooltip an ellipsis for its changes until the tracker answers, and nothing if it fails",
    async () => {
      const panel = await startPanel({ issues: issuesWithMerges() });
      assert.match(text(await mergeCard(panel, "back-1", { waiting: true })), /Merged \d+\w+ ago · …$/);
      /**
       * A panel whose tracker fails the pull requests query. The tracker does not document this query, so its failure
       * shows no error in the panel.
       */
      const failing = await startPanel({ issues: issuesWithMerges() });
      failing.server.error = "Cannot query field \"pullRequests\"";
      assert.match(text(await mergeCard(failing, "back-1")), /Merged \d+\w+ ago$/);
      assert.doesNotMatch(text(failing.draw()), /Could not load/);
    });

  it("shows in several MRs' tooltip each one's title, repository and reviewers, eight at most", async (testContext) => {
    testContext.mock.timers.enable({ apis: ["Date"], now: Date.now() });
    const issues = issuesWithMerges();
    issues[1].attachments.nodes.push(mergeRequest("gitlab", "example/gateway", 1300, "inReview"));
    const panel = await startPanel({ issues });
    const commentedBy = (name) => ({ lastSubmittedDecision: "commented", reviewer: { displayName: name } });
    panel.server.details = [
      pullRequestDetails(storefrontMerge.metadata.url, { reviewerStates: [commentedBy("Codex"), commentedBy("Claude"),
        { lastSubmittedDecision: null, reviewer: { displayName: "fx" } }] }),
      pullRequestDetails(authMerge.metadata.url, { reviewerStates: [commentedBy("lea.martin")] }),
      pullRequestDetails("https://gitlab.com/example/other/-/merge_requests/47",
        { reviewerStates: [commentedBy("nobody")] }),
    ];
    const card = await mergeCard(panel, "back-2");
    assert.equal(text(card), "Change 599 BE example/auth!599 · Reviewed by lea.martin "
      + "Change 47 BE example-labs/storefront#47 · Reviewed by Codex and Claude Change 1300 BE example/gateway!1300");
    assert.deepEqual(icons(card), ["git-merge", "git-pull-request", "git-pull-request"]);
    issues[1].attachments.nodes.push(
      ...[1, 2, 3, 4, 5, 6].map((number) => mergeRequest("gitlab", "example/auth", number, "open")));
    testContext.mock.timers.tick(2);
    press(panel.draw(), "r", panel.context);
    await panel.context.idle();
    hover(find(panel.draw(), "merges-back-2"), false, panel.context);
    assert.match(text(await mergeCard(panel, "back-2")), / 1 more$/);
  });

  it("keeps the MR details that arrive when others are missing, and shows only submitted reviews", async () => {
    const panel = await startPanel({ issues: issuesWithMerges() });
    panel.server.details = [
      pullRequestDetails(authMerge.metadata.url, { diffStats: null }),
      pullRequestDetails(storefrontMerge.metadata.url, { reviewerStates: [
        { lastSubmittedDecision: "pending", reviewer: { displayName: "drafting" } },
        { lastSubmittedDecision: "approved", reviewer: null },
        { lastSubmittedDecision: "commented", reviewer: { displayName: "Codex" } },
      ] }),
    ];
    const card = await mergeCard(panel, "back-2");
    assert.equal(text(card),
      "Change 599 BE example/auth!599 Change 47 BE example-labs/storefront#47 · Reviewed by Codex");
  });

  it("names what a click on a row's priority does, and its key", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    const bounds = { x: 930, y: 193, width: 14, height: 14 };
    send(root, find(root, "priority-back-1"), "on_mouse_move", { ...at(937, 200), bounds }, panel.context);
    panel.context.elapse();
    assert.equal(text(find(panel.draw(), "tooltip")), "Change priority P");
  });

  it("shows in a row's status tooltip the time spent in each status, asked of the tracker once", async () => {
    const panel = await startPanel();
    const state = (name) => BACK.states.find((candidate) => candidate.name === name);
    const hoursAgo = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString();
    panel.server.history = [
      { state: state("In Progress"), startedAt: hoursAgo(73), endedAt: null },
      { state: state("Todo"), startedAt: hoursAgo(75), endedAt: hoursAgo(73) },
    ];
    enter(panel);
    const visit = () => {
      const root = panel.draw();
      const mark = find(root, "status-back-1");
      hover(mark, true, panel.context);
      send(root, mark, "on_mouse_move", { ...at(1000, 200), bounds: { x: 1090, y: 190, width: 18, height: 18 } },
        panel.context);
      enter(panel);
      return mark;
    };
    const mark = visit();
    await panel.context.idle();
    panel.context.elapse();
    /**
     * The status tooltip, centered on the status and under it. The panel has room there for the tooltip's title, two
     * statuses and last line.
     */
    const tooltip = find(panel.draw(), "tooltip");
    const [card] = tooltip.$.children;
    assert.equal(text(card), "Time in status Todo 2h In Progress 3d Change status S");
    assert.deepEqual([tooltip.$.style.left, tooltip.$.style.w, tooltip.$.style.top], [0, 398, 174]);
    /** A status the issue left, and the status it is in, which stands out from the other. */
    const [, left, current] = card.$.children[0].$.children;
    assert.deepEqual([left.$.style.text_color, current.$.style.text_color], ["theme.muted", "theme.foreground"]);
    hover(mark, false, panel.context);
    visit();
    await panel.context.idle();
    assert.equal(panel.server.kinds()
      .filter((kind) => kind === "history").length, 1);
  });

  it("asks for an issue's time in each status again once a reload finds the issue in another status", async () => {
    const panel = await startPanel();
    const state = (name) => BACK.states.find((candidate) => candidate.name === name);
    const hoursAgo = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString();
    panel.server.history = [
      { state: state("Todo"), startedAt: hoursAgo(75), endedAt: hoursAgo(73) },
      { state: state("In Progress"), startedAt: hoursAgo(73), endedAt: null },
    ];
    const visit = async () => {
      enter(panel);
      const root = panel.draw();
      const mark = find(root, "status-back-1");
      hover(mark, true, panel.context);
      send(root, mark, "on_mouse_move", { ...at(1000, 200), bounds: { x: 1090, y: 190, width: 18, height: 18 } },
        panel.context);
      await panel.context.idle();
      hover(mark, false, panel.context);
    };
    const historyRequests = () => panel.server.kinds()
      .filter((kind) => kind === "history").length;
    const reload = async () => {
      press(panel.draw(), "r", panel.context);
      await panel.context.idle();
    };
    await visit();
    await reload();
    await visit();
    assert.equal(historyRequests(), 1);
    panel.server.issues.find((found) => found.id === "back-1").state = state("In Review");
    await reload();
    await visit();
    assert.equal(historyRequests(), 2);
  });

  it("shows a status tooltip without the times while the tracker has not answered, or cannot", async () => {
    const panel = await startPanel();
    enter(panel);
    panel.server.error = "No history";
    const root = panel.draw();
    const mark = find(root, "status-back-1");
    hover(mark, true, panel.context);
    send(root, mark, "on_mouse_move", { ...at(1000, 200), bounds: { x: 990, y: 190, width: 18, height: 18 } },
      panel.context);
    await panel.context.idle();
    panel.context.elapse();
    assert.equal(text(find(panel.draw(), "tooltip")), "Change status S");
  });

  it("shows no tooltip when the pointer leaves before a second, even if it comes back", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    const reload = find(root, "reload");
    const move = () =>
      send(root, reload, "on_mouse_move", { ...at(1270, 60), bounds: { x: 1260, y: 48, width: 26, height: 26 } },
        panel.context);
    move();
    hover(reload, false, panel.context);
    panel.context.elapse();
    assert.doesNotMatch(text(panel.draw()), /Reload R$/);
    move();
    /** The timer of the first visit back. The wait starts over on the next visit, so this timer shows nothing. */
    const [first] = panel.context.timers.filter((timer) => timer.ms === TOOLTIP_DELAY_MS);
    hover(reload, false, panel.context);
    move();
    first.run(panel.context);
    assert.doesNotMatch(text(panel.draw()), /Reload R$/);
    panel.context.elapse();
    assert.match(text(panel.draw()), /Reload R$/);
  });

  it("switches every group's figure between points and number of issues, and remembers it", async () => {
    const panel = await startPanel();
    assert.equal(text(find(panel.draw(), "total-back-todo")), "1");
    assert.ok(iconOf(find(panel.draw(), "total-back-doing"), "estimate"));
    clickOn(panel, "total-back-doing");
    assert.equal(text(find(panel.draw(), "total-back-done")), "1");
    assert.equal(iconOf(find(panel.draw(), "total-back-doing"), "estimate"), undefined);
    assert.equal(host.stored.totals, "count");
  });

  it("says which completed issues show beside the completed group", async () => {
    const panel = await startPanel();
    assert.match(text(panel.draw()), /Showing issues completed in the past week · Recent first/);
  });
});

describe("the header's round buttons", () => {
  it("light only their icon under the pointer, not the circle around it", async () => {
    /**
     * A started panel. Two `elapse` calls run out its first load's work, then the load's check on the reload button,
     * so the buttons are at rest.
     */
    const panel = await startPanel();
    panel.context.elapse();
    panel.context.elapse();
    const icon = (id) => find(panel.draw(), id).$.children[0].$.style.text_color;
    for (const id of ["new-issue", "display-options", "reload"]) {
      assert.equal(icon(id), "theme.muted");
      hover(find(panel.draw(), id), true, panel.context);
      assert.equal(icon(id), "theme.foreground");
      const { style } = find(panel.draw(), id).$;
      assert.deepEqual([style.border_color, style.bg], ["theme.border", undefined]);
      hover(find(panel.draw(), id), false, panel.context);
      assert.equal(icon(id), "theme.muted");
    }
  });
});

describe("a picker that does not fit below its control", () => {
  it("opens the whole list above the control, never over it, and scrolls only when neither side holds it", async () => {
    const panel = await startPanel();
    enter(panel);
    const open = async (y) => {
      host.overlays.length = 0;
      const root = panel.draw();
      const control = find(root, "estimate-back-1");
      send(root, control, "on_mouse_down:left", { ...at(1270, y + 10), bounds: { x: 1262, y, width: 30, height: 20 } },
        panel.context);
      send(root, control, "on_click", at(1270, y + 10), panel.context);
      return host.overlays[0];
    };
    const roomy = await open(100);
    assert.equal(roomy.props.visible, 6);
    assert.equal(roomy.at.y, 100 + 20 + 6);
    /** The popup of a control close to the bottom of the panel, which ends at 740. It opens above the control. */
    const low = await open(640);
    assert.equal(low.props.visible, 6);
    assert.equal(low.at.y + low.height, 640 - 6);
  });
});
