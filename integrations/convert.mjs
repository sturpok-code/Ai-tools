import { readFileSync, statSync } from "node:fs";
import { convertSnapshot } from "./snapshots.mjs";
const [task, path] = process.argv.slice(2);
if (!task || !path || statSync(path).size > 1024 * 1024)
  throw Error("Supply task ID and snapshot file under 1 MiB");
process.stdout.write(
  convertSnapshot(
    task,
    JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, "")),
  ) + "\n",
);
