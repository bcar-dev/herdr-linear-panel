// The tracker's GraphQL API: the queries this mod makes, and nothing about how their answers are shown
import { URL } from "url";
import { CommentChange } from "./enums.js";
import { cleanAnswer } from "./lib/sanitize.js";
import { compareText, errorMessage, fingerprint } from "./lib/text.js";
import { API, NAME, apiKey } from "./tracker.js";

const ANSWER_TIMEOUT_MS = 30_000;
const ATTACHMENTS_PER_ISSUE = 20;
const COMMENTS_PER_PAGE = 100;
const CYCLES_PER_TEAM = 20;
const HISTORY_PER_PAGE = 100;
export const ISSUES_PER_VIEW = 100;
const LABELS_PER_ISSUE = 10;
const LABELS_PER_PAGE = 250;
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const MEMBERS_PER_GROUP = 100;
const MERGES_PER_PAGE = 50;
const PLANNED_PER_PAGE = 250;
const PROJECTS_PER_PAGE = 50;
const RATE_LIMITED = "RATELIMITED";
const STATES_PER_TEAM = 50;
const TEAMS_PER_PAGE = 10;
const TEAMS_PER_VIEWER = 50;
const UNAUTHORIZED = 401;
const UPDATE_IDS_MAX = 50;

/** The review decisions the mod reads; the tracker has others */
const ReviewDecision = Object.freeze({ APPROVED: "approved", PENDING: "pending" });
/** @typedef {typeof ReviewDecision[keyof typeof ReviewDecision]} ReviewDecision */

const ISSUE = `fragment I on Issue {
  id identifier title url priority estimate branchName completedAt canceledAt
  state { id name type color position }
  cycle { id number name description startsAt endsAt progress scopeHistory }
  team { id key name color icon }
  assignee { id name displayName initials avatarBackgroundColor }
  project { id name }
  labels(first: ${LABELS_PER_ISSUE}) { nodes { id name color parent { id } } pageInfo { hasNextPage } }
  attachments(first: ${ATTACHMENTS_PER_ISSUE}, filter: { sourceType: { in: ["github", "gitlab"] } }) {
    nodes { sourceType metadata }
  }
}`;

const ISSUES = `query($cycle: IssueFilter, $all: IssueFilter) {
  viewer {
    id initials avatarBackgroundColor
    teams(first: ${TEAMS_PER_VIEWER}) { nodes { id key name color icon } }
    cycle: assignedIssues(first: ${ISSUES_PER_VIEW}, orderBy: updatedAt, filter: $cycle) {
      nodes { ...I } pageInfo { hasNextPage }
    }
    all: assignedIssues(first: ${ISSUES_PER_VIEW}, orderBy: updatedAt, filter: $all) {
      nodes { ...I } pageInfo { hasNextPage }
    }
  }
}
${ISSUE}`;

/**
 * Explicit page sizes: the API scores a query's complexity by them (for its rate limit), and the defaults (50 x 50)
 * exceed the limit of one query
 */
const TEAMS = `query($ids: [ID!], $after: String) {
  teams(first: ${TEAMS_PER_PAGE}, after: $after, filter: { id: { in: $ids } }) {
    nodes {
      id issueEstimationType issueEstimationAllowZero issueEstimationExtended defaultIssueEstimate
      states(first: ${STATES_PER_TEAM}) { nodes { id name type color position } }
      members(first: ${MEMBERS_PER_GROUP}) { nodes { id name displayName initials avatarBackgroundColor } }
      cycles(first: ${CYCLES_PER_TEAM}, filter: { or: [{ isPast: { eq: false } }, { isPrevious: { eq: true } }] }) {
        nodes { id number name startsAt endsAt }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;

const COMMENT = "mutation($input: CommentCreateInput!) { commentCreate(input: $input) { success } }";
const COMMENT_DELETE = "mutation($id: String!) { commentDelete(id: $id) { success } }";
const COMMENT_RESOLVE = "mutation($id: String!) { commentResolve(id: $id) { success } }";
const COMMENT_UNRESOLVE = "mutation($id: String!) { commentUnresolve(id: $id) { success } }";
const COMMENT_UPDATE = "mutation($id: String!, $body: String!) { commentUpdate(id: $id, input: { body: $body }) "
  + "{ success } }";
const DESCRIPTION = "query($id: String!) { issue(id: $id) { description } }";
const HISTORY = "query($id: String!, $after: String) { issue(id: $id) { "
  + `stateHistory(first: ${HISTORY_PER_PAGE}, after: $after) { `
  + "nodes { startedAt endedAt state { id name type color position } } pageInfo { hasNextPage endCursor } } } }";
/** All the labels of one issue, for the rare issue that has more than the issues query reads */
const ISSUE_LABELS = `query($id: String!, $after: String) { issue(id: $id) { labels(first: ${LABELS_PER_PAGE}, `
  + "after: $after) { nodes { id name color parent { id } } pageInfo { hasNextPage endCursor } } } }";
const LABELS = `query($team: ID!, $after: String) { issueLabels(first: ${LABELS_PER_PAGE}, after: $after, `
  + "filter: { or: [{ team: { id: { eq: $team } } }, { team: { null: true } }] }) { "
  + "nodes { id name color isGroup parent { id } team { id } } pageInfo { hasNextPage endCursor } } }";
/**
 * The changes and reviewers of the merge requests with these numbers. The tracker's schema hides these records, though
 * its own app reads them, so they may change without notice: a merge request's card then shows without them
 * (Store.loadMergeDetails). An `or` of repository and number pairs answers unrelated merge requests, so the query
 * filters on the numbers and the repository names together, though each alone matches many others
 */
const MERGES = `query($numbers: [Float!], $repos: [String!], $after: String) { pullRequests(first: ${MERGES_PER_PAGE}, `
  + "after: $after, filter: { number: { in: $numbers }, repository: { name: { in: $repos } } }) { nodes { "
  + "url diffStats { fileCount additions deletions } reviewerStates { lastSubmittedDecision reviewer { "
  + "... on User { displayName } ... on ExternalUser { displayName } ... on GithubTeam { name } } } } "
  + "pageInfo { hasNextPage endCursor } } }";
const PAGE = `query($id: String!, $after: String) { issue(id: $id) { description comments(first: ${COMMENTS_PER_PAGE}, `
  + "after: $after) { nodes { id body createdAt url resolvedAt parent { id } "
  + "user { id name displayName initials avatarBackgroundColor } botActor { name } } "
  + "pageInfo { hasNextPage endCursor } } } }";
const PLANNED = `query($id: String!, $after: String) { cycle(id: $id) { `
  + `issues(first: ${PLANNED_PER_PAGE}, after: $after, `
  + 'filter: { state: { type: { nin: ["triage", "canceled", "duplicate"] } } }) { nodes { estimate team { id } } '
  + "pageInfo { hasNextPage endCursor } } } }";
const PROJECTS = `query($ids: [ID!], $after: String) { projects(first: ${PROJECTS_PER_PAGE}, after: $after, `
  + "filter: { id: { in: $ids } }) { nodes { id "
  + `members(first: ${MEMBERS_PER_GROUP}) { nodes { id name displayName initials avatarBackgroundColor } } } `
  + "pageInfo { hasNextPage endCursor } } }";
/**
 * Changes whenever a query whose answer the store keeps between runs changes (parts/store.js), so an answer saved in
 * an older shape is never read back
 */
export const CACHE_SHAPE = fingerprint(TEAMS + PROJECTS + LABELS);

const UPDATE = "mutation($ids: [UUID!]!, $input: IssueUpdateInput!) "
  + "{ issueBatchUpdate(ids: $ids, input: $input) { success } }";

let endpoint = API;
let cachedKey = "";
/** @type {((ms: number) => Promise<void>) | null} */
let wait = null;

/**
 * Points the requests at `address`, forgets the key, and borrows the panel's timer. A new panel starts from its own
 * address and asks for the key again. Herdr's fetch never gives up and the mod has no timer of its own, so the panel
 * lends its timer, `pause`. Without it, a request waits as long as its answer takes
 * @param {string | undefined} address
 * @param {(ms: number) => Promise<void>} [pause]
 */
export function configure(address, pause) {
  endpoint = address ?? API;
  cachedKey = "";
  wait = pause ?? null;
}

/**
 * Returns `address`, or throws when the key may not go there. The key goes in a header of every request, so it only
 * goes where it is safe: over https, or to a program on this computer
 * @param {string} address
 */
export function checkedEndpoint(address) {
  /** @type {InstanceType<typeof URL> | null} */
  let url = null;
  try {
    url = new URL(address);
  } catch {
    // Reported below with the rest
  }
  const isLoopback = url?.protocol === "http:" && LOOPBACK_HOSTS.includes(url.hostname);
  if (url?.protocol === "https:" || isLoopback) return address;
  throw new Error(`The api setting must be an https address, or an http one on this computer: ${address}`);
}

export class NoKey extends Error {
  constructor() { super("No API key"); }
}

export class RateLimited extends Error {}

/**
 * Returns the list, or throws when the tracker's answer has none where the panel reads one: a change in its API then
 * names the missing field, instead of failing later where the list is drawn
 * @template T
 * @param {T[] | null | undefined} list
 * @param {string} path where the list sits in the answer
 * @return {T[]}
 */
function listAt(list, path) {
  if (!Array.isArray(list)) throw new Error(`${NAME} answered without ${path}`);
  return list;
}

/**
 * Follows a connection's cursor to its last page; `first` is the answer to the first request
 * @template Node
 * @param {string} query
 * @param {Record<string, unknown>} variables
 * @param {(data: ApiData) => Connection<Node> | undefined} connectionIn
 * @param {string} path where the connection sits in the answer, for the error when it is missing
 */
async function allNodes(query, variables, connectionIn, path) {
  /** @type {Node[]} */
  const nodes = [];
  /** @type {ApiData | null} */
  let first = null;
  /** @type {string | null} */
  let after = null;
  do {
    const data = await request(query, after ? { ...variables, after } : variables);
    first ??= data;
    const connection = connectionIn(data);
    nodes.push(...listAt(connection?.nodes, `${path}.nodes`));
    after = connection?.pageInfo?.hasNextPage ? connection.pageInfo.endCursor : null;
  } while (after);
  return { first: /** @type {ApiData} */ (first), nodes };
}

/**
 * @param {(ms: number) => Promise<void>} pause
 * @return {Promise<never>}
 */
async function failAfterTimeout(pause) {
  await pause(ANSWER_TIMEOUT_MS);
  throw new Error(`${NAME} did not answer in time`);
}

/**
 * @param {string} query
 * @param {Record<string, unknown>} variables
 * @return {Promise<ApiData>}
 */
async function request(query, variables) {
  const address = checkedEndpoint(endpoint);
  cachedKey ||= await apiKey();
  if (!cachedKey) throw new NoKey();
  const sent = fetch(address, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: cachedKey },
    body: JSON.stringify({ query, variables }),
  });
  // The host cannot cancel a request, so after the timeout the mod stops waiting and ignores the answer if one comes
  const response = await (wait ? Promise.race([sent, failAfterTimeout(wait)]) : sent);
  if (response.status === UNAUTHORIZED) cachedKey = "";
  /**
   * A gateway in front of the API can answer an error page: say which HTTP status, not that the page failed to parse
   * @type {ApiAnswer | null}
   */
  let body = null;
  try {
    body = /** @type {ApiAnswer} */ (await response.json());
  } catch {
    // Not JSON: the status below is all there is to say
  }
  const [refusal] = body?.errors ?? [];
  if (refusal?.extensions?.code === RATE_LIMITED) throw new RateLimited(refusal.message);
  if (refusal) throw new Error(refusal.message);
  if (!body?.data) throw new Error(`${NAME} answered ${response.status} with no data`);
  return cleanAnswer(body.data);
}

/** @param {IssueFilters} filters */
export async function issues(filters) {
  const { viewer } = await request(ISSUES, filters);
  listAt(viewer?.teams?.nodes, "viewer.teams.nodes");
  listAt(viewer?.cycle?.nodes, "viewer.cycle.nodes");
  listAt(viewer?.all?.nodes, "viewer.all.nodes");
  return viewer;
}

/** @param {string[]} ids */
export async function teams(ids) {
  const { nodes } = await allNodes(TEAMS, { ids }, (data) => data.teams, "teams");
  return nodes.map((team) => ({
    ...team,
    states: listAt(team.states?.nodes, "a team's states.nodes"),
    members: listAt(team.members?.nodes, "a team's members.nodes"),
    cycles: listAt(team.cycles?.nodes, "a team's cycles.nodes"),
  }));
}

/** @param {string[]} ids */
export async function projectMembers(ids) {
  const { nodes } = await allNodes(PROJECTS, { ids }, (data) => data.projects, "projects");
  return Object.fromEntries(nodes.map((project) => [project.id,
    listAt(project.members?.nodes, "a project's members.nodes")]));
}

/** @param {string} id */
export async function description(id) {
  const { issue } = await request(DESCRIPTION, { id });
  if (!issue) throw new Error(`${NAME} answered without issue`);
  return issue.description;
}

/** @param {string} id */
export async function descriptionAndComments(id) {
  const { first, nodes } = await allNodes(PAGE, { id }, (data) => data.issue?.comments, "issue.comments");
  return {
    description: first.issue.description ?? "",
    comments: nodes.sort((earlier, later) => compareText(earlier.createdAt, later.createdAt)),
  };
}

/** @param {string} id */
export async function issueLabels(id) {
  return (await allNodes(ISSUE_LABELS, { id }, (data) => data.issue?.labels, "issue.labels")).nodes;
}

/** @param {string} team */
export async function labels(team) {
  return (await allNodes(LABELS, { team }, (data) => data.issueLabels, "issueLabels")).nodes;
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
const COMMENT_CHANGES = {
  [CommentChange.EDIT]: { query: COMMENT_UPDATE, field: "commentUpdate", variables: (id, body) => ({ id, body }) },
  [CommentChange.DELETE]: { query: COMMENT_DELETE, field: "commentDelete", variables: (id) => ({ id }) },
  [CommentChange.RESOLVE]: { query: COMMENT_RESOLVE, field: "commentResolve", variables: (id) => ({ id }) },
  [CommentChange.UNRESOLVE]: { query: COMMENT_UNRESOLVE, field: "commentUnresolve", variables: (id) => ({ id }) },
};
/**
 * @param {CommentChange} change
 * @param {string} commentId
 * @param {string} [body] an edit's new text
 */
export async function changeComment(change, commentId, body = "") {
  const { query, field, variables } = COMMENT_CHANGES[change];
  const data = await request(query, variables(commentId, body));
  if (!data[field]?.success) throw new Error(`${NAME} refused the change`);
}

/** @param {string} id */
export async function stateHistory(id) {
  const { nodes } = await allNodes(HISTORY, { id }, (data) => data.issue?.stateHistory, "issue.stateHistory");
  return nodes.sort((earlier, later) => compareText(earlier.startedAt, later.startedAt));
}

/** @param {string} id */
export async function planned(id) {
  return (await allNodes(PLANNED, { id }, (data) => data.cycle?.issues, "cycle.issues")).nodes;
}

/**
 * Returns the reviewers who submitted a review, leaving out any the tracker cannot name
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
 * Leaves out a merge request the tracker gives without its changes, so the others still show
 * @param {number[]} numbers
 * @param {string[]} repos
 * @return {Promise<MergeDetails[]>}
 */
export async function mergeDetails(numbers, repos) {
  const found = (await allNodes(MERGES, { numbers, repos }, (data) => data.pullRequests, "pullRequests")).nodes;
  return found.flatMap(({ url, diffStats, reviewerStates }) => (diffStats ? [{
    url,
    files: diffStats.fileCount,
    added: diffStats.additions,
    removed: diffStats.deletions,
    reviewers: submittedReviewers(reviewerStates),
  }] : []));
}

/**
 * @param {string[]} ids
 * @param {IssueUpdate} input
 */
export async function update(ids, input) {
  for (let from = 0; from < ids.length; from += UPDATE_IDS_MAX) {
    try {
      const data = await request(UPDATE, { ids: ids.slice(from, from + UPDATE_IDS_MAX), input });
      if (!data.issueBatchUpdate.success) throw new Error(`${NAME} refused the update`);
    } catch (error) {
      // The issues of the earlier requests did change: say so, or the failure reads as if none had
      if (!from) throw error;
      throw new Error(`${from} of ${ids.length} issues changed, then: ${errorMessage(error)}`, { cause: error });
    }
  }
}
