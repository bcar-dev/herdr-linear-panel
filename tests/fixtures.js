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
export const ADA = { id: "ada", name: "Ada Lopez", displayName: "ada", initials: "AL", avatarBackgroundColor: null };
/** @type {Member} */
const ME = { id: "me", name: "Me Myself", displayName: "me", initials: "MM", avatarBackgroundColor: "#123456" };

const WEEK = 7 * 86_400_000;
const NOW = Date.now();
function weeksFromNow(weeks) {
  return new Date(NOW + weeks * WEEK).toISOString();
}
function cycle(number, startWeek) {
  return { id: `cycle-${number}`, number, name: null,
    startsAt: weeksFromNow(startWeek), endsAt: weeksFromNow(startWeek + 2) };
}
/**
 * Two-week cycles around the time the tests run. Cycle 12 is the current one, 11 is the previous one, and 13 and 14 are
 * still to come.
 */
const CYCLES = [cycle(11, -3), cycle(12, -1), cycle(13, 1), cycle(14, 3)];
/** The current cycle, in the shape an issue carries it. */
export const CURRENT_CYCLE = {
  ...CYCLES[1], description: "Capacity: 20 pts\nMore below", progress: 0.7, scopeHistory: [8, 10],
};
export const NEXT_CYCLE = { ...CYCLES[2], description: null, progress: 0, scopeHistory: [] };

/**
 * Returns `value` as the type that the code under test takes. The value holds only the fields that the code reads, so
 * the test shows what matters to it.
 * @template T
 * @param {unknown} value
 * @return {T}
 */
export function partial(value) {
  return /** @type {T} */ (value);
}

/** @typedef {Team & Pick<MyTeam, "key" | "name">} SampleTeam */

/**
 * A team that estimates in Fibonacci points and has cycles.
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
/**
 * A team that neither estimates nor has cycles.
 * @type {SampleTeam}
 */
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
 * Returns an issue of the team, in the team's state named `stateName`. The fields in `more` replace the defaults.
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
 * Returns a merge request linked to an issue, as the tracker's attachment holds it. `repo` has the form "owner/name".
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
    closedAt: status === "closed" ? "2026-11-22T10:00:00.000Z" : null, userLogin: "bea.lopez", ...more } };
}

/**
 * Returns one pull request as the tracker's pull requests query returns it. It changes 6 files, with 41 lines added
 * and 4 removed, and one reviewer approved it.
 * @param {string} url
 * @param {Partial<ApiData["pullRequests"]["nodes"][number]>} [more]
 * @return {ApiData["pullRequests"]["nodes"][number]}
 */
export function pullRequestDetails(url, more = {}) {
  return { url, diffStats: { fileCount: 6, additions: 41, deletions: 4 },
    reviewerStates: [{ lastSubmittedDecision: "approved", reviewer: { displayName: "kofi.mensah" } }], ...more };
}

/**
 * Returns three issues in the current cycle and two outside it. Of the three, one is urgent and open, and one is urgent
 * and done.
 */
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

/**
 * Pairs a piece of a query with the kind of request it marks. The first match wins. A query that matches none reads a
 * description.
 */
const REQUEST_KINDS = [
  ["customView(id: $id) { name }", "custom-view-name"], ["customView(", "custom-view"],
  ["botActor", "page"], ["issueLabels", "labels"], ["commentCreate", "comment"], ["commentUpdate", "comment-change"],
  ["commentDelete", "comment-delete"], ["commentUnresolve", "comment-unresolve"], ["commentResolve", "comment-resolve"],
  ["pullRequests", "merges"], ["issueBatchUpdate", "update"], ["cycle(id", "planned"], ["viewer", "issues"],
  ["teams(", "teams"], ["stateHistory", "history"], ["{ labels(", "issue-labels"], ["projects(", "projects"],
];

/**
 * Returns a fake tracker that answers the mod's API requests with the sample teams and issues. It has `fetch` and
 * `exec` for the fake app, the `issues` it holds, and the requests it was `asked`. An update request changes the
 * issues. Each request in `asked` has the fields `kind`, `variables`, `url` and `authorization`. Set `key` to "" for a
 * computer with no API key. Set `error` to make every request fail with that message. Set `more` for an API that has
 * more issues than one page holds. To describe pull requests, set `details` on the returned server. `projectMembers`
 * lists each project's members by the project's id. `customViews` holds the custom views by id. A request for another
 * id fails as the tracker does, and one for a `limited` view hits the rate limit.
 * @param {TrackerOptions} [options]
 * @return {FakeServer}
 */
export function tracker({ issues = sampleIssues(), teams = [BACK, WEB], myTeams = [BACK, WEB], key = "test-key",
  error = null, more = false, projectMembers = {}, labels = [], customViews = {} } = {}) {
  /** @type {FakeServer} */
  const server = { issues, asked: [], key, error, more, history: [], details: [],
    comments: [], labels, projectMembers, customViews };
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
    "custom-view": ({ id }) => {
      const { name, modelName = "Issue", issues: listed } = server.customViews[id];
      return { customView: { name, modelName, issues: page(listed) } };
    },
    "custom-view-name": ({ id }) => ({ customView: { name: server.customViews[id].name } }),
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
  const refusalOf = (kind, { id }) => {
    if (server.error) return { message: server.error };
    if (!kind.startsWith("custom-view")) return null;
    if (!server.customViews[id]) return { message: "Entity not found: CustomView" };
    return server.customViews[id].limited ? { message: "Rate limit exceeded.", extensions: { code: "RATELIMITED" } }
      : null;
  };
  /**
   * Returns the API key as each system's shell prints it. When the variable is not set, `cmd` prints the variable's
   * name back.
   */
  server.exec = (command) => {
    if (command === "sh") return { stdout: server.key };
    if (command === "cmd") return { stdout: `${server.key || "%LINEAR_API_KEY%"}\r\n` };
    return {};
  };
  server.fetch = async (url, options) => {
    const { query, variables } = JSON.parse(options.body);
    const kind = kindOf(query);
    server.asked.push({ kind, variables, url, authorization: options.headers.Authorization });
    const refusal = refusalOf(kind, variables);
    const body = refusal ? { errors: [refusal] } : { data: answers[kind](variables) };
    return { ok: !refusal, status: refusal ? 400 : 200, json: async () => body };
  };
  server.kinds = () => server.asked.map((request) => request.kind);
  return server;
}

/** The panel's bounds in the window. */
export const FRAME = { x: 900, y: 40, width: 400, height: 700 };
/** Returns a pointer event at a place in the panel. */
export function at(x, y, modifiers = {}) {
  return { position: { x, y }, local_position: { x: x - FRAME.x, y: y - FRAME.y }, bounds: FRAME, modifiers };
}

/**
 * Clicks an issue's row. The press and the release happen at the same place, and the keys in `held` are down at the
 * release. Unless `wait` is false, it then waits until the work that the click started is done.
 */
export async function clickRow(panel, id = "back-1", { wait = true, held = {} } = {}) {
  const root = panel.draw();
  const row = find(root, `issue-${id}`);
  send(root, row, "on_mouse_down:left", at(950, 200), panel.context);
  send(root, row, "on_mouse_up:left", at(950, 200, held), panel.context);
  if (wait) await panel.context.idle();
}

/** Gives a turn to the promises that no task tracks, for example an `open` that falls back to the browser. */
export function settled() {
  return new Promise((resolve) => setImmediate(resolve));
}

/**
 * Starts the panel in a fresh fake app, with a fake tracker behind it. When `load` is true, which is the default, the
 * panel has drawn once and its first load has ended. `git(args, options)` answers the git commands. `settings` are the
 * person's settings, the props of the panel's block in their layout. `app` overrides fields of the fake app. `stored`
 * is what an earlier run kept in the panel's storage. The other options go to `tracker()`.
 * @param {StartOptions} [options]
 * @return {Promise<Mounted & { server: FakeServer }>}
 */
export async function startPanel({ load = true, app = {}, git, settings, stored, ...given } = {}) {
  const server = tracker(given);
  const exec = (command, args, options) => (command === "git" && git ? git(args, options) : server.exec(command));
  reset({ exec, fetch: server.fetch, ...app });
  Object.assign(host.stored, stored);
  const panel = mount(settings);
  if (load) {
    panel.draw();
    await panel.context.idle();
  }
  return { ...panel, server };
}
