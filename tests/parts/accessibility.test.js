// What a screen reader is told: each control's name and role, the state of a ticked box and of the current view, and
// the roles of menus, lists, dialogs and headings
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { find, icons, press, texts, walk } from "../host/elements.js";
import { reset } from "../host/herdr.js";
import { mount } from "../host/mount.js";
import { BACK, CURRENT_CYCLE, WEB, issue, mergeRequest, sampleIssues, startPanel } from "../fixtures.js";
import { COMMENTS, openFixLoginPage, slideIn } from "./issue-page-helpers.js";
import { clickOn } from "./panel-helpers.js";

const [fixLogin] = sampleIssues();
/** Returns the role and name a screen reader announces for the element with this id */
function announced(root, id) {
  const { role, accessibility_label: name } = find(root, id).$.style;
  return [role, name];
}

beforeEach(() => reset());

describe("the list", () => {
  it("names the icon buttons by what they do", async () => {
    const root = (await startPanel()).draw();
    assert.deepEqual(announced(root, "new-issue"), ["button", "Create new issue"]);
    assert.deepEqual(announced(root, "display-options"), ["button", "Show display options"]);
  });

  it("names a row's marks by what they change and the issue's current value", async () => {
    const root = (await startPanel()).draw();
    assert.deepEqual(announced(root, "priority-back-1"), ["button", "Change priority, Urgent"]);
    assert.deepEqual(announced(root, "status-back-1"), ["button", "Change status, In Progress"]);
    assert.deepEqual(announced(root, "estimate-back-1"), ["button", "Change estimate, 3 Points"]);
    assert.deepEqual(announced(root, "cycle-back-1"), ["button", "Open Cycle 12"]);
  });

  it("announces a row's box as a check box, ticked once clicked", async () => {
    const panel = await startPanel();
    assert.deepEqual(announced(panel.draw(), "tick-back-1"), ["check_box", "Select BACK-1"]);
    assert.equal(find(panel.draw(), "tick-back-1").$.style.checked, false);
    clickOn(panel, "tick-back-1");
    assert.equal(find(panel.draw(), "tick-back-1").$.style.checked, true);
  });

  it("names a group's fold arrow by what a click does", async () => {
    const panel = await startPanel();
    assert.equal(find(panel.draw(), "fold-back-todo").$.style.accessibility_label, "Hide Todo");
    clickOn(panel, "fold-back-todo");
    assert.equal(find(panel.draw(), "fold-back-todo").$.style.accessibility_label, "Show Todo");
  });

  it("announces the views as tabs, the current one selected, each with its place among them", async () => {
    const root = (await startPanel()).draw();
    const { style: cycle } = find(root, "view-cycle").$;
    const { style: all } = find(root, "view-all").$;
    assert.deepEqual([cycle.role, cycle.aria_selected, cycle.set_position], ["tab", true, [1, 2]]);
    assert.deepEqual([all.role, all.aria_selected, all.set_position], ["tab", false, [2, 2]]);
  });
});

describe("merge requests", () => {
  it("draws each standing with an icon of its own, so color is not the only difference", async () => {
    const linked = (identifier, status) => issue(identifier, "Change", BACK, "Todo",
      { cycle: CURRENT_CYCLE, attachments: { nodes: [mergeRequest("gitlab", "acme/app", 1, status)] } });
    const root = (await startPanel({ issues: [linked("BACK-1", "open"), linked("BACK-2", "merged"),
      linked("BACK-3", "closed"), linked("BACK-4", "draft")] })).draw();
    assert.deepEqual(["back-1", "back-2", "back-3", "back-4"].map((id) => icons(find(root, `merges-${id}`))),
      [["git-pull-request"], ["git-merge"], ["git-pull-request-closed"], ["git-pull-request-draft"]]);
  });
});

describe("the issue page", () => {
  it("names a property line by its action and value, and marks its headings", async () => {
    const root = slideIn(await openFixLoginPage());
    assert.deepEqual(announced(root, "page-status"), ["button", "Change status, In Progress"]);
    assert.ok([...walk(root)].some((node) => node.$.style.role === "heading"));
  });

  it("shows on D what the status, cycle and merge request tooltips tell, and hides it on a second D", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    press(panel.draw(), "d", panel.context);
    await panel.context.idle();
    const root = panel.draw();
    assert.ok(texts(root).includes("Details"));
    assert.ok(panel.server.kinds().includes("history"));
    assert.match(texts(find(root, "page-details-0")).join(" "), /Time in status/);
    press(panel.draw(), "d", panel.context);
    assert.equal(find(panel.draw(), "page-details-0"), null);
  });
});

describe("popups", () => {
  it("announces a menu and its entries", () => {
    const root = mount({ part: "issue-menu", issues: [fixLogin], teams: [BACK], myId: "me", agentName: null,
      overlay: "menu" })
      .draw();
    assert.equal(find(root, "issue-menu").$.style.role, "menu");
    assert.equal(find(root, "entry-status").$.style.role, "menu_item");
  });

  it("announces a picker as a list box, the issue's choice selected", () => {
    const root = mount({ part: "teams", teams: [BACK, WEB], issue: fixLogin, overlay: "teams" })
      .draw();
    assert.equal(find(root, "team-picker").$.style.role, "list_box");
    const { style: back } = find(root, "item-BACK").$;
    const { style: web } = find(root, "item-WEB").$;
    assert.deepEqual([back.role, back.aria_selected, web.aria_selected], ["list_box_option", true, false]);
  });

  it("announces the command window as a dialog, the issues' current value selected", () => {
    const root = mount({ part: "commands", targets: [fixLogin], teams: [BACK], page: "priority", myId: "me",
      asPopup: true, overlay: "commands" })
      .draw();
    assert.equal(find(root, "commands").$.style.role, "dialog");
    const options = [...walk(root)].filter((node) => node.$.style.role === "list_box_option");
    assert.deepEqual(options.filter((node) => node.$.style.aria_selected)
      .map((node) => node.$.id), ["command-1"]);
  });

  it("announces the delete confirmation as an alert dialog", () => {
    const root = mount({ part: "confirm-delete", issue: fixLogin, comment: COMMENTS[0], overlay: "confirm" })
      .draw();
    assert.equal(find(root, "confirm-delete").$.style.role, "alert_dialog");
  });
});
