import { describe, it } from "node:test";
import { click, find, press, send, texts, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { mountOverlay } from "../host/mount.js";
import { FRAME, at } from "../fixtures.js";
import assert from "node:assert/strict";
import { slideIn, openFixLoginPage, clickOn, OKR, SPEC, openPageWithLabels, pressLabel } from "./issue-page-helpers.js";
import { enter } from "./panel-helpers.js";


describe("the label picker", () => {
  it("opens to the right of the control pressed, with its keys' hint", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    const plus = find(root, "page-add");
    const bounds = { x: 920, y: 300, width: 80, height: 24 };
    send(root, plus, "on_mouse_down:left", { ...at(930, 310), bounds }, panel.context);
    send(root, plus, "on_click", at(930, 310), panel.context);
    const popup = host.overlays.at(-1);
    assert.equal(popup.props.part, "labels");
    assert.ok(popup.at.x >= bounds.x + bounds.width);
  });

  it("opens on L, unless a field has the keyboard", async () => {
    const panel = await openFixLoginPage();
    slideIn(panel);
    panel.view.part.issuePage.focusedFieldCount = 1;
    press(panel.draw(), "l", panel.context);
    assert.equal(host.overlays.filter((overlay) => overlay.props.part === "labels").length, 0);
    panel.view.part.issuePage.focusedFieldCount = 0;
    press(panel.draw(), "l", panel.context);
    assert.equal(host.overlays.at(-1).props.part, "labels");
  });
});

describe("the label picker low in the panel", () => {
  it("starts level with the control while its list fits below", async () => {
    const panel = await openFixLoginPage();
    const root = slideIn(panel);
    enter(panel);
    const plus = find(root, "page-add");
    const bounds = { x: 920, y: 560, width: 80, height: 24 };
    send(root, plus, "on_mouse_down:left", { ...at(930, 570), bounds }, panel.context);
    send(root, plus, "on_click", at(930, 570), panel.context);
    const popup = host.overlays.at(-1);
    assert.equal(popup.at.y, bounds.y - 6);
    assert.ok(popup.at.y + popup.height <= FRAME.y + FRAME.height);
  });
});

describe("the labels of the issue", () => {
  it("shows a label of a group with a small arrow, any other without, and lights it under the pointer", async () => {
    const root = (await openPageWithLabels(SPEC, OKR)).draw();
    const childCount = (id) => find(root, `page-label-${id}`).$.children.length;
    assert.deepEqual([childCount("l-spec"), childCount("l-okr")], [3, 2]);
    assert.deepEqual(find(root, "page-label-l-okr").$.hover, { bg: "theme.hover" });
  });

  it("opens the group's labels beside a label of a group, with a search named after the group", async () => {
    const panel = await openPageWithLabels(SPEC, OKR);
    pressLabel(panel, "l-spec");
    const popup = host.overlays.at(-1);
    assert.deepEqual([popup.props.part, popup.props.group, popup.props.standalone], ["labels", "l-type", true]);
    assert.deepEqual(popup.at, { x: 940 + 90 + 6, y: 400 - 6 });
    assert.equal(find(panel.draw(), "page-label-l-spec").$.style.bg, "theme.hover");
    const input = [...walk(mountOverlay()
      .draw())].find((node) => node.$.kind === "Input").$.args[0];
    assert.equal(input.placeholder, "Ticket type…");
  });

  it("lights the plus's circle under the pointer and while the picker it opened is open", async () => {
    const panel = await openPageWithLabels(SPEC, OKR);
    const plus = () => find(panel.draw(), "page-add-label");
    assert.deepEqual(plus().$.hover, { bg: "theme.hover" });
    assert.equal(plus().$.style.bg, undefined);
    clickOn(panel, "page-add-label");
    assert.equal(host.overlays.at(-1).props.part, "labels");
    assert.equal(plus().$.style.bg, "theme.hover");
  });

  it("opens the picker for any other label, which lists the issue's labels first, ticked", async () => {
    const panel = await openPageWithLabels(SPEC, OKR);
    pressLabel(panel, "l-okr");
    const drawn = mountOverlay()
      .draw();
    assert.deepEqual(texts(find(drawn, "applied-l-type")), ["Ticket type", "Spec"]);
    assert.notEqual(find(drawn, "applied-l-okr"), null);
    assert.equal([...walk(drawn)].find((node) => node.$.kind === "Input").$.args[0].placeholder,
      "Change or add labels…");
  });

  it("takes a label off from its box in that first block", async () => {
    const panel = await openPageWithLabels(SPEC, OKR);
    clickOn(panel, "page-add-label");
    const picker = mountOverlay();
    const drawn = picker.draw();
    click(drawn, find(drawn, "untick-l-okr"), picker.context);
    await panel.context.idle();
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(panel.server.asked.find((request) => request.kind === "update").variables,
      { ids: ["back-1"], input: { removedLabelIds: ["l-okr"] } });
  });
});

describe("the labels of a group", () => {
  it("are exclusive: the issue's one is replaced by the one picked, which closes the page", async () => {
    const panel = await openPageWithLabels(SPEC);
    pressLabel(panel, "l-spec");
    const group = mountOverlay();
    const drawn = group.draw();
    click(drawn, find(drawn, "item-l-disc"), group.context);
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(panel.server.asked.find((request) => request.kind === "update").variables,
      { ids: ["back-1"], input: { addedLabelIds: ["l-disc"], removedLabelIds: ["l-spec"] } });
    assert.ok(host.closed.includes(group.overlay.id));
  });

  it("take the issue's one off when it is picked again", async () => {
    const panel = await openPageWithLabels(SPEC);
    pressLabel(panel, "l-spec");
    const group = mountOverlay();
    const drawn = group.draw();
    click(drawn, find(drawn, "item-l-spec"), group.context);
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(panel.server.asked.find((request) => request.kind === "update").variables,
      { ids: ["back-1"], input: { removedLabelIds: ["l-spec"] } });
  });
});
