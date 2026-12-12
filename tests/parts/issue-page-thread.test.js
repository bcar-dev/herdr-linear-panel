import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { click, find, text, texts } from "../host/elements.js";
import { ask } from "../../mods/linear-panel/channel.js";
import { mountOverlay } from "../host/mount.js";
import { Store } from "../../mods/linear-panel/parts/store.js";
import { clickRow, startPanel } from "../fixtures.js";
import { COMMENTS, clickOn, fixLogin, openFixLoginPage, openPage, slideIn } from "./issue-page-helpers.js";

/**
 * Types into a field of the page as a person does, so that the field's change reaches the page.
 * @param {Awaited<ReturnType<typeof openFixLoginPage>>} panel
 * @param {import("gpui-base").TextareaState} field
 * @param {string} text
 */
function typeInto(panel, field, text) {
  field.context = panel.context;
  field.type(text, panel.context);
}

/**
 * Returns the variables of the requests of a kind that the panel sent to the tracker.
 * @param {Awaited<ReturnType<typeof openFixLoginPage>>} panel
 * @param {string} kind
 */
function sent(panel, kind) {
  return panel.server.asked.filter((request) => request.kind === kind).map((request) => request.variables);
}

/**
 * Opens BACK-1's page with `comments` on it, and slides it in.
 * @param {PageComment[]} comments
 */
async function openWithComments(comments) {
  const panel = await startPanel({ issues: [fixLogin()] });
  panel.server.comments = comments;
  await clickRow(panel, "back-1");
  slideIn(panel);
  return panel;
}

/**
 * Starts the edit of the comment `id` as the comment's menu asks for it, and returns the page's comments.
 * @param {Awaited<ReturnType<typeof openFixLoginPage>>} panel
 * @param {string} id
 */
function startEdit(panel, id) {
  ask({ ids: ["back-1"], kind: "comment", change: "start-edit", comment: id });
  panel.draw();
  panel.context.elapse();
  return panel.view.part.issuePage.comments;
}

describe("the fields under the comments", () => {
  it("post a new thread on Enter in the field at the bottom, and empty it", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { composer } = panel.view.part.issuePage.comments;
    typeInto(panel, composer, "Looks good");
    composer.submit(panel.context);
    await panel.context.idle();
    assert.deepEqual(sent(panel, "comment").map(({ input }) => input), [{ issueId: "back-1", body: "Looks good" }]);
    assert.equal(composer.value(), "");
  });

  it("post a reply on Enter in a thread's field, under the thread's first comment", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const reply = panel.view.part.issuePage.comments.replies.get("c1");
    typeInto(panel, reply, "Agreed");
    reply.submit(panel.context);
    await panel.context.idle();
    assert.deepEqual(sent(panel, "comment").map(({ input }) => input),
      [{ issueId: "back-1", body: "Agreed", parentId: "c1" }]);
  });
});

describe("the comments while the tracker has not answered", () => {
  it("are announced by a loading line, which goes once they arrive", async () => {
    const panel = await openPage([fixLogin()], { wait: false });
    assert.ok(texts(find(panel.draw(), "issue-page")).includes("Loading…"));
    await panel.context.idle();
    assert.equal(texts(find(panel.draw(), "issue-page")).includes("Loading…"), false);
  });

  it("give way to the tracker's error, which a click on it puts away", async (testContext) => {
    testContext.mock.method(console, "error", () => {});
    const panel = await openFixLoginPage();
    slideIn(panel);
    clickOn(panel, "page-back");
    panel.context.elapse();
    panel.server.error = "Rate limited";
    await clickRow(panel, "back-1");
    slideIn(panel);
    assert.match(text(find(panel.draw(), "page-failed")), /^BACK-1: .*Rate limited/);
    clickOn(panel, "page-failed");
    assert.equal(find(panel.draw(), "page-failed"), null);
  });
});

describe("the author of a comment", () => {
  it("is the bot that posted it, or someone when the tracker names nobody", async () => {
    const bot = { ...COMMENTS[0], id: "c3", user: null, botActor: { name: "Build bot" } };
    const panel = await openWithComments([...COMMENTS, bot]);
    const root = panel.draw();
    assert.deepEqual(texts(find(root, "comment-c3")).slice(0, 2), ["?", "Build bot"]);
    assert.deepEqual(texts(find(root, "comment-c2")).slice(0, 2), ["?", "Someone"]);
  });
});

describe("a resolved thread", () => {
  it("says it is resolved beside its time, and its menu offers to unresolve it", async () => {
    const resolved = { ...COMMENTS[0], resolvedAt: "2026-11-22T10:00:00.000Z" };
    const panel = await openWithComments([resolved, COMMENTS[1]]);
    assert.ok(texts(find(panel.draw(), "comment-c1")).includes("Resolved"));
    assert.equal(texts(find(panel.draw(), "comment-c2")).includes("Resolved"), false);
    clickOn(panel, "more-c1");
    assert.ok(texts(mountOverlay().draw()).includes("Unresolve thread"));
  });
});

describe("an edit of a comment", () => {
  it("is saved on Enter in its field", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const comments = startEdit(panel, "c1");
    typeInto(panel, comments.edited.field, "Seen it too, fixed");
    comments.edited.field.submit(panel.context);
    await panel.context.idle();
    assert.deepEqual(sent(panel, "comment-change"), [{ id: "c1", body: "Seen it too, fixed" }]);
  });

  it("ends on Save with nothing sent when the text is the comment's own or empty, even on a quick second Save",
    async () => {
      const panel = await openFixLoginPage();
      slideIn(panel);
      for (const typed of ["Seen it too  ", "   "]) {
        const comments = startEdit(panel, "c1");
        typeInto(panel, comments.edited.field, typed);
        const root = panel.draw();
        click(root, find(root, "edit-save"), panel.context);
        click(root, find(root, "edit-save"), panel.context);
        await panel.context.idle();
        assert.equal(comments.edited, null);
      }
      assert.deepEqual(sent(panel, "comment-change"), []);
      assert.equal(find(panel.draw(), "edit-save"), null);
    });

  it("does not start for a comment that is no longer on the page", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    assert.equal(startEdit(panel, "c9").edited, null);
    assert.equal(find(panel.draw(), "edit-save"), null);
  });

  it("leaves no draft once its text is back to the comment's own, whether typed back or left alone", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    const { edited } = startEdit(panel, "c1");
    typeInto(panel, edited.field, "Seen it too, maybe");
    assert.deepEqual([...new Store().drafts.values()], ["Seen it too, maybe"]);
    typeInto(panel, edited.field, "Seen it too");
    assert.deepEqual(new Store().drafts, new Map());
    clickOn(panel, "page-back");
    panel.context.elapse();
    assert.deepEqual(new Store().drafts, new Map());
  });
});
