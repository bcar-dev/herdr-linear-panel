import { Text } from "../style.js";

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}(#{1,6}) +(\S.*?)(?: +#+)? *$/;

/**
 * The text size of each heading level, in pixels. Headings 1 to 4 have sizes outside the scale in style.js. Each of
 * them is a step smaller than the one before.
 */
export const HEADING_SIZES_PX = Object.freeze({ 1: 22, 2: 19, 3: 17, 4: 15, 5: Text.LARGE, 6: Text.BODY });
export const TEXT_SIZE_PX = Text.BODY;

/**
 * Herdr loads remote images, which tells their host who reads the issue and can reach the local network. An invisible
 * word joiner makes each image a link. An image needs a "](" in its own paragraph or a "]:" anywhere, so code such as
 * "vec![1]" stays as it is and copies cleanly. Telling code from text by its fences would let a crafted text through.
 * @param {string} markdown
 */
export function imagesAsLinks(markdown) {
  const hasReferences = markdown.includes("]:");
  return markdown.split("\n\n")
    .map((paragraph) => (hasReferences || paragraph.includes("](")
      ? paragraph.replaceAll("![", "!\u2060[") : paragraph))
    .join("\n\n");
}

/** @typedef {{ heading: { level: number, text: string } } | { markdown: string }} MarkdownBlock */

/**
 * Splits Markdown into its headings, which the mod draws itself, and the text between them. A heading is an ATX line,
 * one to six "#" signs then a space, outside a fenced code block. A text block leaves out the blank lines around it.
 * @param {string} source
 * @return {MarkdownBlock[]}
 */
export function markdownBlocks(source) {
  /** @type {MarkdownBlock[]} */
  const blocks = [];
  /** @type {string[]} */
  let lines = [];
  let fence = "";
  const flush = () => {
    while (lines[0]?.trim() === "") {
      lines.shift();
    }
    while (lines[lines.length - 1]?.trim() === "") {
      lines.pop();
    }
    if (lines.length) blocks.push({ markdown: lines.join("\n") });
    lines = [];
  };
  for (const text of source.split("\n")) {
    const mark = FENCE.exec(text)?.[1];
    if (mark && !fence) {
      fence = mark.charAt(0);
    } else if (mark && mark.charAt(0) === fence) { fence = ""; }
    const found = fence || mark ? null : HEADING.exec(text);
    if (found) {
      flush();
      const [, hashes = "", title = ""] = found;
      blocks.push({ heading: { level: hashes.length, text: title } });
    } else {
      lines.push(text);
    }
  }
  flush();
  return blocks;
}
