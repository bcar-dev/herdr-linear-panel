import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { partial } from "../fixtures.js";
import { chipLabel, clipped, initials, merges, reference, reviewedBy, standing, statusAge, tint }
  from "../../mods/linear-panel/lib/merges.js";

const NOW = Date.parse("2026-11-24T10:00:00.000Z");
/**
 * @param {MergeStatus} status
 * @param {Partial<Merge>} [more]
 * @return {Merge}
 */
function merge(status, more = {}) {
  return {
    sourceType: "gitlab", url: "https://gitlab.com/example/storefront-web/-/merge_requests/3463", number: 3463,
    title: "Reload the page", status, repoLogin: "example", repoName: "storefront-web",
    createdAt: "2026-11-24T07:00:00.000Z", mergedAt: null, closedAt: null, userLogin: "bea.lopez", ...more,
  };
}
const STOREFRONT = merge("open", { sourceType: "github", url: "https://github.com/example-labs/storefront/pull/47",
  number: 47, repoLogin: "example-labs", repoName: "storefront" });

describe("merges", () => {
  it("reads each attachment's merge request, with where it comes from", () => {
    const { sourceType, ...metadata } = merge("merged");
    assert.deepEqual(merges(partial({ attachments: { nodes: [{ sourceType, metadata }] } })), [merge("merged")]);
  });

  it("leaves out an attachment that is not a merge request: one with no number", () => {
    const { sourceType, ...metadata } = merge("merged");
    const url = "https://github.com/example-labs/storefront/commit/1a2b";
    const commit = { sourceType: "github", metadata: { url } };
    const issue = partial({ attachments: { nodes: [commit, { sourceType, metadata }] } });
    assert.deepEqual(merges(issue), [merge("merged")]);
  });
});

describe("standing", () => {
  it("tells merged, closed and draft apart, and treats anything else as open", () => {
    /** @type {MergeStatus[]} */
    const statuses = ["merged", "closed", "open", "inReview", "draft"];
    assert.deepEqual(statuses.map((status) => standing(merge(status))),
      ["merged", "closed", "open", "open", "draft"]);
  });
});

describe("tint", () => {
  const tintOf = (...statuses) => tint(statuses.map((status) => merge(status)));

  it("is merged when all are, open when none is, mixed when some are", () => {
    assert.deepEqual([tintOf("merged", "merged"), tintOf("open", "draft", "inReview"), tintOf("merged", "open")],
      ["merged", "open", "mixed"]);
  });

  it("is draft, grey, only when every one left is a draft", () => {
    assert.deepEqual([tintOf("draft"), tintOf("draft", "draft"), tintOf("draft", "closed"), tintOf("draft", "open")],
      ["draft", "draft", "draft", "open"]);
  });

  it("leaves the closed ones out, unless all are closed", () => {
    assert.deepEqual([tintOf("closed"), tintOf("merged", "closed"), tintOf("open", "closed")],
      ["closed", "merged", "open"]);
  });
});

describe("chipLabel", () => {
  it("labels one merge request by its number, several by their count", () => {
    const labels = [[merge("open")], [STOREFRONT], [merge("open"), STOREFRONT, STOREFRONT]].map(chipLabel);
    assert.deepEqual(labels, ["!3463", "#47", "3 PRs"]);
  });
});

describe("reference", () => {
  it("names a merge request by its repository and number, with its owner when asked", () => {
    assert.deepEqual([reference(merge("open"), false), reference(merge("open"), true), reference(STOREFRONT, false)],
      ["storefront-web!3463", "example/storefront-web!3463", "storefront#47"]);
  });
});

describe("initials", () => {
  it("takes the first two letters of a login, uppercased", () => {
    assert.deepEqual(["bea.lopez", "kofi.mensah", "x"].map(initials), ["BE", "KO", "X"]);
  });
});

describe("reviewedBy", () => {
  it("names the reviewers in a sentence, or nothing without any", () => {
    assert.deepEqual([[], ["lea.martin"], ["Codex", "Claude"], ["a", "b", "c"]].map(reviewedBy),
      ["", "Reviewed by lea.martin", "Reviewed by Codex and Claude", "Reviewed by a, b and c"]);
  });
});

describe("statusAge", () => {
  it("tells when a merge request was merged, closed or opened", () => {
    assert.deepEqual([
      statusAge(merge("merged", { mergedAt: "2026-11-23T11:00:00.000Z" }), NOW),
      statusAge(merge("closed", { closedAt: "2026-11-22T10:00:00.000Z" }), NOW),
      statusAge(merge("inReview"), NOW),
    ], ["Merged 23h ago", "Closed 2d ago", "Opened 3h ago"]);
  });

  it("counts from the opening when the tracker gives no time of the merge or the close", () => {
    assert.deepEqual([statusAge(merge("merged"), NOW), statusAge(merge("closed"), NOW)],
      ["Merged 3h ago", "Closed 3h ago"]);
  });
});

describe("a merge request's title on the issue's page", () => {
  it("cuts a title past 50 characters to exactly 50, its start then the three dots", () => {
    assert.equal(clipped("a".repeat(50), 50), "a".repeat(50));
    assert.equal(clipped("a".repeat(51), 50), `${"a".repeat(47)}...`);
    const cut = clipped("feat!: enable SQLAlchemy 2.0 strict mode [BACK-5609]", 50);
    assert.equal(cut, "feat!: enable SQLAlchemy 2.0 strict mode [BACK-...");
    assert.equal(cut.length, 50);
  });
});

describe("clipped, on a title with emojis", () => {
  it("cuts between characters, never inside one that takes two code units", () => {
    const title = `${"a".repeat(44)}\u{1F41B}${"b".repeat(20)}`;
    const cut = clipped(title, 48);
    assert.equal(cut.isWellFormed(), true);
    assert.equal([...cut].length, 48);
  });
});
