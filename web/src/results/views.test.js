import { calculate } from "../../../backend/calculations/calculations.mjs";
import { localImport } from "../imports/imports.js";
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { findTask } from "../../../backend/catalog/catalog.mjs";
import { Results } from "./Results.js";
import { History } from "./History.js";

function render(View, props, lv = false) {
  const t = (en, la) => (lv ? la : en);
  const button = (label) => React.createElement("button", null, label);
  return renderToStaticMarkup(
    React.createElement(View, { t, lv, button, ...props }),
  );
}

const task = "legal.clauses";
const review = {
  task,
  spec: findTask(task),
  items: [],
  feedback: {},
  coverage: { ranges: [[1, 2]], lines: 2, models: [], capped: true },
};

test("empty AI results still show coverage and manual review warnings", () => {
  const en = render(Results, review);
  assert.match(en, /1–2/);
  assert.match(en, /Check the entire original/);
  assert.match(en, /25-match limit/);
  assert.doesNotMatch(en, /Export feedback/);
  assert.match(render(Results, review, true), /Pārbaudiet visu oriģinālu/);
});

test("ranking keeps the original rating associated with each finding", () => {
  const items = [
    { label: "deadline", evidence: "<Example A>", sections: 2, support: 2 },
    { label: "renewal", evidence: "Example B", sections: 2, support: 1 },
  ];
  const html = render(
    Results,
    {
      ...review,
      items,
      rank: true,
      feedback: { 0: "correct", 1: "incorrect" },
    },
    true,
  );
  const [, first, second] = html.split("<section");
  assert.match(first, /pagarināšana.*value="incorrect" selected="".*Example B/);
  assert.match(
    second,
    /termiņš.*value="correct" selected="".*&lt;Example A&gt;/,
  );
  assert.equal(items[0].label, "deadline");
});

test("structured results offer CSV without AI controls", () => {
  const task = "finance.vat";
  const html = render(Results, {
    task,
    spec: findTask(task),
    items: calculate(task, "Sample|INV-01|100|21"),
  });
  assert.match(html, /VAT 21/);
  assert.match(html, /Save CSV by input row/);
  assert.doesNotMatch(html, /Finding assessment|Export feedback/);
});

test("history hides absent data and only shows totals supplied by the API", () => {
  assert.equal(render(History, {}), "");
  const history = {
    recent: [{ at: "2026-03-01T10:00:00Z", task, matches: 2 }],
    days: 7,
    totals: [],
  };
  const personal = render(History, { history });
  assert.match(personal, /Contract duties and dates · 2/);
  assert.doesNotMatch(personal, /Admin/);
  history.totals.push({ task, runs: 5 });
  const admin = render(History, { history }, true);
  assert.match(admin, /Administrators · pārbaudes 7 dienās/);
  assert.match(admin, /Līguma saistības un termiņi · 5/);
});

function renderCalculation(task, source, lv = false) {
  return render(
    Results,
    { task, spec: findTask(task), items: calculate(task, source) },
    lv,
  );
}

test("KPI and asset summaries count source rows by outcome", () => {
  const kpi = renderCalculation(
    "management.kpi",
    "A|1|2\nB|10|10\nC|3|2\nD|1|3",
  );
  assert.match(kpi, /Above \/ equal \/ below target · 2 \/ 1 \/ 1/);
  const assets = renderCalculation(
    "it.assets",
    "A|IT|Active\nB|IT|Repair\nC|IT|Active",
  );
  assert.match(assets, /Active · 2/);
  assert.match(assets, /Repair · 1/);
});

test("snapshot import preserves report date and flags only stale or missing updates", async () => {
  const task = "infra.updates";
  const asOf = "2026-03-08";
  const file = new File(
    [
      JSON.stringify({
        mode: "wsus",
        asOf,
        data: [
          { device: "Alpha", lastReported: "2026-03-01", needed: 0, failed: 0 },
          { device: "Beta", lastReported: "2026-02-28", needed: 0, failed: 0 },
          { device: "Gamma", lastReported: asOf, needed: 2, failed: 1 },
        ],
      }),
    ],
    "report.json",
  );
  const { text, snapshot } = await localImport(task, file);
  assert.deepEqual(snapshot, { mode: "wsus", asOf });
  const items = calculate(task, text);
  assert.deepEqual(
    items.map((x) => [x.label, x.ageDays, x.needed, x.failed, x.screening]),
    [
      ["Alpha", 7, 0, 0, "ok"],
      ["Beta", 8, 0, 0, "review"],
      ["Gamma", 0, 2, 1, "review"],
    ],
  );
  assert.match(renderCalculation(task, text), /Rows requiring review · 2 \/ 3/);
  assert.match(
    renderCalculation(task, text, true),
    /Jāpārbauda rindas · 2 \/ 3/,
  );
  await assert.rejects(localImport("finance.vat", file));
});

test("inclusive schedule widths account for leap day", () => {
  const html = renderCalculation(
    "project.schedule",
    "First|2028-02-28|2028-02-29\nSecond|2028-03-01|2028-03-02",
  );
  assert.match(html, /margin-left:0%;width:50%/);
  assert.match(html, /margin-left:50%;width:50%/);
});
