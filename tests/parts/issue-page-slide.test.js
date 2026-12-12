import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { find, hover, press, walk } from "../host/elements.js";
import { BACK, CURRENT_CYCLE, clickRow, issue, startPanel } from "../fixtures.js";
import { clickOn, fixLogin, openFixLoginPage, slideIn } from "./issue-page-helpers.js";

/** The delay after which a page opened by a click slides in. */
const APPEAR_MS = 30;
/** The page's left edge before it slides in. It is the panel's default width, past the panel's right edge. */
const SLID_OUT_LEFT = 368;

/** Returns the left edge of the issue's page, which is 0 once the page has slid in. */
function pageLeft(panel) {
  return find(panel.draw(), "issue-page").$.style.left;
}

/** Starts a panel that lists BACK-1 and BACK-2, both in the current cycle. */
function startWithTwoIssues() {
  return startPanel({ issues: [fixLogin(), issue("BACK-2", "Add audit log", BACK, "Todo", { cycle: CURRENT_CYCLE })] });
}

describe("an issue's page and the clicks around its slide", () => {
  it("slides in once on a double-click on a row, the second click's page in place of the first", async () => {
    const panel = await startPanel({ issues: [fixLogin()] });
    await clickRow(panel, "back-1", { wait: false });
    const first = panel.view.part.issuePage;
    await clickRow(panel, "back-1");
    panel.context.elapse(APPEAR_MS);
    assert.notEqual(panel.view.part.issuePage, first);
    assert.equal(first.shown, false);
    assert.equal(pageLeft(panel), 0);
  });

  it("slides in all the same after an Escape pressed before it was in sight", async () => {
    const panel = await openFixLoginPage();
    press(panel.draw(), "escape", panel.context);
    assert.equal(pageLeft(panel), SLID_OUT_LEFT);
    panel.context.elapse(APPEAR_MS);
    assert.equal(pageLeft(panel), 0);
    panel.context.elapse();
    assert.equal(pageLeft(panel), 0);
  });

  it("keeps the page of another issue clicked while the last page slides out", async () => {
    const panel = await startWithTwoIssues();
    await clickRow(panel, "back-1");
    slideIn(panel);
    clickOn(panel, "page-back");
    await clickRow(panel, "back-2");
    panel.context.elapse();
    panel.context.elapse();
    assert.equal(panel.view.part.issuePage.issue.id, "back-2");
    assert.equal(pageLeft(panel), 0);
  });
});

describe("the Back button of the page", () => {
  it("lights its chevrons under the pointer", async () => {
    const panel = await openFixLoginPage();
    const chevrons = () => [...walk(find(panel.draw(), "page-back"))].find((node) => node.$.kind === "svg");
    assert.equal(chevrons().$.style.text_color, "theme.muted");
    hover(find(panel.draw(), "page-back"), true, panel.context);
    assert.equal(chevrons().$.style.text_color, "theme.foreground");
    hover(find(panel.draw(), "page-back"), false, panel.context);
    assert.equal(chevrons().$.style.text_color, "theme.muted");
  });
});

describe("the title of the page", () => {
  it("comes back as it was when it is emptied, and nothing is sent", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { title } = panel.view.part.issuePage;
    title.type("   ", panel.context);
    title.submit(panel.context);
    await panel.context.idle();
    assert.equal(title.value(), "Fix login");
    assert.equal(panel.server.kinds().includes("update"), false);
  });
});
