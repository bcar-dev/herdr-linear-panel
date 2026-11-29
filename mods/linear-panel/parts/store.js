// What the panel knows from the tracker: the issues of each view; the teams, projects and labels, cached between runs;
// and the details fetched when the pointer rests on something. The panel decides when to load, and draws the result
import * as api from "../api.js";
import * as channel from "../channel.js";
import { VIEWS } from "../config.js";
import { ViewKey } from "../enums.js";
import { readCache, writeCache } from "../lib/cache.js";
import { AskedKeys, Lookups } from "../lib/lookups.js";
import { points } from "../lib/listing.js";
import { merges } from "../lib/merges.js";

const MAX_DRAFTS = 50;
const PROJECT_KEY_PREFIX = "project:";
/**
 * Tags the cache key with the shape of the queries, so the panel never reads back an answer saved by a version with
 * other queries
 * @param {string} name
 */
function cacheKey(name) {
  return `${name}.${api.CACHE_SHAPE}`;
}

export class Store {
  /** @type {Record<ViewKey, Issue[]>} */
  issues = { [ViewKey.CYCLE]: [], [ViewKey.ALL]: [] };
  /** @type {Record<string, boolean>} */
  hasMoreByView = {};
  myId = "";
  /** @type {Viewer | undefined} */
  viewer = undefined;
  /** @type {MyTeam[]} */
  myTeams = [];
  /**
   * Teams, projects and labels start from the last run's cache, and are fetched again once in the background
   * @type {Map<string, Team>}
   */
  teams = new Map(readCache(cacheKey("teams"), []));
  /** @type {Record<string, Member[]>} */
  projects = readCache(cacheKey("projects"), {});
  /** @type {Map<string, AnyLabel[]>} */
  labels = new Map(readCache(cacheKey("labels"), []));
  /**
   * The description and comments last read of each issue: its page opens with them, then reads again
   * @type {Map<string, { description: string, comments: PageComment[] }>}
   */
  pages = new Map();
  /**
   * Unsent comment text, kept between runs, by the key of the field it was typed in (parts/comments.js)
   * @type {Map<string, string>}
   */
  drafts = new Map(readCache("drafts", []));
  /**
   * The teams, projects and labels fetched since the run began or the last reload the user asked for
   * @type {AskedKeys}
   */
  asked = new AskedKeys();
  /**
   * How long each issue stayed in each status, fetched once the pointer rests on its status mark
   * @type {Lookups<StatusSpan[]>}
   */
  historyByIssueId = new Lookups();
  /**
   * The points planned in an upcoming cycle, fetched once the pointer rests on it
   * @type {Lookups<number>}
   */
  plannedPointsByCycleId = new Lookups();
  /**
   * What an issue's merge requests changed and who reviewed them, fetched once the pointer rests on them
   * @type {Lookups<MergeDetails[]>}
   */
  mergeDetailsByIssueId = new Lookups();
  /** @private @type {Map<string, Issue> | null} */
  byId = null;

  constructor() {
    channel.writeProjectMembers(this.projects);
  }

  /** Returns the loaded issues by id, built once per load */
  issuesById() {
    this.byId ??= new Map(Object.values(this.issues)
      .flat()
      .map((issue) => [issue.id, issue]));
    return this.byId;
  }

  /** @param {Viewer} viewer */
  apply(viewer) {
    this.myId = viewer.id;
    this.viewer = viewer;
    this.myTeams = viewer.teams.nodes;
    for (const { id: view } of VIEWS) {
      this.issues[view] = viewer[view].nodes;
      this.hasMoreByView[view] = viewer[view].pageInfo.hasNextPage;
    }
    this.byId = null;
    // An issue's status history is out of date once its status changes
    for (const [id, spans] of [...this.historyByIssueId.answers()]) {
      if (spans?.at(-1)?.state?.id !== this.issuesById().get(id)?.state.id) this.historyByIssueId.forget(id);
    }
  }

  /** @param {Issue[]} issues */
  teamsOf(issues) {
    return [...new Set(issues.map((issue) => issue.team.id))].flatMap((id) => this.teams.get(id) ?? []);
  }

  /** Tells whether a team of the loaded issues was never seen: the issues wait for it */
  hasUnseenTeams() {
    return [...this.issuesById()
      .values()].some((issue) => !this.teams.has(issue.team.id));
  }

  /**
   * Loads the teams of the loaded issues. A team's states, estimate scale, members and cycles change rarely, so the
   * store asks for them once a run, and again on a reload the person asks for (`askAgainWhenNeeded`)
   */
  loadTeams() {
    const ids = [...new Set([...this.issuesById()
      .values()].map((issue) => issue.team.id))];
    return this.asked.once(ids, async (fresh) => {
      for (const team of await api.teams(fresh)) {
        this.teams.set(team.id, team);
      }
      writeCache(cacheKey("teams"), [...this.teams]);
    });
  }

  loadProjects() {
    const ids = [...new Set([...this.issuesById()
      .values()].flatMap((issue) => (issue.project ? [issue.project.id] : [])))];
    return this.asked.once(ids.map((id) => `${PROJECT_KEY_PREFIX}${id}`), async (fresh) => {
      Object.assign(this.projects, await api.projectMembers(fresh.map((key) => key.slice(PROJECT_KEY_PREFIX.length))));
      writeCache(cacheKey("projects"), this.projects);
      channel.writeProjectMembers({ ...this.projects });
    });
  }

  /** @param {string} team */
  loadLabels(team) {
    return this.asked.once([`labels:${team}`], async () => {
      this.labels.set(team, await api.labels(team));
      writeCache(cacheKey("labels"), [...this.labels]);
    });
  }

  /**
   * Keeps the drafts between runs. Blank text deletes a draft. Only the latest MAX_DRAFTS are stored, so drafts of
   * issues never opened again drop out
   * @param {[key: string, text: string][]} drafts
   */
  saveDrafts(drafts) {
    for (const [key, text] of drafts) {
      this.drafts.delete(key);
      if (text.trim()) this.drafts.set(key, text);
    }
    writeCache("drafts", [...this.drafts].slice(-MAX_DRAFTS));
  }

  /** Fetches all labels of the issues that have more than the few per issue the issues query reads */
  loadAllIssueLabels() {
    const truncated = [...this.issuesById()
      .values()].filter((issue) => issue.labels.pageInfo?.hasNextPage);
    if (!truncated.length) return undefined;
    return Promise.all(truncated.map(async (issue) => { issue.labels.nodes = await api.issueLabels(issue.id); }));
  }

  askAgainWhenNeeded() {
    this.asked = new AskedKeys();
  }

  /** @param {Issue} issue */
  loadStatusHistory(issue) {
    return this.historyByIssueId.ask(issue.id, () => api.stateHistory(issue.id));
  }

  /**
   * Loads the points planned in the cycle, again after each load (`since`), because issues come and go; meanwhile the
   * tooltip keeps the last answer
   * @param {Cycle} cycle
   * @param {number} since
   */
  loadPlannedPoints(cycle, since) {
    return this.plannedPointsByCycleId.ask(cycle.id,
      async () => points(await api.planned(cycle.id), this.teams), since);
  }

  /**
   * @param {Issue} issue
   * @param {number} since
   */
  loadMergeDetails(issue, since) {
    const list = merges(issue);
    const urls = new Set(list.map((merge) => merge.url));
    // The tracker does not document this query (api.js): when it fails, the card shows without these details
    return this.mergeDetailsByIssueId.ask(issue.id, async () => {
      const fetched = await api.mergeDetails(list.map((merge) => merge.number),
        [...new Set(list.map((merge) => merge.repoName))]).catch(() => []);
      return fetched.filter((details) => urls.has(details.url));
    }, since);
  }
}
