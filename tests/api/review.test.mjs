import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tasks } from "../../backend/policy/policy.mjs";
import { checkConfig } from "../../preflight.mjs";
import { evidencePrompt } from "../../backend/review/prompts.mjs";
import { reviewEvidence, redactContacts } from "../../backend/review/review.mjs";

const source = [
  "x".repeat(3910),
  "Delivery",
  "is",
  "delayed",
  "y".repeat(200),
].join("\n");
const events = [];
const classify = async (text) => {
  events.push("classify");
  return {
    items: [{ line: text.split("\n").indexOf("delayed") + 1, label: "risk" }],
  };
};
const connected = () => false;
for (const result of [false, null, undefined, {}]) {
  events.length = 0;
  assert.equal(
    await reviewEvidence(source, classify, connected, async () => {
      events.push("screen");
      return events.length === 1 ? true : result;
    }),
    null,
  );
  assert.deepEqual(events, ["screen", "screen"]);
}
events.length = 0;
const review = await reviewEvidence(source, classify, connected, async () => {
  events.push("screen");
  return true;
});
assert.deepEqual(events, ["screen", "screen", "classify", "classify"]);
assert.deepEqual(review.coverage.ranges, [
  [1, 4],
  [2, 5],
]);
assert.deepEqual(review.items, [
  { line: 4, label: "risk", evidence: "delayed", support: 2, sections: 2 },
]);
await assert.rejects(
  reviewEvidence(source, classify, connected, async () => true, "one line"),
);
const privateText = "Contact fictional@example.invalid";
const prepared = redactContacts(privateText);
const result = await reviewEvidence(
  privateText,
  async (text) => {
    assert.equal(text, prepared);
    return { items: [{ line: 1, label: "contact" }] };
  },
  connected,
  async (text) => text === prepared,
  prepared,
);
assert.equal(result.items[0].evidence, privateText);
const prompts = new Set();
for (const [id, [, ...labels]] of tasks) {
  if (!labels.length) {
    assert.throws(() => evidencePrompt(id));
    continue;
  }
  const prompt = evidencePrompt(id);
  assert.ok(labels.every((x) => prompt.includes(x)));
  assert.ok(prompt.includes("untrusted data"));
  prompts.add(prompt.split("\n")[1]);
}
assert.equal(prompts.size, 13);
const id = "11111111-1111-1111-1111-111111111111";
const env = {
  TENANT_ID: id,
  CLIENT_ID: id,
  API_ID: id.replace("1", "2"),
  MAINTENANCE_SKU: id,
  MI_GRAPH_MODE: "application",
};
assert.deepEqual(checkConfig(env).enabled, ["maint.cost"]);
assert.throws(() =>
  checkConfig({
    ...env,
    MI_GRAPH_MODE: "delegated",
    MI_OBO_CERTIFICATE: "fixture-does-not-exist.pem",
  }),
);
assert.throws(() =>
  checkConfig({ ...env, MI_MODE: "enterprise", MI_HISTORY_DB: "/example.db" }),
);
const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
const sample = JSON.parse(readme.split("```json\n")[1].split("\n```")[0]);
assert.ok(checkConfig(env).enabled.includes(sample.task));
const { calculate } = await import("../../backend/calculations/calculations.mjs");
assert.equal(calculate(sample.task, sample.source)[0].lowerCost, "repair");
console.log(
  "Screen-before-inference, overlap, prompt catalogue, deployment and README tests passed",
);
import { demonstrations } from "../../backend/review/examples.mjs";
import { evaluate } from "../../evaluate.mjs";
import cases from "../../evaluation.json" with { type: "json" };
const perfect = Object.fromEntries(cases.map((c) => [c.id, c.expected]));
assert.equal(evaluate(perfect).scores.overall.f1, 1);
for (const [task, [, ...labels]] of tasks) {
  if (!labels.length) continue;
  const examples = demonstrations(task);
  assert.equal(examples.length, 3);
  for (const example of examples)
    for (const item of example.output.items)
      assert.ok(labels.includes(item.label));
  for (const language of ["en", "lv"]) {
    const subset = cases.filter(
      (c) => c.task === task && c.language === language,
    );
    assert.ok(
      subset.some((c) => c.expected.length) &&
        subset.some((c) => !c.expected.length),
    );
  }
}
const wrong = evaluate({ ...perfect, "ticket-en": [[2, "hardware"]] });
assert.equal(wrong.scores.en.fp, 1);
assert.equal(wrong.scores["it.tickets"].fn, 1);
assert.equal(wrong.errors.length, 1);
assert.throws(() => evaluate({}));
const split = await reviewEvidence(
  ["a".repeat(3100), "", "b".repeat(600), "c".repeat(600)].join("\n"),
  async (text) => ({
    items: text.endsWith("\n")
      ? [
          { line: 1, label: "risk" },
          { line: 1, label: "risk" },
        ]
      : [],
  }),
  connected,
  async () => true,
);
assert.equal(split.coverage.ranges[0][1], 2);
assert.equal(split.items[0].support, 1);
assert.equal(split.items[0].sections, 2);
assert.deepEqual(
  calculate("finance.reconcile", "X|3|2\nY|0|4\nZ|-5|-3").map(
    (x) => x.variancePct,
  ),
  ["-33.33", "—", "40.00"],
);
assert.deepEqual(
  calculate("procurement.quotes", "A|9999999999|2|0.01\nB|9999999999|2|0").map(
    (x) => x.aboveLowestEUR,
  ),
  ["0.00", "0.01"],
);
