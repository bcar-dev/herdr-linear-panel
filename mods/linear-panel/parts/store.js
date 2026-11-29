// What the panel knows from the tracker: the issues of each view, the teams, projects and labels (kept between runs),
// and what it asked for on its own account once something was pointed at. The panel asks, and shows
import * as api from "../api.js";
import * as channel from "../channel.js";
import { VIEWS } from "../config.js";
import { ViewKey } from "../enums.js";
import { readCache, writeCache } from "../lib/cache.js";
import { Asked, Lookups } from "../lib/lookups.js";
import { points } from "../lib/listing.js";
import { merges } from "../lib/merges.js";

const DRAFTS_KEPT = 50;
const PROJECT_KEY = "project:";
/**
 * The storage name for an answer from the tracker, so an answer saved by a version with other queries is never read
 * back
 * @param {string} name
 */
const shaped = (name) => `${name}.${api.KEPT_SHAPE}`;

export class Store {
  /**
   * What the API answered: the issues of each view and whether a view has more than it loaded
   * @type {Record<ViewKey, Issue[]>}
   */
  issues = { [ViewKey.CYCLE]: [], [ViewKey.ALL]: [] };
  /** @type {Record<string, boolean>} */
  hasMoreByView = {};
  myId = "";
  /** @type {Viewer | undefined} */
  viewer = undefined;
  /** @type {MyTeam[]} */
  myTeams = [];
  /**
   * Teams, projects and labels start from what the last run kept, and are asked again once in the background
   * @type {Map<string, Team>}
   */
  teams = new Map(readCache(shaped("teams"), []));
  /** @type {Record<string, Member[]>} */
  projects = readCache(shaped("projects"), {});
  /** @type {Map<string, AnyLabel[]>} */
  labels = new Map(readCache(shaped("labels"), []));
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
  /** @type {Asked} the teams, projects and labels asked since the run began or the last reload the person asked for */
  asked = new Asked();
  /**
   * An issue's stays in each status, once its status mark was pointed at
   * @type {Lookups<StatusSpan[]>}
   */
  historyByIssueId = new Lookups();
  /**
   * The points planned in an upcoming cycle, once the pointer has been on it
   * @type {Lookups<number>}
   */
  plannedPointsByCycleId = new Lookups();
  /**
   * What an issue's merge requests changed and who reviewed them, once the pointer has been on them
   * @type {Lookups<MergeDetails[]>}
   */
  mergeDetailsByIssueId = new Lookups();
  /** @type {Map<string, Issue> | null} */
  #byId = null;

  constructor() {
    channel.shareProjects(this.projects);
  }

  /** The loaded issues by id, until the next answer of the API */
  index() {
    this.#byId ??= new Map(Object.values(this.issues)
      .flat()
      .map((issue) => [issue.id, issue]));
    return this.#byId;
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
    this.#byId = null;
    // What is known of an issue's stays is out of date once its status has changed
    for (const [id, spans] of [...this.historyByIssueId.answers()]) {
      if (spans?.at(-1)?.state?.id !== this.index().get(id)?.state.id) this.historyByIssueId.forget(id);
    }
  }

  /** @param {Issue[]} issues */
  teamsOf(issues) {
    return [...new Set(issues.map((issue) => issue.team.id))].flatMap((id) => this.teams.get(id) ?? []);
  }

  /** Whether a team of the loaded issues was never seen: the issues wait for it */
  unseenTeams() {
    return [...this.index()
      .values()].some((issue) => !this.teams.has(issue.team.id));
  }

  /**
   * A team's states, estimate scale, members and cycles change rarely, so the store asks for them once a run, and again
   * on a reload the person asks for (`askAgainWhenNeeded`)
   */
  loadTeams() {
    const ids = [...new Set([...this.index()
      .values()].map((issue) => issue.team.id))];
    return this.asked.once(ids, async (fresh) => {
      for (const team of await api.teams(fresh)) this.teams.set(team.id, team);
      writeCache(shaped("teams"), [...this.teams]);
    });
  }

  loadProjects() {
    const ids = [...new Set([...this.index()
      .values()].flatMap((issue) => (issue.project ? [issue.project.id] : [])))];
    return this.asked.once(ids.map((id) => `${PROJECT_KEY}${id}`), async (fresh) => {
      Object.assign(this.projects, await api.projectMembers(fresh.map((key) => key.slice(PROJECT_KEY.length))));
      writeCache(shaped("projects"), this.projects);
      channel.shareProjects({ ...this.projects });
    });
  }

  /** @param {string} team */
  loadLabels(team) {
    return this.asked.once([`labels:${team}`], async () => {
      this.labels.set(team, await api.labels(team));
      writeCache(shaped("labels"), [...this.labels]);
    });
  }

  /**
   * Blank text deletes a draft. Only the latest DRAFTS_KEPT are stored, so drafts of issues never opened again drop out
   * @param {[key: string, text: string][]} drafts
   */
  keepDrafts(drafts) {
    for (const [key, text] of drafts) {
      this.drafts.delete(key);
      if (text.trim()) this.drafts.set(key, text);
    }
    writeCache("drafts", [...this.drafts].slice(-DRAFTS_KEPT));
  }

  /** The issues query reads only a few labels per issue; after each load, an issue with more gets all of them read */
  allLabels() {
    const cut = [...this.index()
      .values()].filter((issue) => issue.labels.pageInfo?.hasNextPage);
    if (!cut.length) return undefined;
    return Promise.all(cut.map(async (issue) => { issue.labels.nodes = await api.issueLabels(issue.id); }));
  }

  askAgainWhenNeeded() {
    this.asked = new Asked();
  }

  /** @param {Issue} issue */
  loadStatusHistory(issue) {
    return this.historyByIssueId.ask(issue.id, () => api.stateHistory(issue.id));
  }

  /**
   * Asked again after a load (`since`), since issues come and go; meanwhile the tooltip keeps the last answer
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
    // The tracker does not document this query (api.js), so when it fails, the card goes without what it would add
    return this.mergeDetailsByIssueId.ask(issue.id, async () => {
      const found = await api.mergeDetails(list.map((merge) => merge.number),
        [...new Set(list.map((merge) => merge.repoName))]).catch(() => []);
      return found.filter((details) => urls.has(details.url));
    }, since);
  }
}
