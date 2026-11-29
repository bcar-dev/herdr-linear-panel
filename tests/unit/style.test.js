// The repository's style rules: lines within 120 characters (as .editorconfig says), sizes and colors from style.js,
// and only the negative margins known to be safe
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { it } from "node:test";

const CHECKED = /\.(js|ts|json|md)$|^\.editorconfig$/;
const MAX_LINE_LENGTH = 120;
const ROOT = new URL("../..", import.meta.url).pathname;
/** Herdr writes this file, so the project does not wrap its lines */
const SKIPPED = ["gpui-kit.d.ts"];

/**
 * Returns the project's files as git sees them, new ones included. Git leaves out what .gitignore lists, such as an
 * editor's or a tool's own folder
 */
function files() {
  return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"],
    { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter((path) => CHECKED.test(basename(path)) && !SKIPPED.includes(basename(path)));
}

/**
 * Tells whether a line may pass 120 characters: a row of a Markdown table cannot be broken, nor the package manager's
 * name with its checksum
 */
function unbreakable(path, line) {
  return (path.endsWith(".md") && line.startsWith("|"))
  || (path.endsWith("package.json") && line.includes('"packageManager"'));
}

it("keeps every line within 120 characters", () => {
  const longLines = [];
  for (const path of files()) {
    readFileSync(join(ROOT, path), "utf8")
      .split("\n")
      .forEach((line, nth) => {
        if (line.length > MAX_LINE_LENGTH && !unbreakable(path, line)) {
          longLines.push(`${path}:${nth + 1} (${line.length})`);
        }
      });
  }
  assert.deepEqual(longLines, []);
});

function modSources() {
  return files()
    .filter((path) => path.startsWith("mods/") && path.endsWith(".js"))
    .map((path) => ({ path, lines: readFileSync(join(ROOT, path), "utf8")
      .split("\n") }));
}

it("sizes text, corners and gaps from the shared scale in style.js", () => {
  // A number anywhere in the call (a ternary's branch, a sum), any corner (`rounded_t`), but a zero
  const bareSize = /\.(text_size|rounded\w*|gap)\([^)]*(?<![\w.])(?!0\b)\d/;
  const found = modSources()
    .filter(({ path }) => !path.endsWith("/style.js"))
    .flatMap(({ path, lines }) => lines.flatMap((line, nth) => (bareSize.test(line) ? [`${path}:${nth + 1}`] : [])));
  assert.deepEqual(found, []);
});

/** tracker.js maps the tracker's colors to the ones the panel draws, which only it knows */
const COLOR_EXCEPTIONS = ["/style.js", "/tracker.js"];

it("takes every fixed color from the palette in style.js", () => {
  const hexColor = /["'`]#[0-9a-f]{3,8}["'`]/i;
  const found = modSources()
    .filter(({ path }) => !COLOR_EXCEPTIONS.some((end) => path.endsWith(end)))
    .flatMap(({ path, lines }) => lines.flatMap((line, nth) => (hexColor.test(line) ? [`${path}:${nth + 1}`] : [])));
  assert.deepEqual(found, []);
});

/**
 * Inside a group sized by its content, Herdr lays the group out as if it were empty when a child has a negative
 * margin. These three sit in a box of fixed width or a column, where the margin is safe
 */
const SAFE_NEGATIVE_MARGINS = [
  "mods/linear-panel/parts/commands.js: .mx(-INSET_PX)",
  "mods/linear-panel/parts/issue-page.js: .mx(-LINE_PADDING_X_PX)",
  "mods/linear-panel/ui.js: .ml(-half)",
];

it("draws no negative margin but the ones known to be safe", () => {
  const negativeMargin = /\.m[xytblr]?\(\s*-/;
  const found = modSources()
    .flatMap(({ path, lines }) => lines.filter((line) => negativeMargin.test(line))
      .map((line) => `${path}: ${line.trim()}`));
  assert.deepEqual(found, SAFE_NEGATIVE_MARGINS);
});
