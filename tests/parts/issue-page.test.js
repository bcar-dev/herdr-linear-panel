import { describe, it } from "node:test";
import { click, find, focuses, hover, press, send, text, texts, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { ask } from "../../mods/linear-panel/channel.js";
import { mountOverlay } from "../host/mount.js";
import { Store } from "../../mods/linear-panel/parts/store.js";
import { FRAME, at, clickRow, partial, startPanel } from "../fixtures.js";
import assert from "node:assert/strict";
import { fixLogin, slideIn, openFixLoginPage, clickOn } from "./issue-page-helpers.js";
import { enter, working } from "./panel-helpers.js";
import { KEYCAP_MIN_WIDTH_PX } from "../../mods/linear-panel/controls.js";

/**
 * The page's left edge before it slides in and after it slides out. It is the panel's default width, so the page sits
 * past the panel's right edge.
 */
const SLID_OUT_LEFT = 368;

describe("an issue's page", () => {
  it("opens on a plain click, from the panel's right edge, and slides in a moment later", async () => {
    const panel = await openFixLoginPage();
    assert.deepEqual(host.ran.filter((ran) => ran.command === "open"), []);
    assert.equal(find(panel.draw(), "issue-page").$.style.left, SLID_OUT_LEFT);
    assert.equal(find(slideIn(panel), "issue-page").$.style.left, 0);
  });

  it("lists the merge requests, then the properties, then the labels", async () => {
    const panel = await openFixLoginPage();
    const page = find(slideIn(panel), "issue-page");
    assert.deepEqual(texts(page).slice(0, 13), ["BACK-1", "Diffs", "Change 12", "Properties", "In Progress",
      "B", "Backend", "Urgent", "Unassigned", "3 Points", "Cycle 12", "Labels", "Add label"]);
  });

  it("reads the description and the comments, a reply under its comment", async () => {
    const panel = await openFixLoginPage();
    const bodies = [...walk(find(slideIn(panel), "issue-page"))].filter((node) => node.$.kind === "TextView")
      .map((node) => node.$.args[1]);
    assert.deepEqual(bodies, ["Steps to reproduce", "Seen it too", "Same here"]);
  });

  it("opens a property's choices on a click on it", async () => {
    const panel = await openFixLoginPage();
    clickOn(panel, "page-status");
    assert.equal(host.overlays.at(-1).props.part, "commands");
    assert.equal(host.overlays.at(-1).props.page, "status");
  });

  it("opens the label picker on Add label, with the team's labels", async () => {
    const panel = await openFixLoginPage();
    clickOn(panel, "page-add");
    assert.equal(host.overlays.at(-1).props.part, "labels");
    assert.deepEqual(host.overlays.at(-1).props.labels.map((label) => label.id),
      ["l-okr", "l-type", "l-spec", "l-disc"]);
  });

  it("posts a comment from the field at the bottom", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const composer = find(root, "comment-send");
    panel.view.part.issuePage.comments.composer.type("Looks good", panel.context);
    click(root, composer, panel.context);
    await panel.context.idle();
    const asked = panel.server.asked.find((request) => request.kind === "comment");
    assert.deepEqual(asked.variables.input, { issueId: "back-1", body: "Looks good" });
  });

  it("replies to a comment", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    panel.view.part.issuePage.comments.replies.get("c1")
      .type("Thanks", panel.context);
    click(root, find(root, "reply-c1-send"), panel.context);
    await panel.context.idle();
    const asked = panel.server.asked.find((request) => request.kind === "comment");
    assert.deepEqual(asked.variables.input, { issueId: "back-1", body: "Thanks", parentId: "c1" });
  });

  it("posts a comment once, however often Send is pressed while it is on its way", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const comments = () => panel.server.asked.filter((request) => request.kind === "comment");
    panel.view.part.issuePage.comments.composer.type("Looks good", panel.context);
    click(root, find(root, "comment-send"), panel.context);
    click(root, find(root, "comment-send"), panel.context);
    await panel.context.idle();
    assert.equal(comments().length, 1);
    panel.view.part.issuePage.comments.composer.type("One more thing", panel.context);
    const again = panel.draw();
    click(again, find(again, "comment-send"), panel.context);
    await panel.context.idle();
    assert.equal(comments().length, 2);
  });

  it("keeps what was typed and not sent for the next time the page opens, and forgets what was sent", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { issuePage } = panel.view.part;
    issuePage.comments.composer.type("Half a thought", panel.context);
    issuePage.comments.replies.get("c1")
      .type("Agreed", panel.context);
    clickOn(panel, "page-back");
    panel.context.elapse();
    await clickRow(panel, "back-1");
    const reopened = panel.view.part.issuePage;
    assert.equal(reopened.comments.composer.value(), "Half a thought");
    assert.equal(reopened.comments.replies.get("c1")
      .value(), "Agreed");
    const slid = slideIn(panel);
    click(slid, find(slid, "comment-send"), panel.context);
    await panel.context.idle();
    clickOn(panel, "page-back");
    panel.context.elapse();
    await clickRow(panel, "back-1");
    assert.equal(panel.view.part.issuePage.comments.composer.value(), "");
  });

  it("stores the drafts, so that they outlast a restart", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    panel.view.part.issuePage.comments.composer.type("Half a thought", panel.context);
    clickOn(panel, "page-back");
    panel.context.elapse();
    assert.deepEqual(new Store().drafts, new Map([["back-1:", "Half a thought"]]));
  });

  it("stores a draft as it is typed, before the page closes", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    panel.view.part.issuePage.comments.composer.type("Half a thought", panel.context);
    assert.deepEqual(new Store().drafts, new Map([["back-1:", "Half a thought"]]));
  });

  it("gives a reply field to each thread, not to each reply", async () => {
    const panel = await openFixLoginPage();
    assert.deepEqual([...panel.view.part.issuePage.comments.replies.keys()], ["c1"]);
  });

  it("saves a new title", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { issuePage } = panel.view.part;
    issuePage.title.type("Fix sign-in", panel.context);
    issuePage.saveTitle(panel.context);
    await panel.context.idle();
    assert.deepEqual(panel.server.asked.find((request) => request.kind === "update").variables,
      { ids: ["back-1"], input: { title: "Fix sign-in" } });
  });

  it("slides back out on its chevrons, then is gone", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    clickOn(panel, "page-back");
    assert.equal(find(panel.draw(), "issue-page").$.style.left, SLID_OUT_LEFT);
    panel.context.elapse();
    assert.equal(find(panel.draw(), "issue-page"), null);
  });

  it("slides back out on Escape, but leaves Escape to a field that has the keyboard", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    panel.view.part.issuePage.focusedFieldCount = 1;
    press(panel.draw(), "escape", panel.context);
    assert.equal(find(panel.draw(), "issue-page").$.style.left, 0);
    panel.view.part.issuePage.focusedFieldCount = 0;
    press(panel.draw(), "escape", panel.context);
    assert.equal(find(panel.draw(), "issue-page").$.style.left, SLID_OUT_LEFT);
  });

  it("does not run the list's keys while it is open", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    press(panel.draw(), "r", panel.context);
    await panel.context.idle();
    assert.equal(panel.server.kinds()
      .filter((kind) => kind === "issues").length, 1);
  });
});

describe("a popup opened by its key on the page", () => {
  const scrollBounds = { x: 900, y: 120, width: 400, height: 620 };
  /**
   * Has the page note where a control is, and where its scrolling part is. The page notes both as the pointer moves
   * anywhere in the window. The stand-in gives one place to every element on the way, so the scrolling part is noted
   * last, on its own.
   */
  const note = (root, id, bounds, context) => {
    send(root, find(root, id), "on_window_mouse_move", { ...at(100, 100), bounds }, context);
    send(root, find(root, "page-scroll"), "on_window_mouse_move", { ...at(100, 100), bounds: scrollBounds }, context);
  };
  /** Slides the page in and lets it settle, because the page notes nothing while it slides. */
  const settle = (panel) => { slideIn(panel); return slideIn(panel); };

  it("opens the label picker by Add label, on its left when the panel has no room on its right", async () => {
    const panel = await openFixLoginPage();
    const root = settle(panel);
    enter(panel);
    const bounds = { x: 1150, y: 300, width: 90, height: 28 };
    note(root, "page-add", bounds, panel.context);
    press(panel.draw(), "l", panel.context);
    const popup = host.overlays.at(-1);
    assert.equal(popup.props.part, "labels");
    assert.equal(popup.at.x + popup.width, bounds.x - 6);
    assert.equal(popup.at.y, bounds.y - 6);
  });

  it("opens Move to team under the team's line on ⌘ ⇧ M", async () => {
    const panel = await openFixLoginPage();
    const root = settle(panel);
    const bounds = { x: 1040, y: 300, width: 100, height: 28 };
    note(root, "page-team", bounds, panel.context);
    press(panel.draw(), "m", panel.context, { platform: true, shift: true });
    const popup = host.overlays.at(-1);
    assert.equal(popup.props.part, "teams");
    assert.deepEqual(popup.at, { x: bounds.x, y: bounds.y + bounds.height + 2 });
  });

  it("opens at the pointer when the line is scrolled out of sight, or the page moved since it was seen", async () => {
    const panel = await openFixLoginPage();
    const root = settle(panel);
    note(root, "page-priority", { x: 1040, y: 60, width: 100, height: 28 }, panel.context);
    press(panel.draw(), "p", panel.context);
    assert.equal(host.overlays.at(-1).props.hideIssueChip, false);
    note(panel.draw(), "page-priority", { x: 1040, y: 300, width: 100, height: 28 }, panel.context);
    panel.view.part.requests.failureMessage = "Something went wrong";
    press(panel.draw(), "p", panel.context);
    assert.equal(host.overlays.at(-1).props.hideIssueChip, false);
  });

  it("opens a property's picker close under its line, wherever the page scrolled since", async () => {
    const panel = await openFixLoginPage();
    const root = settle(panel);
    const bounds = { x: 1040, y: 300, width: 100, height: 28 };
    note(root, "page-priority", bounds, panel.context);
    panel.view.part.issuePage.scroll.scrolled = 50;
    press(panel.draw(), "p", panel.context);
    const popup = host.overlays.at(-1);
    assert.equal(popup.props.page, "priority");
    assert.deepEqual(popup.at, { x: bounds.x, y: bounds.y - 50 + bounds.height + 2 });
  });
});

describe("a control of the page that opened a popup", () => {
  it("stays lit while the popup is open", async () => {
    const panel = await openFixLoginPage();
    clickOn(panel, "page-add");
    assert.equal(find(panel.draw(), "page-add").$.style.bg, "theme.hover");
    assert.equal(find(panel.draw(), "page-priority").$.style.bg, undefined);
  });
});

describe("a press on the page", () => {
  it("gives the panel the keyboard, unless it is in a text field", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const before = focuses(root);
    send(root, find(root, "page-body"), "on_mouse_down:left", at(950, 400), panel.context);
    assert.equal(focuses(root), before + 1);
    const input = [...walk(root)].find((node) => node.$.kind === "Input");
    send(root, input, "on_mouse_down:left", at(950, 120), panel.context);
    assert.equal(focuses(root), before + 1);
    assert.equal(panel.view.part.issuePage.title.focused, 1);
  });

  it("gives the keyboard back from a comment's text to the panel on a press on a page control", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const commentText = [...walk(root)].find((node) => node.$.kind === "TextView" && node.$.args[0] === "body-c1");
    send(root, commentText, "on_mouse_down:left", at(950, 400), panel.context);
    assert.equal(panel.view.part.issuePage.commentHasKeyboard, true);
    clickOn(panel, "page-status");
    assert.equal(panel.view.part.issuePage.commentHasKeyboard, false);
  });

  it("keeps the panel's focused look while a field or a comment's text has the keyboard", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const borderColor = () => find(panel.draw(), "issues-panel").$.style.border_color;
    const { composer } = panel.view.part.issuePage.comments;
    assert.equal(borderColor(), "theme.border");
    composer.context = panel.context;
    composer.focus();
    assert.equal(borderColor(), "theme.accent");
    composer.blur();
    assert.equal(borderColor(), "theme.border");
    const root = panel.draw();
    const commentText = [...walk(root)].find((node) => node.$.kind === "TextView" && node.$.args[0] === "body-c1");
    send(root, commentText, "on_mouse_down:left", at(950, 400), panel.context);
    assert.equal(borderColor(), "theme.accent");
    send(root, find(root, "issues-panel"), "on_mouse_down_out", at(100, 100), panel.context);
    assert.equal(borderColor(), "theme.border");
  });
});

describe("a property's choices from the page", () => {
  it("open on the right of the line pressed", async () => {
    const panel = await openFixLoginPage();
    panel.view.part.issuePage.columns = 1;
    const root = slideIn(panel);
    const line = find(root, "page-status");
    const bounds = { x: 920, y: 300, width: 120, height: 24 };
    send(root, line, "on_mouse_down:left", { ...at(930, 310), bounds }, panel.context);
    send(root, line, "on_click", at(930, 310), panel.context);
    const popup = host.overlays.at(-1);
    assert.equal(popup.props.part, "commands");
    assert.ok(popup.at.x >= bounds.x + bounds.width);
  });
});

describe("a long page of choices from the page", () => {
  it("starts level with the line pressed and shrinks to the room below, instead of being pulled up", async () => {
    const panel = await openFixLoginPage();
    panel.view.part.issuePage.columns = 1;
    const root = slideIn(panel);
    enter(panel);
    const line = find(root, "page-cycle");
    const bounds = { x: 920, y: 480, width: 100, height: 24 };
    send(root, line, "on_mouse_down:left", { ...at(930, 490), bounds }, panel.context);
    send(root, line, "on_click", at(930, 490), panel.context);
    const popup = host.overlays.at(-1);
    assert.equal(popup.at.y, bounds.y - 6);
    assert.ok(popup.at.y + popup.height <= FRAME.y + FRAME.height);
  });
});

describe("moving the issue to another team", () => {
  it("lists the signed-in user's teams on a click on the team, and updates the issue to the one picked", async () => {
    const panel = await openFixLoginPage();
    clickOn(panel, "page-team");
    const picker = host.overlays.at(-1);
    assert.equal(picker.props.part, "teams");
    assert.deepEqual(picker.props.teams.map((team) => team.key), ["BACK", "WEB"]);
    assert.equal(picker.props.issue.id, "back-1");
    const menu = mountOverlay();
    const drawn = menu.draw();
    click(drawn, find(drawn, "item-WEB"), menu.context);
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(panel.server.asked.find((request) => request.kind === "update").variables,
      { ids: ["back-1"], input: { teamId: "team-web" } });
  });
});

describe("the pickers of the properties", () => {
  it("open at one place whichever line was pressed, past the longest line", async () => {
    const xs = [];
    for (const [id, width] of [["page-status", 100], ["page-priority", 70]]) {
      const panel = await openFixLoginPage();
      panel.view.part.issuePage.columns = 1;
      const root = slideIn(panel);
      const line = find(root, id);
      const bounds = { x: 920, y: 300, width, height: 24 };
      send(root, line, "on_mouse_down:left", { ...at(930, 310), bounds }, panel.context);
      send(root, line, "on_click", at(930, 310), panel.context);
      xs.push(host.overlays.at(-1).at.x);
    }
    assert.equal(xs[0], xs[1]);
    assert.ok(xs[0] > 920 + 100);
  });
});

describe("the properties in a grid", () => {
  const propertyLines = ["page-status", "page-team", "page-priority", "page-assign", "page-estimate", "page-cycle"];
  /** Returns the ids of the property lines in each vertical column of the drawing, in order. */
  const columnsOf = (root) => [...walk(find(root, "issue-page"))]
    .filter((node) => node.$.kind === "v_flex" && node.$.children.some((child) => propertyLines.includes(child.$.id)))
    .map((node) => node.$.children.map((child) => child.$.id)
      .filter((id) => propertyLines.includes(id)));

  /** @type {[number, string[][]][]} */
  const layouts = [[1, [propertyLines]], [2, [propertyLines.slice(0, 3), propertyLines.slice(3)]],
    [3, [propertyLines.slice(0, 2), propertyLines.slice(2, 4), propertyLines.slice(4)]]];
  for (const [columns, expected] of layouts) {
    it(`sets the six properties in ${columns} column${columns > 1 ? "s" : ""}`, async () => {
      const panel = await openFixLoginPage();
      panel.view.part.issuePage.columns = columns;
      assert.deepEqual(columnsOf(slideIn(panel)), expected);
    });
  }

  it("is 2 rows of 3 columns by default, with every line still clickable", async () => {
    const panel = await openFixLoginPage();
    assert.equal(columnsOf(slideIn(panel)).length, 3);
    clickOn(panel, "page-cycle");
    assert.equal(host.overlays.at(-1).props.page, "cycle");
  });

  it("opens a property's picker under its line when there are columns, left-aligned with it", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const line = find(root, "page-priority");
    const bounds = { x: 1040, y: 300, width: 100, height: 24 };
    send(root, line, "on_mouse_down:left", { ...at(1050, 310), bounds }, panel.context);
    send(root, line, "on_click", at(1050, 310), panel.context);
    const popup = host.overlays.at(-1);
    assert.equal(popup.at.y, bounds.y + bounds.height + 2);
    assert.ok(popup.at.x <= bounds.x && popup.at.x >= 900);
  });
});

describe("the addresses the page opens", () => {
  const body = (panel) => [...walk(find(slideIn(panel), "issue-page"))].find((node) => node.$.kind === "TextView");

  it("opens the issue in the tracker's app from the button at the top right, before the browser", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    clickOn(panel, "page-open");
    await panel.context.idle();
    assert.deepEqual(host.ran.at(-1).args, ["linear://tracker.test/issue/BACK-1"]);
  });

  it("fetches no image and shows HTML as text in the description", async () => {
    const panel = await openFixLoginPage();
    panel.view.part.issuePage.comments.description = "!![a](https://x.test/a.png)";
    assert.equal(body(panel).$.args[1], "!!\u2060[a](https://x.test/a.png)");
    assert.equal(body(panel).$.style.raw_html, false);
  });

  it("opens a page of the tracker in its app first, from a link in the text", async () => {
    const panel = await openFixLoginPage();
    const link = "https://linear.app/acme/issue/BACK-2";
    for (const handler of body(panel).$.handlers.on_link_click) {
      handler(link, panel.context);
    }
    await panel.context.idle();
    assert.deepEqual(host.ran.at(-1).args, ["linear://linear.app/acme/issue/BACK-2"]);
  });

  it("opens any other address, a merge request included, in the browser", async () => {
    const panel = await openFixLoginPage();
    for (const handler of body(panel).$.handlers.on_link_click) {
      handler("https://example.com/x", panel.context);
    }
    clickOn(panel, "page-merge-https://gitlab.com/acme/app/-/merge_requests/12");
    await panel.context.idle();
    const openedAddresses = host.ran.filter((ran) => ran.command === "open")
      .map((ran) => ran.args[0]);
    assert.deepEqual(openedAddresses, ["https://example.com/x", "https://gitlab.com/acme/app/-/merge_requests/12"]);
  });
});

describe("the top of the page", () => {
  it("shows the identifier as plain text, which does nothing when clicked", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    assert.equal(find(panel.draw(), "page-id").$.style.bg, undefined);
    assert.equal(find(panel.draw(), "page-id").$.style.border_color, undefined);
    clickOn(panel, "page-id");
    assert.equal(panel.context.clipboard, null);
  });

  it("names what a click on the team or the assignee does, and its shortcut", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const bounds = { x: 920, y: 160, width: 120, height: 28 };
    send(root, find(root, "page-team"), "on_mouse_move", { ...at(950, 170), bounds }, panel.context);
    panel.context.elapse();
    assert.deepEqual(texts(find(panel.draw(), "tooltip")), ["Move to a different team", "⌘", "⇧", "M"]);
    const drawn = panel.draw();
    send(drawn, find(drawn, "page-assign"), "on_mouse_move", { ...at(950, 230), bounds }, panel.context);
    panel.context.elapse();
    assert.deepEqual(texts(find(panel.draw(), "tooltip")), ["Change assignee", "A"]);
  });

  it("has four copy buttons at the top right, each with its shortcut in its tooltip", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const ids = ["url", "id", "branch", "prompt"].map((what) => `page-copy-${what}`);
    assert.deepEqual(ids.map((id) => find(root, id) !== null), [true, true, true, true]);
    const tooltip = (id) => {
      const bounds = { x: 1200, y: 90, width: 30, height: 30 };
      send(root, find(root, id), "on_mouse_move", { ...at(1200, 100), bounds }, panel.context);
      panel.context.elapse();
      return texts(find(panel.draw(), "tooltip"));
    };
    assert.deepEqual(tooltip(ids[0]), ["Copy issue URL", "⌘", "⇧", ","]);
    assert.deepEqual(tooltip(ids[3]), ["Copy as prompt", "⌘", "⌥", "P"]);
  });

  it("copies the URL, the identifier and the branch of the issue, one line of toast each", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    for (const [what, copied, title] of [["url", "https://tracker.test/issue/BACK-1", "Copied URL · BACK-1"],
      ["id", "BACK-1", "Copied ID · BACK-1"], ["branch", "me/back-1", "Copied git branch name · BACK-1"]]) {
      clickOn(panel, `page-copy-${what}`);
      await panel.context.idle();
      assert.equal(panel.context.clipboard, copied);
      assert.deepEqual(host.notes.at(-1), { title, timeout: 1500 });
    }
  });

  it("copies on the same shortcuts as the buttons, unless a field has the keyboard", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    panel.view.part.issuePage.focusedFieldCount = 1;
    press(panel.draw(), ".", panel.context, { platform: true });
    await panel.context.idle();
    assert.equal(panel.context.clipboard, null);
    panel.view.part.issuePage.focusedFieldCount = 0;
    press(panel.draw(), ".", panel.context, { platform: true });
    await panel.context.idle();
    assert.equal(panel.context.clipboard, "BACK-1");
    press(panel.draw(), ">", panel.context, { platform: true, shift: true });
    await panel.context.idle();
    assert.equal(panel.context.clipboard, "me/back-1");
  });
});

describe("the keys of a tooltip while they are held", () => {
  it("are drawn brighter as the modifiers of its shortcut are pressed, and back when they are let go", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const bounds = { x: 1200, y: 90, width: 24, height: 24 };
    send(root, find(root, "page-copy-url"), "on_mouse_move", { ...at(1200, 100), bounds }, panel.context);
    panel.context.elapse();
    /**
     * Returns the text colors of the tooltip's keycaps. A held key shows in the color of lit text, because the stand-in
     * theme's colors cannot be mixed.
     */
    const keycapColors = () => [...walk(find(panel.draw(), "tooltip"))]
      .filter((node) => node.$.style.min_w === KEYCAP_MIN_WIDTH_PX)
      .map((node) => node.$.style.text_color);
    const rest = keycapColors();
    assert.deepEqual(rest, ["theme.muted", "theme.muted", "theme.muted"]);
    const before = panel.context.notified;
    const modifiers = { shift: true, control: false, alt: false, platform: true, function: false };
    const drawn = panel.draw();
    send(drawn, drawn, "on_modifiers_changed", { modifiers }, panel.context);
    assert.ok(panel.context.notified > before);
    assert.deepEqual(keycapColors(), ["theme.foreground", "theme.foreground", "theme.muted"]);
    send(drawn, drawn, "on_modifiers_changed", { modifiers: { ...modifiers, shift: false, platform: false } },
      panel.context);
    assert.deepEqual(keycapColors(), rest);
  });
});

describe("the brightness of the top of the page", () => {
  it("dims the identifier, the same under the pointer, and lights only a copy button's icon under it", async () => {
    const panel = await openFixLoginPage();
    const id = find(slideIn(panel), "page-id").$;
    assert.equal(id.style.text_color, "theme.muted");
    assert.equal(id.hover, null);
    const style = () => find(panel.draw(), "page-copy-id").$.style;
    const iconColor = () => find(panel.draw(), "page-copy-id").$.children[0].$.style.text_color;
    assert.deepEqual([style().border_color, style().bg, iconColor()], ["theme.border", undefined, "theme.muted"]);
    hover(find(panel.draw(), "page-copy-id"), true, panel.context);
    assert.deepEqual([style().border_color, style().bg, iconColor()], ["theme.border", undefined, "theme.foreground"]);
    hover(find(panel.draw(), "page-copy-id"), false, panel.context);
    assert.equal(style().border_color, "theme.border");
  });
});

describe("the top of the panel while a page is open", () => {
  it("has no header, and the page starts at the top", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    assert.equal(find(root, "home"), null);
    assert.equal(find(root, "issue-page").$.style.top, 0);
  });

  it("has none of the list's buttons or count, which go with the list", async () => {
    const panel = await openFixLoginPage();
    for (const id of ["new-issue", "display-options", "reload"]) {
      assert.notEqual(find(panel.draw(), id), null);
    }
    slideIn(panel);
    panel.context.elapse();
    const root = panel.draw();
    for (const id of ["new-issue", "display-options", "reload"]) {
      assert.equal(find(root, id), null);
    }
    assert.doesNotMatch(text(root), /issues?$/m);
  });
});

describe("a change made from the page", () => {
  const change = (panel) => {
    ask({ ids: ["back-1"], kind: "update", input: { priority: 2 } });
    return panel.draw();
  };
  it("reloads in the background: no busy look, and the issue is read again", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    assert.equal(working(change(panel)), false);
    await panel.context.idle();
    assert.equal(working(panel.draw()), false);
    assert.deepEqual(panel.server.kinds()
      .slice(-2), ["update", "issues"]);
  });

  it("shows the busy look for a change made from the list", async () => {
    const panel = await startPanel({ issues: [fixLogin()] });
    assert.equal(working(change(panel)), true);
  });

  it("does the same for the labels, which are changes too", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    ask({ ids: ["back-1"], kind: "update", input: { addedLabelIds: ["l-okr"] } });
    assert.equal(working(panel.draw()), false);
    await panel.context.idle();
    assert.deepEqual(panel.server.kinds()
      .slice(-2), ["update", "issues"]);
  });
});

describe("a list the tracker answers a page at a time", () => {
  it("is read to its last page", async () => {
    const { labels } = await import("../../mods/linear-panel/api.js");
    const panel = await openFixLoginPage();
    panel.server.labels = partial(["a", "b", "c", "d", "e"].map((id) => ({ id, name: id })));
    panel.server.labelsPerPage = 2;
    assert.deepEqual((await labels("team-back")).map((label) => label.id), ["a", "b", "c", "d", "e"]);
  });
});

/** A description in four blocks. Each heading splits the text. */
const DESCRIPTION = "# Title\n\nfirst line\nsecond line\n\n## Next\n\nlast";

function descriptionViews(panel) {
  return [...walk(find(slideIn(panel), "issue-page"))]
    .filter((node) => node.$.kind === "TextView" && String(node.$.args[0])
      .startsWith("description"));
}
async function openWithDescription(description = DESCRIPTION) {
  const panel = await openFixLoginPage();
  panel.view.part.issuePage.comments.description = description;
  return panel;
}

describe("the description", () => {
  it("is drawn as Markdown, each heading at its own size, and read-only", async () => {
    const panel = await openWithDescription();
    assert.deepEqual(descriptionViews(panel).map((node) => [node.$.args[0], node.$.args[1], node.$.style.text_size]),
      [["description", "Title", 22], ["description-1", "first line\nsecond line", 13],
        ["description-2", "Next", 19], ["description-3", "last", 13]]);
    assert.equal([...walk(find(slideIn(panel), "issue-page"))].some((node) => node.$.kind === "Editor"), false);
  });

  it("does nothing on a click: no editor, no text cursor, no request", async () => {
    const panel = await openWithDescription();
    const page = find(slideIn(panel), "issue-page");
    const nodes = [...walk(find(page, "page-body"))];
    assert.deepEqual(nodes.filter((node) => Object.keys(node.$.handlers)
      .some((event) => event.startsWith("on_mouse_down") || event === "on_click")), []);
    send(page, find(page, "page-body"), "on_click", { click_count: 1 }, panel.context);
    await panel.context.idle();
    assert.deepEqual(panel.server.asked.filter((request) => request.kind === "update"), []);
    assert.equal([...walk(find(slideIn(panel), "issue-page"))].some((node) => node.$.kind === "Editor"), false);
  });

  it("shows nothing for an issue with none", async () => {
    const panel = await openWithDescription("");
    assert.deepEqual(descriptionViews(panel), []);
    assert.equal(texts(find(slideIn(panel), "page-body")).length, 0);
  });
});
