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
];
