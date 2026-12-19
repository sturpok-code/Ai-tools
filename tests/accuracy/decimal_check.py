"""Compare production calculations with independently computed Decimal results."""
import json
import random
import subprocess
from decimal import Decimal, ROUND_HALF_UP

RANDOM = random.Random(101)
NODE = """
import { calculate } from './backend/calculations/calculations.mjs';
import fs from 'node:fs';
console.log(JSON.stringify(calculate(process.argv[1], fs.readFileSync(0, 'utf8'))));
"""


def quantity():
    return Decimal(RANDOM.randint(1, 100_000_000)) / 10000


def display(value):
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def screen(flag):
    return "review" if flag else "ok"


def check(task, cases):
    lines = [f"Row{i}|" + "|".join(map(str, fields))
             for i, (fields, _) in enumerate(cases, 1)]
    raw = subprocess.check_output(
        ["node", "--input-type=module", "-e", NODE, task],
        input="\n".join(lines).encode(), timeout=30)
    results = json.loads(raw, parse_float=Decimal)
    # Quotes are sorted by cost. Match by source line and detect missing or repeated rows.
    assert sorted(row["line"] for row in results) == list(range(1, len(lines) + 1))
    for row in results:
        index = row["line"] - 1
        assert row["evidence"] == lines[index]
        for field, expected in cases[index][1].items():
            assert row[field] == expected, (task, lines[index], field, expected, row[field])
    print(task, len(cases), "rows matched")


def service_levels():
    for task, key in [("infra.network", "availabilityPct"), ("maint.sla", "slaPct")]:
        cases = []
        for _ in range(500):
            total = RANDOM.randint(1, 9_999_999_999)
            good = RANDOM.randint(0, total)
            actual = Decimal(good) * 100 / total
            target = actual.quantize(Decimal("0.0001"))
            cases.append(((total, good, target), {
                key: display(actual), "missed": total - good,
                "screening": screen(actual < target),
            }))
        check(task, cases)


def operating_and_finance_cases():
    capacity, failures, quotes, budgets = [], [], [], []
    for _ in range(500):
        used, free, growth = quantity(), quantity(), quantity()
        total = used + free
        capacity.append(((used, total, growth), {
            "monthsToFull": display(free / growth),
            "diskPct": display(100 * used / total),
            "screening": screen(used / total >= Decimal("0.9") or free / growth <= 3),
        }))
        count = RANDOM.randint(1, 500)
        failures.append(((total, free, count), {
            "availabilityPct": display(100 * used / total),
            "downtimeHours": free,
            "meanOperatingHoursPerFailure": display(used / count),
        }))
        first, second = display(quantity()), display(quantity())
        quotes.append(((first, count, second), {"total": str(first * count + second)}))
        budgets.append(((first, second), {
            "delta": str(second - first),
            "variancePct": str(display((second - first) * 100 / first)) if first else "—",
        }))
    check("infra.capacity", capacity)
    check("maint.failures", failures)
    check("procurement.quotes", quotes)
    check("finance.reconcile", budgets)


if __name__ == "__main__":
    service_levels()
    operating_and_finance_cases()
