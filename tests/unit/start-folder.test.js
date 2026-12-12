import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import * as api from "../../mods/linear-panel/api.js";
import { start } from "../../mods/linear-panel/actions.js";
import { BACK, sampleIssues, tracker } from "../fixtures.js";
import { host, reset } from "../host/herdr.js";

const [, auditLog] = sampleIssues();
/** @type {Agent} */
const CLAUDE = { key: "claude", name: "Claude", run: ["claude"], installed: true };
/**
 * Starts a fresh app whose git answers as a repository at /repo with no other checkout, and adds a checkout the way
 * `added` says. `app` overrides fields of the app, such as the panes and the spaces.
 * @param {Record<string, unknown>} app
 * @param {{ code?: number, stdout?: string, stderr?: string }} [added]
 */
function inRepository(app, added = {}) {
  const server = tracker();
  /** @param {string} command @param {string[]} args */
  const exec = (command, args) => {
    if (command !== "git") return server.exec(command);
    if (args[1] === "list") return { stdout: "worktree /repo\nHEAD abc\nbranch refs/heads/dev\n" };
    if (args[0] === "show-ref") return { code: 1 };
    return args[1] === "add" ? added : {};
  };
  reset({ exec, fetch: server.fetch, spaces: [{ active: true, folder: "/repo" }], ...app });
  api.configure(undefined);
}
/** Returns the folder that git ran in for Start. */
function gitFolder() {
  return host.ran.find((ran) => ran.command === "git")?.options.cwd;
}

beforeEach(() => reset());

describe("the folder Start runs git in", () => {
  it("is the focused pane's own folder when the list of panes does not have it yet", async () => {
    inRepository({ focused: { pane: "p9", cwd: "/repo/api" }, panes: [{ pane: "p1", cwd: "/repo/src" }] });
    await start(auditLog, BACK.states, CLAUDE, {});
    assert.equal(gitFolder(), "/repo/api");
  });

  it("is the active space's folder when no pane is focused", async () => {
    inRepository({ focused: null, panes: [] });
    await start(auditLog, BACK.states, CLAUDE, {});
    assert.equal(gitFolder(), "/repo");
  });
});

describe("a checkout that git fails to add", () => {
  it("says git failed when git gives no words of its own, and opens no space", async () => {
    inRepository({ focused: null, panes: [] }, { code: 128, stdout: " \n", stderr: "" });
    await assert.rejects(() => start(auditLog, BACK.states, CLAUDE, {}), /^Error: git worktree add failed$/);
    assert.deepEqual(host.commands, []);
  });

  it("gives what git printed when it wrote nothing as an error", async () => {
    inRepository({ focused: null, panes: [] }, { code: 1, stdout: "fatal: not a valid object name: 'HEAD'\n" });
    await assert.rejects(() => start(auditLog, BACK.states, CLAUDE, {}),
      /^Error: fatal: not a valid object name: 'HEAD'$/);
  });
});
