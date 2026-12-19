import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openHistory } from "../../backend/operations/history.mjs";

test("offline privacy command exports and erases only the requested fictional user", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "mi-fixture-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const guid = (digit) =>
    "11111111-1111-1111-1111-111111111111".replaceAll("1", digit);
  const env = {
    TENANT_ID: guid("1"),
    MI_HISTORY_DB: join(dir, "history.db"),
    MI_HISTORY_KEY: "ab".repeat(32),
  };
  const first = guid("2"),
    second = guid("3");
  const history = openHistory(env.MI_HISTORY_DB, env.TENANT_ID, env);
  try {
    history.record(first, "finance.vat", 3);
    history.record(second, "management.kpi", 4);
  } finally {
    history.close();
  }
  const command = fileURLToPath(
    new URL("../../privacy-subject.mjs", import.meta.url),
  );
  function run(action, subject) {
    return JSON.parse(
      execFileSync(process.execPath, [command, action], {
        env,
        input: subject + "\n",
        encoding: "utf8",
      }),
    );
  }
  const records = run("export", first).records;
  assert.equal(records.length, 1);
  assert.equal(records[0].task, "finance.vat");
  assert.equal(records[0].matches, 3);
  const other = run("export", second);
  assert.equal(other.records.length, 1);
  assert.equal(other.records[0].task, "management.kpi");
  assert.equal(other.records[0].matches, 4);
  assert.deepEqual(run("erase", first), { deleted: 1 });
  assert.deepEqual(run("export", first), { records: [] });
  assert.deepEqual(run("export", second), other);
});
