// The two things done to an issue that are more than an update: copying it, and starting work on it
import { appHome, exec, focused, home, notify, panes, readTextFile, run, spaces } from "herdr";
import * as api from "./api.js";
import { TOAST_MS, copiesFor } from "./config.js";
import { CopyWhat } from "./enums.js";
import { NAME } from "./tracker.js";
import { copyText } from "./lib/copy.js";
import { required } from "./lib/required.js";
import { errorMessage, issuesName } from "./lib/text.js";
import { firstMessage, slug, startState, worktrees } from "./lib/start.js";

const DEFAULT_WORKTREES = "~/.herdr/worktrees";
const GIT_TIMEOUT_MS = 30_000;
const WORKTREE_ADD_TIMEOUT_MS = 600_000;

/**
 * @param {Issue[]} issues
 * @param {CopyWhat} what
 * @param {Context} context
 */
export async function copy(issues, what, context) {
  /** @type {(id: string) => Promise<IssueDetails>} */
  const readDetails = what === CopyWhat.EVERYTHING ? api.descriptionAndComments
    : what === CopyWhat.MARKDOWN || what === CopyWhat.PROMPT
      ? async (id) => ({ description: await api.description(id) })
      : async () => ({});
  const details = await Promise.all(issues.map((issue) => readDetails(issue.id)));
  const text = copyText(what, issues, details, NAME);
  const issuesLabel = issuesName(issues);
  if (what === CopyWhat.DIFFS && !text) {
    notify({ title: `No diffs to copy · ${issuesLabel}`, timeout: TOAST_MS });
    return;
  }
  context.write_to_clipboard(text);
  const { done } = required(copiesFor(issues.length).find((entry) => entry.what === what),
    `a "${what}" copy of ${issues.length} issues`);
  notify({ title: `${done} · ${issuesLabel}`, timeout: TOAST_MS });
}

/** Windows drives and UNC paths count as absolute too */
const ABSOLUTE_PATH = /^([a-z]:)?[\\/]/i;

async function worktreesFolder() {
  const file = `${appHome()}/settings.json`;
  /** @type {{ worktrees?: { directory?: string } }} */
  let settings;
  try {
    settings = JSON.parse((await readTextFile(file)) ?? "{}");
  } catch (error) {
    throw new Error(`Start cannot read ${file}: ${errorMessage(error)}`, { cause: error });
  }
  const directory = (settings.worktrees?.directory ?? DEFAULT_WORKTREES).replace(/^~(?=\/|$)/, home())
    .replace(/\/+$/, "");
  if (!ABSOLUTE_PATH.test(directory)) {
    throw new Error(`worktrees.directory in ${file} must be an absolute path (or start with ~): ${directory}`);
  }
  return directory;
}

/** @typedef {(args: string[], timeout?: number) => ReturnType<typeof exec>} Git */

/** Returns the folder of the focused pane, else of the active space: Start runs git there */
function focusedFolder() {
  const space = spaces().find((candidate) => candidate.active);
  const pane = focused();
  if (space?.machine) throw new Error("Start only works in a space on this computer");
  return panes().find((listed) => listed.pane === pane?.pane)?.cwd || pane?.cwd || space?.folder;
}

/**
 * Returns the repository's checkouts, the main one first. It forgets checkouts deleted by hand first: they stay
 * registered, and would be reused as if they were there
 * @param {Git} git
 * @param {string | undefined} folder
 */
async function checkoutsIn(git, folder) {
  if (folder) await git(["worktree", "prune"]);
  const listed = folder ? await git(["worktree", "list", "--porcelain"]) : null;
  const checkouts = listed?.code === 0 ? worktrees(listed.stdout) : [];
  if (!checkouts.length) throw new Error("Start needs the focused pane to be in a git repository");
  return checkouts;
}

/**
 * Returns the folder of the branch's checkout, adding a worktree for it under Herdr's worktrees folder when it has none
 * @param {Git} git
 * @param {{ path: string, branch: string | null }[]} checkouts
 * @param {string} branch
 */
async function checkoutOf(git, checkouts, branch) {
  const existing = checkouts.find((checkout) => checkout.branch === branch)?.path;
  if (existing) return existing;
  // The branch name comes from the tracker, and git reads a leading dash as an option
  if (branch.startsWith("-") || (await git(["check-ref-format", "--branch", branch])).code !== 0) {
    throw new Error(`Start cannot use "${branch}" as a git branch name`);
  }
  const repository = required(checkouts[0], "the main checkout").path.split("/")
    .pop();
  const path = `${await worktreesFolder()}/${repository}/${slug(branch)}`;
  const exists = (await git(["show-ref", "--verify", "--quiet", `refs/heads/${branch}`])).code === 0;
  const added = await git(exists ? ["worktree", "add", path, branch]
    : ["worktree", "add", "-b", branch, path, "HEAD"], WORKTREE_ADD_TIMEOUT_MS);
  if (added.code !== 0) throw new Error((added.stderr || added.stdout).trim() || "git worktree add failed");
  return path;
}

/**
 * Starts work on the issue: checks its branch out in a worktree, moves it to its first started state, and opens a
 * space there running the agent with the issue as its first message
 * @param {Issue} issue
 * @param {WorkflowState[]} states
 * @param {Agent | null} agent
 * @param {PromptParts} parts
 */
export async function start(issue, states, agent, parts) {
  if (!agent) throw new Error("No agent to start: install one, or name one in the panel's settings");
  const folder = focusedFolder();
  /** @type {Git} */
  const git = (args, timeout = GIT_TIMEOUT_MS) => exec("git", args, { cwd: folder, timeout });
  const checkouts = await checkoutsIn(git, folder);
  const description = await api.description(issue.id);
  const path = await checkoutOf(git, checkouts, issue.branchName);
  const state = startState(issue, states);
  if (state) await api.update([issue.id], { stateId: state.id });
  const task = firstMessage({ ...issue, description }, NAME, parts);
  // Without a name, the space takes its folder's name, the whole branch. Herdr still nests it under its repository,
  // which it finds from the folder's git
  run("space.new", { name: issue.identifier, folder: path, tab: issue.identifier, argv: agent.run, task });
}
