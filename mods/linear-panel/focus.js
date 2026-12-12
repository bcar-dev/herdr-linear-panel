import { settings } from "herdr";
import { required } from "./lib/required.js";

/**
 * shortcut: Herdr moves the keyboard focus a few milliseconds after an event such as a popup closing or a field
 * showing, and it does not report when. A focus requested once may be lost, so it is requested again after each of
 * these delays, in milliseconds. Drop them once Herdr returns the keyboard focus by itself when an overlay closes, and
 * focuses a new field or popup on the first request.
 */
export const FOCUS_RETRY_MS = Object.freeze([1, 8, 30, 120, 250]);

/**
 * Returns how many window pixels one pixel of a style takes, which is the person's zoom. Herdr scales every length a
 * mod gives it, and gives the places of the pointer and of elements in window pixels. A place read from an event is
 * divided by the zoom before the mod gives it back as a length. A length is multiplied by the zoom before it is
 * compared with such a place.
 */
export function zoom() {
  return Number(settings().zoom) || 1;
}

/**
 * @param {Context} context
 * @param {() => void} focus
 * @param {(context: Context) => void} [done]
 */
export function focusSoon(context, focus, done) {
  for (const delay of FOCUS_RETRY_MS) {
    context.timer.after(delay, focus);
  }
  if (done) context.timer.after(required(FOCUS_RETRY_MS.at(-1), "the last focus delay"), done);
}

/**
 * Gives a popup the keyboard at once, and again after each delay of FOCUS_RETRY_MS in case it was not ready.
 * @param {{ focus(): void }} target
 * @param {Context} context
 */
export function takeKeyboard(target, context) {
  target.focus();
  focusSoon(context, () => target.focus());
}
