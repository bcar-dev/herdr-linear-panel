import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import * as api from "../../mods/linear-panel/api.js";
import { ask, latestRequest } from "../../mods/linear-panel/channel.js";
import { readCache, writeCache } from "../../mods/linear-panel/lib/cache.js";
import { composeIssue, keySetup, openPage } from "../../mods/linear-panel/tracker.js";
import { checkedEndpoint } from "../../mods/linear-panel/transport.js";
import { partial, tracker } from "../fixtures.js";
import { host, reset } from "../host/herdr.js";

/** Starts a fresh app whose fetch is the fake tracker's, or `fetch` when a test gives one. */
function connect(fetch) {
  const server = tracker();
  reset({ exec: server.exec, fetch: fetch ?? server.fetch });
  api.configure(undefined);
  return server;
}

/** Returns a fetch that answers every request with `data`. */
function answeringAll(data) {
  return async () => ({ ok: true, status: 200, json: async () => ({ data }) });
}

function shellRunCount() {
  return host.ran.filter((ran) => ran.command === "sh").length;
}

describe("the address of the API", () => {
  it("accepts https anywhere, and http only on the local machine", () => {
    for (const address of ["https://api.linear.app/graphql", "http://localhost:4747/graphql",
      "http://127.0.0.1/graphql", "http://[::1]:4747/graphql"]) {
      assert.equal(checkedEndpoint(address), address);
    }
  });

  it("refuses any other address before the key is sent", async () => {
    for (const address of ["http://example.com/graphql", "ftp://localhost/x", "not an address"]) {
      assert.throws(() => checkedEndpoint(address), /must be an https address/);
    }
    const server = connect();
    api.configure("http://example.com/graphql");
    await assert.rejects(() => api.description("back-1"), /must be an https address/);
    assert.deepEqual(server.asked, []);
  });
});

describe("the API key", () => {
  it("is read once, and again after the tracker refused it", async () => {
    let status = 200;
    const server = tracker();
    connect(async (url, options) => ({ ...(await server.fetch(url, options)), status }));
    await api.description("back-1");
    await api.description("back-1");
    assert.equal(shellRunCount(), 1);
    status = 401;
    await api.description("back-1");
    status = 200;
    await api.description("back-1");
    assert.equal(shellRunCount(), 2);
  });

  it("is read again when none was set", async () => {
    const server = connect();
    server.key = "";
    await assert.rejects(() => api.description("back-1"), api.NoKey);
    server.key = "late-key";
    await api.description("back-1");
    assert.equal(server.asked[0].authorization, "late-key");
  });
});

describe("requests", () => {
  it("update sends 50 ids at most at a time", async () => {
    const server = connect();
    await api.update(Array.from({ length: 120 }, (_, nth) => `id-${nth}`), { priority: 1 });
    assert.deepEqual(server.asked.map((request) => request.variables.ids.length), [50, 50, 20]);
  });

  it("teams follows the pages of the answer", async () => {
    const pages = [
      { nodes: [{ id: "a", states: { nodes: [] }, members: { nodes: [] }, cycles: { nodes: [] } }],
        pageInfo: { hasNextPage: true, endCursor: "next" } },
      { nodes: [{ id: "b", states: { nodes: [] }, members: { nodes: [] }, cycles: { nodes: [] } }],
        pageInfo: { hasNextPage: false, endCursor: "end" } },
    ];
    const cursors = [];
    connect(async (_url, options) => {
      const { variables } = JSON.parse(options.body);
      cursors.push(variables.after);
      return { status: 200, json: async () => ({ data: { teams: pages[variables.after ? 1 : 0] } }) };
    });
    assert.deepEqual((await api.teams(["a", "b"])).map((team) => team.id), ["a", "b"]);
    assert.deepEqual(cursors, [undefined, "next"]);
  });

  it("update says how many issues changed when a later request fails", async () => {
    let requests = 0;
    const server = tracker();
    const down = { status: 200, json: async () => ({ errors: [{ message: "Down" }] }) };
    connect(async (url, options) => (++requests === 2 ? down : server.fetch(url, options)));
    await assert.rejects(() => api.update(Array.from({ length: 80 }, (_, nth) => `id-${nth}`), { priority: 1 }),
      /^Error: 50 of 80 issues changed, then: Down$/);
  });

  it("tells a rate limit from other refusals", async () => {
    const refusal = { errors: [{ message: "Rate limit exceeded", extensions: { code: "RATELIMITED" } }] };
    connect(async () => ({ status: 400, json: async () => refusal }));
    await assert.rejects(() => api.description("back-1"), api.RateLimited);
  });

  it("issueLabels reads every label of one issue", async () => {
    const server = connect();
    server.allLabels = { "back-1": [{ id: "l1", name: "One", color: "#ffffff", parent: null }] };
    assert.deepEqual((await api.issueLabels("back-1")).map((label) => label.id), ["l1"]);
  });

  it("reads an issue without a description as empty, and lists its comments oldest first", async () => {
    connect(answeringAll({ issue: { description: null, comments: { nodes: [
      { id: "c2", createdAt: "2026-11-21T09:00:00.000Z" }, { id: "c1", createdAt: "2026-11-20T09:00:00.000Z" },
    ] } } }));
    const { description, comments } = await api.descriptionAndComments("back-1");
    assert.deepEqual([description, comments.map((one) => one.id)], ["", ["c1", "c2"]]);
  });

  it("fails when the tracker refuses a comment or an update", async () => {
    connect(answeringAll({ commentCreate: { success: false } }));
    await assert.rejects(() => api.comment("back-1", "Looks good"), /^Error: Linear refused the comment$/);
    connect(answeringAll({ issueBatchUpdate: { success: false } }));
    await assert.rejects(() => api.update(["back-1"], { priority: 1 }), /^Error: Linear refused the update$/);
  });

  it("reopens a resolved comment by its id", async () => {
    const server = connect();
    await api.changeComment("unresolve", "c1");
    assert.deepEqual(server.asked.map(({ kind, variables }) => [kind, variables]),
      [["comment-unresolve", { id: "c1" }]]);
  });

  it("mergeDetails names the reviewers who decided, and leaves out a merge request without its changes", async () => {
    const server = connect();
    const url = "https://github.com/example/shop/pull/7";
    server.details = [
      { url, diffStats: { fileCount: 3, additions: 10, deletions: 2 }, reviewerStates: [
        { lastSubmittedDecision: "approved", reviewer: { displayName: "lea", name: "Lea Moreau" } },
        { lastSubmittedDecision: "changesRequested", reviewer: { displayName: null, name: "Marc Petit" } },
        { lastSubmittedDecision: "pending", reviewer: { displayName: "sam", name: "Sam Roy" } },
        { lastSubmittedDecision: null, reviewer: { displayName: "ines", name: "Ines Faure" } },
        { lastSubmittedDecision: "approved", reviewer: null },
      ] },
      { url: "https://github.com/example/shop/pull/8", diffStats: null, reviewerStates: [] },
    ];
    assert.deepEqual(await api.mergeDetails([7, 8], ["shop"]), [{ url, files: 3, added: 10, removed: 2,
      reviewers: [{ name: "lea", approved: true }, { name: "Marc Petit", approved: false }] }]);
  });

  it("changeComment fails unless the field of its own mutation reports success", async () => {
    connect(async () => ({ status: 200, json: async () => ({ data: { commentResolve: { success: false } } }) }));
    await assert.rejects(() => api.changeComment("resolve", "c1"), /refused/);
    connect(async () => ({ status: 200, json: async () => ({ data: { commentUpdate: { success: true } } }) }));
    await assert.rejects(() => api.changeComment("resolve", "c1"), /refused/);
    await api.changeComment("edit", "c1", "new");
  });
});

describe("the tracker's pages", () => {
  beforeEach(() => reset());

  it("opens one in its app under its own scheme, and encodes a team's key", async () => {
    await openPage("https://linear.app/team/BACK/cycle/12");
    assert.deepEqual(host.ran.map((ran) => [ran.command, ran.args[0]]),
      [["open", "linear://linear.app/team/BACK/cycle/12"]]);
    host.ran.length = 0;
    await composeIssue(partial({ key: "A/B?" }));
    assert.equal(host.ran[0].args[0], "linear://linear.app/team/A%2FB%3F/new?assignee=me");
  });

  it("notifies when nothing opens the page", async () => {
    reset({ exec: () => ({ code: 1 }) });
    assert.equal(await openPage("https://linear.app/x"), false);
    assert.match(host.notes[0].title, /^Could not open https:\/\/linear\.app\/x/);
  });

  it("treats a system it does not know as Linux", () => {
    reset({ platform: "freebsd" });
    assert.match(keySetup().how, /keyring/);
  });
});

describe("what is kept between runs", () => {
  beforeEach(() => reset());

  it("returns the fallback for a missing, corrupt or misshapen entry", () => {
    assert.deepEqual(readCache("teams", []), []);
    host.stored["cache.v1.teams"] = "{ nope";
    assert.deepEqual(readCache("teams", []), []);
    host.stored["cache.v1.teams"] = '{"a":1}';
    assert.deepEqual(readCache("teams", []), []);
    host.stored["cache.v1.projects"] = "[1]";
    assert.deepEqual(readCache("projects", {}), {});
    writeCache("teams", [["a", 1]]);
    assert.deepEqual(readCache("teams", []), [["a", 1]]);
  });

  it("does not read what an older version kept", () => {
    host.stored["cache.teams"] = "[[1]]";
    assert.deepEqual(readCache("teams", []), []);
  });
});

describe("requests of the panel's popups", () => {
  beforeEach(() => reset());

  it("two asks within one millisecond are told apart", () => {
    ask({ ids: ["a"], kind: "open" });
    const first = latestRequest().at;
    ask({ ids: ["b"], kind: "open" });
    assert.ok(latestRequest().at > first);
  });
});

describe("an answer of another shape", () => {
  /** Returns a fetch that answers every request with `data`. */
  const answering = (data) => async () => ({ ok: true, status: 200, json: async () => ({ data }) });

  it("names the list it lacks, instead of failing later where the list is read", async () => {
    connect(answering({ viewer: { id: "me", teams: { nodes: [] }, cycle: { nodes: [] } } }));
    await assert.rejects(() => api.issues({ cycle: {}, all: null }),
      /^Error: Linear answered without viewer\.all\.nodes$/);
    connect(answering({ teams: { nodes: [{ id: "team-back", states: { nodes: [] } }] } }));
    await assert.rejects(() => api.teams(["team-back"]), /Linear answered without a team's members\.nodes/);
    connect(answering({ issue: null }));
    await assert.rejects(() => api.stateHistory("back-1"), /Linear answered without issue\.stateHistory\.nodes/);
    await assert.rejects(() => api.description("back-1"), /Linear answered without issue$/);
  });
});
