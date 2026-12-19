import { calculateInfrastructure } from "../infrastructure/infrastructure.mjs";
import { diffLines } from "diff";

import { check as requireValid, table } from "./rows.mjs";
const numeric = {
  "finance.vat": [3,4], "finance.reconcile": [2,3], "management.kpi": [2,3],
  "procurement.quotes": [2,3,4], "legal.renewals": [3], "procurement.contracts": [3],
};
function cents(s, column) {
  requireValid(/^-?\d{1,10}([.,]\d{1,2})?$/.test(s), column);
  const [whole, part = ""] = s.replace("-", "").split(/[.,]/);
  return BigInt(whole + part.padEnd(2, "0")) * (s.startsWith("-") ? -1n : 1n);
}
function money(n) {
  const a = n < 0n ? -n : n;
  return (
    (n < 0n ? "-" : "") + a / 100n + "." + String(a % 100n).padStart(2, "0")
  );
}
function date(s, column) {
  requireValid(
    /^20\d\d-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s), column,
  );
  return Date.parse(s);
}
export function calculate(task, source) {
  if (task.startsWith("infra.") || task.startsWith("maint."))
    return calculateInfrastructure(task, source);
  if (task === "legal.compare") {
    const parts = source.split(/\n---\n/);
    requireValid(parts.length === 2 && parts.every((x) => x.trim()));
    const delta = diffLines(...parts.map((x) => x.trimEnd() + "\n"), {
      maxEditLength: 2000,
      timeout: 500,
    });
    requireValid(delta);
    return delta
      .filter((x) => x.added || x.removed)
      .map((x) => ({
        label: x.added ? "+" : "−",
        evidence: x.value.trimEnd(),
      }));
  }
  const seen = new Set();
  const width = ["finance.vat", "procurement.quotes"].includes(task) ? 4 : 3;
  const result = table(source, width, numeric[task] ?? [], ([name,b,c,d], row, line) => {
    const item = { line, label: name, evidence: row };
    switch (task) {
      case "finance.vat": {
        const key = JSON.stringify(
          [name, b].map((x) => x.normalize("NFKC").toLowerCase()),
        );
        const net = cents(c, 3),
          rate = cents(d, 4);
        requireValid(net >= 0n, 3);
        requireValid(rate >= 0n && rate <= 10000n, 4);
        const tax = (net * rate + 5000n) / 10000n;
        Object.assign(item, {
          vat: money(tax),
          gross: money(net + tax),
          duplicate: seen.has(key),
        });
        seen.add(key);
        break;
      }
      case "finance.reconcile":
      case "management.kpi":
        item.delta = money(cents(c, 3) - cents(b, 2));
        if (task === "finance.reconcile") {
          const plan = cents(b, 2),
            delta = cents(c, 3) - plan;
          const abs = (n) => (n < 0n ? -n : n);
          item.variancePct =
            plan === 0n
              ? "—"
              : money(
                  (delta < 0n ? -1n : 1n) *
                    ((abs(delta) * 10000n + abs(plan) / 2n) / abs(plan)),
                );
        }
        break;
      case "procurement.quotes": {
        requireValid(cents(b, 2) >= 0n, 2);
        requireValid(/^\d{1,8}$/.test(c) && Number(c) > 0, 3);
        requireValid(cents(d, 4) >= 0n, 4);
        item.total = money(cents(b, 2) * BigInt(c) + cents(d, 4));
        break;
      }
      case "it.assets": {
        const key = name.toUpperCase();
        item.duplicate = seen.has(key);
        seen.add(key);
        break;
      }
      case "legal.renewals":
      case "procurement.contracts":
        requireValid(/^\d{1,3}$/.test(c), 3);
        item.reminder = new Date(date(b, 2) - Number(c) * 86400000)
          .toISOString()
          .slice(0, 10);
        break;
      case "project.schedule":
        requireValid(date(c, 3) >= date(b, 2), 3);
        item.start = b;
        item.end = c;
        break;
      default:
        throw new RangeError();
    }
    return item;
  });
  if (task === "procurement.quotes") {
    // Computed totals can exceed the input field width.
    const amount = (x) => BigInt(x.total.replace(".", ""));
    result.sort((a, b) => Number(amount(a) - amount(b)));
    for (const row of result)
      row.aboveLowestEUR = money(amount(row) - amount(result[0]));
  }
  if (result[0].reminder)
    result.sort((a, b) => a.reminder.localeCompare(b.reminder));
  return result;
}
