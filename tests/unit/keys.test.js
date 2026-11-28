import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PAGE_KEYS, PROPERTIES, capHeld, commandDown, copyCaps, copyShortcut, pageShortcut, panelKey, propertyKey,
  spelled, noChordModifier } from "../../mods/linear-panel/lib/keys.js";

const press = (key, held = {}) =>
  ({ key, modifiers: { platform: false, control: false, shift: false, alt: false, ...held } });

describe("spelled", () => {
  it("spells a shifted key in capitals", () => {
    assert.equal(spelled(press("e", { shift: true })), "E");
    assert.equal(spelled(press("e")), "e");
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
  it("shows for each Copy entry the keys its shortcut is made of", () => {
    assert.deepEqual(["id", "url", "everything", "markdown", "diffs"].map(copyCaps),
      [["."], ["⇧", ","], ["⌥", "C"], ["⌥", "M"], ["⌥", "X"]]);
  });

  it("gives each property the key the panel obeys for it", () => {
    for (const { page, key } of PROPERTIES) {
      const shift = key !== key.toLowerCase();
      const asked = panelKey(press(key.toLowerCase(), { shift }),
        { mac: true, viewCount: 2, hasTicked: false, hasLit: true, canCopy: false });
      assert.deepEqual(asked, { do: "choose", page });
    }
    assert.deepEqual(propertyKey("estimate"), { key: "E", caps: ["⇧", "E"] });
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
  const idle = { mac: true, viewCount: 2, hasTicked: false, hasLit: false, canCopy: false };
  const ask = (key, held, state) => panelKey(press(key, held), { ...idle, ...state });

  it("opens the command window on Cmd+K, Ctrl+K off macOS", () => {
    assert.deepEqual(ask("k", { platform: true }), { do: "commands" });
    assert.deepEqual(ask("k", { control: true }, { mac: false }), { do: "commands" });
    assert.equal(ask("k", { control: true }), null);
    assert.equal(ask("k", { platform: true, shift: true }), null);
  });

  it("copies when there is one issue to copy", () => {
    assert.deepEqual(ask(".", { platform: true }, { canCopy: true }), { do: "copy", what: "id" });
    assert.equal(ask(".", { platform: true }), null);
  });

  it("composes on c and reloads on r", () => {
    assert.deepEqual(ask("c"), { do: "compose" });
    assert.deepEqual(ask("r"), { do: "reload" });
    // Shift+C is the cycle's key
    assert.equal(ask("c", { shift: true }), null);
  });

  it("moves the lit row on the arrow keys, and opens its issue on Enter", () => {
    assert.deepEqual(ask("down"), { do: "move", by: 1 });
    assert.deepEqual(ask("up"), { do: "move", by: -1 });
    assert.deepEqual(ask("enter", {}, { hasLit: true }), { do: "open" });
    assert.equal(ask("enter"), null);
    assert.equal(ask("down", { platform: true }), null);
  });

  it("shows the display options on Shift+V", () => {
    assert.deepEqual(ask("v", { shift: true }), { do: "display" });
    assert.equal(ask("v"), null);
    assert.equal(ask("v", { shift: true, platform: true }), null);
  });

  it("picks the view in a digit's place, and no view past the last", () => {
    assert.deepEqual(ask("1"), { do: "view", nth: 0 });
    assert.deepEqual(ask("2"), { do: "view", nth: 1 });
    assert.equal(ask("3"), null);
    assert.equal(ask("0"), null);
    assert.deepEqual(ask("3", {}, { viewCount: 3 }), { do: "view", nth: 2 });
  });

  it("opens a property's page for the ticked issues, else its choices for the pointed one", () => {
    assert.deepEqual(ask("s", {}, { hasTicked: true, hasLit: true }), { do: "commands", page: "status" });
    assert.deepEqual(ask("p", {}, { hasLit: true }), { do: "choose", page: "priority" });
    assert.deepEqual(ask("a", {}, { hasLit: true }), { do: "choose", page: "assign" });
    assert.deepEqual(ask("e", { shift: true }, { hasLit: true }), { do: "choose", page: "estimate" });
    assert.equal(ask("e", {}, { hasLit: true }), null);
    assert.equal(ask("s"), null);
  });

  it("unassigns on i and unticks on Escape, when there is something to act on", () => {
    assert.deepEqual(ask("i", {}, { hasLit: true }), { do: "unassign" });
    assert.deepEqual(ask("i", {}, { hasTicked: true }), { do: "unassign" });
    assert.equal(ask("i"), null);
    assert.deepEqual(ask("escape", {}, { hasTicked: true }), { do: "untick" });
    assert.equal(ask("escape"), null);
  });

  it("ticks the pointed issue on x, and the range to it with Shift", () => {
    assert.deepEqual(ask("x", {}, { hasLit: true }), { do: "tick", extend: false });
    assert.deepEqual(ask("x", { shift: true }, { hasLit: true }), { do: "tick", extend: true });
    assert.deepEqual(ask("X", { shift: true }, { hasLit: true }), { do: "tick", extend: true });
    assert.equal(ask("x", {}, { hasTicked: true }), null);
  });

  it("leaves a key held with Ctrl, Alt or Cmd to Herdr", () => {
    assert.equal(ask("r", { platform: true }), null);
    assert.equal(ask("c", { control: true }), null);
    assert.equal(ask("1", { alt: true }), null);
  });
});

describe("capHeld", () => {
  const NONE = { shift: false, control: false, alt: false, platform: false, function: false };
  const held = (modifiers, key = null) => ({ modifiers: { ...NONE, ...modifiers }, key });

  it("tells whether the modifier a key of a shortcut stands for is held, by platform", () => {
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
