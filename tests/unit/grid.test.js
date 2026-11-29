import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toColumns } from "../../mods/linear-panel/lib/grid.js";

describe("toColumns", () => {
  const six = [1, 2, 3, 4, 5, 6];

  it("fills each column down before the next: 3 columns of six make 2 rows", () => {
    assert.deepEqual(toColumns(six, 3), [[1, 2], [3, 4], [5, 6]]);
  });

  it("makes 3 rows of 2 columns, and a single list for one column", () => {
    assert.deepEqual(toColumns(six, 2), [[1, 2, 3], [4, 5, 6]]);
    assert.deepEqual(toColumns(six, 1), [six]);
  });

  it("keeps the last column short when the items do not fill the grid, and leaves no empty column", () => {
    assert.deepEqual(toColumns([1, 2, 3, 4, 5, 6, 7], 3), [[1, 2, 3], [4, 5, 6], [7]]);
    assert.deepEqual(toColumns([1, 2], 3), [[1], [2]]);
    assert.deepEqual(toColumns([], 3), []);
  });

  it("takes a column count below one as one", () => {
    assert.deepEqual(toColumns(six, 0), [six]);
  });
});
