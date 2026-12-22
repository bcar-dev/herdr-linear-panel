import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readCustomViews } from "../../mods/linear-panel/lib/custom-views.js";

const UUID = "0b8d5f5e-3c1a-4b7e-9a54-2f6d1c0e7a11";

describe("readCustomViews", () => {
  it("reads the id at the end of a view's link, of the workspace or of a team, or an id alone", () => {
    for (const [entry, id] of [
      ["https://linear.app/acme/view/team-bugs-1a2b3c4d5e6f", "1a2b3c4d5e6f"],
      ["https://linear.app/acme/view/1a2b3c4d5e6f", "1a2b3c4d5e6f"],
      ["https://linear.app/acme/team/BACK/view/to-review-1a2b3c4d5e6f/", "1a2b3c4d5e6f"],
      ["https://linear.app/acme/view/team-bugs-1a2b3c4d5e6f?layout=list#top", "1a2b3c4d5e6f"],
      [` https://linear.app/acme/view/${UUID} `, UUID],
      ["1a2b3c4d5e6f", "1a2b3c4d5e6f"],
      [UUID, UUID],
    ]) {
      assert.deepEqual(readCustomViews([entry]), { views: [{ id, color: null }], problem: null }, entry);
    }
  });

  it("keeps a view named twice once", () => {
    assert.deepEqual(readCustomViews(["1a2b3c4d5e6f", "https://linear.app/acme/view/bugs-1a2b3c4d5e6f"]),
      { views: [{ id: "1a2b3c4d5e6f", color: null }], problem: null });
  });

  it("keeps the first three views and refuses a fourth", () => {
    const { views, problem } = readCustomViews(["aaaaaaaaaaaa", "bbbbbbbbbbbb", "cccccccccccc", "dddddddddddd"]);
    assert.deepEqual(views.map((view) => view.id), ["aaaaaaaaaaaa", "bbbbbbbbbbbb", "cccccccccccc"]);
    assert.equal(problem, "The custom_views setting takes 3 views at most, so only the first 3 show.");
  });

  it("refuses an entry that is no view, and keeps the others", () => {
    for (const entry of ["https://linear.app/acme/team/BACK/active", "", 12, null]) {
      const { views, problem } = readCustomViews([entry, "1a2b3c4d5e6f"]);
      assert.deepEqual(views, [{ id: "1a2b3c4d5e6f", color: null }]);
      assert.equal(problem, `The custom_views setting takes links to Linear views, not: ${entry}`);
    }
  });

  it("reads a view's color, and refuses a wrong one but keeps the view", () => {
    assert.deepEqual(readCustomViews([{ view: "1a2b3c4d5e6f", color: "#a3e635" }, { view: UUID }]),
      { views: [{ id: "1a2b3c4d5e6f", color: "#a3e635" }, { id: UUID, color: null }], problem: null });
    for (const color of ["lime", "#fff", 12]) {
      assert.deepEqual(readCustomViews([{ view: "1a2b3c4d5e6f", color }]), {
        views: [{ id: "1a2b3c4d5e6f", color: null }],
        problem: `The custom_views setting takes colors written "#rrggbb", not: ${color}`,
      });
    }
    assert.equal(readCustomViews([{ color: "#a3e635" }]).problem,
      "The custom_views setting takes links to Linear views, not: undefined");
  });

  it("refuses a setting that is not a list", () => {
    assert.deepEqual(readCustomViews("https://linear.app/acme/view/team-bugs-1a2b3c4d5e6f"),
      { views: [], problem: "The custom_views setting must be a list of links to Linear views." });
  });
});
