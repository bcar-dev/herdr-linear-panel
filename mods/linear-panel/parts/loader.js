import { NoKey, RateLimited } from "../api.js";
import { MIN_SPIN_MS, RELOAD_RESULT_MS } from "../config.js";
import { ReloadPhase } from "./reload-look.js";
import { errorMessage } from "../lib/text.js";

const MINUTE_MS = 60_000;
const RATE_LIMIT_PAUSE_MS = 10 * MINUTE_MS;

/**
 * Runs the loads of the panel's issues and holds the phase of the reload button. One load runs at a time. A load
 * requested meanwhile runs once the current one ends. The button shows its busy look for at least MIN_SPIN_MS, and as
 * long as a load or a change is under way. This file calls that look spinning, though nothing turns. The button then
 * shows how the load went for RELOAD_RESULT_MS. The panel passes in the load itself. This class draws nothing.
 */
export class Loader {
  hasQueuedReload = false;
  /** @type {string | null} */
  loadError = null;
  loadedAt = 0;
  loading = false;
  needsKey = false;
  spinning = false;
  spinStartedAt = 0;
  /** How the last spin ended, as a ReloadPhase, while the button shows it. Null otherwise. @type {string | null} */
  result = null;
  /** Counts the spins, so the timer of an old result does not clear a newer one. @private */
  spins = 0;
  /** Whether a change failed during this spin. The button then ends on a warning. @private */
  changeFailed = false;
  changesUnderWay = 0;
  /** Until this time the timer skips its reloads, because the tracker rate-limited the panel. */
  pausedUntil = 0;

  /** @param {(context: Context) => Promise<unknown>} load */
  constructor(load) {
    this.load = load;
  }

  startSpinner() {
    if (this.spinning) return;
    this.spinning = true;
    this.spinStartedAt = Date.now();
    this.result = null;
    this.changeFailed = false;
    this.spins++;
  }

  /** Returns the ReloadPhase the reload button shows. */
  reloadPhase() {
    return this.spinning ? ReloadPhase.BUSY : this.result ?? ReloadPhase.IDLE;
  }

  /**
   * Ends the spin, and shows how the load went for RELOAD_RESULT_MS.
   * @param {Context} context
   * @private
   */
  endSpin(context) {
    this.spinning = false;
    this.result = this.loadError || this.needsKey || this.changeFailed ? ReloadPhase.FAILED : ReloadPhase.DONE;
    const spin = this.spins;
    context.timer.after(RELOAD_RESULT_MS, (later) => {
      if (this.spins !== spin || this.spinning) return;
      this.result = null;
      later.notify();
    });
  }

  /**
   * Stops the spinner once it has shown long enough, unless a load or a change is still under way. A quiet reload
   * that ends must not hide the spinner of a change still under way.
   * @param {Context} context
   */
  stopSpinner(context) {
    const isIdle = () => !this.loading && !this.changesUnderWay;
    if (!this.spinning || !isIdle()) return;
    const remainingMs = this.spinStartedAt + MIN_SPIN_MS - Date.now();
    if (remainingMs <= 0) {
      this.endSpin(context);
      return;
    }
    context.timer.after(remainingMs, (context) => {
      if (!isIdle()) return;
      this.endSpin(context);
      context.notify();
    });
  }

  /** Notes a change that failed while the button spins. The button then ends on a warning instead of a check. */
  noteFailedChange() {
    if (this.spinning) this.changeFailed = true;
  }

  beginChange(quiet = false) {
    if (!quiet) this.startSpinner();
    this.changesUnderWay++;
  }

  endChange() {
    this.changesUnderWay--;
  }

  /**
   * Reloads the issues with the spinner. The handler of a click or a key that requests a reload must call
   * `context.notify()` to show the spinner.
   * @param {Context} context
   */
  reload(context) {
    this.startSpinner();
    this.startLoad(context);
  }

  /**
   * Reloads the issues without the spinner, for the reloads the user did not ask for: those of the timer, and those
   * that read back a change made on a page.
   * @param {Context} context
   */
  reloadQuietly(context) {
    this.startLoad(context);
  }

  /** @private @param {Context} context */
  startLoad(context) {
    if (this.loading) {
      this.hasQueuedReload = true;
      return;
    }
    this.loading = true;
    this.loadedAt = Date.now();
    context.spawn(async (context) => {
      /** @type {unknown} */
      let failure;
      try {
        await this.load(context);
      } catch (error) {
        failure = error;
      }
      this.endLoad(failure, context);
    });
  }

  /**
   * @param {unknown} failure Undefined when the load went well.
   * @param {Context} context
   * @private
   */
  endLoad(failure, context) {
    this.needsKey = failure instanceof NoKey;
    this.loadError = failure === undefined || this.needsKey ? null : errorMessage(failure);
    if (this.loadError) console.error("Could not load the issues", failure);
    if (failure instanceof RateLimited) {
      this.pausedUntil = Date.now() + RATE_LIMIT_PAUSE_MS;
      this.loadError += ` The panel reloads on its own again in ${RATE_LIMIT_PAUSE_MS / MINUTE_MS} minutes.`;
    }
    this.loading = false;
    if (this.hasQueuedReload) {
      this.hasQueuedReload = false;
      this.reloadQuietly(context);
    } else if (this.spinning) {
      this.stopSpinner(context);
    }
    context.notify();
  }
}
