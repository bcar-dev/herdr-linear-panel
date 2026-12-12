import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { partial } from "../fixtures.js";
import { changeable, commonEstimates, commonMembers, commonStates, estimateLabel, estimateText, markFor, moves,
  startedIcon, statusIcon, workflow } from "../../mods/linear-panel/lib/teams.js";

/**
 * @param {string} name
 * @param {StateType} type
 * @param {number} position
 * @return {WorkflowState}
 */
function state(name, type, position) {
  return partial({ id: name, name, type, position });
}

describe("workflow", () => {
  it("orders states as the workflow runs, by type then by position", () => {
    const states = [
      state("Duplicate", "duplicate", 9), state("Done", "completed", 4), state("In Review", "started", 3),
      state("Todo", "unstarted", 1),
      state("In Progress", "started", 2), state("Backlog", "backlog", 0), state("On Hold", "started", 1.5),
    ];
    assert.deepEqual(workflow(states).map((status) => status.name),
      ["Backlog", "Todo", "On Hold", "In Progress", "In Review", "Done", "Duplicate"]);
  });
});

describe("statusIcon", () => {
  const startedStates = (count) => Array.from({ length: count }, (_, nth) => state(`Step ${nth + 1}`, "started", nth));
  const statusIcons = (states) => states.map((status) => statusIcon(status, [...states].reverse()));

  it("has one icon per type, and the plain circle for a type it does not know", () => {
    const types = ["triage", "backlog", "unstarted", "completed", "canceled", "duplicate", "novel"];
    assert.deepEqual(types.map((type) => statusIcon(partial({ type }))), [
      "status-triage", "status-backlog", "status-unstarted", "status-completed", "status-canceled", "status-duplicate",
      "status-unstarted",
    ]);
  });

  it("fills half the pie of the only started state, half then three quarters of two", () => {
    assert.deepEqual(statusIcons(startedStates(1)), ["status-started-4"]);
    assert.deepEqual(statusIcons(startedStates(2)), ["status-started-4", "status-started-6"]);
  });

  it("fills the pies of more started states in even steps, to the nearest eighth", () => {
    assert.deepEqual(statusIcons(startedStates(3)), ["status-started-2", "status-started-4", "status-started-6"]);
    assert.deepEqual(statusIcons(startedStates(4)),
      ["status-started-2", "status-started-3", "status-started-5", "status-started-6"]);
  });

  it("fills half the pie when the team's states are not known", () => {
    assert.equal(statusIcon(state("In Progress", "started", 2)), "status-started-4");
  });
});

describe("startedIcon", () => {
  it("fills a pie by eighths, from one to seven", () => {
    assert.deepEqual([0, 0.5, 0.75, 1].map(startedIcon),
      ["status-started-1", "status-started-4", "status-started-6", "status-started-7"]);
  });
});

describe("commonEstimates of one team", () => {
  it("offers the team's scale, with zero and the extended values when the team allows them", () => {
    assert.deepEqual(commonEstimates([partial({ issueEstimationType: "fibonacci", issueEstimationAllowZero: true,
      issueEstimationExtended: true })]), [0, 1, 2, 3, 5, 8, 13, 21]);
    assert.deepEqual(commonEstimates([partial({ issueEstimationType: "exponential" })]), [1, 2, 4, 8, 16]);
  });

  it("offers nothing when the team does not estimate", () => {
    assert.deepEqual(commonEstimates([partial({ issueEstimationType: "notUsed" })]), []);
  });
});

describe("estimateLabel", () => {
  it("words a T-shirt estimate as its size and any other as its number", () => {
    assert.equal(estimateLabel(partial({ issueEstimationType: "tShirt" }), 5), "L");
    assert.equal(estimateLabel(partial({ issueEstimationType: "fibonacci" }), 5), "5");
    assert.equal(estimateLabel(partial({ issueEstimationType: "fibonacci" }), 0), "0");
  });

  it("is null for no estimate", () => {
    assert.equal(estimateLabel(partial({ issueEstimationType: "fibonacci" }), null), null);
    assert.equal(estimateLabel(undefined, undefined), null);
  });
});

describe("what several teams have in common", () => {
  /** @type {Team} */
  const backend = partial({
    states: [state("Done", "completed", 3), state("Todo", "unstarted", 1), state("In QA", "started", 2)],
    members: [{ id: "u2", name: "zoe" }, { id: "u1", name: "Adam" }, { id: "u3", name: "Bob" }],
  });
  /** @type {Team} */
  const frontend = partial({
    states: [state("Todo", "unstarted", 5), state("Done", "completed", 9), state("Design", "started", 6)],
    members: [{ id: "u1", name: "Adam" }, { id: "u2", name: "zoe" }],
  });

  it("keeps the statuses every team has, by name, in the first team's workflow order", () => {
    assert.deepEqual(commonStates([backend, frontend]).map((status) => status.name), ["Todo", "Done"]);
    assert.deepEqual(commonStates([backend]).map((status) => status.name), ["Todo", "In QA", "Done"]);
    assert.deepEqual(commonStates([]), []);
  });

  it("keeps the members of every team, ordered by username", () => {
    assert.deepEqual(commonMembers([backend, frontend]).map((member) => member.name), ["Adam", "zoe"]);
    assert.deepEqual(commonMembers([backend]).map((member) => member.name), ["Adam", "Bob", "zoe"]);
    /** @type {Team} */
    const team = partial({ members: [{ id: "a", name: "Zed Young", displayName: "al" },
      { id: "b", name: "Amy Alvarez", displayName: "zoe" }] });
    assert.deepEqual(commonMembers([team]).map((member) => member.displayName), ["al", "zoe"]);
  });

  it("keeps the estimates every scale offers", () => {
    /** @type {Team} */
    const fibonacci = partial({ issueEstimationType: "fibonacci", issueEstimationExtended: true });
    assert.deepEqual(commonEstimates([fibonacci,
      partial({ issueEstimationType: "exponential", issueEstimationAllowZero: true })]), [1, 2, 8]);
    assert.deepEqual(commonEstimates([partial({ issueEstimationType: "fibonacci" })]), [1, 2, 3, 5, 8]);
    assert.deepEqual(commonEstimates([partial({ issueEstimationType: "fibonacci" }),
      partial({ issueEstimationType: "notUsed" })]), []);
    assert.deepEqual(commonEstimates([]), []);
  });
});

describe("changeable", () => {
  const members = [{ id: "u1", name: "Adam" }];
  /** @type {Team} */
  const estimating = partial({ issueEstimationType: "fibonacci", states: [state("Todo", "unstarted", 1)], members });
  /** @type {Team} */
  const plain = partial({ issueEstimationType: "notUsed", states: [state("Todo", "unstarted", 1)], members });

  it("lists what the issues of these teams can be given together", () => {
    assert.deepEqual(changeable([estimating]), ["status", "priority", "assign", "estimate"]);
    assert.deepEqual(changeable([estimating, plain]), ["status", "priority", "assign"]);
    assert.deepEqual(changeable([plain,
      partial({ ...plain, states: [state("Doing", "started", 2)], members: [{ id: "u9", name: "Zed" }] })]),
    ["priority"]);
  });

  it("offers a cycle to the issues of one team with cycles only: a cycle belongs to its team", () => {
    /** @type {Team} */
    const cycling = partial({ ...plain, cycles: [{ id: "c1" }] });
    assert.deepEqual(changeable([cycling]), ["status", "priority", "assign", "cycle"]);
    assert.deepEqual(changeable([cycling, partial({ ...cycling, cycles: [{ id: "c2" }] })]),
      ["status", "priority", "assign"]);
  });

  it("leaves only the priority when no team is known", () => {
    assert.deepEqual(changeable([]), ["priority"]);
  });
});

describe("markFor", () => {
  it("says whether all, some or none of the values are that one", () => {
    assert.equal(markFor([2, 2, 2], 2), "all");
    assert.equal(markFor([2, 0, 2], 2), "some");
    assert.equal(markFor([1, 0], 2), null);
    assert.equal(markFor([null, null], null), "all");
  });
});

describe("moves", () => {
  /** @type {Map<string, Team>} */
  const teams = new Map(partial([
    ["back", { states: [{ id: "back-todo", name: "Todo" }, { id: "back-doing", name: "In Progress" }] }],
    ["front", { states: [{ id: "front-todo", name: "Todo" }, { id: "front-doing", name: "In Progress" }] }],
    ["design", { states: [{ id: "design-todo", name: "Todo" }] }],
  ]));
  /** @type {(id: string, team: string, stateId: string) => Issue} */
  const issue = (id, team, stateId) => partial({ id, team: { id: team }, state: { id: stateId } });

  it("sends each issue to its own team's status of that name", () => {
    const issues = [
      issue("a", "back", "back-todo"), issue("b", "front", "front-todo"), issue("c", "back", "back-todo"),
      issue("d", "back", "back-doing"), issue("e", "design", "design-todo"), issue("f", "gone", "x"),
    ];
    assert.deepEqual(moves(issues, teams, "In Progress"), [["back-doing", ["a", "c"]], ["front-doing", ["b"]]]);
  });

  it("leaves an issue that is already there", () => {
    assert.deepEqual(moves([issue("d", "back", "back-doing")], teams, "In Progress"), []);
  });
});

describe("estimateText", () => {
  /** @type {Team} */
  const fibonacci = partial({ issueEstimationType: "fibonacci" });
  /** @type {Team} */
  const shirts = partial({ issueEstimationType: "tShirt" });

  it("words a number of points as a picker and a property line do, one point in the singular", () => {
    assert.deepEqual([0, 1, 3, 21].map((value) => estimateText(fibonacci, value)),
      ["0 Points", "1 Point", "3 Points", "21 Points"]);
  });

  it("words no estimate, and a T-shirt size as it is", () => {
    assert.equal(estimateText(fibonacci, null), "No estimate");
    assert.equal(estimateText(shirts, 3), "M");
  });
});
