/**
 * Returns `value`, or throws when it is missing. A table that lost an entry then fails where the code reads it.
 * @template T
 * @param {T | null | undefined} value
 * @param {string} what The name of the missing value in the error message.
 * @return {T}
 */
export function required(value, what) {
  if (value == null) throw new Error(`Missing ${what}`);
  return value;
}
