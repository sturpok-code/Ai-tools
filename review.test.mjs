import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tasks } from "./policy.mjs";
import { checkConfig } from "./preflight.mjs";
import { evidencePrompt } from "./prompts.mjs";
import { reviewEvidence, redactContacts } from "./review.mjs";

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
  { line: 4, label: "risk", evidence: "delayed" },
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
const readme = readFileSync(new URL("./README.md", import.meta.url), "utf8");
const sample = JSON.parse(readme.split("```json\n")[1].split("\n```")[0]);
assert.ok(checkConfig(env).enabled.includes(sample.task));
const { calculate } = await import("./calculations.mjs");
assert.equal(calculate(sample.task, sample.source)[0].lowerCost, "repair");
console.log(
  "Screen-before-inference, overlap, prompt catalogue, deployment and README tests passed",
);
