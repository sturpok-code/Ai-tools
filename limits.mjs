import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { isAbsolute, resolve } from "node:path";

export function limitOptions(env) {
  const concurrency = Number(env.MI_USER_CONCURRENCY ?? 2);
  const perMinute = Number(env.MI_USER_RPM ?? 60);
  if (
    !Number.isInteger(concurrency) ||
    concurrency < 1 ||
    concurrency > 7 ||
    !Number.isInteger(perMinute) ||
    perMinute < 1 ||
    perMinute > 600
  )
    throw Error("Invalid per-user limits");
  const path = env.MI_LIMIT_DB;
  if (path !== undefined || env.MI_LIMIT_KEY !== undefined) {
    if (
      !path ||
      !isAbsolute(path) ||
      !/^[a-f0-9]{64}$/i.test(env.MI_LIMIT_KEY ?? "") ||
      (env.MI_HISTORY_DB &&
        resolve(path).toLowerCase() ===
          resolve(env.MI_HISTORY_DB).toLowerCase()) ||
      env.MI_LIMIT_KEY.toLowerCase() === env.MI_HISTORY_KEY?.toLowerCase()
    )
      throw Error("Use a separate absolute limit database and 32-byte hex key");
  }
  return { concurrency, perMinute, path };
}

export function openLimits(env) {
  const { concurrency, perMinute, path } = limitOptions(env);
  const key = path ? Buffer.from(env.MI_LIMIT_KEY, "hex") : randomBytes(32);
  const hash = (value) => createHmac("sha256", key).update(value).digest("hex");
  const store = path
    ? shared(
        path,
        hash(
          JSON.stringify([env.TENANT_ID, env.API_ID, concurrency, perMinute]),
        ),
      )
    : memory();
  const admit = (count, oldest, active, now) => {
    if (count >= perMinute)
      return Math.max(1, Math.ceil((oldest + 60000 - now) / 1000));
    return active >= concurrency ? 1 : 0;
  };
  return {
    check: store.check,
    close: store.close,
    acquire(oid) {
      return store.reserve(hash(oid.toLowerCase()), admit);
    },
  };
}

function memory() {
  const users = new Map();
  let sweep = 0;
  return {
    check() {},
    reserve(user, admit) {
      const now = performance.now();
      if (now >= sweep) {
        for (const [hash, entry] of users)
          if (!entry.active && entry.times.at(-1) <= now - 60000)
            users.delete(hash);
        sweep = now + 60000;
      }
      const bucket = users.get(user) ?? { active: 0, times: [] };
      while (bucket.times.length && bucket.times[0] <= now - 60000)
        bucket.times.shift();
      const retry = admit(
        bucket.times.length,
        bucket.times[0],
        bucket.active,
        now,
      );
      if (retry) return { retry };
      users.set(user, bucket);
      bucket.times.push(now);
      bucket.active++;
      return {
        release() {
          bucket.active--;
        },
      };
    },
  };
}

// A single local volume, never a network filesystem. Atomic check and insert.
// A crashed worker leaves a reservation until a coordinated offline reset.
// Never expire a potentially live request or fall back to process-local limits.
function shared(path, signature) {
  const db = new DatabaseSync(path, { timeout: 250 });
  db.exec(`
    CREATE TABLE IF NOT EXISTS limit_config (id INTEGER PRIMARY KEY, signature TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS admissions (id TEXT PRIMARY KEY, owner TEXT NOT NULL, started INTEGER NOT NULL, active INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS by_owner ON admissions(owner,started);
    CREATE INDEX IF NOT EXISTS by_time ON admissions(active,started);
  `);
  db.prepare("INSERT OR IGNORE INTO limit_config VALUES(1,?)").run(signature);
  function check() {
    if (
      db.prepare("SELECT signature FROM limit_config WHERE id=1").get()
        ?.signature !== signature
    )
      throw Error("Limit configuration mismatch");
  }
  try {
    check();
  } catch (e) {
    db.close();
    throw e;
  }
  const purge = () =>
    db
      .prepare("DELETE FROM admissions WHERE active=0 AND started<=?")
      .run(Date.now() - 60000);
  let failed = false;
  const timer = setInterval(() => {
    try {
      purge();
    } catch {
      failed = true;
    }
  }, 60000);
  timer.unref();
  function ready() {
    if (failed) throw Error("Limit store unavailable");
    check();
    db.prepare("SELECT 1 FROM admissions LIMIT 1").get();
  }
  return {
    check: ready,
    close() {
      clearInterval(timer);
      db.close();
    },
    reserve(owner, admit) {
      db.exec("BEGIN IMMEDIATE");
      try {
        ready();
        const now = Date.now();
        const { count, oldest, active } = db
          .prepare(
            `
          SELECT count(*) FILTER (WHERE started>?) AS count,
                 min(started) FILTER (WHERE started>?) AS oldest,
                 sum(active) AS active FROM admissions WHERE owner=?
        `,
          )
          .get(now - 60000, now - 60000, owner);
        const retry = admit(count, oldest, active, now);
        const id = randomUUID();
        if (!retry)
          db.prepare("INSERT INTO admissions VALUES(?,?,?,1)").run(
            id,
            owner,
            now,
          );
        db.exec("COMMIT");
        if (retry) return { retry };
        return {
          release() {
            try {
              if (
                db.prepare("UPDATE admissions SET active=0 WHERE id=?").run(id)
                  .changes !== 1
              )
                failed = true;
            } catch {
              failed = true;
            }
          },
        };
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
