import { fingerprint } from "./lib/text.js";

const ATTACHMENTS_PER_ISSUE = 20;
const COMMENTS_PER_PAGE = 100;
const CYCLES_PER_TEAM = 20;
const HISTORY_PER_PAGE = 100;
export const ISSUES_PER_VIEW = 100;
const LABELS_PER_ISSUE = 10;
const LABELS_PER_PAGE = 250;

const MEMBERS_PER_GROUP = 100;
const MERGES_PER_PAGE = 50;
const PLANNED_PER_PAGE = 250;
const PROJECTS_PER_PAGE = 50;

const STATES_PER_TEAM = 50;
const TEAMS_PER_PAGE = 10;
const TEAMS_PER_VIEWER = 50;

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

export const ISSUES = `query($cycle: IssueFilter, $all: IssueFilter) {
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
 * The issues of one custom view. Each view has a query of its own, because the tracker refuses a query above 10,000
 * points and the two views of ISSUES use most of them.
 */
export const CUSTOM_VIEW = `query($id: String!, $filter: IssueFilter) {
  customView(id: $id) {
    name modelName
    issues(first: ${ISSUES_PER_VIEW}, orderBy: updatedAt, filter: $filter) {
      nodes { ...I } pageInfo { hasNextPage }
    }
  }
}
${ISSUE}`;
export const CUSTOM_VIEW_NAME = "query($id: String!) { customView(id: $id) { name } }";

/**
 * The query sets every page size, because the API scores a query's complexity by its page sizes for the rate limit.
 * The default sizes, 50 nested in 50, exceed the limit for one query.
 */
export const TEAMS = `query($ids: [ID!], $after: String) {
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

export const COMMENT = "mutation($input: CommentCreateInput!) { commentCreate(input: $input) { success } }";
export const COMMENT_DELETE = "mutation($id: String!) { commentDelete(id: $id) { success } }";
export const COMMENT_RESOLVE = "mutation($id: String!) { commentResolve(id: $id) { success } }";
export const COMMENT_UNRESOLVE = "mutation($id: String!) { commentUnresolve(id: $id) { success } }";
export const COMMENT_UPDATE = "mutation($id: String!, $body: String!) { commentUpdate(id: $id, input: { body: $body }) "
  + "{ success } }";
export const DESCRIPTION = "query($id: String!) { issue(id: $id) { description } }";
export const HISTORY = "query($id: String!, $after: String) { issue(id: $id) { "
  + `stateHistory(first: ${HISTORY_PER_PAGE}, after: $after) { `
  + "nodes { startedAt endedAt state { id name type color position } } pageInfo { hasNextPage endCursor } } } }";
/** All the labels of one issue, for the rare issue that has more labels than the issues query fetches. */
export const ISSUE_LABELS = `query($id: String!, $after: String) { issue(id: $id) { labels(first: ${LABELS_PER_PAGE}, `
  + "after: $after) { nodes { id name color parent { id } } pageInfo { hasNextPage endCursor } } } }";
export const LABELS = `query($team: ID!, $after: String) { issueLabels(first: ${LABELS_PER_PAGE}, after: $after, `
  + "filter: { or: [{ team: { id: { eq: $team } } }, { team: { null: true } }] }) { "
  + "nodes { id name color isGroup parent { id } team { id } } pageInfo { hasNextPage endCursor } } }";
/**
 * The changes and reviewers of the merge requests with these numbers. The tracker's schema hides these records, though
 * its own app reads them, so they may change without notice. A merge request's card then shows without them, as
 * `Store.loadMergeDetails` handles it. An `or` of repository and number pairs returns unrelated merge requests, so the
 * query filters on the numbers and the repository names together, though each alone matches many others.
 */
export const MERGES = "query($numbers: [Float!], $repos: [String!], $after: String) "
  + `{ pullRequests(first: ${MERGES_PER_PAGE}, `
  + "after: $after, filter: { number: { in: $numbers }, repository: { name: { in: $repos } } }) { nodes { "
  + "url diffStats { fileCount additions deletions } reviewerStates { lastSubmittedDecision reviewer { "
  + "... on User { displayName } ... on ExternalUser { displayName } ... on GithubTeam { name } } } } "
  + "pageInfo { hasNextPage endCursor } } }";
export const PAGE = "query($id: String!, $after: String) "
  + `{ issue(id: $id) { description comments(first: ${COMMENTS_PER_PAGE}, `
  + "after: $after) { nodes { id body createdAt url resolvedAt parent { id } "
  + "user { id name displayName initials avatarBackgroundColor } botActor { name } } "
  + "pageInfo { hasNextPage endCursor } } } }";
export const PLANNED = `query($id: String!, $after: String) { cycle(id: $id) { `
  + `issues(first: ${PLANNED_PER_PAGE}, after: $after, `
  + 'filter: { state: { type: { nin: ["triage", "canceled", "duplicate"] } } }) { nodes { estimate team { id } } '
  + "pageInfo { hasNextPage endCursor } } } }";
export const PROJECTS = `query($ids: [ID!], $after: String) { projects(first: ${PROJECTS_PER_PAGE}, after: $after, `
  + "filter: { id: { in: $ids } }) { nodes { id "
  + `members(first: ${MEMBERS_PER_GROUP}) { nodes { id name displayName initials avatarBackgroundColor } } } `
  + "pageInfo { hasNextPage endCursor } } }";
/**
 * Changes whenever a query changes whose answer parts/store.js keeps between runs, so the store never reads back an
 * answer saved in an older shape.
 */
export const CACHE_SHAPE = fingerprint(TEAMS + PROJECTS + LABELS);

export const UPDATE = "mutation($ids: [UUID!]!, $input: IssueUpdateInput!) "
  + "{ issueBatchUpdate(ids: $ids, input: $input) { success } }";
