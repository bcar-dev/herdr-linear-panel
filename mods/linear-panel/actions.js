import { appHome, exec, focused, home, notify, panes, readTextFile, run, spaces } from "herdr";
import * as api from "./api.js";
import { TOAST_MS, copiesFor } from "./config.js";
import { CopyWhat } from "./enums.js";
import { HerdrCommand } from "./herdr-names.js";
import { NAME } from "./tracker.js";
import { copyText } from "./lib/copy.js";
import { required } from "./lib/required.js";
import { errorMessage, issuesName } from "./lib/text.js";
import { firstMessage, slug, startState, worktrees } from "./lib/start.js";

const DEFAULT_WORKTREES = "~/.herdr/worktrees";
const GIT = "git";
/** The git commands Start runs, without the branch and path that some of them take after these arguments. */
const GitArgs = Object.freeze({
  ADD_WORKTREE: ["worktree", "add"],
  ADD_WORKTREE_ON_NEW_BRANCH: ["worktree", "add", "-b"],
  CHECK_BRANCH_NAME: ["check-ref-format", "--branch"],
  HAS_REF: ["show-ref", "--verify", "--quiet"],
  LIST_WORKTREES: ["worktree", "list", "--porcelain"],
  PRUNE_WORKTREES: ["worktree", "prune"],
});
/** A new branch starts from the commit checked out in the main checkout. */
const NEW_BRANCH_START = "HEAD";
const BRANCH_REF_PREFIX = "refs/heads/";
/**
 * git reads an argument that starts with this sign as an option. Branch names come from the tracker, so Start refuses a
 * name that starts with it.
 */
const OPTION_SIGN = "-";
const PATH_SEPARATOR = "/";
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

/** Windows drive paths and network paths count as absolute too. */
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

/** Returns the folder of the focused pane, else the folder of the active space. Start runs git there. */
function focusedFolder() {
  const space = spaces().find((candidate) => candidate.active);
  const pane = focused();
  if (space?.machine) throw new Error("Start only works in a space on this computer");
  return panes().find((listed) => listed.pane === pane?.pane)?.cwd || pane?.cwd || space?.folder;
}

/**
 * Returns the repository's checkouts, the main one first. It first prunes the checkouts deleted by hand, because git
 * keeps them registered and Start would reuse them as if they were still there.
 * @param {Git} git
 * @param {string | undefined} folder
 */
async function checkoutsIn(git, folder) {
  if (folder) await git([...GitArgs.PRUNE_WORKTREES]);
  const listed = folder ? await git([...GitArgs.LIST_WORKTREES]) : null;
  const checkouts = listed?.code === 0 ? worktrees(listed.stdout) : [];
  if (!checkouts.length) throw new Error("Start needs the focused pane to be in a git repository");
  return checkouts;
}

/**
 * Returns the folder of the branch's checkout. When the branch has none, it adds a worktree for the branch under
 * Herdr's worktrees folder.
 * @param {Git} git
 * @param {{ path: string, branch: string | null }[]} checkouts
 * @param {string} branch
 */
async function checkoutOf(git, checkouts, branch) {
  const existing = checkouts.find((checkout) => checkout.branch === branch)?.path;
  if (existing) return existing;
  if (branch.startsWith(OPTION_SIGN) || (await git([...GitArgs.CHECK_BRANCH_NAME, branch])).code !== 0) {
    throw new Error(`Start cannot use "${branch}" as a git branch name`);
  }
  const repository = required(checkouts[0], "the main checkout").path.split(PATH_SEPARATOR)
    .pop();
  const path = [await worktreesFolder(), repository, slug(branch)].join(PATH_SEPARATOR);
  const exists = (await git([...GitArgs.HAS_REF, `${BRANCH_REF_PREFIX}${branch}`])).code === 0;
  const added = await git(exists ? [...GitArgs.ADD_WORKTREE, path, branch]
    : [...GitArgs.ADD_WORKTREE_ON_NEW_BRANCH, branch, path, NEW_BRANCH_START], WORKTREE_ADD_TIMEOUT_MS);
  if (added.code !== 0) throw new Error((added.stderr || added.stdout).trim() || "git worktree add failed");
  return path;
}

/**
 * Starts work on the issue: checks out its branch in a worktree, moves the issue to its first started state, and opens
 * a space there that runs the agent with the issue as its first message. The space takes the issue's identifier as its
 * name. Without a name, it would take its folder's name, which is the whole branch. Herdr still nests the space under
 * its repository, which Herdr finds from the folder's git.
 * @param {Issue} issue
 * @param {WorkflowState[]} states
 * @param {Agent | null} agent
 * @param {PromptParts} parts
 */
export async function start(issue, states, agent, parts) {
  if (!agent) throw new Error("No agent to start: install one, or name one in the panel's settings");
  const folder = focusedFolder();
  /** @type {Git} */
  const git = (args, timeout = GIT_TIMEOUT_MS) => exec(GIT, args, { cwd: folder, timeout });
  const checkouts = await checkoutsIn(git, folder);
  const description = await api.description(issue.id);
  const path = await checkoutOf(git, checkouts, issue.branchName);
  const state = startState(issue, states);
  if (state) await api.update([issue.id], { stateId: state.id });
  const task = firstMessage({ ...issue, description }, NAME, parts);
  run(HerdrCommand.SPACE_NEW, { name: issue.identifier, folder: path, tab: issue.identifier, argv: agent.run, task });
}
