import { spawnSync } from "node:child_process";
import { apiPort } from "../../backend/operations/deployment.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { openLimits } from "../../backend/operations/limits.mjs";
import { apiServer } from "../../server.mjs";
import { benchmark } from "../../sandbox.mjs";
import { checkConfig } from "../../preflight.mjs";
import cases from "../../evaluation.json" with { type: "json" };

const guid = (n) => String(n).repeat(8) + "-1111-1111-1111-111111111111";
const env = {
  TENANT_ID: guid(1),
  CLIENT_ID: guid(2),
  API_ID: guid(3),
  MAINTENANCE_SKU: guid(4),
  MI_GRAPH_MODE: "application",
};
function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), "mi-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("Local readiness detects lost certificate access without exposing configuration", async (t) => {
  const file = join(temporary(t), "fictional.pem");
  writeFileSync(file, "fictional");
  const config = {
    ...env,
    MI_GRAPH_MODE: "delegated",
    MI_OBO_CERTIFICATE: file,
  };
  const server = apiServer(
    Object.assign(
      (req, res) => {
        res.writeHead(401);
        res.end();
      },
      { checkReady: () => checkConfig(config) },
    ),
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const get = (path) =>
    fetch("http://127.0.0.1:" + server.address().port + path);
  assert.equal((await get("/health/ready")).status, 200);
  unlinkSync(file);
  const r = await get("/health/ready");
  assert.equal(r.status, 503);
  assert.equal(await r.text(), "unavailable");
  assert.equal((await get("/health/live")).status, 200);
  assert.equal((await get("/review")).status, 401);
  assert.equal((await get("/health/ready?more")).status, 401);
});

test("Two independent stores enforce shared concurrency, rolling traffic and isolation", (t) => {
  const db = join(temporary(t), "limits.db");
  const config = {
    ...env,
    MI_LIMIT_DB: db,
    MI_LIMIT_KEY: "ab".repeat(32),
    MI_USER_CONCURRENCY: "1",
    MI_USER_RPM: "2",
  };
  const a = openLimits(config),
    b = openLimits(config);
  try {
    const first = a.acquire(guid(1));
    assert.equal(b.acquire(guid(1)).retry, 1);
    const child = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
      import {openLimits} from "./backend/operations/limits.mjs";
      const other=openLimits(process.env);
      const slot=other.acquire("${guid(1)}");
      other.close();
      if (slot.retry !== 1) process.exitCode=1;
    `,
      ],
      { env: { ...process.env, ...config } },
    );
    assert.equal(child.status, 0);
    b.acquire(guid(2)).release();
    first.release();
    b.acquire(guid(1)).release();
    assert.ok(a.acquire(guid(1)).retry > 1);
    assert.throws(
      () => openLimits({ ...config, MI_LIMIT_KEY: "de".repeat(32) }),
      /mismatch/,
    );
    const inspector = new DatabaseSync(db);
    try {
      inspector.exec("UPDATE admissions SET started=started-60001");
      b.acquire(guid(1)).release();
      inspector.exec("DELETE FROM limit_config");
      assert.throws(() => a.acquire(guid(1)), /mismatch/);
      assert.throws(() => b.check(), /mismatch/);
    } finally {
      inspector.close();
    }
  } finally {
    a.close();
    b.close();
  }
  assert.equal(readFileSync(db).includes(guid(1)), false);
});

test("Preflight rejects invalid limit, logging and shared-store settings", () => {
  assert.equal(apiPort({}), 8080);
  assert.equal(apiPort({ MI_PORT: "8181" }), 8181);
  for (const change of [
    { MI_PORT: "80" },
    { MI_PORT: "8080/api" },
    { MI_PORT: "65536" },
    { MI_LIMIT_DB: "relative" },
    { MI_LIMIT_KEY: "ab".repeat(32) },
    { MI_USER_CONCURRENCY: "8" },
    { MI_USER_RPM: "0" },
    { MI_REQUEST_LOG: "sometimes" },
    { MI_AUDIT: "yes" },
  ])
    assert.throws(() => checkConfig({ ...env, ...change }));
});

const origin = "https://sandbox.example.invalid";
const available = [...new Set(cases.map((c) => c.task))];
test("All 52 fictional reviews send just task and source, retry 429 and score independent predictions", async () => {
  let count = 0,
    retried = false;
  const results = await benchmark(
    origin,
    "fiction",
    async (url, options) => {
      assert.equal(options.redirect, "error");
      if (url.endsWith("/access")) return Response.json({ available });
      if (!retried) {
        retried = true;
        return new Response(null, {
          status: 429,
          headers: { "Retry-After": "1" },
        });
      }
      const { task, source } = cases[count++];
      assert.deepEqual(JSON.parse(options.body), { task, source });
      return Response.json({
        reviewRequired: true,
        items: [],
        coverage: { ranges: [[1, 1]], capped: false },
      });
    },
    async (ms) => assert.equal(ms, 1000),
  );
  assert.equal(count, 52);
  assert.equal(results.scores.overall.fn, 26);
  assert.equal(results.scores.overall.recall, 0);
  assert.equal(results.scores.lv.cases, 26);
  assert.equal(results.scores.en.cases, 26);
});

test("Sandbox refuses insecure transport, missing access, partial and malformed scoring", async () => {
  await assert.rejects(
    benchmark("http://sandbox.example.invalid", "fiction", () => assert.fail()),
    /configuration/,
  );
  await assert.rejects(
    benchmark(origin, "fiction", () => Response.json({ available: [] })),
    /workflows/,
  );
  const send = (response) => (url) =>
    url.endsWith("/access") ? Response.json({ available }) : response();
  const blocked = await benchmark(
    origin,
    "fiction",
    send(() => new Response(null, { status: 422 })),
  );
  assert.equal(blocked.incomplete.length, 52);
  assert.equal(blocked.scores, undefined);
  await assert.rejects(
    benchmark(
      origin,
      "fiction",
      send(() => Response.json({ items: [] })),
    ),
    /Incomplete/,
  );
  await assert.rejects(
    benchmark(
      origin,
      "fiction",
      send(() => new Response(null, { status: 403 })),
    ),
    /failed/,
  );
});
