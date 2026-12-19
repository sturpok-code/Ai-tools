import js from "@eslint/js";
import globals from "globals";
export default [
  { ignores: ["web/public/**", "coverage/**"] },
  js.configs.recommended,
  {
    files: ["**/*.{mjs,js}"],
    languageOptions: { globals: globals.node },
    rules: { complexity: ["error", 20] },
  },
  { files: ["web/**/*.js"], languageOptions: { globals: globals.browser } },
  // Existing functions must not grow more complex. Remove each override when split.
  ...Object.entries({
    "web/Results.js": 34,
    "deployment.mjs": 31,
    "integrations/snapshots.mjs": 26,
  }).map(([file, max]) => ({
    files: [file],
    rules: { complexity: ["error", max] },
  })),
];
