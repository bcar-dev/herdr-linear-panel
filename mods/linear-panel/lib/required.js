// A value the code knows is there, such as the entry a table holds for one of its own keys

/**
 * Returns `value`, or throws when it is missing, so a table that lost an entry fails where it is read
 * @template T
 * @param {T | null | undefined} value
 * @param {string} what names the missing value in the error
 * @return {T}
 */
export function required(value, what) {
  if (value == null) throw new Error(`Missing ${what}`);
  return value;
}
