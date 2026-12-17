import { readFileSync } from "node:fs";
import fixtures from "./evaluation.json" with { type: "json" };
import { tasks } from "./policy.mjs";
const actual = JSON.parse(readFileSync(process.argv[2], "utf8"));
let hits = 0,
  expected = 0,
  predicted = 0;
if (!actual || Object.keys(actual).length !== fixtures.length)
  throw Error("Supply every fixture ID exactly once");
for (const { id, expected: truth, task, source } of fixtures) {
  const key = (pair) => JSON.stringify(pair);
  const rows = actual[id];
  if (
    !Array.isArray(rows) ||
    !rows.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        Number.isInteger(p[0]) &&
        p[0] >= 1 &&
        p[0] <= source.split("\n").length &&
        tasks.get(task).slice(1).includes(p[1]),
    )
  )
    throw Error("Invalid results for " + id);
  const found = new Set(rows.map(key));
  const correct = truth.filter((p) => found.has(key(p))).length;
  hits += correct;
  expected += truth.length;
  predicted += found.size;
  console.log({ id, correct, expected: truth.length, predicted: found.size });
}
console.log({
  precision: predicted ? hits / predicted : null,
  recall: hits / expected,
});
