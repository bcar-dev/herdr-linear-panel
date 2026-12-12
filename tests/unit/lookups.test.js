import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AskedKeys, Lookups, PENDING } from "../../mods/linear-panel/lib/lookups.js";

describe("AskedKeys", () => {
  it("fetches each key once, and returns undefined when every key was asked", async () => {
    const asked = new AskedKeys();
    const fetchedKeys = [];
    const fetch = async (newKeys) => {
      fetchedKeys.push(newKeys);
      return "done";
    };
    assert.equal(await asked.once(["a", "b", "a"], fetch), "done");
    assert.equal(await asked.once(["a", "c"], fetch), "done");
    assert.equal(asked.once(["a", "b", "c"], fetch), undefined);
    assert.deepEqual(fetchedKeys, [["a", "b"], ["c"]]);
  });

  it("forgets the keys of a fetch that fails, and passes the failure on", async () => {
    const asked = new AskedKeys();
    await assert.rejects(asked.once(["a"], async () => { throw new Error("Offline"); }), /Offline/);
    assert.equal(await asked.once(["a"], async () => "again"), "again");
  });
});

describe("Lookups", () => {
  it("returns PENDING while the first answer is awaited, then the answer", async () => {
    const lookups = new Lookups();
    assert.equal(lookups.get("a"), undefined);
    const pending = lookups.ask("a", async () => 3);
    assert.equal(lookups.get("a"), PENDING);
    await pending;
    assert.equal(lookups.get("a"), 3);
    assert.equal(lookups.ask("a", async () => 4), undefined);
  });

  it("asks again once the answer is older than `since`, and keeps the old answer meanwhile", async () => {
    const lookups = new Lookups();
    await lookups.ask("a", async () => 3);
    const again = lookups.ask("a", async () => 4, Date.now() + 1);
    assert.equal(lookups.get("a"), 3);
    await again;
    assert.equal(lookups.get("a"), 4);
  });

  it("lists each answer by its id, a pending one as PENDING", async () => {
    const lookups = new Lookups();
    await lookups.ask("a", async () => 3);
    const pending = lookups.ask("b", async () => 4);
    assert.deepEqual([...lookups.answers()], [["a", 3], ["b", PENDING]]);
    await pending;
  });

  it("asks again for an id it was told to forget, however recent its answer", async () => {
    const lookups = new Lookups();
    await lookups.ask("a", async () => 3);
    lookups.forget("a");
    assert.equal(lookups.get("a"), undefined);
    await lookups.ask("a", async () => 4);
    assert.equal(lookups.get("a"), 4);
  });

  it("forgets an id whose fetch failed, so the next lookup asks again", async () => {
    const lookups = new Lookups();
    await assert.rejects(lookups.ask("a", async () => { throw new Error("Offline"); }), /Offline/);
    assert.equal(lookups.get("a"), undefined);
    await lookups.ask("a", async () => 5);
    assert.equal(lookups.get("a"), 5);
  });
});
