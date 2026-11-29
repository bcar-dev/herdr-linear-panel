// When the panel loads its issues, and when its spinner shows. One load runs at a time: a load requested meanwhile
// runs once that one ends. The spinner stays for at least MIN_SPIN_MS, and while a load or a change is under way. The
// panel passes in the load itself; this file draws nothing
import { NoKey, RateLimited } from "../api.js";
import { MIN_SPIN_MS } from "../config.js";
import { errorMessage } from "../lib/text.js";

const MINUTE_MS = 60_000;
const RATE_LIMIT_PAUSE_MS = 10 * MINUTE_MS;

export class Loader {
  hasQueuedReload = false;
  /** @type {string | null} */
  loadError = null;
  loadedAt = 0;
  loading = false;
  needsKey = false;
  spinning = false;
  spinStartedAt = 0;
  changesUnderWay = 0;
  /** Until this time the timer skips its reloads, because the tracker rate-limited the panel */
  pausedUntil = 0;

  /** @param {(context: Context) => Promise<unknown>} load */
  constructor(load) {
    this.load = load;
  }

  startSpinner() {
    if (this.spinning) return;
    this.spinning = true;
    this.spinStartedAt = Date.now();
  }

  /**
   * Stops the spinner once it has shown long enough, unless a load or a change is still under way: a quiet reload
   * that ends must not hide the spinner of a change that has not
   * @param {Context} context
   */
  stopSpinner(context) {
    const isIdle = () => !this.loading && !this.changesUnderWay;
    if (!isIdle()) return;
    const remainingMs = this.spinStartedAt + MIN_SPIN_MS - Date.now();
    if (remainingMs <= 0) {
      this.spinning = false;
      return;
    }
    context.timer.after(remainingMs, (context) => {
      if (!isIdle()) return;
      this.spinning = false;
      context.notify();
    });
  }

  beginChange(quiet = false) {
    if (!quiet) this.startSpinner();
    this.changesUnderWay++;
  }

  endChange() {
    this.changesUnderWay--;
  }

  /**
   * Reloads the issues with the spinner. A click or a key that asks for a reload must context.notify() to show the
   * spinner
   * @param {Context} context
   */
  reload(context) {
    this.startSpinner();
    this.startLoad(context);
  }

  /**
   * For the reloads the user did not ask for: the timer, reading back a change made on a page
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
   * @param {unknown} failure undefined when the load went well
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
