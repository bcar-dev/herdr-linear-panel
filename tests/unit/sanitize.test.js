import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cleanAnswer } from "../../mods/linear-panel/lib/sanitize.js";

describe("cleanAnswer", () => {
  it("drops a sequence that writes the clipboard", () => {
    assert.equal(cleanAnswer("Fix\u001b]52;c;aGk=\u0007 login"), "Fix login");
    assert.equal(cleanAnswer("Fix\u001b]52;c;aGk=\u001b\\ login"), "Fix login");
  });

  it("drops color and cursor sequences, and lone escapes", () => {
    assert.equal(cleanAnswer("\u001b[31mred\u001b[0m"), "red");
    assert.equal(cleanAnswer("a\u001b[2Jb\u009b1;2Hc"), "abc");
    assert.equal(cleanAnswer("a\u001bMb"), "ab");
  });

  it("turns line breaks and tabs of a label into spaces, and drops other controls and carriage returns", () => {
    assert.equal(cleanAnswer("one\ntwo\tthree\r\u0007four\u007f"), "one two threefour");
  });

  it("keeps the breaks of prose", () => {
    assert.equal(cleanAnswer({ body: "one\r\ntwo\tthree\u0007" }).body, "one\ntwo\tthree");
  });

  it("drops the characters that reorder text and the invisible tag characters", () => {
    assert.equal(cleanAnswer("a\u202eb\u2066c\u2069d\u{e0041}\u{e007f}e"), "abcde");
  });

  it("leaves ordinary text, emoji and accents as they are", () => {
    assert.equal(cleanAnswer("Café \u{1F680} naïve"), "Café \u{1F680} naïve");
  });

  it("cleans every string however deep, keeping breaks only in prose fields", () => {
    const answer = { issue: { title: "a\nb\u001b[1m", description: "x\ny\u0007", comments: { nodes: [
      { body: "p\nq\u001b]0;t\u0007", user: { name: "N\u0000" } },
    ] } }, count: 3, none: null };
    assert.deepEqual(cleanAnswer(answer), { issue: { title: "a b", description: "x\ny", comments: { nodes: [
      { body: "p\nq", user: { name: "N" } },
    ] } }, count: 3, none: null });
  });
});
