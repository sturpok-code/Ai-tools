import { check as need } from "../calculations/rows.mjs";
import {
  num,
  integer,
  percent,
  date,
  age,
  remaining,
  round,
  ratio,
  status,
  days,
} from "./infra-values.mjs";
export const operations = {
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
};
