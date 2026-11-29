// Markdown split into the headings, which the mod draws itself, and the text between them
import { Text } from "../style.js";

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}(#{1,6}) +(\S.*?)(?: +#+)? *$/;

/** Headings 1 to 4 have sizes outside the scale (style.js), each one a step smaller than the last */
export const HEADING_SIZES_PX = { 1: 22, 2: 19, 3: 17, 4: 15, 5: Text.LARGE, 6: Text.BODY };
export const TEXT_SIZE_PX = Text.BODY;

/** @typedef {{ heading: { level: number, text: string } } | { markdown: string }} MarkdownBlock */

/**
 * A heading is an ATX line (# to ######, then a space) outside a fenced code block. A block leaves out the blank lines
 * around it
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
