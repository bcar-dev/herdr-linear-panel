/* eslint-disable no-control-regex -- These match terminal escape sequences, which are control characters. */
const CONTROLS = /[\u0000-\u001f\u007f-\u009f]/g;
const CONTROLS_KEEPING_BREAKS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;
const CSI_SEQUENCE = /(?:\u001b\[|\u009b)[0-?]*[ -/]*[@-~]/g;
/**
 * Characters that reorder text, and invisible tag characters: an agent reads what they hide from the person who starts
 * it. The flags of England, Scotland and Wales use tag characters too, and turn into a black flag.
 */
const HIDDEN = /[\u202a-\u202e\u2066-\u2069\u{e0000}-\u{e007f}]/gu;
const LINE_BREAKS = /[\n\t]/g;
const OTHER_ESCAPE = /\u001b[@-_]/g;
const STRING_BODY = /[^\u0007\u001b\u009c]*/;
const STRING_END = /(?:\u0007|\u001b\\|\u009c)?/;
const STRING_START = /(?:\u001b[\]PX^_]|[\u0090\u0098\u009d\u009e\u009f])/;
const STRING_SEQUENCE = new RegExp(STRING_START.source + STRING_BODY.source + STRING_END.source, "g");
/* eslint-enable no-control-regex */

/** The fields that hold prose in Markdown. They keep their line breaks and tabs. */
const PROSE_FIELDS = Object.freeze(["body", "description"]);

/**
 * @param {string} text
 * @param {boolean} [keepBreaks] True for prose, where newlines and tabs stay. Otherwise each of them becomes a space.
 */
function cleanText(text, keepBreaks = false) {
  const withoutSequences = text.replace(HIDDEN, "")
    .replace(STRING_SEQUENCE, "")
    .replace(CSI_SEQUENCE, "")
    .replace(OTHER_ESCAPE, "");
  return keepBreaks
    ? withoutSequences.replace(CONTROLS_KEEPING_BREAKS, "")
    : withoutSequences.replace(LINE_BREAKS, " ")
      .replace(CONTROLS, "");
}

/**
 * Cleans every string of an answer from the tracker, however deep. Other people type the text the tracker sends, and a
 * title can contain an escape sequence that rewrites the clipboard, the terminal's title or what the screen shows. The
 * mod cleans each answer once, where it reads the answer. The answer keeps its shape, so it keeps its type.
 * @template T
 * @param {T} value
 * @param {string} [field] The value's name in its parent.
 * @return {T}
 */
export function cleanAnswer(value, field = "") {
  if (typeof value === "string") return /** @type {T} */ (cleanText(value, PROSE_FIELDS.includes(field)));
  if (Array.isArray(value)) return /** @type {T} */ (value.map((item) => cleanAnswer(item, field)));
  if (value && typeof value === "object") {
    return /** @type {T} */ (Object.fromEntries(Object.entries(value)
      .map(([name, item]) => [name, cleanAnswer(item, name)])));
  }
  return value;
}
