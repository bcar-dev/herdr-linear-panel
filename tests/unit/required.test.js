import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { required } from "../../mods/linear-panel/lib/required.js";

describe("required", () => {
  it("gives back a value that is there, false and zero included", () => {
    assert.deepEqual([required("BACK", "a key"), required(0, "a count"), required(false, "a flag")],
      ["BACK", 0, false]);
  });

  it("fails with the name of a value that is missing", () => {
    assert.throws(() => required(undefined, "the team's key"), /^Error: Missing the team's key$/);
    assert.throws(() => required(null, "the team's key"), /^Error: Missing the team's key$/);
  });

  it("adds the detail that names which value is missing, in quotes", () => {
    assert.throws(() => required(undefined, "the reply field of the thread", "c1"),
      /^Error: Missing the reply field of the thread "c1"$/);
  });
});
