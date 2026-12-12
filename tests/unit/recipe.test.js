import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";

const ROOT = new URL("../..", import.meta.url).pathname;
const MOD = join(ROOT, "mods", "linear-panel");

/** @param {string} directory */
function sources(directory) {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return sources(path);
      return entry.name.endsWith(".js") ? [readFileSync(path, "utf8")] : [];
    });
}

it("names only constants the mod has, with the values it gives them", () => {
  const code = sources(MOD)
    .join("\n");
  /**
   * The constants that RECIPE.md names, with the values it gives them. RECIPE.md describes the mod down to some of its
   * constants, and each one it names must exist with that value.
   */
  const named = [...readFileSync(join(ROOT, "RECIPE.md"), "utf8")
    .matchAll(/`(\w+)(?:\.(\w+))? = ([^`]+)`/g)];
  assert.ok(named.length);
  /**
   * The constants that RECIPE.md names and the code lacks. RECIPE.md writes a constant as `NAME = value`, and a step of
   * a scale as `Scale.STEP = value`. The code writes such a step as `STEP: value` in the scale's object.
   */
  const missing = named
    .filter(([, name, step, value]) => !code.includes(step ? `${step}: ${value}` : `${name} = ${value}`))
    .map(([written]) => written);
  assert.deepEqual(missing, []);
});
