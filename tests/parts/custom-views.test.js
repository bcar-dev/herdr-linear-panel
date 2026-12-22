import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { find, icons, press, text, texts, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { ADA, BACK, issue, startPanel } from "../fixtures.js";
import { FIRST_LOAD, clickOn, iconOf, identifiers, row, sent } from "./panel-helpers.js";

const BUGS = "1a2b3c4d5e6f";
const REVIEW = "2b3c4d5e6f7a";
const ROADMAP = "3c4d5e6f7a8b";
const MISSING = "4d5e6f7a8b9c";
const SETTINGS = { custom_views: [`https://linear.app/acme/view/team-bugs-${BUGS}`, REVIEW] };

function customViews() {
  return {
    [BUGS]: { name: "Team bugs", issues: [
      issue("BACK-20", "Crash on start", BACK, "Todo", { assignee: ADA }),
      issue("BACK-21", "Slow search", BACK, "Todo"),
    ] },
    [REVIEW]: { name: "To review", issues: [issue("BACK-30", "Rename a team", BACK, "In Review")] },
    [ROADMAP]: { name: "Roadmap", modelName: "Project", issues: [] },
  };
}

/**
 * Starts the panel with the custom views, and with the settings and the stored choices given.
 * @param {StartOptions} [options]
 */
function start({ settings = SETTINGS, ...options } = {}) {
  return startPanel({ settings, customViews: customViews(), ...options });
}

async function open(panel, id) {
  clickOn(panel, `view-${id}`);
  await panel.context.idle();
}

describe("custom views", () => {
  it("change nothing without the setting", async () => {
    const panel = await startPanel();
    assert.deepEqual(panel.server.kinds(), FIRST_LOAD);
    press(panel.draw(), "3", panel.context);
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "BACK-2", "BACK-3"]);
  });

  it("show as tabs with their names from the tracker, before any is opened", async () => {
    const panel = await start();
    const root = panel.draw();
    assert.deepEqual(texts(find(root, `view-${BUGS}`)), ["1", "Team bugs"]);
    assert.deepEqual(texts(find(root, `view-${REVIEW}`)), ["2", "To review"]);
    assert.deepEqual(icons(find(root, `view-${BUGS}`)), ["view-custom"]);
    assert.deepEqual(sent(panel.server, "custom-view"), []);
  });

  it("follow the built-in views on the same row, after a thin line", async () => {
    const ids = (root) => [...walk(root)].map((node) => node.$.id)
      .filter((id) => /^views?-/.test(id ?? ""));
    assert.deepEqual(ids((await start()).draw()),
      ["view-cycle", "view-all", "views-divider", `view-${BUGS}`, `view-${REVIEW}`]);
    assert.deepEqual(ids((await startPanel()).draw()), ["view-cycle", "view-all"]);
  });

  it("draw their icon, number and name in the color of the settings, or muted without one", async () => {
    const root = (await start({ settings: { custom_views: [{ view: BUGS, color: "#a3e635" }, REVIEW] } })).draw();
    const colors = (id) => {
      const nodes = [...walk(find(root, `view-${id}`))];
      return [find(root, `view-${id}`).$.style.text_color,
        iconOf(find(root, `view-${id}`), "view-custom").$.style.text_color,
        nodes.find((node) => node.$.style.size === 10).$.style.bg];
    };
    assert.deepEqual(colors(BUGS), ["#a3e635", "#a3e635", "#a3e635"]);
    assert.deepEqual(colors(REVIEW), ["theme.muted", "theme.muted", "theme.muted"]);
  });

  it("may grow wider for a longer name", async () => {
    const views = customViews();
    views[REVIEW].name = "Corporate Card GTM by project";
    const root = (await start({ customViews: views })).draw();
    const [short, long] = [BUGS, REVIEW].map((id) => find(root, `view-${id}`).$.style);
    assert.ok(short.max_w < long.max_w);
  });

  it("keep their names between runs, and number a view not named yet", async () => {
    await start();
    const { stored } = host;
    assert.deepEqual(texts(find((await start({ load: false })).draw(), `view-${REVIEW}`)), ["2", "Custom view 2"]);
    assert.deepEqual(texts(find((await start({ load: false, stored })).draw(), `view-${REVIEW}`)), ["2", "To review"]);
  });

  it("open on a click or on their digit, with everyone's issues, and are remembered", async () => {
    const panel = await start();
    await open(panel, BUGS);
    assert.deepEqual(identifiers(panel.draw()), ["BACK-20", "BACK-21"]);
    assert.equal(host.stored.view, BUGS);
    press(panel.draw(), "4", panel.context);
    await panel.context.idle();
    assert.deepEqual(identifiers(panel.draw()), ["BACK-30"]);
    const again = await start({ stored: { view: REVIEW } });
    assert.deepEqual(identifiers(again.draw()), ["BACK-30"]);
  });

  it("open Current cycle when the remembered view left the settings", async () => {
    const panel = await startPanel({ stored: { view: BUGS } });
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "BACK-2", "BACK-3"]);
  });

  it("show each issue's assignee, which the user's own views leave out", async () => {
    const panel = await start();
    assert.equal(find(panel.draw(), "assignee-back-1"), null);
    await open(panel, BUGS);
    const root = panel.draw();
    assert.equal(text(find(root, "assignee-back-20")), "AL");
    assert.ok(iconOf(row(root, "back-21"), "no-assignee"));
  });

  it("reload only the open one, with the completed issues option", async () => {
    const panel = await start({ stored: { completed: "none" } });
    await open(panel, BUGS);
    await open(panel, REVIEW);
    panel.server.asked.length = 0;
    panel.context.tick();
    await panel.context.idle();
    assert.deepEqual(panel.server.kinds(), ["issues", "custom-view"]);
    const [{ id, filter }] = sent(panel.server, "custom-view");
    assert.equal(id, REVIEW);
    assert.deepEqual(filter, sent(panel.server, "issues")[0].all);
  });

  it("show the last loaded issues while they reload", async () => {
    const panel = await start();
    await open(panel, BUGS);
    clickOn(panel, "view-all");
    clickOn(panel, `view-${BUGS}`);
    assert.deepEqual(identifiers(panel.draw()), ["BACK-20", "BACK-21"]);
    await panel.context.idle();
  });

  it("say when they are cut, and when they are empty", async () => {
    const panel = await start({ more: true });
    await open(panel, BUGS);
    assert.match(text(panel.draw()), /Showing the first 100 issues/);
    panel.server.customViews[REVIEW].issues = [];
    await open(panel, REVIEW);
    assert.match(text(panel.draw()), /No issues in this view/);
  });

  it("never replace a fresher copy of an issue with their own older one", async () => {
    const shared = issue("BACK-1", "Fix login", BACK, "Todo");
    const panel = await start({ issues: [shared] });
    panel.server.customViews[BUGS].issues = [{ ...shared }];
    await open(panel, BUGS);
    clickOn(panel, "view-all");
    shared.title = "Fix the login";
    panel.context.tick();
    await panel.context.idle();
    assert.equal(panel.view.part.store.issuesById().get("back-1").title, "Fix the login");
  });
});

describe("a custom view that fails", () => {
  it("shows its error in its own tab only, and clears it once it loads", async () => {
    const panel = await start({ settings: { custom_views: [MISSING, ROADMAP] } });
    assert.doesNotMatch(text(panel.draw()), /Entity not found|lists no issues/);
    await open(panel, MISSING);
    assert.match(text(panel.draw()), /Entity not found: CustomView/);
    assert.doesNotMatch(text(panel.draw()), /No issues in this view/);
    await open(panel, ROADMAP);
    assert.match(text(panel.draw()), /Roadmap lists no issues: it is a view of another kind \(Project\)/);
    clickOn(panel, "view-cycle");
    assert.doesNotMatch(text(panel.draw()), /Entity not found|lists no issues/);
    assert.deepEqual(identifiers(panel.draw()), ["BACK-1", "BACK-2", "BACK-3"]);
    panel.server.customViews[MISSING] = { name: "Found", issues: [] };
    await open(panel, MISSING);
    assert.doesNotMatch(text(panel.draw()), /Entity not found/);
  });

  it("keeps the issues it loaded before", async () => {
    const panel = await start();
    await open(panel, BUGS);
    delete panel.server.customViews[BUGS];
    panel.context.tick();
    await panel.context.idle();
    assert.deepEqual(identifiers(panel.draw()), ["BACK-20", "BACK-21"]);
    assert.match(text(panel.draw()), /Entity not found: CustomView/);
  });

  it("shows one error when the tracker refuses every request", async () => {
    const panel = await start();
    panel.server.error = "Out of service";
    await open(panel, BUGS);
    assert.equal(texts(panel.draw()).filter((piece) => piece === "Out of service").length, 1);
  });

  it("pauses the timed reloads when it hits the rate limit", async () => {
    const panel = await start();
    panel.server.customViews[BUGS].limited = true;
    await open(panel, BUGS);
    assert.match(text(panel.draw()), /reloads on its own again in 10 minutes/);
    panel.server.asked.length = 0;
    panel.context.tick();
    await panel.context.idle();
    assert.deepEqual(panel.server.asked, []);
  });
});

describe("a custom_views setting that is wrong", () => {
  it("shows a message, and the views it can show", async () => {
    const panel = await start({ settings: { custom_views: [BUGS, "https://linear.app/acme/inbox"] } });
    const root = panel.draw();
    assert.match(text(root), /takes links to Linear views, not: https:\/\/linear\.app\/acme\/inbox/);
    assert.deepEqual(texts(find(root, `view-${BUGS}`)), ["1", "Team bugs"]);
    assert.deepEqual(identifiers(root), ["BACK-1", "BACK-2", "BACK-3"]);
  });
});
