/**
 * Splits the items into columns and fills each column before the next. For example, 6 items in 3 columns give
 * [[1, 2], [3, 4], [5, 6]]. No column is left empty, so 4 items in 3 columns give two columns of 2.
 * @template T
 * @param {T[]} items
 * @param {number} columns
 * @return {T[][]}
 */
export function toColumns(items, columns) {
  const rows = Math.ceil(items.length / Math.max(1, columns));
  return Array.from({ length: Math.ceil(items.length / Math.max(1, rows)) }, (_, nth) =>
    items.slice(nth * rows, (nth + 1) * rows));
}
