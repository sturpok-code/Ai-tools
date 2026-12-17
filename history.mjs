import { DatabaseSync } from "node:sqlite";
export function openHistory(path, tenant) {
  if (!path) return null;
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS reviews(tenant TEXT,owner TEXT,task TEXT,at INTEGER,matches INTEGER); CREATE INDEX IF NOT EXISTS recent ON reviews(tenant,owner,at)",
  );
  const purge = () =>
    db
      .prepare("DELETE FROM reviews WHERE at < ?")
      .run(Date.now() - 30 * 86400000);
  purge();
  const timer = setInterval(purge, 3600000);
  timer.unref();
  return {
    record(owner, task, count) {
      db.prepare("INSERT INTO reviews VALUES(?,?,?,?,?)").run(
        tenant,
        owner,
        task,
        Date.now(),
        count,
      );
    },
    read(owner, admin) {
      return {
        recent: db
          .prepare(
            "SELECT task,at,matches FROM reviews WHERE tenant=? AND owner=? ORDER BY at DESC LIMIT 20",
          )
          .all(tenant, owner),
        totals: admin
          ? db
              .prepare(
                "SELECT task,count(*) AS runs FROM reviews WHERE tenant=? GROUP BY task",
              )
              .all(tenant)
          : [],
      };
    },
    close() {
      clearInterval(timer);
      db.close();
    },
  };
}
