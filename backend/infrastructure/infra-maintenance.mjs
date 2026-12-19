import { check as need } from "../calculations/rows.mjs";
import {
  day,
  integer,
  date,
  remaining,
  twoDecimals,
  serviceLevel,
  status,
  days,
  fixed,
  money,
} from "./infra-values.mjs";
export const maintenance = {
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
      const s = fixed(scheduled, 2, 4),
        d = fixed(downtime, 3, 4),
        f = integer(failures, 4);
      need(s > 0n, 2);
      need(d <= s, 3);
      return {
        availabilityPct: twoDecimals((s - d) * 100n, s),
        downtimeHours: Number(d) / 10000,
        failures: f,
        meanOperatingHoursPerFailure: f
          ? twoDecimals(s - d, 10000n * BigInt(f))
          : "no failures recorded",
        screening: status(f > 0 || d > 0n),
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
      const { percentage, missed, screening } = serviceLevel(
        due,
        within,
        target,
      );
      return { slaPct: percentage, missed, screening };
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
