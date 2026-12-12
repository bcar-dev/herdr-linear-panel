import { byTitle } from "./listing.js";
import { commonMembers, memberName } from "./teams.js";

/**
 * Returns the assignee picker's rows, in three blocks. The first block holds "No assignee", the signed-in user and the
 * issues' current assignees. The second holds the members of the project the issues share, from `projectMembers`,
 * which is empty when they share none. The third holds the members of all their teams.
 * @param {Issue[]} targets
 * @param {Team[]} teams
 * @param {Member[]} projectMembers
 * @param {string} myId
 * @return {{ member: Member | null, group: number, title?: string }[]}
 */
export function assigneeRows(targets, teams, projectMembers, myId) {
  const teamMembers = commonMembers(teams);
  const signedInUser = teamMembers.find((member) => member.id === myId)
    ?? targets.find((issue) => issue.assignee?.id === myId)?.assignee;
  /** @type {Map<string, Member>} */
  const firstGroup = new Map(signedInUser ? [[signedInUser.id, signedInUser]] : []);
  for (const { assignee } of targets) {
    if (assignee) firstGroup.set(assignee.id, assignee);
  }
  const listed = new Set(firstGroup.keys());
  /** @param {Member[]} members */
  const unlisted = (members) => members.filter((member) => !listed.has(member.id) && listed.add(member.id))
    .sort((first, second) => byTitle(memberName(first), memberName(second)));
  return [
    { member: null, group: 0 },
    ...[...firstGroup.values()].map((member) => ({ member, group: 0 })),
    ...unlisted(projectMembers)
      .map((member) => ({ member, group: 1, title: "Project members" })),
    ...unlisted(teamMembers)
      .map((member) => ({ member, group: 2, title: "Team members" })),
  ];
}
