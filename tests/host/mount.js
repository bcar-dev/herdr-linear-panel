import { host } from "./herdr.js";
import Mod from "../../mods/linear-panel/main.js";

/**
 * Returns a stand-in for the context that Herdr passes to every callback. It has the members the mod calls, not every
 * member of Herdr's context. A test waits for its tasks with `idle()`. Its timers do not run by themselves, and a test
 * runs them with `elapse()` and `tick()`.
 */
export function fakeContext() {
  const context = /** @type {FakeContext} */ (/** @type {unknown} */ ({
    notified: 0,
    stopped: false,
    clipboard: null,
    timers: [],
    notify() { context.notified++; },
    stop_propagation() { context.stopped = true; },
    write_to_clipboard(text) { context.clipboard = text; },
    bind_keys(bindings) { host.bound.push(...bindings); return bindings.length; },
    focus_handle() {
      const handle = { focused: 0, focus() { handle.focused++; }, is_focused: () => handle.focused > 0 };
      return handle;
    },
    running: 0,
    spawn(task) {
      context.running++;
      Promise.resolve(task(context)).finally(() => { context.running--; });
    },
    timer: {
      after(ms, run) { context.timers.push({ ms, run }); },
      every(ms, run) { context.timers.push({ ms, run, repeats: true }); },
    },
    /**
     * Waits until the spawned tasks have ended. Every answer of the fake app settles within one turn of the event loop,
     * so the wait ends once two turns leave the number of running tasks unchanged.
     */
    async idle() {
      const turn = () => new Promise((resolve) => setImmediate(resolve));
      for (let before = -1; before !== context.running;) {
        before = context.running;
        await turn();
        await turn();
      }
    },
    /** True once Herdr has closed the copy. Its timers then stop, as they do in Herdr. */
    closed: false,
    /** Runs the one-shot timers that are waiting, or only those due within `ms` milliseconds. */
    elapse(ms = Infinity) {
      const due = context.timers.filter((timer) => !timer.repeats && timer.ms <= ms);
      context.timers = context.timers.filter((timer) => !due.includes(timer));
      if (!context.closed) {
        for (const timer of due) {
          timer.run(context);
        }
      }
    },
    /** Runs the repeating timers once. */
    tick() {
      if (!context.closed) {
        for (const timer of context.timers.filter((timer) => timer.repeats)) {
          timer.run(context);
        }
      }
    },
  }));
  return context;
}

/**
 * Starts one copy of the mod in the fake app with those props, the way Herdr starts it, and returns `{ view, context,
 * draw() }`. `draw()` renders the copy and returns the root element. `view` is there for `view.close()`, which Herdr
 * calls when the copy goes away, and for the tests that read or set `view.part` directly. `props()` returns the props
 * of the running copy. `draw()`, the context and an event sent to the root element set those props first. The root
 * element records its copy for that, and `send` in elements.js reads it. Reading `view.part` does not set the props.
 * @param {unknown} [props]
 * @return {Mounted}
 */
export function mount(props) {
  const context = fakeContext();
  const view = new Mod();
  const close = view.close.bind(view);
  const asThisCopy = (run) => (...args) => {
    host.props = props;
    return run(...args);
  };
  view.close = asThisCopy(() => { context.closed = true; return close(); });
  asThisCopy(() => view.init(props, context))();
  const draw = asThisCopy(() => {
    const root = view.render(context);
    Object.assign(root.$, { copy: props ?? null });
    return root;
  });
  return { view: /** @type {Mounted["view"]} */ (/** @type {unknown} */ (view)), context, draw };
}

/**
 * Mounts the copy of the mod that Herdr starts for an overlay the mod opened. `nth` picks the overlay, and the latest
 * one is the default. The copy's props hold the overlay's id.
 */
export function mountOverlay(nth = host.overlays.length - 1) {
  const overlay = host.overlays[nth];
  return { overlay, ...mount({ ...overlay.props, overlay: overlay.id }) };
}
