import { focused, run } from "herdr";
import { HerdrCommand } from "../herdr-names.js";

/** The delay is long enough that a pointer only crossing the panel takes no key from the terminal. */
export const HOVER_FOCUS_MS = 150;

/** Gives the panel the keyboard while the pointer rests on it, and gives it back when the pointer leaves. */
export class Keyboard {
  /**
   * Each visit of the pointer is a new object, so the timer of an earlier visit does nothing.
   * @private @type {object | null}
   */
  visit = null;

  /**
   * @param {FocusHandle} handle
   * @param {() => boolean} isBusy Returns true while a popup or a text field of the panel uses the keyboard, which then
   *   stays where it is.
   */
  constructor(handle, isBusy) {
    /** @private */
    this.handle = handle;
    /** @private */
    this.isBusy = isBusy;
  }

  /**
   * @param {boolean} hovered
   * @param {Context} context
   */
  hover(hovered, context) {
    const visit = hovered ? {} : null;
    this.visit = visit;
    if (!visit) {
      this.giveBack();
      return;
    }
    context.timer.after(HOVER_FOCUS_MS, () => {
      if (this.visit === visit && !this.isBusy()) this.handle.focus();
    });
  }

  /** @private */
  giveBack() {
    if (this.isBusy() || !this.handle.is_focused()) return;
    const current = focused();
    if (current?.pane) run(HerdrCommand.PANE_FOCUS, { pane: current.pane });
    else if (current?.terminal) run(HerdrCommand.PANE_FOCUS, { terminal: current.terminal });
  }
}
