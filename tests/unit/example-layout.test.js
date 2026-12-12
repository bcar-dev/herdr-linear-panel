import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { MOD } from "../../mods/linear-panel/config.js";
import { SLOT } from "../../mods/linear-panel/tracker.js";

const file = new URL(`../../mods/${MOD}/examples/main-linear.json`, import.meta.url);
/** The example layout that a person can copy. It must hold the two blocks the mod needs, and no one's own settings. */
const layout = JSON.parse(readFileSync(file, "utf8"));

function* nodes(node) {
  yield node;
  for (const child of node.children ?? []) {
    yield* nodes(child);
  }
}
function byId(id) {
  return [...nodes(layout)].find((node) => node.id === id);
}

it("has the panel in the right panel's stack, under the id the mod looks for", () => {
  const stack = byId("panel-body");
  assert.equal(stack.type, "stack");
  assert.equal(stack.children.find((child) => child.id === SLOT).content.mod, MOD);
});

it("draws the panel bare, like the layout's Files and Changes, with a prompt before the issue and one after it", () => {
  const { props } = byId(SLOT).content;
  assert.deepEqual(Object.keys(props), ["bare", "pre_linear_issue_prompt", "post_linear_issue_prompt"]);
  assert.equal(props.bare, true);
  for (const prompt of [props.pre_linear_issue_prompt, props.post_linear_issue_prompt]) {
    assert.match(prompt[0], /example prompt\. Replace these lines with your own/);
    assert.ok(prompt.every((line) => typeof line === "string"));
  }
});

it("has the panel's button in the top bar, beside the tab bar of Herdr 0.1.19's main layout", () => {
  const top = byId("top");
  assert.deepEqual(top.children.map((child) => child.content),
    [{ mod: "sheet-tabs" }, { mod: MOD, props: { part: "button" } }]);
  assert.deepEqual(layout.cloned_from, { name: "main", version: "0.1.19" });
});
