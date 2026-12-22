import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { imagesAsLinks, markdownBlocks } from "../../mods/linear-panel/lib/markdown.js";

describe("imagesAsLinks", () => {
  it("leaves no image, inline or by reference, whatever comes before it", () => {
    for (const source of ["!![a](b)", "\\\\![a\nb](c)", "![a][b]\n\n[b]: c", "![b]\n\n[b]: c"]) {
      assert.doesNotMatch(imagesAsLinks(source), /!\[/);
    }
  });

  it("leaves code alone, even beside a paragraph with an image", () => {
    const code = "```rust\nlet a = vec![1];\n```";
    assert.equal(imagesAsLinks(`${code}\n\n![a](b)`), `${code}\n\n!\u2060[a](b)`);
  });
});

describe("markdownBlocks", () => {
  it("finds a heading of each level, with the text around them", () => {
    const source = ["# one", "## two", "### three", "#### four", "##### five", "###### six", "text", "", "more"]
      .join("\n");
    assert.deepEqual(markdownBlocks(source), [
      ...["one", "two", "three", "four", "five", "six"]
        .map((text, index) => ({ heading: { level: index + 1, text } })),
      { markdown: "text\n\nmore" },
    ]);
  });

  it("keeps the lines between two headings as one block", () => {
    assert.deepEqual(markdownBlocks("a\n- b\n- c\n## d\ne"),
      [{ markdown: "a\n- b\n- c" }, { heading: { level: 2, text: "d" } }, { markdown: "e" }]);
  });

  it("does not take a # in a code fence for a heading", () => {
    const source = "```sh\n# comment\n```\n~~~\n## also\n~~~";
    assert.deepEqual(markdownBlocks(source), [{ markdown: source }]);
  });

  it("does not take a hashtag, seven #, or a bare # for a heading", () => {
    const source = "#hashtag\n####### seven\n#";
    assert.deepEqual(markdownBlocks(source), [{ markdown: source }]);
  });

  it("keeps the inline marks of a heading and drops its closing #", () => {
    assert.deepEqual(markdownBlocks("## a **b** ##"), [{ heading: { level: 2, text: "a **b**" } }]);
  });

  it("gives no block for no text", () => {
    assert.deepEqual(markdownBlocks(""), []);
    assert.deepEqual(markdownBlocks("\n\n"), []);
  });
});
