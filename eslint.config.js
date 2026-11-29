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
      // `==` only against null, which matches undefined too. Herdr's own names, such as `h_flex`, are snake case
      "arrow-parens": ["error", "always"],
      camelcase: ["error", { properties: "never", allow: ["^[hv]_flex$", "^rounded_[tb]$"] }],
      curly: ["error", "multi-line"],
      eqeqeq: ["error", "always", { null: "ignore" }],
      "guard-for-in": "error",
      "new-cap": "error",
      "no-array-constructor": "error",
      "no-caller": "error",
      "no-extend-native": "error",
      "no-extra-bind": "error",
      "no-invalid-this": "error",
      "no-multi-str": "error",
      "no-new-wrappers": "error",
      "no-object-constructor": "error",
      "no-throw-literal": "error",
      "no-var": "error",
      "one-var": ["error", "never"],
      "prefer-const": ["error", { destructuring: "all" }],
      "prefer-promise-reject-errors": "error",
      "prefer-rest-params": "error",
      "prefer-spread": "error",
      "spaced-comment": ["error", "always"],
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
