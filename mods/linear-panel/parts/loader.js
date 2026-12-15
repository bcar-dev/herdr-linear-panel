import { NoKey, RateLimited } from "../api.js";
import { MIN_BUSY_MS, RELOAD_RESULT_MS } from "../config.js";
import { ReloadPhase } from "../enums.js";
import { errorMessage } from "../lib/text.js";

const MINUTE_MS = 60_000;
const RATE_LIMIT_PAUSE_MS = 10 * MINUTE_MS;

/**
 * Runs the loads of the panel's issues and its changes to them, and holds the phase of the reload button. One load
 * runs at a time. A load requested meanwhile runs once the current one ends. The button shows its busy look for at
 * least MIN_BUSY_MS, and as long as a load or a change is under way. The button then shows how the load and the
 * changes went for RELOAD_RESULT_MS. The panel passes in the load itself. This class draws nothing.
 */
export class Loader {
  hasQueuedReload = false;
  /** @type {string | null} */
  loadError = null;
  loadedAt = 0;
  loading = false;
  needsKey = false;
  /** The reload button's phase. @type {ReloadPhase} */
  phase = ReloadPhase.IDLE;
  /** @private */
  busySince = 0;
  /** Counts the busy stretches, so the timer of an old result does not clear a newer one. @private */
  busyStretches = 0;
  /** Whether a change failed during this busy stretch. The button then ends on a warning. @private */
  changeFailed = false;
  /** @private */
  changesUnderWay = 0;
  /** Until this time the timer skips its reloads, because the tracker rate-limited the panel. */
  pausedUntil = 0;

  /** @param {(context: Context) => Promise<unknown>} load */
  constructor(load) {
    this.load = load;
  }

  get busy() {
    return this.phase === ReloadPhase.BUSY;
  }

  /** @private */
  startBusy() {
    if (this.busy) return;
    this.phase = ReloadPhase.BUSY;
    this.busySince = Date.now();
    this.changeFailed = false;
    this.busyStretches++;
  }

  /**
   * Ends the busy look, and shows how the load went for RELOAD_RESULT_MS.
   * @param {Context} context
   * @private
   */
  endBusy(context) {
    this.phase = this.loadError || this.needsKey || this.changeFailed ? ReloadPhase.FAILED : ReloadPhase.DONE;
    const stretch = this.busyStretches;
    context.timer.after(RELOAD_RESULT_MS, (later) => {
      if (this.busyStretches !== stretch) return;
      this.phase = ReloadPhase.IDLE;
      later.notify();
    });
  }

  /**
   * Ends the busy look once it has shown long enough, unless a load or a change is still under way. A quiet reload
   * that ends must not end the busy look of a change still under way.
   * @param {Context} context
   * @private
   */
  stopBusy(context) {
    const isIdle = () => !this.loading && !this.changesUnderWay;
    if (!this.busy || !isIdle()) return;
    const remainingMs = this.busySince + MIN_BUSY_MS - Date.now();
    if (remainingMs <= 0) {
      this.endBusy(context);
      return;
    }
    context.timer.after(remainingMs, (context) => {
      if (!isIdle()) return;
      this.endBusy(context);
      context.notify();
    });
  }

  /**
   * Runs a change to the issues in the background. Unless `quiet`, the button shows its busy look from now on. The busy
   * look lasts until the change ends, and with `readBack`, until the reload that then reads the change back ends too.
   * The reload is quiet when the change is. A change that fails while the button is busy ends the busy look on a
   * warning instead of a check. `work` fails by throwing, and `onFailure` receives the error before the reload starts.
   * @param {Context} context
   * @param {(context: Context) => Promise<unknown>} work
   * @param {{ quiet?: boolean, readBack?: boolean, onFailure: (error: unknown) => void }} options
   */
  change(context, work, { quiet = false, readBack = false, onFailure }) {
    if (!quiet) this.startBusy();
    this.changesUnderWay++;
    context.spawn(async (context) => {
      try {
        await work(context);
      } catch (error) {
        if (this.busy) this.changeFailed = true;
        onFailure(error);
      } finally {
        this.changesUnderWay--;
        if (!readBack) this.stopBusy(context);
        else if (quiet) this.reloadQuietly(context);
        else this.reload(context);
        context.notify();
      }
    });
  }

  /**
   * Reloads the issues with the busy look. The handler of a click or a key that requests a reload must call
   * `context.notify()` to show it.
   * @param {Context} context
   */
  reload(context) {
    this.startBusy();
    this.startLoad(context);
  }

  /**
   * Reloads the issues without the busy look, for the reloads the user did not ask for: those of the timer, and those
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
    } else if (this.busy) {
      this.stopBusy(context);
    }
    context.notify();
  }
}
