import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pillRow, roundButton } from "../../mods/linear-panel/controls.js";
import { priorityColor } from "../../mods/linear-panel/marks.js";
import { partial } from "../fixtures.js";

/** @type {Theme} */
const theme = partial({ hover: "theme.hover" });

describe("pillRow", () => {
  it("is a line that lights up under the pointer, with the corners of a pill", () => {
    const { style, hover, id } = pillRow(theme, "line-1", 28).$;
    assert.deepEqual([id, style.h, style.rounded_full, style.px, style.gap], ["line-1", 28, true, 10, 8]);
    assert.equal(style.cursor_pointer, true);
    assert.equal(style.items_center, true);
    assert.deepEqual(hover, { bg: "theme.hover" });
  });

  it("takes the padding and the gap that a place asks for", () => {
    const { style } = pillRow(theme, "line-2", 24, { px: 6, gap: 4 }).$;
    assert.deepEqual([style.px, style.gap, style.rounded_full], [6, 4, true]);
  });

  it("can be told not to light up", () => {
    assert.equal(pillRow(theme, "line-3", 24, { hoverable: false }).$.hover, null);
  });
});

describe("roundButton", () => {
  it("is a round of its size, with whatever it holds centered, that a click can be put on", () => {
    const { style, id } = roundButton("b", 26).$;
    assert.deepEqual([id, style.size, style.rounded_full], ["b", 26, true]);
    assert.deepEqual([style.cursor_pointer, style.justify_center, style.items_center], [true, true, true]);
  });
});

describe("priorityColor", () => {
  it("draws urgent in orange, darker on a light theme so that it keeps 3:1 against it, and the rest muted", () => {
    /** @type {Theme} */
    const dark = partial({ background: "#011627", muted: "#5f7e97" });
    /** @type {Theme} */
    const light = partial({ background: "#ffffff", muted: "#888888" });
    assert.equal(priorityColor(dark, 1, false), "#f2793a");
    assert.equal(priorityColor(light, 1, false), "#cc5f27");
    assert.equal(priorityColor(light, 1, true), "#888888");
    assert.equal(priorityColor(dark, 2, false), "#5f7e97");
  });
});
