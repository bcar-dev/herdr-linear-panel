import { describe, it } from "node:test";
import { click, find, working, press, text, texts } from "../host/elements.js";
import { host } from "../host/herdr.js";
import { ask, projectMembersOf } from "../../mods/linear-panel/channel.js";
import { CACHE_SHAPE } from "../../mods/linear-panel/api.js";
import { BACK, CURRENT_CYCLE, clickRow, issue, sampleIssues, settled, startPanel, tracker } from "../fixtures.js";
import assert from "node:assert/strict";
import { iconOf, identifiers, clickOn, startWithoutKey } from "./panel-helpers.js";
import { Palette, withPurposes } from "../../mods/linear-panel/style.js";

const MINUTE_MS = 60_000;

describe("loading", () => {
  it("asks once for the members of the loaded issues' projects, and shares them with the assignee picker", async () => {
    const project = { id: "project-login", name: "Login" };
    const zoe = { id: "zoe", name: "Zoe Zed", displayName: "zoe", initials: "ZZ", avatarBackgroundColor: null };
    const issues = ["BACK-1", "BACK-2"].map((identifier) =>
      issue(identifier, "Fix login", BACK, "Todo", { cycle: CURRENT_CYCLE, project }));
    const panel = await startPanel({ issues, projectMembers: { [project.id]: [zoe] } });
    assert.deepEqual(panel.server.asked.filter((request) => request.kind === "projects")
      .map((request) => request.variables.ids), [[project.id]]);
    assert.deepEqual(projectMembersOf(issues), [zoe]);
    clickOn(panel, "reload");
    await panel.context.idle();
    assert.equal(panel.server.kinds().filter((kind) => kind === "projects").length, 2);
  });

  it("asks the address the settings name instead of the tracker's API, for a demo or a test", async () => {
    const local = await startPanel({ settings: { api: "http://localhost:4747/graphql" } });
    assert.deepEqual([...new Set(local.server.asked.map((request) => request.url))], ["http://localhost:4747/graphql"]);
    const real = await startPanel();
    assert.deepEqual([...new Set(real.server.asked.map((request) => request.url))], ["https://api.linear.app/graphql"]);
  });

  it("asks for the signed-in user's issues with the stored key, then for the teams of those issues", async () => {
    const { server } = await startPanel();
    assert.deepEqual(server.kinds(), ["issues", "teams"]);
    assert.equal(server.asked[0].url, "https://api.linear.app/graphql");
    assert.equal(server.asked[0].authorization, "test-key");
    assert.deepEqual(server.asked[1].variables, { ids: ["team-back", "team-web"] });
    assert.deepEqual(host.ran[0], {
      command: "sh",
      args: ["-c", 'printf %s "${LINEAR_API_KEY:-$(security find-generic-password -s herdr-linear -w 2>/dev/null)}"'],
      options: {},
    });
  });

  it("asks for the issues completed in the past week by default", async () => {
    const { server } = await startPanel();
    const { cycle, all } = server.asked[0].variables;
    assert.deepEqual(cycle.and[0], { cycle: { isActive: { eq: true } } });
    assert.deepEqual(Object.keys(all.or[1]), ["completedAt"]);
  });

  it("counts one issue in the singular", async () => {
    const [only] = sampleIssues();
    const panel = await startPanel({ issues: [only], app: { stored: { totals: "count" } } });
    assert.match(text(panel.draw()), /1 issue(?!s)/);
  });

  it("lists the current cycle's issues by status, with their number", async () => {
    const root = (await startPanel({ app: { stored: { totals: "count" } } })).draw();
    assert.deepEqual(identifiers(root), ["BACK-1", "BACK-2", "BACK-3"]);
    assert.deepEqual(texts(find(root, "issues")).filter((piece) => ["In Progress", "Todo", "Done"].includes(piece)),
      ["In Progress", "Todo", "Done"]);
    assert.match(text(root), /3 issues/);
    assert.doesNotMatch(text(root), /ends 20/);
  });

  it("shows a spinner for the first load, for at least a moment after the answer", async () => {
    const panel = await startPanel({ load: false });
    assert.match(text(panel.draw()), /Loading issues…/);
    assert.ok(working(panel.draw()));
    await panel.context.idle();
    assert.ok(working(panel.draw()));
    panel.context.elapse();
    assert.ok(!working(panel.draw()));
  });

  it("ends a load on a check on the reload button, then shows the arrows again", async () => {
    const panel = await startPanel({ load: false });
    await panel.context.idle();
    panel.context.elapse();
    assert.ok(!working(panel.draw()));
    assert.ok(iconOf(find(panel.draw(), "reload"), "check"));
    panel.context.elapse();
    assert.ok(iconOf(find(panel.draw(), "reload"), "refresh"));
  });

  it("shows how to add a key when there is none, and copies the command that stores one", async () => {
    const panel = await startPanel({ load: false, key: "" });
    panel.draw();
    await panel.context.idle();
    const root = panel.draw();
    assert.match(text(root), /Connect Linear/);
    assert.match(text(root), /Export it as LINEAR_API_KEY/);
    assert.deepEqual([find(root, "view-cycle"), find(root, "new-issue"), find(root, "display-options")],
      [null, null, null]);
    assert.ok(find(root, "reload"));
    click(root, find(root, "copy-command"), panel.context);
    assert.equal(panel.context.clipboard, 'security add-generic-password -U -a "$USER" -s herdr-linear -w');
    assert.match(text(panel.draw()), /Copied/);
  });

  it("names the HTTP status of an answer that holds no data", async () => {
    const panel = await startPanel({ load: false });
    host.fetch = async () =>
      ({ ok: false, status: 502, json: async () => { throw new SyntaxError("Unexpected token <"); } });
    panel.draw();
    await panel.context.idle();
    assert.match(text(panel.draw()), /Linear answered 502 with no data/);
  });

  it("shows the API's error in the panel", async () => {
    const panel = await startPanel({ load: false, error: "Rate limited" });
    panel.draw();
    await panel.context.idle();
    assert.match(text(panel.draw()), /Rate limited/);
    assert.doesNotMatch(text(panel.draw()), /No issues in the current cycle/);
  });

  it("says when the tracker limits its requests, and waits ten minutes before its timer reloads again",
    async (testContext) => {
      testContext.mock.timers.enable({ apis: ["Date"], now: Date.now() });
      let requests = 0;
      const refusal = { errors: [{ message: "Too many requests.", extensions: { code: "RATELIMITED" } }] };
      const limited = async () => {
        requests++;
        return { ok: false, status: 400, json: async () => refusal };
      };
      const panel = await startPanel({ load: false, app: { fetch: limited } });
      await panel.context.idle();
      assert.match(text(panel.draw()), /Too many requests\. The panel reloads on its own again in 10 minutes\./);
      testContext.mock.timers.tick(9 * MINUTE_MS);
      panel.context.tick();
      await panel.context.idle();
      assert.equal(requests, 1);
      testContext.mock.timers.tick(MINUTE_MS);
      panel.context.tick();
      await panel.context.idle();
      assert.equal(requests, 2);
    });

  it("draws the check that ends a load in a darker green on a light theme", async () => {
    const panel = await startPanel();
    panel.context.elapse();
    const light = withPurposes(/** @type {Theme} */ (new Proxy({},
      { get: (_colors, name) => (name === "background" ? "#ffffff" : `theme.${String(name)}`) })));
    const checkColor = (root) => iconOf(find(root, "reload"), "check").$.style.text_color;
    assert.equal(checkColor(panel.view.part.render(light, panel.context)), Palette.RELOAD_DONE_GREEN_ON_LIGHT);
    assert.equal(checkColor(panel.draw()), Palette.RELOAD_DONE_GREEN);
  });

  it("reads every label of an issue that has more of them than the issues' request reads", async () => {
    /** @type {IssueLabel[]} */
    const labels = [
      { id: "l-backend", name: "Backend", color: "#f2c94c", parent: null },
      { id: "l-billing", name: "Billing", color: "#f2c94c", parent: null },
      { id: "l-customer", name: "Customer", color: "#f2c94c", parent: null },
    ];
    const crowded = issue("BACK-1", "Fix login", BACK, "In Progress",
      { cycle: CURRENT_CYCLE, labels: { nodes: labels.slice(0, 1), pageInfo: { hasNextPage: true } } });
    const panel = await startPanel({ load: false, issues: [crowded] });
    panel.server.allLabels = { "back-1": labels };
    await panel.context.idle();
    assert.deepEqual(panel.server.asked.filter((request) => request.kind === "issue-labels")
      .map((request) => request.variables.id), ["back-1"]);
    await clickRow(panel, "back-1");
    panel.context.elapse();
    assert.deepEqual(labels.map(({ id }) => Boolean(find(panel.draw(), `page-label-${id}`))), [true, true, true]);
  });

  it("shows when a view holds more issues than it loaded", async () => {
    const panel = await startPanel({ load: false, app: { stored: { totals: "count" } }, more: true });
    panel.draw();
    await panel.context.idle();
    assert.match(text(panel.draw()), /3\+ issues/);
    assert.match(text(panel.draw()), /Showing the first 100 issues/);
  });

  it("starts its first load without waiting for a drawing", async () => {
    const panel = await startPanel({ load: false });
    await panel.context.idle();
    assert.deepEqual(panel.server.kinds(), ["issues", "teams"]);
  });

  it("gives up a load that does not answer, shows the failure, and loads again on a reload", async () => {
    const panel = await startPanel({ load: false, app: { fetch: () => new Promise(() => {}) } });
    await panel.context.idle();
    panel.context.elapse();
    await panel.context.idle();
    assert.match(text(panel.draw()), /Linear did not answer in time/);
    assert.ok(!panel.view.part.loader.loading);
    host.fetch = panel.server.fetch;
    clickOn(panel, "reload");
    await panel.context.idle();
    assert.doesNotMatch(text(panel.draw()), /did not answer/);
    assert.match(text(panel.draw()), /BACK-1/);
  });

  it("starts, and changes its view and display options, when its storage fails", async () => {
    const failing = new Proxy({}, {
      get() { throw new Error("No storage"); },
      set() { throw new Error("Storage full"); },
    });
    const panel = await startPanel({ app: { stored: failing } });
    press(panel.draw(), "2", panel.context);
    ask({ ids: [], kind: "display", change: { reversed: true } });
    assert.match(text(panel.draw()), /BACK-10/);
  });

  it("asks for the teams again on a reload the person asks for, not on the timer's", async () => {
    const panel = await startPanel();
    const teamRequestCount = () => panel.server.kinds()
      .filter((kind) => kind === "teams").length;
    panel.context.tick();
    await panel.context.idle();
    assert.equal(teamRequestCount(), 1);
    press(panel.draw(), "r", panel.context);
    await panel.context.idle();
    assert.equal(teamRequestCount(), 2);
    clickOn(panel, "reload");
    await panel.context.idle();
    assert.equal(teamRequestCount(), 3);
  });

  it("reloads by itself on the timer while it is shown, without a spinner", async () => {
    const panel = await startPanel();
    panel.context.elapse();
    panel.context.tick();
    await panel.context.idle();
    assert.deepEqual(panel.server.kinds(), ["issues", "teams", "issues"]);
    assert.ok(!working(panel.draw()));
  });

  it("does not reload on the timer while another panel shows", async () => {
    const panel = await startPanel();
    host.layout.children[0].children[0].active = "files";
    panel.context.tick();
    await panel.context.idle();
    assert.deepEqual(panel.server.kinds(), ["issues", "teams"]);
  });
});

describe("on Linux and Windows", () => {
  const commandsToOpen = async (panel, id) => {
    await clickRow(panel, id, { held: { control: true }, wait: false });
    await settled();
    return host.ran.filter((ran) => !["sh", "cmd"].includes(ran.command)).map((ran) => [ran.command, ...ran.args]);
  };

  it("reads the key from the variable or the keyring on Linux", async () => {
    const { server } = await startPanel({ app: { platform: "linux" } });
    assert.deepEqual(host.ran[0].args,
      ["-c", 'printf %s "${LINEAR_API_KEY:-$(secret-tool lookup service herdr-linear 2>/dev/null)}"']);
    assert.equal(server.asked[0].authorization, "test-key");
  });

  it("reads the key from the variable on Windows, and treats an unset variable as no key", async () => {
    const { server } = await startPanel({ app: { platform: "windows" } });
    assert.deepEqual([host.ran[0].command, host.ran[0].args], ["cmd", ["/c", "echo", "%LINEAR_API_KEY%"]]);
    assert.equal(server.asked[0].authorization, "test-key");
    const panel = await startPanel({ load: false, app: { platform: "windows" }, key: "" });
    panel.draw();
    await panel.context.idle();
    assert.match(text(panel.draw()),
      /Set it as LINEAR_API_KEY from a terminal, with your key in place of KEY, then restart Herdr:/);
    assert.match(text(panel.draw()), /setx LINEAR_API_KEY KEY/);
    assert.deepEqual(panel.server.asked, []);
  });

  it("explains the keyring on Linux", async () => {
    const panel = await startPanel({ load: false, app: { platform: "linux" }, key: "" });
    panel.draw();
    await panel.context.idle();
    assert.match(text(panel.draw()), /store it in your keyring from a terminal/);
    clickOn(panel, "copy-command");
    assert.equal(panel.context.clipboard, 'secret-tool store --label="Linear API key" service herdr-linear');
    clickOn(panel, "key-page");
    assert.deepEqual(host.ran.at(-1).args, ["linear://linear.app/settings/account/security"]);
    assert.equal(host.ran.at(-1).command, "xdg-open");
  });

  it("opens an issue with xdg-open on Linux, in the browser when nothing takes the app's address", async () => {
    const panel = await startPanel({ app: { platform: "linux" } });
    host.exec = (command, args) => (command === "xdg-open" && args[0].startsWith("linear://") ? { code: 3 } : {});
    assert.deepEqual(await commandsToOpen(panel, "back-1"),
      [["xdg-open", "linear://tracker.test/issue/BACK-1"], ["xdg-open", "https://tracker.test/issue/BACK-1"]]);
  });

  it("opens an issue in the app on Windows when the registry knows the app", async () => {
    const panel = await startPanel({ app: { platform: "windows" } });
    assert.deepEqual(await commandsToOpen(panel, "back-1"), [
      ["reg", "query", "HKCR\\linear", "/ve"],
      ["rundll32", "url.dll,FileProtocolHandler", "linear://tracker.test/issue/BACK-1"],
    ]);
  });

  it("opens an issue in the browser on Windows when the app is not installed", async () => {
    const panel = await startPanel({ app: { platform: "windows" } });
    host.exec = (command) => (command === "reg" ? { code: 1 } : {});
    assert.deepEqual((await commandsToOpen(panel, "back-1")).at(-1),
      ["rundll32", "url.dll,FileProtocolHandler", "https://tracker.test/issue/BACK-1"]);
  });

  it("opens the tracker itself the same way off macOS, and treats a missing program as a failure", async () => {
    const panel = await startWithoutKey({ app: { platform: "linux" } });
    host.exec = (command, args) => {
      if (args[0].startsWith("linear://")) throw new Error("spawn xdg-open ENOENT");
      return {};
    };
    clickOn(panel, "home");
    await settled();
    assert.deepEqual(host.ran.slice(-2).map((ran) => ran.args), [["linear://linear.app/"], ["https://linear.app/"]]);
  });
});

const TEAMS_CACHE_KEY = `cache.v1.teams.${CACHE_SHAPE}`;

describe("lookups that fail", () => {
  it("shows the failure when Herdr cannot list the agents, instead of offering none", async () => {
    const panel = await startPanel({ load: false, app: { agentsError: "No shell" } });
    await panel.context.idle();
    assert.match(text(panel.draw()), /Could not list the agents: No shell/);
    assert.deepEqual(host.logged.map(([what, error]) => [what, error.message]),
      [["Could not list the agents", "No shell"]]);
  });

  it("starts no background work while Herdr checks the mod", async () => {
    const panel = await startPanel({ load: false, app: { checking: true } });
    panel.draw();
    await panel.context.idle();
    assert.deepEqual(panel.server.asked, []);
    assert.deepEqual(panel.context.timers.filter((timer) => timer.repeats), []);
  });

  it("shows the failure when the teams kept from the last run cannot be refreshed", async () => {
    await startPanel();
    const kept = host.stored[TEAMS_CACHE_KEY];
    const server = tracker();
    const refusingFetch = async (url, options) => {
      if (JSON.parse(options.body).query.includes("issueEstimationType")) throw new Error("Offline");
      return server.fetch(url, options);
    };
    const second = await startPanel({ stored: { [TEAMS_CACHE_KEY]: kept }, app: { fetch: refusingFetch } });
    assert.match(text(second.draw()), /Could not load the teams: Offline/);
  });
});

describe("what is kept between runs", () => {
  it("starts with the teams of the last run, and asks for them again in the background", async () => {
    await startPanel();
    const kept = host.stored[TEAMS_CACHE_KEY];
    assert.ok(kept);
    const second = await startPanel({ load: false, stored: { [TEAMS_CACHE_KEY]: kept } });
    assert.equal(second.view.part.store.teams.size, 2);
    second.draw();
    await second.context.idle();
    assert.deepEqual(second.server.kinds(), ["issues", "teams"]);
  });
});
