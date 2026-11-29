// Sample teams and issues, and a fake tracker that answers the mod's API requests with them
import { find, send } from "./host/elements.js";
import { host, reset } from "./host/herdr.js";
import { mount } from "./host/mount.js";

/**
 * @param {string} id
 * @param {string} name
 * @param {StateType} type
 * @param {number} position
 * @return {WorkflowState}
 */
function state(id, name, type, position) {
  return { id, name, type, position, color: `#${type}` };
}
/** @type {Member} */
const ADA = { id: "ada", name: "Ada Lovelace", displayName: "ada", initials: "AL", avatarBackgroundColor: null };
/** @type {Member} */
const ME = { id: "me", name: "Me Myself", displayName: "me", initials: "MM", avatarBackgroundColor: "#123456" };

/** Two-week cycles around the time the tests run: 12 is the current one, 11 the previous, 13 and 14 to come */
const WEEK = 7 * 86_400_000;
const NOW = Date.now();
function weeksFromNow(weeks) {
  return new Date(NOW + weeks * WEEK).toISOString();
}
function cycle(number, startWeek) {
  return { id: `cycle-${number}`, number, name: null,
    startsAt: weeksFromNow(startWeek), endsAt: weeksFromNow(startWeek + 2) };
}
const CYCLES = [cycle(11, -3), cycle(12, -1), cycle(13, 1), cycle(14, 3)];
/** In the shape an issue carries it */
export const CURRENT_CYCLE = {
  ...CYCLES[1], description: "Capacity: 20 pts\nMore below", progress: 0.7, scopeHistory: [8, 10],
};
export const NEXT_CYCLE = { ...CYCLES[2], description: null, progress: 0, scopeHistory: [] };

/**
 * Returns `value` as the type the code under test takes, though it holds only the fields that code reads, so the test
 * shows what matters to it
 * @template T
 * @param {unknown} value
 * @return {T}
 */
export function partial(value) {
  return /** @type {T} */ (value);
}

/** @typedef {Team & Pick<MyTeam, "key" | "name">} SampleTeam */

/**
 * A team that estimates in Fibonacci points and has cycles, and one that does neither
 * @type {SampleTeam}
 */
export const BACK = {
  id: "team-back", key: "BACK", name: "Backend",
  issueEstimationType: "fibonacci", issueEstimationAllowZero: false, issueEstimationExtended: false,
  defaultIssueEstimate: 1,
  states: [
    state("back-backlog", "Backlog", "backlog", 0), state("back-todo", "Todo", "unstarted", 1),
    state("back-doing", "In Progress", "started", 2), state("back-review", "In Review", "started", 3),
    state("back-done", "Done", "completed", 4),
  ],
  members: [ME, ADA],
  cycles: CYCLES,
};
/** @type {SampleTeam} */
export const WEB = {
  id: "team-web", key: "WEB", name: "Website",
  issueEstimationType: "notUsed", issueEstimationAllowZero: false, issueEstimationExtended: false,
  defaultIssueEstimate: 0,
  states: [state("web-todo", "Todo", "unstarted", 1), state("web-doing", "In Progress", "started", 2),
    state("web-done", "Done", "completed", 3)],
  members: [ME],
  cycles: [],
};

/**
 * Returns an issue of the team, in its state of that name, with `more` over the defaults
 * @param {string} identifier
 * @param {string} title
 * @param {SampleTeam} team
 * @param {string} stateName
 * @param {Partial<Issue>} [more]
 * @return {Issue}
 */
export function issue(identifier, title, team, stateName, more = {}) {
  const id = identifier.toLowerCase();
  return {
    id, identifier, title, url: `https://tracker.test/issue/${identifier}`, priority: 0, estimate: null,
    branchName: `me/${id}`, completedAt: null, canceledAt: null,
    state: team.states.find((status) => status.name === stateName), cycle: null,
    team: { id: team.id, key: team.key, name: team.name, color: "#b45f45", icon: null },
    assignee: null, project: null, labels: { nodes: [] }, attachments: { nodes: [] }, ...more,
  };
}

/**
 * Returns a merge request linked to an issue, as the tracker's attachment holds it. `repo` is "owner/name"
 * @param {SourceType} sourceType
 * @param {string} repo
 * @param {number} number
 * @param {MergeStatus} status
 * @param {Partial<Merge>} [more]
 * @return {Issue["attachments"]["nodes"][number]}
 */
export function mergeRequest(sourceType, repo, number, status, more = {}) {
  const [repoLogin, repoName] = repo.split("/");
  const url = sourceType === "gitlab" ? `https://gitlab.com/${repo}/-/merge_requests/${number}`
    : `https://github.com/${repo}/pull/${number}`;
  return { sourceType, metadata: { url, number, title: `Change ${number}`, status, repoLogin, repoName,
    createdAt: "2026-11-24T07:00:00.000Z", mergedAt: status === "merged" ? "2026-11-23T11:00:00.000Z" : null,
    closedAt: status === "closed" ? "2026-11-22T10:00:00.000Z" : null, userLogin: "benjamin.carlier", ...more } };
}

/**
 * Returns one pull request as the tracker's pull requests query returns it: 6 files, +41 -4, approved by koromyslo
 * @param {string} url
 * @param {Partial<ApiData["pullRequests"]["nodes"][number]>} [more]
 * @return {ApiData["pullRequests"]["nodes"][number]}
 */
export function pullRequestDetails(url, more = {}) {
  return { url, diffStats: { fileCount: 6, additions: 41, deletions: 4 },
    reviewerStates: [{ lastSubmittedDecision: "approved", reviewer: { displayName: "koromyslo" } }], ...more };
}

/** Returns three issues in the current cycle (one urgent and open, one urgent and done) and two outside it */
export function sampleIssues() {
  return [
    issue("BACK-1", "Fix login", BACK, "In Progress", { priority: 1, estimate: 3, cycle: CURRENT_CYCLE }),
    issue("BACK-2", "Add audit log", BACK, "Todo", { priority: 2, cycle: CURRENT_CYCLE }),
    issue("BACK-3", "Old bug", BACK, "Done",
      { priority: 1, estimate: 5, cycle: CURRENT_CYCLE, completedAt: "2026-11-20T09:00:00.000Z" }),
    issue("WEB-7", "Landing page", WEB, "Todo"),
    issue("BACK-10", "Tidy the backlog", BACK, "Backlog", { priority: 4, estimate: 2 }),
  ];
}

/** A request's kind, by a piece of its query. The first match wins; a query that matches none reads a description */
const REQUEST_KINDS = [
  ["botActor", "page"], ["issueLabels", "labels"], ["commentCreate", "comment"], ["commentUpdate", "comment-change"],
  ["commentDelete", "comment-delete"], ["commentUnresolve", "comment-unresolve"], ["commentResolve", "comment-resolve"],
  ["pullRequests", "merges"], ["issueBatchUpdate", "update"], ["cycle(id", "planned"], ["viewer", "issues"],
  ["teams(", "teams"], ["stateHistory", "history"], ["{ labels(", "issue-labels"], ["projects(", "projects"],
];

/**
 * Returns a fake tracker: `fetch` and `exec` for the fake app, the `issues` it holds (an update changes them), and what
 * it was `asked`, as { kind, variables, url, authorization }. Set `key` to "" for a computer with no API key, `error`
 * to make every request fail with that message, `more` for an API that has more issues than its page. For the pull
 * requests it describes, set `details` on the returned server. `projectMembers` lists each project's members by its id
 * @param {TrackerOptions} [options]
 * @return {FakeServer}
 */
export function tracker({ issues = sampleIssues(), teams = [BACK, WEB], myTeams = [BACK, WEB], key = "test-key",
  error = null, more = false, projectMembers = {} } = {}) {
  /** @type {FakeServer} */
  const server = { issues, asked: [], key, error, more, history: [], details: [],
    comments: [], labels: [], projectMembers };
  const page = (nodes) => ({ nodes, pageInfo: { hasNextPage: server.more } });
  const answers = {
    issues: () => ({
      viewer: {
        id: ME.id,
        teams: { nodes: myTeams.map(({ id, key, name }) => ({ id, key, name, color: "#b45f45" })) },
        cycle: page(server.issues.filter((issue) => issue.cycle)),
        all: page(server.issues),
      },
    }),
    teams: ({ ids }) => ({
      teams: { nodes: teams.filter((team) => ids.includes(team.id))
        .map((team) => ({ ...team, states: { nodes: team.states }, members: { nodes: team.members },
          cycles: { nodes: team.cycles } })) },
    }),
    description: () => ({ issue: { description: "Steps to reproduce" } }),
    page: () => ({
      issue: { description: "Steps to reproduce", comments: { nodes: server.comments } },
    }),
    labels: ({ after }) => {
      const from = after ? Number(after) : 0;
      const size = server.labelsPerPage ?? server.labels.length;
      const end = from + size;
      return { issueLabels: { nodes: server.labels.slice(from, end),
        pageInfo: { hasNextPage: end < server.labels.length, endCursor: String(end) } } };
    },
    comment: () => ({ commentCreate: { success: true } }),
    "comment-change": () => ({ commentUpdate: { success: true } }),
    "comment-delete": () => ({ commentDelete: { success: !server.refuse } }),
    "comment-resolve": () => ({ commentResolve: { success: true } }),
    "comment-unresolve": () => ({ commentUnresolve: { success: true } }),
    history: () => ({ issue: { stateHistory: { nodes: server.history } } }),
    "issue-labels": ({ id }) => ({ issue: { labels: { nodes: server.allLabels?.[id] ?? [] } } }),
    projects: ({ ids }) => ({
      projects: { nodes: ids.map((id) => ({ id, members: { nodes: server.projectMembers[id] ?? [] } })) },
    }),
    merges: () => ({ pullRequests: { nodes: server.details } }),
    planned: ({ id }) => ({ cycle: { issues: { nodes: server.issues.filter((issue) => issue.cycle?.id === id)
      .map(({ estimate, team }) => ({ estimate, team })) } } }),
    update: ({ ids, input }) => {
      for (const found of server.issues.filter((issue) => ids.includes(issue.id))) {
        const { stateId, ...fields } = input;
        Object.assign(found, fields);
        if (stateId) found.state = teams.flatMap((team) => team.states).find((status) => status.id === stateId);
      }
      return { issueBatchUpdate: { success: true } };
    },
  };
  const kindOf = (query) => REQUEST_KINDS.find(([piece]) => query.includes(piece))?.[1] ?? "description";
  // The key as each system's shell answers it: cmd echoes the variable's name back when it is not set
  server.exec = (command) => {
    if (command === "sh") return { stdout: server.key };
    if (command === "cmd") return { stdout: `${server.key || "%LINEAR_API_KEY%"}\r\n` };
    return {};
  };
  server.fetch = async (url, options) => {
    const { query, variables } = JSON.parse(options.body);
    const kind = kindOf(query);
    server.asked.push({ kind, variables, url, authorization: options.headers.Authorization });
    const body = server.error ? { errors: [{ message: server.error }] } : { data: answers[kind](variables) };
    return { ok: !server.error, status: server.error ? 400 : 200, json: async () => body };
  };
  server.kinds = () => server.asked.map((request) => request.kind);
  return server;
}

/** The panel's bounds in the window, and a pointer event at a place in it */
export const FRAME = { x: 900, y: 40, width: 400, height: 700 };
export function at(x, y, modifiers = {}) {
  return { position: { x, y }, local_position: { x: x - FRAME.x, y: y - FRAME.y }, bounds: FRAME, modifiers };
}

/**
 * Clicks an issue's row: pressed and released in place, with the keys `held` down at its release. Waits until what that
 * asked is done, unless `wait` is false
 */
export async function clickRow(panel, id = "back-1", { wait = true, held = {} } = {}) {
  const root = panel.draw();
  const row = find(root, `issue-${id}`);
  send(root, row, "on_mouse_down:left", at(950, 200), panel.context);
  send(root, row, "on_mouse_up:left", at(950, 200, held), panel.context);
  if (wait) await panel.context.idle();
}

/** Gives a turn to the promises that no task tracks: an `open` that falls back to the browser, for one */
export function settled() {
  return new Promise((resolve) => setImmediate(resolve));
}

/**
 * Starts the panel in a fresh fake app, with a fake tracker behind it. With `load` (the default) the panel has drawn
 * once and its first load has ended. `git(args, options)` answers the git commands, `settings` are the person's (the
 * props of the panel's block in their layout), `app` overrides the fake app, and the rest goes to tracker()
 * @param {StartOptions} [options]
 * @return {Promise<Mounted & { server: FakeServer }>}
 */
export async function startPanel({ load = true, app = {}, git, settings, stored, ...given } = {}) {
  const server = tracker(given);
  const exec = (command, args, options) => (command === "git" && git ? git(args, options) : server.exec(command));
  reset({ exec, fetch: server.fetch, ...app });
  // What an earlier run kept in the panel's storage
  Object.assign(host.stored, stored);
  const panel = mount(settings);
  if (load) {
    panel.draw();
    await panel.context.idle();
  }
  return { ...panel, server };
}
