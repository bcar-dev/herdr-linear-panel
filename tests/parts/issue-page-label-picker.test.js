import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { click, field, find, send, texts } from "../host/elements.js";
import { host, reset } from "../host/herdr.js";
import { mount, mountOverlay } from "../host/mount.js";
import { BACK, CURRENT_CYCLE, FRAME, issue, partial } from "../fixtures.js";
import { LABELS, OKR, SPEC, clickOn, openFixLoginPage, openPageWithLabels, pressLabel } from "./issue-page-helpers.js";

/** A row's bounds in the window, as Herdr passes them with a move of the pointer over the row. */
const ROW = Object.freeze({ x: 905, y: 300, width: 220, height: 28 });
/** The delay after which a group's page opens under a resting pointer. */
const PAGE_DELAY_MS = 140;

/**
 * Opens the label picker of BACK-1's page from a plus of the page, and mounts it. An issue with no labels has its plus
 * among the properties, and one with labels has it after them.
 * @param {Awaited<ReturnType<typeof openFixLoginPage>>} panel
 * @param {string} [plus]
 */
function openPicker(panel, plus = "page-add") {
  clickOn(panel, plus);
  return mountOverlay();
}

/**
 * Moves the pointer over a row of a popup.
 * @param {ReturnType<typeof mountOverlay>} popup
 * @param {string} id
 */
function moveOver(popup, id) {
  const root = popup.draw();
  send(root, find(root, id), "on_mouse_move", { bounds: ROW }, popup.context);
}

/**
 * Returns the changes the panel sent to the tracker for the issue's labels, once the panel has read the picker's
 * requests.
 * @param {Awaited<ReturnType<typeof openFixLoginPage>>} panel
 */
async function labelUpdates(panel) {
  panel.draw();
  await panel.context.idle();
  return panel.server.asked.filter((request) => request.kind === "update").map((request) => request.variables.input);
}

/**
 * Returns the group pages that the popup opened beside itself.
 * @param {ReturnType<typeof mountOverlay>} popup
 */
function groupPages(popup) {
  return host.overlays.filter((overlay) => overlay.props.parent === popup.overlay.id);
}

describe("the label picker's search", () => {
  it("lists the labels whose name has the typed text, each with its group's name", async () => {
    const picker = openPicker(await openFixLoginPage());
    field(picker.draw()).type("sp", picker.context);
    assert.deepEqual(texts(find(picker.draw(), "label-list")), ["Spec", "Ticket type"]);
  });

  it("adds the first label found on Enter, and leaves the issue's other labels alone", async () => {
    const panel = await openFixLoginPage();
    const picker = openPicker(panel);
    const search = field(picker.draw());
    search.type("okr", picker.context);
    search.submit(picker.context);
    assert.deepEqual(await labelUpdates(panel), [{ addedLabelIds: ["l-okr"] }]);
  });

  it("adds nothing on Enter when no label has the typed text", async () => {
    const panel = await openFixLoginPage();
    const picker = openPicker(panel);
    const search = field(picker.draw());
    search.type("zzz", picker.context);
    search.submit(picker.context);
    assert.deepEqual(await labelUpdates(panel), []);
  });
});

describe("a group in the label picker", () => {
  it("opens its labels beside the picker once the pointer rests on it, and lights its row meanwhile", async () => {
    const picker = openPicker(await openFixLoginPage());
    moveOver(picker, "label-l-type");
    assert.deepEqual(groupPages(picker), []);
    picker.context.elapse(PAGE_DELAY_MS);
    const [page] = groupPages(picker);
    assert.deepEqual([page.props.part, page.props.group, page.props.standalone], ["labels", "l-type", false]);
    assert.equal(find(picker.draw(), "label-l-type").$.style.bg, "theme.selected");
  });

  it("closes its page when the pointer moves on to a label", async () => {
    const picker = openPicker(await openFixLoginPage());
    moveOver(picker, "label-l-type");
    picker.context.elapse(PAGE_DELAY_MS);
    moveOver(picker, "item-l-okr");
    picker.context.elapse(PAGE_DELAY_MS);
    assert.deepEqual(host.closed, [groupPages(picker)[0].id]);
    assert.equal(find(picker.draw(), "label-l-type").$.style.bg, "theme.popover");
  });

  it("keeps its page open when the pointer leaves it and comes back before the page would change", async () => {
    const picker = openPicker(await openFixLoginPage());
    moveOver(picker, "label-l-type");
    picker.context.elapse(PAGE_DELAY_MS);
    moveOver(picker, "item-l-okr");
    moveOver(picker, "label-l-type");
    moveOver(picker, "label-l-type");
    picker.context.elapse(PAGE_DELAY_MS);
    assert.deepEqual([groupPages(picker).length, host.closed], [1, []]);
  });

  it("opens its page again beside the picker after a zoom change, and only while a page is open", async () => {
    const picker = openPicker(await openFixLoginPage());
    const resize = () => {
      const root = picker.draw();
      send(root, root, "on_size_change", { width: 300, height: 400 }, picker.context);
      picker.context.elapse(0);
    };
    host.settings.zoom = 2;
    resize();
    assert.deepEqual(groupPages(picker), []);
    moveOver(picker, "label-l-type");
    picker.context.elapse(PAGE_DELAY_MS);
    host.settings.zoom = 1;
    resize();
    const [first, again] = groupPages(picker);
    assert.deepEqual([host.closed, again.props.group], [[first.id], "l-type"]);
    resize();
    assert.equal(groupPages(picker).length, 2);
  });

  it("leaves its page where it is when the zoom goes back before the page would open again", async () => {
    const picker = openPicker(await openFixLoginPage());
    moveOver(picker, "label-l-type");
    picker.context.elapse(PAGE_DELAY_MS);
    host.settings.zoom = 2;
    const root = picker.draw();
    send(root, root, "on_size_change", { width: 600, height: 800 }, picker.context);
    host.settings.zoom = 1;
    picker.context.elapse(0);
    assert.deepEqual([groupPages(picker).length, host.closed], [1, []]);
  });
});

describe("the search of a group's page opened from a label of the group", () => {
  it("keeps the group's labels with the typed text, and puts the first in place of the issue's own on Enter",
    async () => {
      const panel = await openPageWithLabels(SPEC, OKR);
      pressLabel(panel, "l-spec");
      const page = mountOverlay();
      const search = field(page.draw());
      search.type("disc", page.context);
      assert.deepEqual(texts(find(page.draw(), "label-list")).filter(Boolean), ["Discovery"]);
      search.submit(page.context);
      assert.deepEqual(await labelUpdates(panel), [{ addedLabelIds: ["l-disc"], removedLabelIds: ["l-spec"] }]);
    });
});

describe("an entry of the issue menu clicked before the pointer moved on the menu", () => {
  it("lights the entry whose page the click opened", () => {
    reset();
    const fixLogin = issue("BACK-1", "Fix login", BACK, "In Progress", { cycle: CURRENT_CYCLE });
    const menu = mount({ part: "issue-menu", issues: [fixLogin], teams: [BACK], myId: "me", frame: FRAME,
      overlay: "menu" });
    const root = menu.draw();
    click(root, find(root, "entry-status"), menu.context);
    assert.deepEqual(host.overlays.map((overlay) => overlay.props.page), ["status"]);
    assert.equal(find(menu.draw(), "entry-status").$.style.bg, "theme.selected");
  });
});

describe("a group's page that Herdr opens with no picker behind it", () => {
  it("ticks the issue's own label of the group, since no picker left the labels it changed", () => {
    reset();
    const fixLogin = issue("BACK-1", "Fix login", BACK, "In Progress",
      { cycle: CURRENT_CYCLE, labels: partial({ nodes: [SPEC, OKR] }) });
    const page = mount({ part: "labels", issue: fixLogin, labels: LABELS, frequent: [], group: "l-type",
      parent: "picker", list: 120, frame: FRAME, overlay: "page" });
    const root = page.draw();
    assert.equal(find(root, "item-l-spec").$.style.aria_selected, true);
    assert.equal(find(root, "item-l-disc").$.style.aria_selected, false);
  });
});

describe("the labels the issue has, first in the label picker", () => {
  it("takes a label off on a click anywhere on its row, and puts out any group's light under the pointer", async () => {
    const panel = await openPageWithLabels(SPEC, OKR);
    const picker = openPicker(panel, "page-add-label");
    moveOver(picker, "applied-l-type");
    assert.equal(picker.view.part.pages.highlightedEntryId(), "l-type");
    moveOver(picker, "applied-l-okr");
    assert.equal(picker.view.part.pages.highlightedEntryId(), null);
    const root = picker.draw();
    click(root, find(root, "applied-l-okr"), picker.context);
    assert.deepEqual(await labelUpdates(panel), [{ removedLabelIds: ["l-okr"] }]);
  });

  it("opens the group's page from the row of a label in a group", async () => {
    const picker = openPicker(await openPageWithLabels(SPEC, OKR), "page-add-label");
    moveOver(picker, "applied-l-type");
    picker.context.elapse(PAGE_DELAY_MS);
    assert.deepEqual(groupPages(picker).map((page) => page.props.group), ["l-type"]);
  });
});
