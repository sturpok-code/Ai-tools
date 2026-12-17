Object.assign(process.env,{MI_MODE:"enterprise",MI_GRAPH_MODE:"application",MI_AI_ENABLED:"true",MI_HISTORY_DB:"",MI_HISTORY_KEY:"ab".repeat(32)});
delete process.env.MI_TASKS;
import assert from "node:assert/strict";
import { calculate } from "./calculations.mjs";
import { catalog } from "./catalog.mjs";
import { openHistory } from "./history.mjs";
const id = "11111111-1111-1111-1111-111111111111";
Object.assign(process.env, {
  TENANT_ID: id,
  CLIENT_ID: id,
  API_ID: id.replace("1", "2"),
  SAFETY_RESOURCE: "test",
  OPENAI_RESOURCE: "test",
  DEPLOYMENT: "model",
  MI_HISTORY_DB: ":memory:",
});
const roles = [...new Set(catalog.map((x) => "MI." + x[1]))];
for (const role of roles)
  process.env[role.slice(3).toUpperCase() + "_SKU"] = id;
const { buildHandler } = await import("./handler.mjs");
const claims = { oid: id, tid: id, azp: id, ver: "2.0", scp: "MI.Run", roles };
const license = { skuId: id, state: "Active", error: "None" };
let aiCalls = 0,
  block = false;
const handle = buildHandler({
  ManagedIdentityCredential: class {
    getToken() {
      return { token: "mock" };
    }
  },
  createRemoteJWKSet: () => 0,
  jwtVerify: async () => ({ payload: claims }),
  fetch: async (url, params) => {
    if (url.includes("graph.microsoft"))
      return Response.json({
        id,
        accountEnabled: true,
        userType: "Member",
        licenseAssignmentStates: [license],
      });
    if (url.includes("shieldPrompt"))
      return Response.json({
        userPromptAnalysis: { attackDetected: false },
        documentsAnalysis: [{ attackDetected: block }],
      });
    aiCalls++;
    const task = JSON.parse(params.body).messages[0].content.split(" ")[3];
    const label = catalog.find((x) => x[0] === task)[4].split("|")[0];
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify({ items: [{ line: 1, label }] }) },
        },
      ],
    });
  },
});
async function run(task, source, status = 200) {
  const payload = Buffer.from(JSON.stringify(task ? { task, source } : {}));
  let actual, result;
  await handle(
    {
      method: "POST",
      url: task ? "/review" : "/access",
      headers: {
        authorization: "Bearer test",
        "content-length": payload.length,
        "content-type": "application/json",
      },
      async *[Symbol.asyncIterator]() {
        yield payload;
      },
    },
    {
      writeHead: (s) => (actual = s),
      end: (data) => (result = JSON.parse(data)),
    },
  );
  assert.equal(actual, status, task);
  return result;
}
assert.equal((await run()).available.length, catalog.length);
for (const [task, role, , , labels, example] of catalog) {
  const before = aiCalls;
  const { items } = await run(task, labels ? "Piegāde pirmdien." : example);
  assert.ok(items.length);
  assert.equal(aiCalls - before, labels ? 1 : 0);
  claims.roles = roles.filter((r) => r !== "MI." + role);
  await run(task, "test", 403);
  claims.roles = roles;
}
const first = (await run()).history;
assert.equal(first.recent.length, Math.min(20, catalog.length));
assert.deepEqual(first.totals, []);
claims.roles = [...roles, "MI.Admin"];
assert.equal((await run()).history.totals.length, catalog.length);
claims.roles = ["MI.Legal", "MI.Admin"];
assert.equal((await run()).available.length, 4);
assert.deepEqual((await run()).history.totals, []);
claims.roles = roles;
for (const error of [undefined, "", "Other", "CountViolation"]) {
  license.error = error;
  await run("finance.vat", "A | 1 | 1 | 21", 403);
}
license.error = null;
const long = "a".repeat(3999) + "\nRīga";
assert.deepEqual(
  (await run("project.status", long)).items.map((x) => x.line),
  [1, 2],
);
await run("project.status", "a".repeat(4001), 400);
block = true;
await run("project.status", long, 422);
const [a, b] = calculate(
  "finance.vat",
  "A | X | 0.05 | 10\na | x | 123,45 | 21",
);
assert.equal(a.vat, "0.01");
assert.equal(b.gross, "149.37");
assert.equal(b.duplicate, true);
assert.equal(
  calculate("finance.reconcile", "A | 100 | 90.01")[0].delta,
  "-9.99",
);
assert.equal(
  calculate("procurement.quotes", "A | 20 | 2 | 10\nB | 21 | 2 | 1")[0].label,
  "B",
);
assert.equal(
  calculate("legal.renewals", "A | 2028-03-01 | 1")[0].reminder,
  "2028-02-29",
);
assert.equal(calculate("legal.compare", "A\n---\nB").length, 2);
assert.equal(
  calculate("it.assets", "ABC | IT | OK\nabc | IT | OK")[1].duplicate,
  true,
);
for (const [task, input] of [
  ["finance.vat", "A | X | 0.009 | 21"],
  ["finance.reconcile", "a | 1e5 | 1"],
  ["project.schedule", "A | 2027-02-29 | 2027-03-03"],
  ["legal.compare", "A"],
])
  await run(task, input, 400);
const db = openHistory(":memory:", id);
db.record("A", "it.assets", 4);
assert.deepEqual(db.read("B", false), { days:30,recent: [], totals: [] });
db.close();
console.log(
  "All " +
    catalog.length +
    " workflows, permissions, history, chunking and calculations passed",
);
