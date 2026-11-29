// Fills each column before the next: 6 items in 3 columns give [[1, 2], [3, 4], [5, 6]]. Leaves no column empty, so 4
// items in 3 columns give two of 2
/**
 * @template T
 * @param {T[]} items
 * @param {number} columns
 * @returns {T[][]}
 */
export function toColumns(items, columns) {
  const rows = Math.ceil(items.length / Math.max(1, columns));
  return Array.from({ length: Math.ceil(items.length / Math.max(1, rows)) }, (_, nth) =>
    items.slice(nth * rows, (nth + 1) * rows));
}
