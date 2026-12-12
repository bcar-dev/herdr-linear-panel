import { registerHooks } from "node:module";
import { host } from "./herdr.js";

/**
 * The stand-ins beside this file for the modules that Herdr gives a mod. Node loads this file before the tests with
 * `--import`, and the resolve hook below maps each of these module names to its stand-in.
 */
const STAND_INS = { herdr: "./herdr.js", "gpui-kit": "./gpui-kit.js", "gpui-base": "./gpui-base.js" };

registerHooks({
  resolve(specifier, context, next) {
    const file = STAND_INS[specifier];
    return file ? { url: new URL(file, import.meta.url).href, shortCircuit: true } : next(specifier, context);
  },
});

/**
 * The `localStorage` global that a mod finds in Herdr, kept in the fake app's `stored`. This file also sets the `fetch`
 * global. It sends what the mod writes to `console.error` to the fake app's `logged`, where a test can read it, instead
 * of the test's output.
 */
const storage = {
  getItem: (key) => host.stored[key] ?? null,
  setItem: (key, value) => { host.stored[key] = String(value); },
};
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
globalThis.fetch = (url, options) => host.fetch(url, options);
console.error = (...values) => { host.logged.push(values); };
