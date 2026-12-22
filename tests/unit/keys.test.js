import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { partial } from "../fixtures.js";
import { LIST_KEYS, PAGE_KEYS, PROPERTIES, capHeld, capsOf, commandDown, copyKeyOf, copyShortcut, matches,
  noChordModifier, pageShortcut, panelKey, propertyEntry, propertyOf } from "../../mods/linear-panel/lib/keys.js";

/**
 * Returns the event of a key pressed with the modifiers `held`.
 * @param {string} key
 * @param {Partial<KeyEvent["modifiers"]>} [held]
 * @return {KeyEvent}
 */
function press(key, held = {}) {
  return partial({ key, modifiers: { platform: false, control: false, shift: false, alt: false, ...held } });
}

describe("matches", () => {
  it("needs the modifiers a shortcut names, and no other", () => {
    assert.equal(matches(press("v", { shift: true }), LIST_KEYS.DISPLAY, true), true);
    assert.equal(matches(press("v"), LIST_KEYS.DISPLAY, true), false);
    assert.equal(matches(press("r", { shift: true }), LIST_KEYS.RELOAD, true), false);
    assert.equal(matches(press("r", { alt: true }), LIST_KEYS.RELOAD, true), false);
    assert.equal(matches(press("k", { platform: true, control: true }), LIST_KEYS.COMMANDS, true), false);
  });

  it("reads a letter in either case, and lets Shift be either way for a shortcut that allows both", () => {
    assert.equal(matches(press("V", { shift: true }), LIST_KEYS.DISPLAY, true), true);
    assert.equal(matches(press("x"), LIST_KEYS.TICK, true), true);
    assert.equal(matches(press("X", { shift: true }), LIST_KEYS.TICK, true), true);
  });

  it("takes the command key from the platform", () => {
    assert.equal(matches(press("k", { platform: true }), LIST_KEYS.COMMANDS, true), true);
    assert.equal(matches(press("k", { control: true }), LIST_KEYS.COMMANDS, false), true);
    assert.equal(matches(press("k", { control: true }), LIST_KEYS.COMMANDS, true), false);
  });
});

describe("copyShortcut", () => {
  it("reads each entry's key under Cmd on macOS", () => {
    assert.equal(copyShortcut(press(".", { platform: true }), true), "id");
    assert.equal(copyShortcut(press(",", { platform: true, shift: true }), true), "url");
    assert.equal(copyShortcut(press("'", { platform: true, shift: true }), true), "title");
    assert.equal(copyShortcut(press("c", { platform: true }), true), "link");
    assert.equal(copyShortcut(press("m", { platform: true, alt: true }), true), "markdown");
    assert.equal(copyShortcut(press("c", { platform: true, alt: true }), true), "everything");
    assert.equal(copyShortcut(press(".", { platform: true, shift: true }), true), "branch");
    assert.equal(copyShortcut(press("x", { platform: true, alt: true }), true), "diffs");
    assert.equal(copyShortcut(press("p", { platform: true, alt: true }), true), "prompt");
  });

  it("reads the spelling a keyboard reports for a shifted or Alt-ed key", () => {
    assert.equal(copyShortcut(press("<", { platform: true, shift: true }), true), "url");
    assert.equal(copyShortcut(press("P", { platform: true, alt: true }), true), "prompt");
    assert.equal(copyShortcut(press("π", { platform: true, alt: true }), true), "prompt");
    assert.equal(copyShortcut(press("µ", { platform: true, alt: true }), true), "markdown");
    assert.equal(copyShortcut(press("≈", { platform: true, alt: true }), true), "diffs");
  });

  it("wants Ctrl instead of Cmd off macOS", () => {
    assert.equal(copyShortcut(press(".", { control: true }), false), "id");
    assert.equal(copyShortcut(press(".", { control: true }), true), null);
    assert.equal(copyShortcut(press(".", { platform: true }), false), null);
  });

  it("is null for a key that copies nothing", () => {
    assert.equal(copyShortcut(press("."), true), null);
    assert.equal(copyShortcut(press("k", { platform: true }), true), null);
  });
});

describe("the shortcuts as shown", () => {
  it("shows for each Copy entry the keys its shortcut is made of, by platform", () => {
    /** @type {CopyWhat[]} */
    const entries = ["id", "url", "everything", "markdown", "diffs"];
    assert.deepEqual(entries.map((what) => capsOf(copyKeyOf(what), true)),
      [["⌘", "."], ["⌘", "⇧", ","], ["⌘", "⌥", "C"], ["⌘", "⌥", "M"], ["⌘", "⌥", "X"]]);
    assert.deepEqual(capsOf(copyKeyOf("markdown"), false), ["Ctrl", "Alt", "M"]);
  });

  it("gives each property the key the panel obeys for it", () => {
    for (const { page, key, shift } of PROPERTIES) {
      const action = panelKey(press(key, { shift }),
        { mac: true, viewCount: 2, hasTicked: false, hasHighlighted: true, canCopy: false });
      assert.deepEqual(action, { do: "choose", page });
      assert.equal(propertyOf(press(key, { shift }), true), page);
    }
    assert.deepEqual(capsOf(propertyEntry("estimate"), true), ["⇧", "E"]);
    assert.deepEqual(capsOf(PAGE_KEYS.TEAM, false), ["Ctrl", "⇧", "M"]);
  });
});

describe("pageShortcut", () => {
  it("knows the page's own shortcuts: the team under the command key, the labels on a plain L", () => {
    assert.equal(pageShortcut(press("m", { platform: true, shift: true }), true), PAGE_KEYS.TEAM);
    assert.equal(pageShortcut(press("m", { control: true, shift: true }), false), PAGE_KEYS.TEAM);
    assert.equal(pageShortcut(press("l"), true), PAGE_KEYS.LABELS);
    assert.equal(pageShortcut(press("m", { shift: true }), true), null);
    assert.equal(pageShortcut(press("l", { platform: true }), true), null);
  });
});

describe("panelKey", () => {
  const idle = { mac: true, viewCount: 2, hasTicked: false, hasHighlighted: false, canCopy: false };
  const actionFor = (key, held, state) => panelKey(press(key, held), { ...idle, ...state });

  it("opens the command window on Cmd+K, Ctrl+K off macOS", () => {
    assert.deepEqual(actionFor("k", { platform: true }), { do: "commands" });
    assert.deepEqual(actionFor("k", { control: true }, { mac: false }), { do: "commands" });
    assert.equal(actionFor("k", { control: true }), null);
    assert.equal(actionFor("k", { platform: true, shift: true }), null);
  });

  it("copies when there is one issue to copy", () => {
    assert.deepEqual(actionFor(".", { platform: true }, { canCopy: true }), { do: "copy", what: "id" });
    assert.equal(actionFor(".", { platform: true }), null);
  });

  it("changes labels on l, for a ticked or highlighted issue", () => {
    assert.deepEqual(actionFor("l", {}, { hasTicked: true }), { do: "labels" });
    assert.deepEqual(actionFor("l", {}, { hasHighlighted: true }), { do: "labels" });
    assert.equal(actionFor("l"), null);
  });

  it("composes on c and reloads on r", () => {
    assert.deepEqual(actionFor("c"), { do: "compose" });
    assert.deepEqual(actionFor("r"), { do: "reload" });
    assert.equal(actionFor("c", { shift: true }), null);
    assert.equal(actionFor("r", { shift: true }), null);
  });

  it("moves the lit row on the arrow keys, and opens its issue on Enter", () => {
    assert.deepEqual(actionFor("down"), { do: "move", by: 1 });
    assert.deepEqual(actionFor("up"), { do: "move", by: -1 });
    assert.deepEqual(actionFor("enter", {}, { hasHighlighted: true }), { do: "open" });
    assert.equal(actionFor("enter"), null);
    assert.equal(actionFor("down", { platform: true }), null);
  });

  it("shows the display options on Shift+V", () => {
    assert.deepEqual(actionFor("v", { shift: true }), { do: "display" });
    assert.equal(actionFor("v"), null);
    assert.equal(actionFor("v", { shift: true, platform: true }), null);
  });

  it("picks the view in a digit's place, and no view past the last", () => {
    assert.deepEqual(actionFor("1"), { do: "view", nth: 0 });
    assert.deepEqual(actionFor("2"), { do: "view", nth: 1 });
    assert.equal(actionFor("3"), null);
    assert.equal(actionFor("0"), null);
    assert.deepEqual(actionFor("3", {}, { viewCount: 3 }), { do: "view", nth: 2 });
  });

  it("opens a property's page for the ticked issues, else its choices for the pointed one", () => {
    assert.deepEqual(actionFor("s", {}, { hasTicked: true, hasHighlighted: true }), { do: "commands", page: "status" });
    assert.deepEqual(actionFor("p", {}, { hasHighlighted: true }), { do: "choose", page: "priority" });
    assert.deepEqual(actionFor("a", {}, { hasHighlighted: true }), { do: "choose", page: "assign" });
    assert.deepEqual(actionFor("e", { shift: true }, { hasHighlighted: true }), { do: "choose", page: "estimate" });
    assert.equal(actionFor("e", {}, { hasHighlighted: true }), null);
    assert.equal(actionFor("s"), null);
  });

  it("unassigns on i and unticks on Escape, when there is something to act on", () => {
    assert.deepEqual(actionFor("i", {}, { hasHighlighted: true }), { do: "unassign" });
    assert.deepEqual(actionFor("i", {}, { hasTicked: true }), { do: "unassign" });
    assert.equal(actionFor("i"), null);
    assert.deepEqual(actionFor("escape", {}, { hasTicked: true }), { do: "untick" });
    assert.equal(actionFor("escape"), null);
  });

  it("ticks the pointed issue on x, and the range to it with Shift", () => {
    assert.deepEqual(actionFor("x", {}, { hasHighlighted: true }), { do: "tick", extend: false });
    assert.deepEqual(actionFor("x", { shift: true }, { hasHighlighted: true }), { do: "tick", extend: true });
    assert.deepEqual(actionFor("X", { shift: true }, { hasHighlighted: true }), { do: "tick", extend: true });
    assert.equal(actionFor("x", {}, { hasTicked: true }), null);
  });

  it("leaves a key held with Ctrl, Alt or Cmd to Herdr", () => {
    assert.equal(actionFor("r", { platform: true }), null);
    assert.equal(actionFor("c", { control: true }), null);
    assert.equal(actionFor("1", { alt: true }), null);
  });
});

describe("capHeld", () => {
  const noModifiers = { shift: false, control: false, alt: false, platform: false, function: false };
  const held = (modifiers, key = null) => ({ modifiers: { ...noModifiers, ...modifiers }, key });

  it("tells whether the modifier a keycap stands for is held, by platform", () => {
    assert.deepEqual(["⌘", "⇧", "⌥"].map((cap) => capHeld(cap, held({ platform: true, shift: true }), true)),
      [true, true, false]);
    assert.equal(capHeld("Ctrl", held({ control: true }), false), true);
    assert.equal(capHeld("Ctrl", held({ platform: true }), false), false);
  });

  it("tells whether the key itself is down, in any spelling Shift or Option gives it", () => {
    assert.equal(capHeld(",", held({}, "<"), true), true);
    assert.equal(capHeld("P", held({ alt: true }, "π"), true), true);
    assert.equal(capHeld("P", held({}, "o"), true), false);
    assert.equal(capHeld(".", held({}, null), true), false);
  });
});

describe("noChordModifier and commandDown", () => {
  it("tells a plain key, with Shift or not, from one held with Control, Alt or the platform key", () => {
    assert.deepEqual([{}, { shift: true }, { control: true }, { alt: true }, { platform: true }]
      .map((held) => noChordModifier(press("a", held).modifiers)), [true, true, false, false, false]);
  });

  it("takes Cmd for the command key on a Mac and Ctrl elsewhere", () => {
    assert.deepEqual([commandDown(press("a", { platform: true }).modifiers, true),
      commandDown(press("a", { control: true }).modifiers, true),
      commandDown(press("a", { control: true }).modifiers, false)], [true, false, true]);
  });
});
