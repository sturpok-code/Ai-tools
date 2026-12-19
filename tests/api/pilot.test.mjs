import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openHistory } from "../../backend/operations/history.mjs";
import { reviewEvidence } from "../../backend/review/review.mjs";
const id = "11111111-1111-1111-1111-111111111111",
  api = id.replaceAll("1", "2");
for (const k of Object.keys(process.env))
  if (k.startsWith("MI_") || k.endsWith("_SKU")) delete process.env[k];
const base = {
  TENANT_ID: id,
  CLIENT_ID: id,
  API_ID: api,
  MAINTENANCE_SKU: id,
  IT_SKU: id,
  MI_OBO_CERTIFICATE: "fixture.pem",
};
Object.assign(process.env, base);
const { deployment } = await import("../../backend/operations/deployment.mjs");
const { buildHandler } = await import("../../backend/api/handler.mjs");
assert.deepEqual([...deployment(base).enabled], ["maint.cost"]);
for (const invalid of [
  { MI_MODE: "demo" },
  { MI_TASKS: "unknown" },
  { MI_GRAPH_MODE: "typo" },
  { MI_OBO_CERTIFICATE: "" },
  { MI_HISTORY_DB: "file" },
  { MI_AI_ENABLED: "yes" },
  { MI_AI_ENABLED: "true", SAFETY_RESOURCE: "" },
])
  assert.throws(() => deployment({ ...base, ...invalid }));
let member = {
  id,
  userType: "Member",
  accountEnabled: true,
  licenseAssignmentStates: [{ skuId: id, state: "Active", error: null }],
};
let seen = [],
  denied = false,
  log = [];
const original = console.info;
console.info = (s) => log.push(s);
const services = {
  ManagedIdentityCredential: class {
    getToken() {
      return { token: "model" };
    }
  },
  DelegatedCredential: class {
    constructor(args) {
      assert.equal(args.userAssertionToken, "fixture");
      assert.equal(args.clientId, api);
    }
    getToken(scope) {
      assert.equal(scope, "https://graph.microsoft.com/User.Read");
      return { token: "delegated" };
    }
  },
  createRemoteJWKSet: () => 0,
  jwtVerify: async () => ({
    payload: {
      oid: id,
      tid: id,
      azp: id,
      ver: "2.0",
      scp: "MI.Run",
      roles: ["MI.Maintenance", "MI.IT"],
    },
  }),
  fetch: async (url, params) => {
    seen.push(url);
    assert.equal(params.redirect, "error");
    assert.ok(params.signal instanceof AbortSignal);
    assert.equal(
      params.method,
      url.includes("graph.microsoft.com") ? "GET" : "POST",
    );
    if (url.includes("graph.microsoft.com")) {
      assert.ok(url.startsWith("https://graph.microsoft.com/v1.0/me?"));
      assert.equal(params.headers.Authorization, "Bearer delegated");
      return Response.json(member);
    }
    assert.ok(
      !params.body.includes("example.invalid") &&
        !params.body.includes("12345678"),
    );
    if (url.includes("shieldPrompt"))
      return Response.json({
        userPromptAnalysis: { attackDetected: false },
        documentsAnalysis: [{ attackDetected: denied }],
      });
    const request = JSON.parse(params.body);
    assert.equal(request.store, false);
    assert.equal(request.response_format.type, "json_object");
    assert.deepEqual(
      request.messages.map((m) => m.role),
      ["system", "user"],
    );
    return Response.json({
      model: "fixture-v1",
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              items: [{ line: 1, label: "hardware" }],
            }),
          },
        },
      ],
    });
  },
};
// Invalid mode and missing service tokens must never reach the network.
const { createMicrosoft } = await import("../../backend/providers/microsoft.mjs");
let attempted = false;
const transport = {
  ...services,
  env: base,
  tenant: id,
  audience: api,
  ManagedIdentityCredential: class {
    getToken() {
      return { token: " " };
    }
  },
  fetch: async () => {
    attempted = true;
  },
};
assert.throws(
  () => createMicrosoft({ ...transport, graph: "typo" }),
  /Unknown Graph mode/,
);
const invalid = createMicrosoft({ ...transport, graph: "application" });
await assert.rejects(invalid.lookupUser(id), /Missing service token/);
assert.equal(attempted, false);

let handle = buildHandler(services);
async function run(task, status) {
  const source = "Printer contact test@example.invalid +37112345678";
  const data = Buffer.from(JSON.stringify(task ? { task, source } : {}));
  let actual, body;
  await handle(
    {
      method: "POST",
      url: task ? "/review" : "/access",
      headers: {
        "content-length": data.length,
        "content-type": "application/json",
        authorization: "Bearer fixture",
      },
      async *[Symbol.asyncIterator]() {
        yield data;
      },
    },
    { writeHead: (s) => (actual = s), end: (s) => (body = JSON.parse(s)) },
  );
  assert.equal(actual, status);
  return body;
}
assert.deepEqual((await run(null, 200)).available, ["maint.cost"]);
await run("it.tickets", 403);
assert.equal(seen.length, 1);
const full = member;
for (const key of [
  "accountEnabled",
  "userType",
  "id",
  "licenseAssignmentStates",
]) {
  member = { ...full };
  delete member[key];
  await run(null, 403);
}
member = full;
Object.assign(process.env, {
  MI_AI_ENABLED: "true",
  OPENAI_RESOURCE: "fake",
  SAFETY_RESOURCE: "fake",
  DEPLOYMENT: "fake",
});
handle = buildHandler(services);
const response = await run("it.tickets", 200);
assert.deepEqual(response.coverage.models, ["fixture-v1"]);
assert.match(response.items[0].evidence, /example.invalid/);
denied = true;
await run("it.tickets", 422);
assert.match(seen.at(-1), /shieldPrompt/);
assert.ok(!log.join("").includes(id));
console.info = original;
const lines = ["a".repeat(3900), "short", "b".repeat(200)];
const output = await reviewEvidence(
  lines.join("\n"),
  async (text) => ({
    items: text.split("\n").map((_, i) => ({ line: i + 1, label: "test" })),
  }),
  () => false,
  async () => true,
);
assert.deepEqual(output.coverage.ranges, [
  [1, 2],
  [2, 3],
]);
assert.deepEqual(
  output.items.map((x) => x.line),
  [1, 2, 3],
);
const dir = mkdtempSync(join(tmpdir(), "mi-test-")),
  path = join(dir, "test.db");
try {
  const config = { MI_HISTORY_KEY: "ab".repeat(32), MI_HISTORY_DAYS: "3" };
  assert.throws(() => openHistory(path, id, {}));
  assert.throws(() =>
    openHistory(path, id, { ...config, MI_HISTORY_DAYS: "0" }),
  );
  let history = openHistory(path, id, config);
  history.record(id, "test", 1);
  history.close();
  const sql = new DatabaseSync(path);
  const row = sql.prepare("SELECT owner FROM reviews_v2").get();
  assert.match(row.owner, /^[0-9a-f]{64}$/);
  assert.notEqual(row.owner, id);
  sql.exec("UPDATE reviews_v2 SET at=0");
  sql.close();
  history = openHistory(path, id, config);
  assert.equal(history.read(id, true).recent.length, 0);
  history.close();
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(
  "Pilot mode, delegated Graph, redaction, coverage, logging and history tests passed",
);
