import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { byTitle, completedNote, filters, groups, isFinished, points } from "../../mods/linear-panel/lib/listing.js";
import { partial } from "../fixtures.js";

/**
 * @param {string} name
 * @param {StateType} type
 * @param {number} position
 * @return {WorkflowState}
 */
function state(name, type, position) {
  return partial({ id: name, name, type, position });
}
const backlog = state("Backlog", "backlog", 0);
const todo = state("Todo", "unstarted", 1);
const doing = state("In Progress", "started", 2);
const review = state("In Review", "started", 3);
const done = state("Done", "completed", 4);
/**
 * @param {string} identifier
 * @param {number} priority
 * @param {WorkflowState} status
 * @param {string} [title]
 * @return {Issue}
 */
function issue(identifier, priority, status, title = identifier) {
  return partial({ identifier, priority, state: status, title });
}
function statusNames(list) {
  return list.map((group) => group.state.name);
}
function identifiers(list) {
  return list.map((group) => group.issues.map((issue) => issue.identifier));
}

describe("byTitle", () => {
  it("ignores case and puts spaces, punctuation, digits, then letters", () => {
    const titles = [
      "[Cron] report-builder bump: Timeout", "Start processing", "refuse quietly", "[Cron] payments process: Timeout",
      "Refuse a basket item", "10-[Execution] Track", "[cron] a",
    ];
    assert.deepEqual(titles.sort(byTitle), [
      "[cron] a", "[Cron] payments process: Timeout", "[Cron] report-builder bump: Timeout", "10-[Execution] Track",
      "Refuse a basket item", "refuse quietly", "Start processing",
    ]);
  });

  it("puts a space before punctuation, punctuation before a digit, and a digit before a letter", () => {
    assert.deepEqual(["Fixa", "Fix2", "Fix-it", "Fix it"].sort(byTitle), ["Fix it", "Fix-it", "Fix2", "Fixa"]);
  });

  it("puts a title before the longer one it starts", () => {
    assert.ok(byTitle("Fix", "Fix login") < 0);
    assert.equal(byTitle("Fix", "fix"), 0);
  });
});

describe("groups", () => {
  const sample = [
    issue("BACK-10", 0, todo, "b"), issue("BACK-9", 3, doing, "Zeta"), issue("BACK-2", 1, todo, "A"),
    issue("BACK-7", 2, review), issue("BACK-100", 3, doing, "alpha"),
  ];

  it("lists the groups in progress first, and by default the most urgent issue first", () => {
    const grouped = groups(sample);
    assert.deepEqual(statusNames(grouped), ["In Review", "In Progress", "Todo"]);
    assert.deepEqual(identifiers(grouped), [["BACK-7"], ["BACK-9", "BACK-100"], ["BACK-2", "BACK-10"]]);
  });

  it("puts finished groups after the open ones, and an unknown ordering falls back to priority", () => {
    const more = [...sample, issue("BACK-1", 2, done), issue("BACK-3", 4, backlog)];
    assert.deepEqual(statusNames(groups(more, partial({ by: "nonsense" }))),
      ["In Review", "In Progress", "Todo", "Backlog", "Done"]);
  });

  it("orders by title inside the groups", () => {
    assert.deepEqual(identifiers(groups(sample, { by: "title" })),
      [["BACK-7"], ["BACK-100", "BACK-9"], ["BACK-2", "BACK-10"]]);
  });

  it("orders issues of the same title by their identifiers", () => {
    const twins = [issue("BACK-12", 3, todo, "Same"), issue("BACK-4", 1, todo, "same")];
    assert.deepEqual(identifiers(groups(twins, { by: "title" })), [["BACK-4", "BACK-12"]]);
  });

  it("reverses the order inside the groups and leaves the groups where they are", () => {
    const reversed = groups(sample, { by: "priority", reversed: true });
    assert.deepEqual(statusNames(reversed), ["In Review", "In Progress", "Todo"]);
    assert.deepEqual(identifiers(reversed), [["BACK-7"], ["BACK-100", "BACK-9"], ["BACK-10", "BACK-2"]]);
  });

  it("reverses the groups when ordered by status and leaves the issues where they are", () => {
    const reversed = groups(sample, { by: "status", reversed: true });
    assert.deepEqual(statusNames(reversed), ["Todo", "In Progress", "In Review"]);
    assert.deepEqual(identifiers(reversed), [["BACK-2", "BACK-10"], ["BACK-9", "BACK-100"], ["BACK-7"]]);
  });

  it("with recency, lists a finished group's latest first whatever the order asked", () => {
    const finished = (identifier, completedAt, title) => ({ ...issue(identifier, 3, done, title), completedAt });
    const mixed = [
      finished("BACK-1", "2026-11-18T09:00:00.000Z", "a"), finished("BACK-2", "2026-11-20T09:00:00.000Z", "b"),
      finished("BACK-3", "2026-11-19T09:00:00.000Z", "c"), issue("BACK-5", 3, todo, "z"), issue("BACK-4", 3, todo, "y"),
    ];
    assert.deepEqual(identifiers(groups(mixed, { by: "title", recency: true })),
      [["BACK-4", "BACK-5"], ["BACK-2", "BACK-3", "BACK-1"]]);
    assert.deepEqual(identifiers(groups(mixed, { by: "title", reversed: true, recency: true })),
      [["BACK-5", "BACK-4"], ["BACK-2", "BACK-3", "BACK-1"]]);
    assert.deepEqual(identifiers(groups(mixed, { by: "title" })),
      [["BACK-4", "BACK-5"], ["BACK-1", "BACK-2", "BACK-3"]]);
  });

  it("with recency, counts a canceled issue from its cancel, puts one without a date last, and ties by identifier",
    () => {
      const canceled = state("Canceled", "canceled", 5);
      const at = (identifier, status, dates) => ({ ...issue(identifier, 3, status), completedAt: null,
        canceledAt: null, ...dates });
      const finished = [
        at("BACK-8", done, {}), at("BACK-3", done, { completedAt: "2026-11-20T09:00:00.000Z" }),
        at("BACK-2", canceled, { canceledAt: "2026-11-21T09:00:00.000Z" }),
        at("BACK-1", done, { completedAt: "2026-11-20T09:00:00.000Z" }),
        at("BACK-6", canceled, { canceledAt: "2026-11-22T09:00:00.000Z" }),
      ];
      assert.deepEqual(identifiers(groups(finished, { by: "priority", recency: true })),
        [["BACK-1", "BACK-3", "BACK-8"], ["BACK-6", "BACK-2"]]);
    });
});

describe("filters", () => {
  const now = Date.parse("2026-11-22T12:00:00.000Z");
  const unfinished = { state: { type: { nin: ["completed", "canceled", "duplicate"] } } };
  const inCycle = { cycle: { isActive: { eq: true } } };

  it("lets every issue through when all completed issues show", () => {
    assert.deepEqual(filters("all", now), { cycle: inCycle, all: null });
  });

  it("keeps only unfinished issues when none show", () => {
    assert.deepEqual(filters("none", now), { cycle: { and: [inCycle, unfinished] }, all: unfinished });
  });

  it("keeps the finished issues of the active cycle", () => {
    assert.deepEqual(filters("cycle", now).all, { or: [unfinished, inCycle] });
  });

  it("keeps the issues finished since a day, a week or a month ago", () => {
    const since = (date) => ({ or: [unfinished, { completedAt: { gte: date } }, { canceledAt: { gte: date } }] });
    assert.deepEqual(filters("day", now).all, since("2026-11-21T12:00:00.000Z"));
    assert.deepEqual(filters("week", now).all, since("2026-11-15T12:00:00.000Z"));
    assert.deepEqual(filters("month", now).all, since("2026-10-23T12:00:00.000Z"));
    assert.deepEqual(filters("day", now).cycle, { and: [inCycle, since("2026-11-21T12:00:00.000Z")] });
  });
});

describe("completedNote", () => {
  it("says which completed issues show, for the three choices that have a wording, and their order", () => {
    assert.equal(completedNote("cycle", true), "Showing issues completed during the current cycle · Recent first");
    assert.equal(completedNote("week", false), "Showing issues completed in the past week");
    assert.equal(completedNote("month", true), "Showing issues completed in the past month · Recent first");
    assert.equal(completedNote("all", true), "Recent first");
    assert.equal(completedNote("day", false), "");
  });
});

describe("points", () => {
  it("counts an issue without an estimate for its team's default", () => {
    /** @type {Map<string, Team>} */
    const teams = new Map(partial([["back", { defaultIssueEstimate: 1 }], ["front", { defaultIssueEstimate: 0 }]]));
    /** @type {(team: string, estimate: number | null) => Pick<Issue, "estimate" | "team">} */
    const sized = (team, estimate) => partial({ team: { id: team }, estimate });
    assert.equal(points([sized("back", 8), sized("back", null), sized("front", null), sized("front", 2),
      sized("gone", null)], teams), 11);
  });
});

describe("isFinished", () => {
  it("is true of completed, canceled and duplicate issues", () => {
    assert.deepEqual(["completed", "canceled", "duplicate", "started", "backlog"]
      .map((type) => isFinished(partial({ state: { type } }))), [true, true, true, false, false]);
  });
});
