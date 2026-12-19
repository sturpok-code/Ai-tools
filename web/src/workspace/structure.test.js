import test from "node:test";
import assert from "node:assert/strict";
import { globSync } from "node:fs";

test("only browser entry points sit outside feature folders", () => {
  const files = globSync(
    ["**/*.js", "**/*.mjs", "**/*.jsx", "**/*.ts", "**/*.tsx"],
    {
      cwd: new URL("../../", import.meta.url),
      exclude: ["node_modules/**", "public/**"],
    },
  );
  const loose = files.filter((file) => {
    const path = file.replaceAll("\\", "/");
    return (
      !["app.js", "redirect.js"].includes(path) && !/^src\/[^/]+\//.test(path)
    );
  });
  assert.deepEqual(
    loose,
    [],
    "Move browser code and tests into web/src/<feature>/",
  );
});
