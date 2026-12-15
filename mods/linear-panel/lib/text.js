const BASE_36 = 36;
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
/** The separator between the facts of one line, such as an issue's identifier and its title. */
export const DOT_SEPARATOR = " · ";

/**
 * Compares two texts for `sort`, and returns 0 when they are equal. `<` and `>` compare code units, since the mod
 * runtime has no ICU.
 * @param {string} first
 * @param {string} second
 */
export function compareText(first, second) {
  return first < second ? -1 : first > second ? 1 : 0;
}

/** @param {Pick<Issue, "identifier">[]} issues */
export function issuesName([first, ...rest]) {
  return first && !rest.length ? first.identifier
    : `${rest.length + (first ? 1 : 0)} issues`;
}

/**
 * Names one issue by its identifier and its title, and several by their number.
 * @param {Pick<Issue, "identifier" | "title">[]} issues
 */
export function issuesCaption(issues) {
  const [only] = issues;
  return only && issues.length === 1 ? `${only.identifier}${DOT_SEPARATOR}${only.title}` : issuesName(issues);
}

/**
 * Returns a short id for the text, a 32-bit FNV-1a hash in base 36. Two different texts rarely share one.
 * @param {string} text
 */
export function fingerprint(text) {
  let hash = FNV_OFFSET;
  for (let nth = 0; nth < text.length; nth++) {
    hash = Math.imul(hash ^ text.charCodeAt(nth), FNV_PRIME) >>> 0;
  }
  return hash.toString(BASE_36);
}

/** @param {unknown} error */
export function errorMessage(error) {
  return String(typeof error === "object" && error !== null && "message" in error ? error.message : error);
}
