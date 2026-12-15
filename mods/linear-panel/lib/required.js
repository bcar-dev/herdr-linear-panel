/**
 * Returns `value`, or throws when it is missing. A table that lost an entry then fails where the code reads it. The
 * error message names `what`, followed by `detail` in quotes when there is one. The message is only built when the
 * value is missing, so a check on a path that runs on every render costs no text.
 * @template T
 * @param {T | null | undefined} value
 * @param {string} what The name of the missing value in the error message.
 * @param {string | number} [detail] What tells this value apart from the others of its kind, such as an id.
 * @return {T}
 */
export function required(value, what, detail) {
  if (value == null) throw new Error(detail === undefined ? `Missing ${what}` : `Missing ${what} "${detail}"`);
  return value;
}
