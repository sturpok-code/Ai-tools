import { DatabaseSync } from "node:sqlite";
import { createHmac } from "node:crypto";
export function openHistory(path, tenant, env = process.env) {
  if (!path) return null;
  const { secret, days } = historyOptions(env);
  const owner = (id) =>
    createHmac("sha256", Buffer.from(secret, "hex"))
      .update(tenant + "\0" + id)
      .digest("hex");
  const db = new DatabaseSync(path);
  if (
    db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='reviews'",
      )
      .get()
  ) {
    db.close();
    throw Error("Legacy history detected. Use a fresh v0.2 database.");
  }
  db.exec(
    "CREATE TABLE IF NOT EXISTS reviews_v2(tenant TEXT,owner TEXT,task TEXT,at INTEGER,matches INTEGER); CREATE INDEX IF NOT EXISTS recent_v2 ON reviews_v2(tenant,owner,at)",
  );
  db.exec("PRAGMA secure_delete=ON");
  const cutoff = () => Date.now() - days * 86400000;
  const purge = () =>
    db.prepare("DELETE FROM reviews_v2 WHERE tenant=? AND at < ?").run(tenant, cutoff());
  purge();
  const timer = setInterval(purge, 3600000);
  timer.unref();
  return {
    check() {
      db.prepare("SELECT 1 FROM reviews_v2 LIMIT 1").get();
    },
    record(id, task, count) {
      db.prepare("INSERT INTO reviews_v2 VALUES(?,?,?,?,?)").run(
        tenant,
        owner(id),
        task,
        Date.now(),
        count,
      );
    },
    read(id, admin) {
      return {
        days,
        recent: db
          .prepare(
            "SELECT task,at,matches FROM reviews_v2 WHERE tenant=? AND owner=? AND at>=? ORDER BY at DESC LIMIT 20",
          )
          .all(tenant, owner(id), cutoff()),
        totals: admin
          ? db
              .prepare(
                "SELECT task,count(*) AS runs FROM reviews_v2 WHERE tenant=? AND at>=? GROUP BY task",
              )
              .all(tenant, cutoff())
          : [],
      };
    },
    // Trusted operator only; never expose arbitrary subject IDs to HTTP clients.
    exportSubject(id) {
      purge();
      return db.prepare("SELECT task,at,matches FROM reviews_v2 WHERE tenant=? AND owner=? ORDER BY at").all(tenant, owner(id));
    },
    eraseSubject(id) {
      return Number(db.prepare("DELETE FROM reviews_v2 WHERE tenant=? AND owner=?").run(tenant, owner(id)).changes);
    },
    close() {
      clearInterval(timer);
      db.close();
    },
  };
}

export function historyOptions(env) {
  const secret = env.MI_HISTORY_KEY,
    days = Number(env.MI_HISTORY_DAYS ?? 30);
  if (
    !/^[a-f0-9]{64}$/i.test(secret ?? "") ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 30
  )
    throw Error("History requires a 32-byte hex key and 1–30 days");
  return { secret, days };
}
