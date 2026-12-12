import { SourceType } from "../enums.js";
import { timeLabel } from "./history.js";

const ELLIPSIS = "...";
const INITIALS_LENGTH = 2;
/** The sign before a merge request's number, for example "!3463" on GitLab and "#47" on GitHub. */
const NumberSign = Object.freeze({ GITHUB: "#", GITLAB: "!" });
/** The verb before the age of a merged, closed or open merge request, as in "Merged 3d ago". */
const StatusVerb = Object.freeze({ CLOSED: "Closed", MERGED: "Merged", OPENED: "Opened" });
const OWNER_SEPARATOR = "/";

export const MergeStatus = Object.freeze({
  CLOSED: "closed", DRAFT: "draft", IN_REVIEW: "inReview", MERGED: "merged", OPEN: "open",
});
/** @typedef {typeof MergeStatus[keyof typeof MergeStatus]} MergeStatus */

/** The statuses that set a merge request's color. A merge request in review counts as open. */
export const MergeStanding = Object.freeze({
  CLOSED: MergeStatus.CLOSED, DRAFT: MergeStatus.DRAFT, MERGED: MergeStatus.MERGED, OPEN: MergeStatus.OPEN,
});
/** @typedef {typeof MergeStanding[keyof typeof MergeStanding]} MergeStanding */

/** The standing of several merge requests, which sets their color. `MIXED` means some are merged and others open. */
export const MergeTint = Object.freeze({ ...MergeStanding, MIXED: "mixed" });
/** @typedef {typeof MergeTint[keyof typeof MergeTint]} MergeTint */

/**
 * Returns an issue's merge requests. An attachment with no number is another kind of link from the same source, for
 * example a commit, so the list leaves it out.
 * @param {Issue} issue
 */
export function merges(issue) {
  return issue.attachments.nodes.filter(({ metadata }) => typeof metadata.number === "number")
    .map(({ sourceType, metadata }) => ({ ...metadata, sourceType }));
}

/** @type {readonly MergeStatus[]} */
const STANDING_STATUSES = Object.freeze([MergeStatus.MERGED, MergeStatus.CLOSED, MergeStatus.DRAFT]);

/**
 * @param {Merge} merge
 * @return {MergeStanding}
 */
export function standing(merge) {
  return STANDING_STATUSES.includes(merge.status)
    ? /** @type {MergeStanding} */ (merge.status) : MergeStanding.OPEN;
}

/**
 * Returns the tint of several merge requests together. The closed ones count only when all are closed. The drafts show
 * grey only when every merge request that is not closed is a draft, since next to an open one a draft counts as open.
 * @param {Merge[]} list
 * @return {MergeTint}
 */
export function tint(list) {
  const live = list.map(standing).filter((status) => status !== MergeStanding.CLOSED);
  if (!live.length) return MergeTint.CLOSED;
  if (live.every((status) => status === MergeStanding.DRAFT)) return MergeTint.DRAFT;
  const merged = live.filter((status) => status === MergeStanding.MERGED).length;
  return merged === live.length ? MergeTint.MERGED : merged ? MergeTint.MIXED : MergeTint.OPEN;
}

/**
 * Returns the merge request's number as its host writes it, for example "!3463" on GitLab and "#47" on GitHub.
 * @param {Merge} merge
 */
function numbered(merge) {
  return `${merge.sourceType === SourceType.GITLAB ? NumberSign.GITLAB : NumberSign.GITHUB}${merge.number}`;
}

/**
 * @param {Merge} merge
 * @param {boolean} owner
 */
export function reference(merge, owner) {
  return `${owner ? `${merge.repoLogin}${OWNER_SEPARATOR}` : ""}${merge.repoName}${numbered(merge)}`;
}

/** @param {Merge[]} list */
export function chipLabel([first, ...rest]) {
  return first && !rest.length ? numbered(first) : `${rest.length + 1} PRs`;
}

/** @param {string} login */
export function initials(login) {
  return login.slice(0, INITIALS_LENGTH).toUpperCase();
}

/** @param {string[]} names */
export function reviewedBy(names) {
  if (!names.length) return "";
  const listed = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `Reviewed by ${listed}`;
}

/**
 * @param {Merge} merge
 * @param {number} now
 */
export function statusAge(merge, now) {
  const [verb, at] = merge.status === MergeStatus.MERGED ? [StatusVerb.MERGED, merge.mergedAt]
    : merge.status === MergeStatus.CLOSED ? [StatusVerb.CLOSED, merge.closedAt] : [StatusVerb.OPENED, merge.createdAt];
  return `${verb} ${timeLabel(now - Date.parse(at ?? merge.createdAt))} ago`;
}

/**
 * @param {string} title
 * @param {number} maxLengthWithEllipsis
 */
export function clipped(title, maxLengthWithEllipsis) {
  const letters = [...title];
  return letters.length > maxLengthWithEllipsis ? `${letters.slice(0, maxLengthWithEllipsis - ELLIPSIS.length)
    .join("")}${ELLIPSIS}` : title;
}
