import test from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";

test("backend modules stay in domain folders and the image allowlist matches", () => {
  const root = new URL("../../", import.meta.url);
  const files = globSync(
    ["*.mjs", "*.js", "backend/**/*.mjs", "backend/**/*.js"],
    { cwd: root },
  )
    .map((path) => path.replaceAll("\\", "/"))
    .sort();
  const commands = [
    "check-suites.mjs",
    "eslint.config.mjs",
    "evaluate.mjs",
    "preflight.mjs",
    "privacy-subject.mjs",
    "sandbox.mjs",
    "server.mjs",
  ];
  assert.deepEqual(
    files.filter((path) => !path.includes("/")),
    commands,
  );
  const modules = files.filter((path) => path.startsWith("backend/"));
  for (const path of modules) assert.match(path, /^backend\/[^/]+\//);
  const allowed = readFileSync(new URL(".dockerignore", root), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.startsWith("!backend/"))
    .map((line) => line.slice(1))
    .sort();
  assert.deepEqual(allowed, modules);
});
