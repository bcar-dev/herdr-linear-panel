import { CommentChange } from "./enums.js";
import { compareText, errorMessage } from "./lib/text.js";
import { NAME } from "./tracker.js";
import { ISSUES, TEAMS, COMMENT, COMMENT_DELETE, COMMENT_RESOLVE, COMMENT_UNRESOLVE, COMMENT_UPDATE, CUSTOM_VIEW,
  CUSTOM_VIEW_NAME, DESCRIPTION, HISTORY, ISSUE_LABELS, LABELS, MERGES, PAGE, PLANNED, PROJECTS,
  UPDATE } from "./queries.js";
import { listAt, allNodes, request } from "./transport.js";

export { CACHE_SHAPE, ISSUES_PER_VIEW } from "./queries.js";
export { NoKey, RateLimited, configure } from "./transport.js";

/**
 * The path to each list in an answer, for the error that names a missing list. A connection's path leaves out the
 * `.nodes` that `allNodes` adds.
 */
const AnswerPath = Object.freeze({
  COMMENTS: "issue.comments",
  CUSTOM_VIEW: "customView.issues.nodes",
  CYCLE_ISSUES: "cycle.issues",
  ISSUE_LABELS: "issue.labels",
  LABELS: "issueLabels",
  MERGES: "pullRequests",
  PROJECT_MEMBERS: "a project's members.nodes",
  PROJECTS: "projects",
  STATE_HISTORY: "issue.stateHistory",
  TEAM_CYCLES: "a team's cycles.nodes",
  TEAM_MEMBERS: "a team's members.nodes",
  TEAM_STATES: "a team's states.nodes",
  TEAMS: "teams",
  VIEWER_ALL: "viewer.all.nodes",
  VIEWER_CYCLE: "viewer.cycle.nodes",
  VIEWER_TEAMS: "viewer.teams.nodes",
});

const UPDATE_IDS_MAX = 50;
/** The kind of a custom view that lists issues. Other views list projects, initiatives or updates. */
const ISSUE_VIEW = "Issue";

/** The review decisions that the mod reads. The tracker has others. */
const ReviewDecision = Object.freeze({ APPROVED: "approved", PENDING: "pending" });
/** @typedef {typeof ReviewDecision[keyof typeof ReviewDecision]} ReviewDecision */

/** @param {IssueFilters} filters */
export async function issues(filters) {
  const { viewer } = await request(ISSUES, filters);
  listAt(viewer?.teams?.nodes, AnswerPath.VIEWER_TEAMS);
  listAt(viewer?.cycle?.nodes, AnswerPath.VIEWER_CYCLE);
  listAt(viewer?.all?.nodes, AnswerPath.VIEWER_ALL);
  return viewer;
}

/**
 * Returns a custom view's name and issues. Throws for a view that lists something else than issues.
 * @param {string} id
 * @param {object | null} filter
 * @return {Promise<OpenedView>}
 */
export async function customView(id, filter) {
  const { customView: view } = await request(CUSTOM_VIEW, { id, filter });
  listAt(view?.issues?.nodes, AnswerPath.CUSTOM_VIEW);
  if (view.modelName !== ISSUE_VIEW) {
    throw new Error(`${view.name} lists no issues: it is a view of another kind (${view.modelName})`);
  }
  return { id, name: view.name, issues: view.issues };
}

/** @param {string} id */
export async function customViewName(id) {
  const { customView: view } = await request(CUSTOM_VIEW_NAME, { id });
  return view.name;
}

/** @param {string[]} ids */
export async function teams(ids) {
  const { nodes } = await allNodes(TEAMS, { ids }, (data) => data.teams, AnswerPath.TEAMS);
  return nodes.map((team) => ({
    ...team,
    states: listAt(team.states?.nodes, AnswerPath.TEAM_STATES),
    members: listAt(team.members?.nodes, AnswerPath.TEAM_MEMBERS),
    cycles: listAt(team.cycles?.nodes, AnswerPath.TEAM_CYCLES),
  }));
}

/** @param {string[]} ids */
export async function projectMembers(ids) {
  const { nodes } = await allNodes(PROJECTS, { ids }, (data) => data.projects, AnswerPath.PROJECTS);
  return Object.fromEntries(nodes.map((project) => [project.id,
    listAt(project.members?.nodes, AnswerPath.PROJECT_MEMBERS)]));
}

/** @param {string} id */
export async function description(id) {
  const { issue } = await request(DESCRIPTION, { id });
  if (!issue) throw new Error(`${NAME} answered without issue`);
  return issue.description;
}

/** @param {string} id */
export async function descriptionAndComments(id) {
  const { first, nodes } = await allNodes(PAGE, { id }, (data) => data.issue?.comments, AnswerPath.COMMENTS);
  return {
    description: first.issue.description ?? "",
    comments: nodes.sort((earlier, later) => compareText(earlier.createdAt, later.createdAt)),
  };
}

/** @param {string} id */
export async function issueLabels(id) {
  return (await allNodes(ISSUE_LABELS, { id }, (data) => data.issue?.labels, AnswerPath.ISSUE_LABELS)).nodes;
}

/** @param {string} team */
export async function labels(team) {
  return (await allNodes(LABELS, { team }, (data) => data.issueLabels, AnswerPath.LABELS)).nodes;
}

/**
 * @param {string} issueId
 * @param {string} body
 * @param {string} [parentId]
 */
export async function comment(issueId, body, parentId) {
  const data = await request(COMMENT, { input: { issueId, body, parentId } });
  if (!data.commentCreate.success) throw new Error(`${NAME} refused the comment`);
}

/**
 * @type {Record<CommentChange, {
 *   query: string, field: CommentMutation, variables: (id: string, body: string) => Record<string, string>
 * }>}
 */
const COMMENT_CHANGES = Object.freeze({
  [CommentChange.EDIT]: { query: COMMENT_UPDATE, field: "commentUpdate", variables: (id, body) => ({ id, body }) },
  [CommentChange.DELETE]: { query: COMMENT_DELETE, field: "commentDelete", variables: (id) => ({ id }) },
  [CommentChange.RESOLVE]: { query: COMMENT_RESOLVE, field: "commentResolve", variables: (id) => ({ id }) },
  [CommentChange.UNRESOLVE]: { query: COMMENT_UNRESOLVE, field: "commentUnresolve", variables: (id) => ({ id }) },
});
/**
 * @param {CommentChange} change
 * @param {string} commentId
 * @param {string} [body] The new text of an edit.
 */
export async function changeComment(change, commentId, body = "") {
  const { query, field, variables } = COMMENT_CHANGES[change];
  const data = await request(query, variables(commentId, body));
  if (!data[field]?.success) throw new Error(`${NAME} refused the change`);
}

/** @param {string} id */
export async function stateHistory(id) {
  const { nodes } = await allNodes(HISTORY, { id }, (data) => data.issue?.stateHistory,
    AnswerPath.STATE_HISTORY);
  return nodes.sort((earlier, later) => compareText(earlier.startedAt, later.startedAt));
}

/** @param {string} id */
export async function planned(id) {
  return (await allNodes(PLANNED, { id }, (data) => data.cycle?.issues, AnswerPath.CYCLE_ISSUES)).nodes;
}

/**
 * Returns the reviewers who submitted a review. A reviewer that the tracker gives no name for is left out.
 * @param {ApiData["pullRequests"]["nodes"][number]["reviewerStates"]} reviewerStates
 * @return {MergeDetails["reviewers"]}
 */
function submittedReviewers(reviewerStates) {
  return reviewerStates.flatMap(({ lastSubmittedDecision, reviewer }) => {
    const name = reviewer?.displayName ?? reviewer?.name;
    if (!name || !lastSubmittedDecision || lastSubmittedDecision === ReviewDecision.PENDING) return [];
    return [{ name, approved: lastSubmittedDecision === ReviewDecision.APPROVED }];
  });
}

/**
 * Returns the changes and reviewers of the merge requests. A merge request that the tracker returns without its
 * changes is left out, so the others still show.
 * @param {number[]} numbers
 * @param {string[]} repos
 * @return {Promise<MergeDetails[]>}
 */
export async function mergeDetails(numbers, repos) {
  const found = (await allNodes(MERGES, { numbers, repos }, (data) => data.pullRequests, AnswerPath.MERGES))
    .nodes;
  return found.flatMap(({ url, diffStats, reviewerStates }) => (diffStats ? [{
    url,
    files: diffStats.fileCount,
    added: diffStats.additions,
    removed: diffStats.deletions,
    reviewers: submittedReviewers(reviewerStates),
  }] : []));
}

/**
 * Applies `input` to the issues, `UPDATE_IDS_MAX` issues per request. When a later request fails, the issues of the
 * earlier requests did change, so the error says how many changed. Otherwise the failure would read as if none had.
 * @param {string[]} ids
 * @param {IssueUpdate} input
 */
export async function update(ids, input) {
  for (let from = 0; from < ids.length; from += UPDATE_IDS_MAX) {
    try {
      const data = await request(UPDATE, { ids: ids.slice(from, from + UPDATE_IDS_MAX), input });
      if (!data.issueBatchUpdate.success) throw new Error(`${NAME} refused the update`);
    } catch (error) {
      if (!from) throw error;
      throw new Error(`${from} of ${ids.length} issues changed, then: ${errorMessage(error)}`, { cause: error });
    }
  }
}
