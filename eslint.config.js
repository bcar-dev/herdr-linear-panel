import js from "@eslint/js";

const HERDR = { console: "readonly", fetch: "readonly", localStorage: "readonly" };
const NODE = { console: "readonly", process: "readonly", URL: "readonly", setImmediate: "readonly" };

export default [
  { ignores: ["node_modules/", "**/*.d.ts"] },
  js.configs.recommended,
  {
    files: ["mods/**/*.js"],
    languageOptions: { globals: HERDR },
    // A drawing function longer than this mixes several controls: give each its own function
    rules: { "max-lines-per-function": ["warn", { max: 80, skipBlankLines: true, skipComments: true }] },
  },
  { files: ["tests/**/*.js"], languageOptions: { globals: NODE } },
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      // GPUI code calls a context `cx`; this project spells names out
      "id-denylist": ["error", "cb", "cx", "ctx", "el", "err", "evt", "fn", "idx", "msg", "tmp", "val"],
      "id-length": ["error", { min: 2, properties: "never", exceptions: ["_", "x", "y"] }],
      indent: ["error", 2, { MemberExpression: 1, SwitchCase: 1, flatTernaryExpressions: true }],
      "newline-per-chained-call": ["error", { ignoreChainWithDepth: 2 }],
      "no-inline-comments": ["error", { ignorePattern: "^\\* @(type|param) " }],
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      // Mark a known limit with a `shortcut:` comment that says when to lift it
      "no-warning-comments": ["error", { terms: ["todo", "fixme", "hack", "xxx"], location: "start" }],
    },
  },
];
