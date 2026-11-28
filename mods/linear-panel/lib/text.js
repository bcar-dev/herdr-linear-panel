// Texts: how two compare, how a message names issues and errors, and a text's fingerprint

const BASE_36 = 36;
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

// Orders two texts as `sort` wants, 0 when they are equal. `<` and `>` compare code units: the mod runtime has no ICU
/**
 * @param {string} first
 * @param {string} second
 */
export const compareText = (first, second) => (first < second ? -1 : first > second ? 1 : 0);

/** @param {Pick<Issue, "identifier">[]} issues */
export const issuesName = ([first, ...rest]) => (first && !rest.length ? first.identifier
  : `${rest.length + (first ? 1 : 0)} issues`);

// A short name for the text, which another text shares only by rare chance (a 32-bit FNV-1a hash, in base 36)
/** @param {string} text */
export function fingerprint(text) {
  let hash = FNV_OFFSET;
  for (let nth = 0; nth < text.length; nth++) hash = Math.imul(hash ^ text.charCodeAt(nth), FNV_PRIME) >>> 0;
  return hash.toString(BASE_36);
}

/** @param {any} error */
export const message = (error) => String(error?.message ?? error);
