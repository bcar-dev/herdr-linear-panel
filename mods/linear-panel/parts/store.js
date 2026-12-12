import * as api from "../api.js";
import * as channel from "../channel.js";
import { VIEWS } from "../config.js";
import { ViewKey } from "../enums.js";
import { readCache, writeCache } from "../lib/cache.js";
import { AskedKeys, Lookups } from "../lib/lookups.js";
import { points } from "../lib/listing.js";
import { merges } from "../lib/merges.js";

const MAX_DRAFTS = 50;
/** The names the store keeps its data under between runs. */
const CacheName = Object.freeze({ DRAFTS: "drafts", LABELS: "labels", PROJECTS: "projects", TEAMS: "teams" });
/** The keys of `asked` name a project or a team's labels with these prefixes, and a team by its id alone. */
const AskedPrefix = Object.freeze({ LABELS: "labels:", PROJECT: "project:" });
const CACHE_SHAPE_SEPARATOR = ".";
/**
 * Tags the cache key with the shape of the queries, so the panel never reads back an answer saved by a version with
 * other queries.
 * @param {string} name
 */
function cacheKey(name) {
  return [name, api.CACHE_SHAPE].join(CACHE_SHAPE_SEPARATOR);
}

/**
 * Holds the data the panel reads from the tracker: the issues of each view, the teams, projects and labels, and the
 * details fetched when the pointer rests on an element. The teams, projects and labels are cached between runs. The
 * panel decides when to load, and draws the result.
 */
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
   * The teams, projects and labels start from the last run's cache, and are fetched again once in the background.
   * @type {Map<string, Team>}
   */
  teams = new Map(readCache(cacheKey(CacheName.TEAMS), []));
  /** @type {Record<string, Member[]>} */
  projects = readCache(cacheKey(CacheName.PROJECTS), {});
  /** @type {Map<string, AnyLabel[]>} */
  labels = new Map(readCache(cacheKey(CacheName.LABELS), []));
  /**
   * The description and comments last read of each issue. Its page opens with them, then reads them again.
   * @type {Map<string, { description: string, comments: PageComment[] }>}
   */
  pages = new Map();
  /**
   * Unsent comment text, kept between runs, by the key of the field it was typed in. `Comments` in comments.js makes
   * the keys.
   * @type {Map<string, string>}
   */
  drafts = new Map(readCache(CacheName.DRAFTS, []));
  /**
   * The teams, projects and labels fetched since the run began or since the last reload the user asked for.
   * @type {AskedKeys}
   */
  asked = new AskedKeys();
  /**
   * How long each issue stayed in each status, fetched once the pointer rests on its status mark.
   * @type {Lookups<StatusSpan[]>}
   */
  historyByIssueId = new Lookups();
  /**
   * The points planned in an upcoming cycle, fetched once the pointer rests on the cycle.
   * @type {Lookups<number>}
   */
  plannedPointsByCycleId = new Lookups();
  /**
   * What an issue's merge requests changed and who reviewed them, fetched once the pointer rests on them.
   * @type {Lookups<MergeDetails[]>}
   */
  mergeDetailsByIssueId = new Lookups();
  /** @private @type {Map<string, Issue> | null} */
  byId = null;

  constructor() {
    channel.writeProjectMembers(this.projects);
  }

  /** Returns the loaded issues by id. The map is built once per load. */
  issuesById() {
    this.byId ??= new Map(Object.values(this.issues)
      .flat()
      .map((issue) => [issue.id, issue]));
    return this.byId;
  }

  /**
   * Stores the issues of a load. It drops the status history of each issue whose status changed, because that history
   * is then out of date.
   * @param {Viewer} viewer
   */
  apply(viewer) {
    this.myId = viewer.id;
    this.viewer = viewer;
    this.myTeams = viewer.teams.nodes;
    for (const { id: view } of VIEWS) {
      this.issues[view] = viewer[view].nodes;
      this.hasMoreByView[view] = viewer[view].pageInfo.hasNextPage;
    }
    this.byId = null;
    for (const [id, spans] of [...this.historyByIssueId.answers()]) {
      if (spans?.at(-1)?.state?.id !== this.issuesById().get(id)?.state.id) this.historyByIssueId.forget(id);
    }
  }

  /** @param {Issue[]} issues */
  teamsOf(issues) {
    return [...new Set(issues.map((issue) => issue.team.id))].flatMap((id) => this.teams.get(id) ?? []);
  }

  /** Returns whether a loaded issue belongs to a team the store has not loaded yet. The issues then wait for it. */
  hasUnseenTeams() {
    return [...this.issuesById()
      .values()].some((issue) => !this.teams.has(issue.team.id));
  }

  /**
   * Loads the teams of the loaded issues. A team's states, estimate scale, members and cycles change rarely. The
   * store fetches them once a run, and again when the user asks for a reload, which calls `askAgainWhenNeeded`.
   */
  loadTeams() {
    const ids = [...new Set([...this.issuesById()
      .values()].map((issue) => issue.team.id))];
    return this.asked.once(ids, async (fresh) => {
      for (const team of await api.teams(fresh)) {
        this.teams.set(team.id, team);
      }
      writeCache(cacheKey(CacheName.TEAMS), [...this.teams]);
    });
  }

  loadProjects() {
    const ids = [...new Set([...this.issuesById()
      .values()].flatMap((issue) => (issue.project ? [issue.project.id] : [])))];
    return this.asked.once(ids.map((id) => `${AskedPrefix.PROJECT}${id}`), async (fresh) => {
      Object.assign(this.projects, await api.projectMembers(fresh.map((key) => key.slice(AskedPrefix.PROJECT.length))));
      writeCache(cacheKey(CacheName.PROJECTS), this.projects);
      channel.writeProjectMembers({ ...this.projects });
    });
  }

  /** @param {string} team */
  loadLabels(team) {
    return this.asked.once([`${AskedPrefix.LABELS}${team}`], async () => {
      this.labels.set(team, await api.labels(team));
      writeCache(cacheKey(CacheName.LABELS), [...this.labels]);
    });
  }

  /**
   * Keeps the drafts between runs. Blank text deletes a draft. Only the latest MAX_DRAFTS are stored, so the drafts of
   * issues never opened again drop out.
   * @param {[key: string, text: string][]} drafts
   */
  saveDrafts(drafts) {
    for (const [key, text] of drafts) {
      this.drafts.delete(key);
      if (text.trim()) this.drafts.set(key, text);
    }
    writeCache(CacheName.DRAFTS, [...this.drafts].slice(-MAX_DRAFTS));
  }

  /** Fetches all the labels of each issue that has more labels than the issues query reads per issue. */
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
   * Loads the points planned in the cycle. An answer older than `since`, the time of the last load, is fetched
   * again, because issues join and leave the cycle. Meanwhile the tooltip keeps the last answer.
   * @param {Cycle} cycle
   * @param {number} since
   */
  loadPlannedPoints(cycle, since) {
    return this.plannedPointsByCycleId.ask(cycle.id,
      async () => points(await api.planned(cycle.id), this.teams), since);
  }

  /**
   * Loads what the issue's merge requests changed and who reviewed them. An answer older than `since` is fetched
   * again. The tracker does not document the `MERGES` query of queries.js. When the query fails, the card shows
   * without these details.
   * @param {Issue} issue
   * @param {number} since
   */
  loadMergeDetails(issue, since) {
    const list = merges(issue);
    const urls = new Set(list.map((merge) => merge.url));
    return this.mergeDetailsByIssueId.ask(issue.id, async () => {
      const fetched = await api.mergeDetails(list.map((merge) => merge.number),
        [...new Set(list.map((merge) => merge.repoName))]).catch(() => []);
      return fetched.filter((details) => urls.has(details.url));
    }, since);
  }
}
