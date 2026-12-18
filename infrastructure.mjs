// All thresholds are screening settings or explicitly supplied by the reviewer.
// No machine, account, or live infrastructure changes are performed.
import { check as need, table } from "./rows.mjs";
function num(v, col) {
  need(/^\d{1,10}([.,]\d{1,4})?$/.test(v), col);
  return Number(v.replace(",", "."));
}
function integer(v, col) {
  const n = num(v, col);
  need(Number.isInteger(n), col);
  return n;
}
function percent(v, col) {
  const n = num(v, col);
  need(n <= 100, col);
  return n;
}
function date(v, col) {
  need(
    /^20\d\d-\d\d-\d\d$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v,
    col,
  );
  return Date.parse(v);
}
const day = 86400000;
function age(older, asOf, col) {
  const n = (date(asOf, col) - date(older, col - 1)) / day;
  need(n >= 0, col);
  return n;
}
function remaining(d, asOf, col, asOfCol) {
  return (date(d, col) - date(asOf, asOfCol)) / day;
}
function round(v, n = 2) {
  return Number(v.toFixed(n));
}
function ratio(good, total) {
  need(total > 0, 2);
  need(good <= total, 3);
  return round((good / total) * 100);
}
function status(flag) {
  return flag ? "review" : "ok";
}
function days(v, col) {
  const x = integer(v, col);
  need(x <= 3650, col);
  return x;
}
function fixed(v, col, precision = 2) {
  need(new RegExp("^\\d{1,10}([.,]\\d{1," + precision + "})?$").test(v), col);
  const [whole, fraction = ""] = v.replace(",", ".").split(".");
  return BigInt(whole + fraction.padEnd(precision, "0"));
}
function money(c) {
  return (c / 100n).toString() + "." + String(c % 100n).padStart(2, "0");
}
const checks = {
  "infra.health": [
    4,
    [2, 3, 4],
    ([, cpu, mem, disk]) => {
      const values = [cpu, mem, disk].map((v, i) => percent(v, i + 2));
      return {
        cpuPct: values[0],
        memoryPct: values[1],
        diskPct: values[2],
        screening: status(values.some((n) => n >= 90)),
      };
    },
  ],
  "infra.updates": [
    5,
    [4, 5],
    ([, last, asOf, needed, failed]) => {
      const ageDays = age(last, asOf, 3),
        n = integer(needed, 4),
        f = integer(failed, 5);
      return {
        ageDays,
        needed: n,
        failed: f,
        screening: status(ageDays > 7 || n > 0 || f > 0),
      };
    },
  ],
  "infra.intune": [
    6,
    [],
    ([, os, version, state, last, asOf]) => {
      const ageDays = age(last, asOf, 6);
      need(/^[\w. -]{1,60}$/.test(version), 3);
      const windows = os.toLowerCase() === "windows";
      const build = windows
        ? version.match(/^10\.0\.(\d{4,5})(?:\.\d+)?$/)
        : null;
      const windowsClass = windows
        ? build
          ? Number(build[1]) >= 22000
            ? "11-era build (verify edition)"
            : "pre-11-era build"
          : "unknown"
        : "not Windows";
      return {
        ageDays,
        windowsClass,
        screening: status(
          state.toLowerCase() !== "compliant" ||
            ageDays > 7 ||
            (windows && (!build || Number(build[1]) < 22000)),
        ),
      };
    },
  ],
  "infra.backups": [
    5,
    [4],
    ([, last, asOf, max, latest]) => {
      date(asOf, 3);
      const maxAge = days(max, 4),
        ageDays = last === "unknown" ? "unknown" : age(last, asOf, 3);
      return {
        ageDays,
        screening: status(
          ageDays === "unknown" ||
            ageDays > maxAge ||
            latest.toLowerCase() !== "success",
        ),
      };
    },
  ],
  "infra.certificates": [
    4,
    [4],
    ([, expiry, asOf, warning]) => {
      const remainingDays = remaining(expiry, asOf, 2, 3);
      return {
        remainingDays,
        screening: status(remainingDays <= days(warning, 4)),
      };
    },
  ],
  "infra.network": [
    4,
    [2, 3, 4],
    ([, total, good, target]) => {
      const n = integer(total, 2),
        g = integer(good, 3),
        availabilityPct = ratio(g, n);
      return {
        availabilityPct,
        missed: n - g,
        screening: status((g / n) * 100 < percent(target, 4)),
      };
    },
  ],
  "infra.ups": [
    5,
    [2, 3, 4],
    ([, charge, runtime, required, state]) => {
      const chargePct = percent(charge, 2),
        runtimeMinutes = num(runtime, 3),
        limit = num(required, 4);
      return {
        chargePct,
        runtimeMinutes,
        screening: status(
          runtimeMinutes < limit || state.trim().toUpperCase() !== "OL",
        ),
      };
    },
  ],
  "infra.accounts": [
    5,
    [5],
    ([, state, last, asOf, threshold]) => {
      need(["enabled", "disabled"].includes(state), 2);
      date(asOf, 4);
      const limit = days(threshold, 5),
        ageDays = last === "unknown" ? "unknown" : age(last, asOf, 4);
      return {
        ageDays,
        screening: status(
          state === "enabled" && (ageDays === "unknown" || ageDays >= limit),
        ),
      };
    },
  ],
  "infra.licences": [
    5,
    [2, 3, 4, 5],
    ([, purchased, assigned, active, price]) => {
      const p = integer(purchased, 2),
        a = integer(assigned, 3),
        u = integer(active, 4),
        unit = fixed(price, 5);
      need(u <= a, 4);
      return {
        unassigned: p - a,
        assignedWithoutActivity: a - u,
        unassignedMonthlyEUR: money(BigInt(Math.max(0, p - a)) * unit),
        screening: status(a !== p || u !== a),
      };
    },
  ],
  "infra.capacity": [
    4,
    [2, 3, 4],
    ([, used, capacity, growth]) => {
      const u = num(used, 2),
        c = num(capacity, 3),
        g = num(growth, 4);
      need(c > 0 && u <= c, 3);
      return {
        diskPct: ratio(u, c),
        monthsToFull:
          u === c ? 0 : g === 0 ? "no positive growth" : round((c - u) / g),
        screening: status(u / c >= 0.9 || (g > 0 && (c - u) / g <= 3)),
      };
    },
  ],
  "maint.lifecycle": [
    4,
    [],
    ([, warranty, replacement, asOf]) => {
      const warrantyDays = remaining(warranty, asOf, 2, 4),
        replacementDays = remaining(replacement, asOf, 3, 4);
      return {
        warrantyDays,
        replacementDays,
        screening: status(warrantyDays <= 30 || replacementDays <= 90),
      };
    },
  ],
  "maint.schedule": [
    3,
    [3],
    ([, due, notice]) => {
      return {
        reminder: new Date(date(due, 2) - days(notice, 3) * day)
          .toISOString()
          .slice(0, 10),
      };
    },
  ],
  "maint.failures": [
    4,
    [2, 3, 4],
    ([, scheduled, downtime, failures]) => {
      const s = num(scheduled, 2),
        d = num(downtime, 3),
        f = integer(failures, 4),
        availabilityPct = ratio(s - d, s);
      need(d <= s, 3);
      return {
        availabilityPct,
        downtimeHours: d,
        failures: f,
        meanOperatingHoursPerFailure: f
          ? round((s - d) / f)
          : "no failures recorded",
        screening: status(f > 0 || d > 0),
      };
    },
  ],
  "maint.parts": [
    4,
    [2, 3, 4],
    ([, stock, min, incoming]) => {
      const s = integer(stock, 2),
        m = integer(min, 3),
        i = integer(incoming, 4);
      return {
        shortfallNow: Math.max(0, m - s),
        shortfallAfterIncoming: Math.max(0, m - s - i),
        screening: status(s < m),
      };
    },
  ],
  "maint.energy": [
    3,
    [2, 3],
    ([, kwh, tariff]) => {
      const consumption = fixed(kwh, 2, 4),
        price = fixed(tariff, 3, 4);
      return {
        energyCostEUR: money((consumption * price + 500000n) / 1000000n),
      };
    },
  ],
  "maint.sla": [
    4,
    [2, 3, 4],
    ([, due, within, target]) => {
      const n = integer(due, 2),
        g = integer(within, 3),
        slaPct = ratio(g, n);
      return {
        slaPct,
        missed: n - g,
        screening: status((g / n) * 100 < percent(target, 4)),
      };
    },
  ],
  "maint.cost": [
    5,
    [2, 3, 4, 5],
    ([, repair, future, replacement, maintenance]) => {
      const a = fixed(repair, 2) + fixed(future, 3),
        b = fixed(replacement, 4) + fixed(maintenance, 5);
      return {
        repairScenarioEUR: money(a),
        replacementScenarioEUR: money(b),
        lowerCost: a === b ? "equal" : a < b ? "repair" : "replacement",
      };
    },
  ],
};
export function calculateInfrastructure(task, source) {
  const rule = checks[task];
  need(rule);
  const [width, numeric, evaluate] = rule;
  return table(source, width, numeric, (fields, row, line) => ({
    line,
    label: fields[0],
    evidence: row,
    ...evaluate(fields),
  }));
}
