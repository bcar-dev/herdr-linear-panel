import { compareText } from "./text.js";

const FREQUENT_MAX = 3;
const FREQUENT_MIN_USES = 2;
export const FREQUENT_TITLE = "Frequently used";

/**
 * Returns the ids of the `max` labels used most on `issues`. Each of these labels is on at least two of the issues.
 * @param {Issue[]} issues
 * @param {AnyLabel[]} offered
 * @param {number} [max]
 */
export function frequent(issues, offered, max = FREQUENT_MAX) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const issue of issues) {
    for (const { id } of issue.labels.nodes) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  /** @param {AnyLabel} label */
  const uses = (label) => counts.get(label.id) ?? 0;
  return offered.filter((label) => !label.isGroup && uses(label) >= FREQUENT_MIN_USES)
    .sort((first, second) => uses(second) - uses(first))
    .slice(0, max)
    .map((label) => label.id);
}

/**
 * @param {AnyLabel} label
 * @param {AnyLabel[]} all
 */
export function groupOf(label, all) {
  return all.find((other) => other.id === label.parent?.id)?.name ?? "";
}

/**
 * Returns the labels whose name contains `query`, without regard to case. It leaves out the groups, since an issue
 * takes a group's labels and never the group itself.
 * @param {AnyLabel[]} all
 * @param {string} query
 */
export function matching(all, query) {
  return all.filter((label) => !label.isGroup
  && label.name.toLowerCase()
    .includes(query.trim()
      .toLowerCase()));
}

/**
 * Returns one row per applied label. A label in a group shows as `{ label: group, child: label }` instead, and each
 * group shows once.
 * @param {AnyLabel[]} all
 * @param {string[]} appliedIds
 */
export function appliedRows(all, appliedIds) {
  /** @type {{ label: AnyLabel, child?: AnyLabel }[]} */
  const rows = [];
  for (const id of appliedIds) {
    const label = all.find((other) => other.id === id);
    if (!label) continue;
    const group = label.parent ? all.find((other) => other.id === label.parent?.id) : undefined;
    if (group) {
      if (!rows.some((row) => row.label.id === group.id)) rows.push({ label: group, child: label });
    } else {
      rows.push({ label });
    }
  }
  return rows;
}

/**
 * Sorts labels by name without regard to case. For example, "incident" sorts between "EPIC" and "Legal".
 * @param {AnyLabel[]} labels
 */
function alphabetical(labels) {
  return [...labels].sort((left, right) => compareText(left.name.toLowerCase(), right.name.toLowerCase()));
}

/**
 * @param {AnyLabel[]} all
 * @param {string} group
 */
export function childrenOf(all, group) {
  return alphabetical(all.filter((label) => label.parent?.id === group));
}

/** @param {AnyLabel[]} labels */
function ordered(labels) {
  return [...alphabetical(labels.filter((label) => label.isGroup)),
    ...alphabetical(labels.filter((label) => !label.isGroup))];
}

/**
 * Returns the label picker's blocks, in this order: the frequent labels, the team's labels, then the workspace's
 * labels. The team and workspace blocks list their groups first.
 * @param {AnyLabel[]} all
 * @param {string[]} frequentIds
 */
export function blocks(all, frequentIds) {
  const top = all.filter((label) => !label.parent);
  return [
    { title: FREQUENT_TITLE, labels: frequentIds.flatMap((id) => all.filter((label) => label.id === id)) },
    { title: "Team labels", labels: ordered(top.filter((label) => label.team)) },
    { title: "Workspace labels", labels: ordered(top.filter((label) => !label.team)) },
  ].filter((block) => block.labels.length);
}

/**
 * Returns the labels of `group`, or those in no group when `group` is undefined.
 * @param {AnyLabel[]} labels
 * @param {string | undefined} group
 */
export function shownLabels(labels, group) {
  return group ? labels.filter((label) => label.parent?.id === group) : labels.filter((label) => !label.parent);
}

/**
 * @param {Issue} issue
 * @param {AnyLabel[]} labels
 * @param {string} [group]
 */
export function placeholderFor(issue, labels, group) {
  return group
    ? `${labels.find((label) => label.id === group)?.name ?? "Label"}…`
    : issue.labels.nodes.length ? "Change or add labels…" : "Add labels…";
}
