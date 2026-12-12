import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NoKey } from "../../mods/linear-panel/api.js";
import { MIN_SPIN_MS, RELOAD_RESULT_MS } from "../../mods/linear-panel/config.js";
import { Loader } from "../../mods/linear-panel/parts/loader.js";
import { ReloadPhase } from "../../mods/linear-panel/parts/reload-look.js";
import { fakeContext } from "../host/mount.js";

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

  it("keeps the spinner a moment after a quick load, and shows none for a quiet one", async () => {
    const { subject, context, finish } = loader();
    subject.reload(context);
    await finish();
    assert.ok(subject.spinning);
    context.elapse();
    assert.ok(!subject.spinning);
    subject.reloadQuietly(context);
    assert.ok(!subject.spinning);
    await finish();
  });

  it("ends the spinner at once on a check after a load slower than its shortest turn", async (testContext) => {
    testContext.mock.timers.enable({ apis: ["Date"], now: Date.now() });
    const { subject, context, finish } = loader();
    subject.reload(context);
    testContext.mock.timers.tick(MIN_SPIN_MS);
    await finish();
    assert.equal(subject.reloadPhase(), ReloadPhase.DONE);
    assert.deepEqual(context.timers.map(({ ms }) => ms), [RELOAD_RESULT_MS]);
  });

  it("keeps the spinner past its shortest turn while a change begun meanwhile is under way", async () => {
    const { subject, context, finish } = loader();
    subject.reload(context);
    await finish();
    subject.beginChange(true);
    context.elapse();
    assert.ok(subject.spinning);
    subject.endChange();
    subject.stopSpinner(context);
    context.elapse();
    assert.equal(subject.reloadPhase(), ReloadPhase.DONE);
  });

  it("keeps the spinner of a change while a quiet load ends, and stops it once the change ends", async () => {
    const { subject, context, finish } = loader();
    subject.beginChange();
    subject.reloadQuietly(context);
    await finish();
    context.elapse();
    assert.ok(subject.spinning);
    subject.endChange();
    subject.stopSpinner(context);
    context.elapse();
    assert.ok(!subject.spinning);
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
