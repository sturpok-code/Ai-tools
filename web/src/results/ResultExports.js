import React from "react";
import { save, calendar } from "./reports.js";
import { columns, spreadsheet } from "./pilot.js";
const h = React.createElement;

export function FeedbackExport({ coverage, items, task, feedback, button, t }) {
  return (
    coverage &&
    items?.length > 0 &&
    button(t("Export feedback (.json)", "Eksportēt vērtējumu (.json)"), () =>
      save(
        "feedback.json",
        JSON.stringify(
          {
            task,
            models: coverage.models,
            ratings: items.map(({ label, line }, i) => ({
              label,
              line,
              rating: feedback[i] || "unreviewed",
            })),
          },
          null,
          2,
        ),
        "application/json",
      ),
    )
  );
}
export function ReportExports({
  items,
  task,
  spec,
  lv,
  t,
  button,
  snapshotInfo,
  coverageNotes,
  describe,
}) {
  return h(
    React.Fragment,
    null,
    items &&
      button(t("Download report (.txt)", "Lejupielādēt pārskatu (.txt)"), () =>
        save(
          task + ".txt",
          [
            spec[lv ? 3 : 2],
            new Date().toISOString(),
            ...(snapshotInfo
              ? [
                  t(
                    "Operator-declared snapshot date",
                    "Operatora norādītais datu datums",
                  ) +
                    ": " +
                    snapshotInfo.asOf +
                    " · " +
                    snapshotInfo.mode,
                ]
              : []),
            t("Verify against original", "Salīdziniet ar oriģinālu"),
            ...coverageNotes,
            ...items.map((x) => describe(x) + "\n" + x.evidence),
          ].join("\n\n"),
        ),
      ),
    items?.[0]?.reminder &&
      button(t("Calendar (.ics)", "Kalendārs (.ics)"), () =>
        calendar(items, lv),
      ),
    items?.length > 0 &&
      columns.has(task) &&
      button(
        t("Save CSV by input row", "Saglabāt CSV pēc ievades rindas"),
        () => save(task + ".csv", spreadsheet(task, items), "text/csv"),
      ),
  );
}
