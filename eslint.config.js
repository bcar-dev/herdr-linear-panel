import js from "@eslint/js";
import stylistic from "@stylistic/eslint-plugin";

const HERDR = { console: "readonly", fetch: "readonly", localStorage: "readonly" };
const NODE = { console: "readonly", process: "readonly", URL: "readonly", setImmediate: "readonly" };

export default [
  { ignores: ["node_modules/", "**/*.d.ts"] },
  js.configs.recommended,
  {
    files: ["mods/**/*.js"],
    languageOptions: { globals: HERDR },
    /** A drawing function over this limit mixes several controls. Give each control its own function. */
    rules: { "max-lines-per-function": ["warn", { max: 80, skipBlankLines: true, skipComments: true }] },
  },
  { files: ["tests/**/*.js"], languageOptions: { globals: NODE } },
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    plugins: { "@stylistic": stylistic },
    rules: {
      "@stylistic/arrow-parens": ["error", "always"],
      camelcase: ["error", { properties: "never", allow: ["^[hv]_flex$", "^rounded_[tb]$"] }],
      curly: ["error", "multi-line", "consistent"],
      "default-case": "error",
      "default-case-last": "error",
      eqeqeq: ["error", "always", { null: "ignore" }],
      "guard-for-in": "error",
      "new-cap": "error",
      "no-array-constructor": "error",
      "no-caller": "error",
      "no-eval": "error",
      "no-extend-native": "error",
      "no-extra-bind": "error",
      "no-implicit-coercion": "error",
      "no-implied-eval": "error",
      "no-invalid-this": "error",
      "no-multi-assign": "error",
      "no-multi-str": "error",
      "no-new-func": "error",
      "no-new-wrappers": "error",
      "no-object-constructor": "error",
      "no-restricted-syntax": ["error",
        {
          selector: ":matches(Program, ExportNamedDeclaration) > VariableDeclaration > VariableDeclarator"
            + " > ArrowFunctionExpression",
          message: "Declare a top-level function with `function`.",
        },
        {
          selector: ":matches(ForStatement, ForInStatement, ForOfStatement, WhileStatement, DoWhileStatement)"
            + "[body.type!='BlockStatement']",
          message: "Put a loop's body in braces.",
        },
        {
          selector: ":matches(PropertyDefinition, MethodDefinition) > PrivateIdentifier.key",
          message: "Mark a private member with /** @private */ instead of #.",
        },
      ],
      "no-throw-literal": "error",
      "no-use-before-define": ["error", { functions: false, classes: true, variables: true }],
      "no-var": "error",
      "no-void": ["error", { allowAsStatement: true }],
      "one-var": ["error", "never"],
      "prefer-const": ["error", { destructuring: "all" }],
      "prefer-promise-reject-errors": "error",
      "prefer-rest-params": "error",
      "prefer-spread": "error",
      radix: "error",
      "@stylistic/spaced-comment": ["error", "always"],
      /** GPUI code calls a context `cx`. This project spells names out. */
      "id-denylist": ["error", "cb", "cx", "ctx", "el", "err", "evt", "fn", "idx", "msg", "tmp", "val"],
      "id-length": ["error", { min: 2, properties: "never", exceptions: ["_", "x", "y"] }],
      "@stylistic/indent": ["error", 2, { MemberExpression: 1, SwitchCase: 1, flatTernaryExpressions: true }],
      "@stylistic/newline-per-chained-call": ["error", { ignoreChainWithDepth: 2 }],
      "no-inline-comments": ["error", { ignorePattern: "^\\* @(type|param) " }],
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }],
      /**
       * Bans these words at the start of a comment. A known limit has a `shortcut:` comment instead, which says when to
       * lift it.
       */
      "no-warning-comments": ["error", { terms: ["todo", "fixme", "hack", "xxx"], location: "start" }],
    },
  },
];
