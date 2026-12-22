import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { click, field, find, hover, icons, press, send, text, texts, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { mountOverlay } from "../host/mount.js";
import { ADA, BACK, CURRENT_CYCLE, NEXT_CYCLE, WEB, at, clickRow, issue, mergeRequest, pullRequestDetails,
  startPanel } from "../fixtures.js";
import { clickOn, fixLogin, openPage, slideIn } from "./issue-page-helpers.js";

/** A property line's bounds in the window, as Herdr passes them with a move of the pointer over the line. */
const LINE = Object.freeze({ x: 920, y: 160, width: 120, height: 28 });
/** The member of BACK who is not the signed-in user. */
/** The bounds of the page's scrolling part in the window. */
const SCROLL = Object.freeze({ x: 900, y: 120, width: 400, height: 620 });

/**
 * Brings the pointer onto a control of the page and keeps it there until its tooltip shows, then returns the tooltip.
 * @param {Awaited<ReturnType<typeof openPage>>} panel
 * @param {string} id
 */
function tooltipOf(panel, id) {
  const root = panel.draw();
  const control = find(root, id);
  hover(control, true, panel.context);
  send(root, control, "on_mouse_move", { ...at(950, 170), bounds: LINE }, panel.context);
  panel.context.elapse();
  return find(panel.draw(), "tooltip");
}

/**
 * Opens the page of `shown`, the only issue, from the list of all issues, which lists it whatever its cycle.
 * @param {Issue} shown
 */
async function openPageOf(shown) {
  const panel = await startPanel({ issues: [shown], stored: { view: "all" } });
  await clickRow(panel, shown.id);
  slideIn(panel);
  return panel;
}

/**
 * Returns the kinds of the requests the panel sent to the tracker.
 * @param {Awaited<ReturnType<typeof openPage>>} panel
 */
function kinds(panel) {
  return panel.server.kinds();
}

describe("the properties of an issue that has an assignee and no cycle", () => {
  const assigned = () => issue("BACK-4", "Rotate keys", BACK, "Todo", { assignee: ADA });

  it("name the assignee beside their face, and say there is no cycle, with no tooltip on that line", async () => {
    const panel = await openPageOf(assigned());
    const root = panel.draw();
    assert.deepEqual(texts(find(root, "page-assign")), ["AL", "ada"]);
    assert.deepEqual(icons(find(root, "page-cycle")), ["cycle-none"]);
    assert.deepEqual(texts(find(root, "page-cycle")), ["No cycle"]);
    assert.equal(tooltipOf(panel, "page-cycle"), null);
  });
});

describe("the cycle of an issue whose team the tracker does not describe", () => {
  it("is still named on the page", async () => {
    const panel = await startPanel({ issues: [fixLogin()], teams: [WEB] });
    await clickRow(panel, "back-1");
    assert.ok(texts(find(slideIn(panel), "page-cycle")).includes("Cycle 12"));
  });
});

describe("the status line of the page", () => {
  it("asks for the issue's past statuses as the pointer comes on it, and shows the time in each in its tooltip",
    async () => {
      const panel = await openPage([fixLogin()], { slide: true });
      tooltipOf(panel, "page-status");
      assert.ok(kinds(panel).includes("history"));
      await panel.context.idle();
      assert.match(text(find(panel.draw(), "tooltip")), /Time in status/);
    });
});

describe("a cycle still to come", () => {
  const planned = () => issue("BACK-5", "Plan the audit", BACK, "Todo", { cycle: NEXT_CYCLE });

  it("has its planned points asked for as the pointer comes on its line", async () => {
    const panel = await openPageOf(planned());
    tooltipOf(panel, "page-cycle");
    await panel.context.idle();
    assert.ok(kinds(panel).includes("planned"));
  });

  it("has its planned points asked for when the details show", async () => {
    const panel = await openPageOf(planned());
    press(panel.draw(), "d", panel.context);
    await panel.context.idle();
    assert.ok(kinds(panel).includes("planned"));
  });

  it("has no planned points asked for as the pointer leaves its line", async () => {
    const panel = await openPageOf(planned());
    hover(find(panel.draw(), "page-cycle"), false, panel.context);
    await panel.context.idle();
    assert.equal(kinds(panel).includes("planned"), false);
  });
});

describe("the details of the page", () => {
  it("show a loading card for the time in each status until the tracker answers", async () => {
    const panel = await openPage([fixLogin()], { slide: true });
    press(panel.draw(), "d", panel.context);
    assert.deepEqual(texts(find(panel.draw(), "page-details-0")), ["Loading…"]);
    await panel.context.idle();
    assert.match(text(find(panel.draw(), "page-details-0")), /Time in status/);
  });

  it("have only the time in each status for an issue with no cycle and no merge request", async () => {
    const panel = await openPageOf(issue("WEB-7", "Landing page", WEB, "Todo"));
    press(panel.draw(), "d", panel.context);
    await panel.context.idle();
    const root = panel.draw();
    assert.notEqual(find(root, "page-details-0"), null);
    assert.equal(find(root, "page-details-1"), null);
  });
});

describe("the tooltip of a merge request on the page", () => {
  const longTitle = "Move every session check of the sign-in service behind one guard, with its tests and docs";
  const linked = () => issue("BACK-1", "Fix login", BACK, "In Progress", { cycle: CURRENT_CYCLE,
    attachments: { nodes: [mergeRequest("gitlab", "acme/app", 12, "open", { title: longTitle })] } });
  const url = "https://gitlab.com/acme/app/-/merge_requests/12";

  it("is the merge request's card, its long title on two lines, a reviewer who did not approve without a tick",
    async () => {
      const panel = await openPage([linked()], { slide: true });
      panel.server.details = [pullRequestDetails(url, {
        reviewerStates: [{ lastSubmittedDecision: "changes_requested", reviewer: { displayName: "rin.sato" } }] })];
      tooltipOf(panel, `page-merge-${url}`);
      await panel.context.idle();
      const card = find(panel.draw(), "tooltip");
      assert.ok(texts(card).includes(longTitle));
      const title = [...walk(card)].find((node) => node.$.children.includes(longTitle));
      assert.equal(title.$.style.h, 40);
      assert.equal(icons(card).includes("check"), false);
    });
});

describe("the team picker of the page", () => {
  it("keeps the teams whose name has the typed text", async () => {
    const panel = await openPage([fixLogin()], { slide: true });
    clickOn(panel, "page-team");
    const picker = mountOverlay();
    field(picker.draw()).type("web", picker.context);
    const root = picker.draw();
    assert.deepEqual([find(root, "item-BACK"), find(root, "item-WEB") !== null], [null, true]);
  });

  it("closes with no change when the issue's own team is picked", async () => {
    const panel = await openPage([fixLogin()], { slide: true });
    clickOn(panel, "page-team");
    const picker = mountOverlay();
    const root = picker.draw();
    click(root, find(root, "item-BACK"), picker.context);
    panel.draw();
    await panel.context.idle();
    assert.ok(host.closed.includes(picker.overlay.id));
    assert.equal(kinds(panel).includes("update"), false);
  });

  it("opens at the pointer on its key when the team's line is scrolled out of sight", async () => {
    const panel = await openPage([fixLogin()], { slide: true });
    const root = slideIn(panel);
    send(root, find(root, "page-team"), "on_window_mouse_move", { ...at(100, 100), bounds: { ...LINE, y: 60 } },
      panel.context);
    send(root, find(root, "page-scroll"), "on_window_mouse_move", { ...at(100, 100), bounds: SCROLL }, panel.context);
    send(root, root, "on_mouse_move", at(1000, 500), panel.context);
    press(panel.draw(), "m", panel.context, { platform: true, shift: true });
    const popup = host.overlays.at(-1);
    assert.equal(popup.props.part, "teams");
    assert.equal(popup.at.y, 500);
  });
});

describe("Add label pressed before the team's labels arrived", () => {
  it("asks for them again and opens nothing, then opens the picker once they are there", async () => {
    const panel = await startPanel({ load: false, issues: [fixLogin()], labels: [
      { id: "l-okr", name: "OKR", color: "#f2c94c", isGroup: false, parent: null, team: null }] });
    host.fetch = async (url, options) => {
      if (JSON.parse(options.body).query.includes("issueLabels")) throw new Error("Offline");
      return panel.server.fetch(url, options);
    };
    panel.draw();
    await panel.context.idle();
    await clickRow(panel, "back-1");
    slideIn(panel);
    host.fetch = panel.server.fetch;
    const asked = kinds(panel).filter((kind) => kind === "labels").length;
    clickOn(panel, "page-add");
    assert.deepEqual(host.overlays, []);
    await panel.context.idle();
    assert.equal(kinds(panel).filter((kind) => kind === "labels").length, asked + 1);
    clickOn(panel, "page-add");
    assert.equal(host.overlays.at(-1).props.part, "labels");
  });
});
