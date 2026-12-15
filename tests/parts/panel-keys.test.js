import { describe, it } from "node:test";
import { find, focuses, hover, press, send, walk } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { mountOverlay } from "../host/mount.js";
import { FOCUS_RETRY_MS } from "../../mods/linear-panel/focus.js";
import { Palette } from "../../mods/linear-panel/style.js";
import { KEYCAP_MIN_WIDTH_PX } from "../../mods/linear-panel/controls.js";
import { WEB, at, startPanel } from "../fixtures.js";
import assert from "node:assert/strict";
import { CHIP_PX, CHOICES_CHROME_PX, ROW_PX, clickOn, enter, row, updates, working } from "./panel-helpers.js";

/** The modifiers of a key event when none is held. */
const NO_KEYS = { shift: false, control: false, alt: false, platform: false };

describe("keys", () => {
  it("opens one property's choices for the issue under the pointer, where the pointer is", async () => {
    const panel = await startPanel();
    enter(panel);
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "s", panel.context);
    const [choices] = host.overlays;
    assert.deepEqual([choices.props.page, choices.props.hideIssueChip, choices.height, choices.at],
      ["status", false, CHOICES_CHROME_PX + CHIP_PX + 5 * ROW_PX, { x: 950, y: 100 }]);
    assert.deepEqual(host.shared["linear-panel.open"], { issue: "back-1", owner: "overlay-1" });
  });

  it("offers no estimate for an issue whose team does not estimate", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    hover(row(panel.draw(), "web-7"), true, panel.context);
    press(panel.draw(), "e", panel.context, { shift: true });
    assert.deepEqual(host.overlays, []);
  });

  it("opens the command window on the ticked issues, at the actions or straight at a property", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-1");
    press(panel.draw(), "k", panel.context, { platform: true });
    press(panel.draw(), "p", panel.context);
    const [actions, priorities] = host.overlays;
    assert.deepEqual([actions.kind, actions.width, actions.height, actions.props.page],
      ["dialog", 460, 380, "actions"]);
    assert.deepEqual(actions.props.targets.map((target) => target.identifier), ["BACK-1"]);
    assert.equal(priorities.props.page, "priority");
  });

  it("opens the command window from the pill", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-2");
    clickOn(panel, "actions");
    assert.equal(host.overlays[0].props.page, "actions");
  });

  it("opens no command window when nothing is ticked", async () => {
    const panel = await startPanel();
    press(panel.draw(), "k", panel.context, { platform: true });
    assert.deepEqual(host.overlays, []);
  });

  it("does not act on an issue the pointer was on in another view", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    hover(row(panel.draw(), "web-7"), true, panel.context);
    press(panel.draw(), "1", panel.context);
    press(panel.draw(), "i", panel.context);
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), []);
  });

  it("opens no page for a property the ticked issues cannot be given", async () => {
    const panel = await startPanel({ app: { stored: { view: "all" } } });
    clickOn(panel, "tick-web-7");
    press(panel.draw(), "e", panel.context, { shift: true });
    assert.deepEqual(host.overlays, []);
    press(panel.draw(), "p", panel.context);
    assert.equal(host.overlays[0].props.page, "priority");
  });

  it("unassigns the issue under the pointer on i", async () => {
    const panel = await startPanel();
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "i", panel.context);
    await panel.context.idle();
    assert.deepEqual(updates(panel.server), [{ ids: ["back-1"], input: { assigneeId: null } }]);
  });

  it("copies the issue under the pointer on a copy shortcut, without reloading", async () => {
    const panel = await startPanel();
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), ".", panel.context, { platform: true, shift: true });
    await panel.context.idle();
    assert.equal(panel.context.clipboard, "me/back-1");
    assert.deepEqual(host.notes, [{ title: "Copied git branch name · BACK-1", timeout: 1500 }]);
    assert.deepEqual(panel.server.kinds(), ["issues", "teams"]);
  });

  it("copies every ticked issue on a copy shortcut, from the top of the list down, whatever the pointer is on",
    async () => {
      const panel = await startPanel();
      clickOn(panel, "tick-back-3");
      clickOn(panel, "tick-back-1");
      hover(row(panel.draw(), "back-2"), true, panel.context);
      press(panel.draw(), "'", panel.context, { platform: true, shift: true });
      await panel.context.idle();
      assert.equal(panel.context.clipboard, "BACK-1: Fix login\nBACK-3: Old bug");
      assert.deepEqual(host.notes, [{ title: "Copied titles · 2 issues", timeout: 1500 }]);
    });

  it("copies nothing on the prompt shortcut while several issues are ticked", async () => {
    const panel = await startPanel();
    clickOn(panel, "tick-back-3");
    clickOn(panel, "tick-back-1");
    press(panel.draw(), "p", panel.context, { platform: true, alt: true });
    await panel.context.idle();
    assert.deepEqual([panel.context.clipboard, host.notes], [null, []]);
  });

  it("reloads on r, with a spinner", async () => {
    const panel = await startPanel();
    panel.context.elapse();
    press(panel.draw(), "r", panel.context);
    assert.ok(working(panel.draw()));
    await panel.context.idle();
    assert.deepEqual(panel.server.kinds(), ["issues", "teams", "issues", "teams"]);
  });

  it("asks which team a new issue is for on c, among the signed-in user's teams", async () => {
    const panel = await startPanel();
    press(panel.draw(), "c", panel.context);
    const [picker] = host.overlays;
    assert.deepEqual(picker.props.teams.map(({ key, name }) => ({ key, name })),
      [{ key: "BACK", name: "Backend" }, { key: "WEB", name: "Website" }]);
    assert.equal(picker.props.issue, undefined);
    assert.deepEqual([picker.width, picker.height, picker.at], [200, 100, "pointer"]);
  });

  it("opens the tracker's composer at once when the signed-in user has one team", async () => {
    const panel = await startPanel({ myTeams: [WEB] });
    clickOn(panel, "new-issue");
    assert.deepEqual(host.ran.at(-1).args, ["linear://linear.app/team/WEB/new?assignee=me"]);
    assert.deepEqual(host.overlays, []);
  });

  it("takes the keyboard back when its popup goes, several times over, and keeps its focused look meanwhile",
    async () => {
      const panel = await startPanel();
      assert.equal(panel.draw().$.style.border_color, "theme.border");
      hover(row(panel.draw(), "back-1"), true, panel.context);
      press(panel.draw(), "p", panel.context);
      const popup = mountOverlay();
      const before = focuses(panel.draw());
      assert.equal(panel.draw().$.style.border_color, "theme.accent");
      popup.view.close();
      assert.equal(panel.draw().$.style.border_color, "theme.accent");
      assert.equal(focuses(panel.draw()), before);
      panel.context.elapse();
      assert.equal(focuses(panel.draw()), before + FOCUS_RETRY_MS.length);
      assert.equal(panel.draw().$.style.border_color, "theme.border");
    });

  it("drops its own box when bare, and draws a border only while it has the keyboard", async () => {
    const panel = await startPanel({ settings: { bare: true } });
    const style = () => panel.draw().$.style;
    assert.deepEqual([style().border_color, style().bg, style().rounded], [Palette.TRANSPARENT, undefined, undefined]);
    hover(row(panel.draw(), "back-1"), true, panel.context);
    press(panel.draw(), "p", panel.context);
    mountOverlay();
    assert.equal(style().border_color, "theme.accent");
  });

  it("takes the keyboard back for the next popup too", async () => {
    const panel = await startPanel();
    for (const key of ["p", "s"]) {
      hover(row(panel.draw(), "back-1"), true, panel.context);
      press(panel.draw(), key, panel.context);
      const popup = mountOverlay();
      const before = focuses(panel.draw());
      popup.view.close();
      panel.draw();
      panel.context.elapse();
      assert.equal(focuses(panel.draw()), before + FOCUS_RETRY_MS.length);
    }
  });

  it("leaves the keyboard alone when a popup goes while its menu is still open", async () => {
    const panel = await startPanel();
    const root = panel.draw();
    send(root, row(root, "back-1"), "on_mouse_down:right", at(950, 200), panel.context);
    const menu = mountOverlay();
    const before = focuses(panel.draw());
    host.overlays.push({ id: "overlay-2", props: { part: "copy-menu", issues: [], parent: menu.overlay.id } });
    const page = mountOverlay();
    page.view.close();
    panel.draw();
    panel.context.elapse();
    assert.equal(focuses(panel.draw()), before);
  });

  it("does not take the keyboard for a popup that went before it started", async () => {
    const panel = await startPanel({ app: { shared: { "linear-panel.keyboard": 99 } } });
    const before = focuses(panel.draw());
    panel.draw();
    panel.context.elapse();
    assert.equal(focuses(panel.draw()), before);
  });

  it("takes the keyboard on a right press anywhere in it", async () => {
    const panel = await startPanel();
    const root = panel.draw();
    send(root, root, "on_mouse_down:right", at(950, 600), panel.context);
    assert.equal(focuses(panel.draw()), 1);
  });

  it("lights a tooltip's keycap while its key is held, and dims it once the key is released", async () => {
    const panel = await startPanel();
    enter(panel);
    const root = panel.draw();
    send(root, find(root, "reload"), "on_mouse_move",
      { ...at(1270, 60), bounds: { x: 1260, y: 48, width: 26, height: 26 } }, panel.context);
    panel.context.elapse();
    const keycapColors = () => [...walk(find(panel.draw(), "tooltip"))]
      .filter((node) => node.$.style.min_w === KEYCAP_MIN_WIDTH_PX)
      .map((node) => node.$.style.text_color);
    assert.deepEqual(keycapColors(), ["theme.muted"]);
    press(panel.draw(), "r", panel.context);
    assert.deepEqual(keycapColors(), ["theme.foreground"]);
    const drawn = panel.draw();
    send(drawn, drawn, "on_key_up", { key: "r", modifiers: NO_KEYS }, panel.context);
    assert.deepEqual(keycapColors(), ["theme.muted"]);
    await panel.context.idle();
  });

  it("takes no key while it waits for an API key", async () => {
    const panel = await startPanel({ load: false, key: "" });
    panel.draw();
    await panel.context.idle();
    press(panel.draw(), "c", panel.context);
    assert.equal(panel.context.stopped, false);
    assert.deepEqual(host.overlays, []);
  });
});
