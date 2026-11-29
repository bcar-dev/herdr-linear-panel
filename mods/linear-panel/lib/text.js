// Text helpers: comparing two texts, naming issues and errors in a message, and a text's fingerprint

const BASE_36 = 36;
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * Orders two texts as `sort` wants, 0 when they are equal. `<` and `>` compare code units: the mod runtime has no ICU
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
 * A short id for the text; two different texts rarely share one (a 32-bit FNV-1a hash, in base 36)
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
