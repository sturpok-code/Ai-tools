import { globSync } from "node:fs";
import { spawnSync } from "node:child_process";

const backend = globSync(["**/test.mjs", "**/*.test.mjs", "**/*.test.js"], {
  exclude: ["node_modules/**", "web/**", ".git/**"],
}).sort();
const frontend = globSync(["web/**/*.test.js", "web/**/*.test.mjs"], {
  exclude: ["web/node_modules/**", "web/public/**"],
}).sort();
if (!backend.length || !frontend.length)
  throw Error("Expected both API and web suites");
const all = [...backend, ...frontend];
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
switch (process.argv[2]) {
  case "api":
    run(["--test", ...backend]);
    break;
  case "reverse":
    for (const file of all.reverse()) run(["--test", file]);
    break;
  case "coverage":
    console.log("API suites", backend, "Web suites", frontend);
    run([
      "--test",
      "--test-concurrency=1",
      "--experimental-test-coverage",
      "--test-coverage-lines=88",
      "--test-coverage-branches=85",
      "--test-coverage-functions=82",
      "--test-coverage-exclude=**/node_modules/**",
      "--test-coverage-exclude=**/*.test.*",
      "--test-coverage-exclude=**/test.mjs",
      "--test-coverage-exclude=web/public/**",
      ...all,
    ]);
    break;
  default:
    throw Error("Choose api, reverse or coverage");
}
