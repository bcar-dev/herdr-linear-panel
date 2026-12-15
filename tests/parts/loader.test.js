import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NoKey } from "../../mods/linear-panel/api.js";
import { MIN_BUSY_MS, RELOAD_RESULT_MS } from "../../mods/linear-panel/config.js";
import { Loader } from "../../mods/linear-panel/parts/loader.js";
import { ReloadPhase } from "../../mods/linear-panel/enums.js";
import { fakeContext } from "../host/mount.js";

/**
 * Starts a change on the loader that lasts until the returned function ends it, with a failure or not.
 * @param {Loader} subject
 * @param {ReturnType<typeof fakeContext>} context
 * @param {{ quiet?: boolean, readBack?: boolean }} [options]
 */
function change(subject, context, options = {}) {
  /** @type {(failure?: Error) => void} */
  let end = () => {};
  const failures = [];
  subject.change(context, () => new Promise((resolve, reject) => {
    end = (failure) => (failure ? reject(failure) : resolve(undefined));
  }), { ...options, onFailure: (error) => failures.push(error) });
  /** @param {Error} [failure] */
  const finish = async (failure) => {
    end(failure);
    await context.idle();
  };
  return { failures, end: finish };
}

/** Returns a loader whose loads wait until `finish(failure)` ends the oldest one still running. */
function loader() {
  const context = fakeContext();
  const running = [];
  let loads = 0;
  const subject = new Loader(() => {
    loads++;
    return /** @type {Promise<void>} */ (new Promise((resolve, reject) =>
      running.push((failure) => (failure ? reject(failure) : resolve()))));
  });
  const finish = async (failure) => {
    running.shift()(failure);
    await context.idle();
  };
  return { subject, context, finish, loads: () => loads };
}

describe("the loader", () => {
  it("runs one load at a time, and a load asked meanwhile once, after it", async () => {
    const { subject, context, finish, loads } = loader();
    subject.reload(context);
    subject.reloadQuietly(context);
    subject.reloadQuietly(context);
    assert.equal(loads(), 1);
    await finish();
    assert.equal(loads(), 2);
    await finish();
    assert.equal(loads(), 2);
    assert.ok(!subject.loading);
  });

  it("keeps the busy look a moment after a quick load, and shows none for a quiet one", async () => {
    const { subject, context, finish } = loader();
    subject.reload(context);
    await finish();
    assert.ok(subject.busy);
    context.elapse();
    assert.ok(!subject.busy);
    subject.reloadQuietly(context);
    assert.ok(!subject.busy);
    await finish();
  });

  it("ends the busy look at once on a check after a load slower than its shortest stretch", async (testContext) => {
    testContext.mock.timers.enable({ apis: ["Date"], now: Date.now() });
    const { subject, context, finish } = loader();
    subject.reload(context);
    testContext.mock.timers.tick(MIN_BUSY_MS);
    await finish();
    assert.equal(subject.phase, ReloadPhase.DONE);
    assert.deepEqual(context.timers.map(({ ms }) => ms), [RELOAD_RESULT_MS]);
  });

  it("keeps the busy look past its shortest stretch while a change begun meanwhile is under way", async () => {
    const { subject, context, finish } = loader();
    subject.reload(context);
    await finish();
    const quiet = change(subject, context, { quiet: true });
    context.elapse();
    assert.ok(subject.busy);
    await quiet.end();
    context.elapse();
    assert.equal(subject.phase, ReloadPhase.DONE);
  });

  it("keeps the busy look of a change while a quiet load ends, and stops it once the change ends", async () => {
    const { subject, context, finish } = loader();
    const loud = change(subject, context);
    subject.reloadQuietly(context);
    await finish();
    context.elapse();
    assert.ok(subject.busy);
    await loud.end();
    context.elapse();
    assert.ok(!subject.busy);
  });

  it("ends the busy look on a warning when a change fails, and hands the error on", async () => {
    const { subject, context } = loader();
    const failing = change(subject, context);
    const error = new Error("Refused");
    await failing.end(error);
    context.elapse();
    assert.deepEqual([subject.phase, failing.failures], [ReloadPhase.FAILED, [error]]);
  });

  it("reads a change back with a reload as quiet as the change", async () => {
    const { subject, context, finish, loads } = loader();
    await change(subject, context, { quiet: true, readBack: true }).end();
    assert.deepEqual([loads(), subject.busy], [1, false]);
    await finish();
    await change(subject, context, { readBack: true }).end();
    assert.deepEqual([loads(), subject.busy], [2, true]);
  });

  it("tells a missing key from an error, and forgets both once a load goes well", async () => {
    const { subject, context, finish } = loader();
    subject.reloadQuietly(context);
    await finish(new NoKey());
    assert.deepEqual([subject.needsKey, subject.loadError], [true, null]);
    subject.reloadQuietly(context);
    await finish(new Error("Rate limited"));
    assert.deepEqual([subject.needsKey, subject.loadError], [false, "Rate limited"]);
    subject.reloadQuietly(context);
    await finish();
    assert.deepEqual([subject.needsKey, subject.loadError], [false, null]);
  });
});
