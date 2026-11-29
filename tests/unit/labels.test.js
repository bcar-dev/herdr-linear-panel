import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { partial } from "../fixtures.js";
import { blocks, childrenOf, frequent, groupOf, matching,
  appliedRows } from "../../mods/linear-panel/lib/labels.js";

/**
 * @param {string} id
 * @param {string} name
 * @param {Partial<AnyLabel>} [more]
 * @return {AnyLabel}
 */
function label(id, name, more = {}) {
  return { id, name, color: "#fff", isGroup: false, parent: null, team: null, ...more };
}
const ALL = [label("a", "OKR"), label("g", "Ticket type", { isGroup: true, team: { id: "t" } }),
  label("s", "Spec", { parent: { id: "g" }, team: { id: "t" } }), label("b", "Repo", { team: { id: "t" } })];
/**
 * @param {...string} ids
 * @return {Issue}
 */
function labeled(...ids) {
  return partial({ labels: { nodes: ids.map((id) => ({ id })) } });
}

describe("labels", () => {
  it("lists as frequent the labels on more than one issue, most used first", () => {
    assert.deepEqual(frequent([labeled("a", "b"), labeled("a", "b"), labeled("b"), labeled("s")], ALL), ["b", "a"]);
    assert.deepEqual(frequent([labeled("a")], ALL), []);
  });

  it("finds the labels an issue can take whose name has the query, groups left out", () => {
    assert.deepEqual(matching(ALL, " ty ")
      .map(({ id }) => id), []);
    assert.deepEqual(matching(ALL, "SP")
      .map(({ id }) => id), ["s"]);
  });

  it("names the group of a label", () => {
    assert.equal(groupOf(ALL[2], ALL), "Ticket type");
    assert.equal(groupOf(ALL[0], ALL), "");
  });

  it("lists the frequent labels, then the team's and the workspace's, groups included, grouped labels left out",
    () => {
      assert.deepEqual(blocks(ALL, ["a"]).map(({ title, labels }) => [title, labels.map(({ id }) => id)]),
        [["Frequently used", ["a"]], ["Team labels", ["g", "b"]], ["Workspace labels", ["a"]]]);
    });
});

describe("appliedRows", () => {
  const all = [label("g", "Cycle drift cause", { isGroup: true, team: { id: "t" } }),
    label("late", "Late discovery", { parent: { id: "g" } }), label("sec", "Security"), label("bg", "Background task",
      { parent: { id: "g" } })];

  it("lists a label of a group as its group, holding the label, and any other label as itself", () => {
    const rows = appliedRows(all, ["late", "sec"]);
    assert.deepEqual(rows.map(({ label, child }) => [label.id, child?.id ?? null]), [["g", "late"], ["sec", null]]);
  });

  it("lists a group once, and leaves out a label it does not know", () => {
    assert.deepEqual(appliedRows(all, ["late", "bg", "missing"]).map(({ label }) => label.id), ["g"]);
  });
});

describe("the order of the labels", () => {
  const teamLabel = (name, more = {}) => label(name, name, { team: { id: "t" }, ...more });
  const inRepoGroup = (name) => label(name, name, { parent: { id: "Repo" } });
  const mixed = [teamLabel("incident"), teamLabel("Repo", { isGroup: true }), teamLabel("EPIC"),
    teamLabel("Flow Alerts", { isGroup: true }), teamLabel("Legal"), teamLabel("Ticket type", { isGroup: true }),
    teamLabel("Data"), inRepoGroup("Sub estimation"), inRepoGroup("Background task"), inRepoGroup("client urgence")];

  it("lists the groups first, then the other labels, each alphabetically whatever the case", () => {
    const [team] = blocks(mixed, []).map(({ labels }) => labels.map(({ name }) => name));
    assert.deepEqual(team, ["Flow Alerts", "Repo", "Ticket type", "Data", "EPIC", "incident", "Legal"]);
  });

  it("lists the labels of a group alphabetically", () => {
    assert.deepEqual(childrenOf(mixed, "Repo")
      .map(({ name }) => name),
    ["Background task", "client urgence", "Sub estimation"]);
  });
});
