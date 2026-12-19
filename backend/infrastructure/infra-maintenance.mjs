import { check as need } from "../calculations/rows.mjs";
import {
  day,
  num,
  integer,
  percent,
  date,
  remaining,
  round,
  ratio,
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
