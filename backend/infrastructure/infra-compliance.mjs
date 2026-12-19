import { check as need } from "../calculations/rows.mjs";
import {
  integer,
  date,
  age,
  status,
  days,
  fixed,
  money,
} from "./infra-values.mjs";
export const compliance = {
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
};
