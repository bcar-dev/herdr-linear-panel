import { describe, it } from "node:test";
import { click, find, focuses, press, send, text, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { ask } from "../../mods/linear-panel/channel.js";
import { mountOverlay } from "../host/mount.js";
import { at, clickRow, startPanel } from "../fixtures.js";
import assert from "node:assert/strict";
import { COMMENTS, fixLogin, slideIn, openFixLoginPage, clickOn, SPEC, openPageWithLabels, pressLabel }
  from "./issue-page-helpers.js";


describe("a comment on the page", () => {
  it("opens a comment's menu from its options button, with Edit and Delete on the signed-in user's only", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    assert.equal(find(panel.draw(), "react-c1"), null);
    clickOn(panel, "more-c1");
    assert.equal(host.overlays.at(-1).props.part, "comment-menu");
    assert.equal(host.overlays.at(-1).props.isMine, false);
  });

  it("shows no reactions: they are not part of the page", async () => {
    const root = slideIn(await openFixLoginPage());
    assert.equal([...walk(root)].some((node) => String(node.$.id).startsWith("reaction-")), false);
  });
});

describe("deleting a comment", () => {
  const ownComment = { id: "c3", body: "Fixed in !12", createdAt: "2026-11-22T10:00:00.000Z", parent: null,
    botActor: null, url: "u3", resolvedAt: null,
    user: { id: "me", name: "Me Myself", displayName: "me", initials: "MM", avatarBackgroundColor: null } };
  /**
   * Opens the page of an issue with a comment by the signed-in user, opens the comment's menu and clicks Delete, which
   * opens the confirmation dialog. Unless `unmoved` is true, the pointer first moves over the panel, so that the panel
   * has its bounds.
   */
  async function askedToDelete({ unmoved = false } = {}) {
    const panel = await startPanel({ issues: [fixLogin()] });
    panel.server.comments = [...COMMENTS, ownComment];
    await clickRow(panel, "back-1");
    const slid = slideIn(panel);
    if (!unmoved) send(slid, slid, "on_mouse_move", at(950, 100), panel.context);
    clickOn(panel, "more-c3");
    const menu = mountOverlay();
    const root = menu.draw();
    click(root, find(root, "entry-delete"), menu.context);
    menu.view.close();
    panel.draw();
    return { panel, menu, dialog: mountOverlay() };
  }
  const deleteRequests = (panel) => panel.server.asked.filter((request) => request.kind === "comment-delete");

  it("asks first in a dialog, which keeps the keyboard, and deletes once Delete is clicked", async () => {
    const { panel, menu, dialog } = await askedToDelete();
    assert.ok(host.closed.includes(menu.overlay.id));
    /** The dialog's place, in the middle of the panel's `FRAME`, not of the window. */
    const { kind, at: corner, width, height } = dialog.overlay;
    assert.deepEqual([kind, corner.x + width / 2, corner.y + height / 2], ["popup", 1100, 390]);
    /** The panel's focus count. The menu gave the keyboard back to the panel, which leaves it to the open dialog. */
    const before = focuses(panel.draw());
    panel.context.elapse(200);
    assert.equal(focuses(panel.draw()), before);
    const box = dialog.draw();
    assert.equal(text(box), "Delete this comment? You cannot undo this action. Cancel Delete");
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(deleteRequests(panel), []);
    click(box, find(box, "confirm-delete-yes"), dialog.context);
    assert.ok(host.closed.includes(dialog.overlay.id));
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(deleteRequests(panel).map((request) => request.variables), [{ id: "c3" }]);
  });

  it("deletes on Enter too, and nothing on Cancel; opens in the middle of the window until the panel is placed",
    async () => {
      const first = await askedToDelete({ unmoved: true });
      assert.equal(first.dialog.overlay.kind, "dialog");
      press(first.dialog.draw(), "enter", first.dialog.context);
      first.panel.draw();
      await first.panel.context.idle();
      assert.equal(deleteRequests(first.panel).length, 1);
      const second = await askedToDelete();
      const box = second.dialog.draw();
      click(box, find(box, "confirm-delete-no"), second.dialog.context);
      assert.ok(host.closed.includes(second.dialog.overlay.id));
      second.panel.draw();
      await second.panel.context.idle();
      assert.deepEqual(deleteRequests(second.panel), []);
    });

  it("deletes nothing and stays open on any key but Enter", async () => {
    const { panel, dialog } = await askedToDelete();
    press(dialog.draw(), "d", dialog.context);
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(deleteRequests(panel), []);
    assert.equal(host.closed.includes(dialog.overlay.id), false);
  });
});

describe("editing a comment", () => {
  it("opens its field from the menu's request, saves it, and reads the comments again", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    ask({ ids: ["back-1"], kind: "comment", change: "start-edit", comment: "c1" });
    panel.draw();
    panel.context.elapse();
    /** The issue page. Its comment field puts the cursor after the text once the field has the keyboard. */
    const { issuePage } = panel.view.part;
    assert.equal(issuePage.comments.edited.id, "c1");
    assert.equal(issuePage.comments.edited.field.value(), "Seen it too");
    panel.context.elapse();
    assert.deepEqual(issuePage.comments.edited.field.selected, { start: 11, end: 11 });
    issuePage.comments.edited.field.type("Seen it too, fixed", panel.context);
    clickOn(panel, "edit-save");
    await panel.context.idle();
    const changed = panel.server.asked.find((request) => request.kind === "comment-change");
    assert.deepEqual(changed.variables, { id: "c1", body: "Seen it too, fixed" });
    assert.equal(panel.server.kinds()
      .at(-1), "page");
    assert.equal(issuePage.comments.edited, null);
  });

  it("keeps an unsaved edit when the page closes, and starts the next edit of that comment from it", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    ask({ ids: ["back-1"], kind: "comment", change: "start-edit", comment: "c1" });
    panel.draw();
    panel.context.elapse();
    panel.view.part.issuePage.comments.edited.field.type("Seen it too, half fixed", panel.context);
    clickOn(panel, "page-back");
    panel.context.elapse();
    await clickRow(panel, "back-1");
    slideIn(panel);
    ask({ ids: ["back-1"], kind: "comment", change: "start-edit", comment: "c1" });
    panel.draw();
    panel.context.elapse();
    assert.equal(panel.view.part.issuePage.comments.edited.field.value(), "Seen it too, half fixed");
  });

  it("saves an edit once, however often Save is pressed while it is on its way", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    ask({ ids: ["back-1"], kind: "comment", change: "start-edit", comment: "c1" });
    panel.draw();
    panel.context.elapse();
    const { comments } = panel.view.part.issuePage;
    comments.edited.field.type("Seen it too, fixed", panel.context);
    comments.saveEdit(panel.context);
    comments.saveEdit(panel.context);
    await panel.context.idle();
    assert.equal(panel.server.kinds()
      .filter((kind) => kind === "comment-change").length, 1);
  });

  it("drops what was typed on Cancel, and changes nothing", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    ask({ ids: ["back-1"], kind: "comment", change: "start-edit", comment: "c1" });
    panel.draw();
    panel.context.elapse();
    const { issuePage } = panel.view.part;
    issuePage.comments.edited.field.type("Never mind", panel.context);
    clickOn(panel, "edit-cancel");
    await panel.context.idle();
    assert.equal(issuePage.comments.edited, null);
    assert.equal(panel.server.kinds()
      .includes("comment-change"), false);
    const root = panel.draw();
    assert.equal(find(root, "edit-save"), null);
    assert.ok([...walk(root)].some((node) => node.$.kind === "TextView" && node.$.args[1] === "Seen it too"));
  });
});

describe("copying a comment from its menu", () => {
  it("copies its link and its Markdown, each with a toast", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    for (const [entry, copied, toast] of [["link", "https://tracker.test/c1", "Copied link to comment"],
      ["markdown", "Seen it too", "Copied comment as Markdown"]]) {
      clickOn(panel, "more-c1");
      const menu = mountOverlay();
      const root = menu.draw();
      click(root, find(root, `entry-${entry}`), menu.context);
      panel.draw();
      panel.context.elapse();
      assert.equal(panel.context.clipboard, copied);
      assert.equal(host.notes.at(-1).title, toast);
    }
  });
});

describe("what the page keeps from being lost", () => {
  const typeInto = (panel, field, text) => {
    field.context = panel.context;
    field.type(text, panel.context);
  };
  const updates = (panel) => panel.server.asked.filter((request) => request.kind === "update");

  it("still does what is asked of an issue that has left the list, from its page", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    panel.server.issues.length = 0;
    panel.view.part.loader.reload(panel.context);
    await panel.context.idle();
    ask({ ids: ["back-1"], kind: "update", input: { priority: 2 } });
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(updates(panel).map((request) => request.variables), [{ ids: ["back-1"], input: { priority: 2 } }]);
  });

  it("keeps a comment in its field until it is posted, and puts it back when the tracker refuses it", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    typeInto(panel, panel.view.part.issuePage.comments.composer, "A long comment");
    panel.server.error = "Rate limited";
    click(root, find(root, "comment-send"), panel.context);
    assert.equal(panel.view.part.issuePage.comments.composer.value(), "A long comment");
    await panel.context.idle();
    assert.equal(panel.view.part.issuePage.comments.composer.value(), "A long comment");
    assert.match(panel.view.part.requests.failureMessage, /Rate limited/);
    panel.server.error = null;
    clickOn(panel, "comment-send");
    await panel.context.idle();
    assert.equal(panel.view.part.issuePage.comments.composer.value(), "");
  });

  it("hands the keyboard back when an edit ends, so that Escape and the shortcuts work again", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { issuePage } = panel.view.part;
    issuePage.comments.startEdit("c1", panel.context);
    issuePage.comments.edited.field.context = panel.context;
    issuePage.comments.edited.field.focus();
    assert.equal(issuePage.focusedFieldCount, 1);
    issuePage.comments.stopEdit(panel.context);
    assert.equal(issuePage.focusedFieldCount, 0);
  });

  it("saves the comment being edited before another one is edited", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { issuePage } = panel.view.part;
    issuePage.comments.startEdit("c1", panel.context);
    typeInto(panel, issuePage.comments.edited.field, "Seen it too, fixed");
    issuePage.comments.startEdit("c2", panel.context);
    await panel.context.idle();
    assert.equal(issuePage.comments.edited.id, "c2");
    assert.deepEqual(panel.server.asked.find((request) => request.kind === "comment-change").variables,
      { id: "c1", body: "Seen it too, fixed" });
  });

  it("sends a new title once, whether Enter or the loss of the keyboard ended it", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { issuePage } = panel.view.part;
    issuePage.title.context = panel.context;
    typeInto(panel, issuePage.title, "Fix sign-in");
    issuePage.title.submit(panel.context);
    issuePage.title.blur();
    await panel.context.idle();
    assert.equal(updates(panel).length, 1);
  });

  it("sends a title again after the tracker refused it", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { issuePage } = panel.view.part;
    issuePage.title.context = panel.context;
    typeInto(panel, issuePage.title, "Fix sign-in");
    panel.server.error = "Rate limited";
    issuePage.saveTitle(panel.context);
    await panel.context.idle();
    panel.server.error = null;
    issuePage.saveTitle(panel.context);
    await panel.context.idle();
    assert.equal(updates(panel).length, 2);
  });

  it("does nothing on Enter in the label search when nothing was typed", async () => {
    const panel = await openFixLoginPage();
    clickOn(panel, "page-add");
    const picker = mountOverlay();
    picker.draw();
    picker.view.part.input.submit(picker.context);
    await panel.context.idle();
    assert.deepEqual(updates(panel), []);
  });

  it("opens the keys of the properties on the page, for its issue", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    press(panel.draw(), "p", panel.context);
    assert.deepEqual([host.overlays.at(-1).props.part, host.overlays.at(-1).props.page], ["commands", "priority"]);
  });

  it("starts a group's page from the labels the issue has now, not from what an earlier visit left", async () => {
    const panel = await openPageWithLabels(SPEC);
    ask({ ids: ["back-1"], kind: "update", input: {} });
    const { writeAppliedLabelIds } = await import("../../mods/linear-panel/channel.js");
    writeAppliedLabelIds("back-1", ["l-disc"]);
    pressLabel(panel, "l-spec");
    const group = mountOverlay();
    assert.deepEqual(group.view.part.appliedIds(), ["l-spec"]);
  });
});

describe("a change to a comment that the tracker refuses without an error", () => {
  it("is reported as refused", async () => {
    const { changeComment } = await import("../../mods/linear-panel/api.js");
    const panel = await openFixLoginPage();
    panel.server.refuse = true;
    await assert.rejects(() => changeComment("delete", "c1"), /refused/);
  });
});
