import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assigneeRows } from "../../mods/linear-panel/lib/assignees.js";
import { partial } from "../fixtures.js";

/**
 * @param {string} id
 * @return {Member}
 */
function person(id) {
  return { id, name: id, displayName: id, initials: id[0], avatarBackgroundColor: null };
}
const [ada, bob, cy, di] = ["ada", "bob", "cy", "di"].map(person);
/** @type {Team} */
const TEAM = partial({ members: [ada, bob, cy, di] });
function idsAndGroups(rows) {
  return rows.map(({ member, group }) => [member?.id ?? null, group]);
}

describe("assigneeRows", () => {
  it("lists No assignee, the signed-in user, the assignee, then project members, then team members, each once", () => {
    const rows = assigneeRows([partial({ assignee: bob })], [TEAM], [cy, bob], "ada");
    assert.deepEqual(idsAndGroups(rows), [[null, 0], ["ada", 0], ["bob", 0], ["cy", 1], ["di", 2]]);
    assert.deepEqual(rows.map((row) => row.title),
      [undefined, undefined, undefined, "Project members", "Team members"]);
  });

  it("has no project block outside a project, and lists no current assignee when the issue has none", () => {
    assert.deepEqual(idsAndGroups(assigneeRows([partial({ assignee: null })], [TEAM], [], "bob")),
      [[null, 0], ["bob", 0], ["ada", 2], ["cy", 2], ["di", 2]]);
  });

  it("lists the signed-in user from the issue when they are in none of its teams", () => {
    const eve = person("eve");
    assert.deepEqual(idsAndGroups(assigneeRows([partial({ assignee: eve })], [TEAM], [], "eve")).slice(0, 2),
      [[null, 0], ["eve", 0]]);
  });

  it("leaves the signed-in user out when they are in none of the teams and assigned none of the issues", () => {
    assert.deepEqual(idsAndGroups(assigneeRows([partial({ assignee: null }), partial({ assignee: bob })], [TEAM], [],
      "eve")), [[null, 0], ["bob", 0], ["ada", 2], ["cy", 2], ["di", 2]]);
  });

  it("lists the signed-in user, then each of several issues' assignees once, in the first block", () => {
    const issues = [partial({ assignee: ada }), partial({ assignee: bob }), partial({ assignee: ada })];
    const rows = assigneeRows(issues, [TEAM], [], "di");
    assert.deepEqual(idsAndGroups(rows).slice(0, 4), [[null, 0], ["di", 0], ["ada", 0], ["bob", 0]]);
  });
});
