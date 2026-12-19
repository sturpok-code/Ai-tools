import React from "react";
import { priority } from "./pilot.js";
import { createDescription, coverageSummary } from "./resultText.js";
import { ResultSummary } from "./ResultSummary.js";
import { FeedbackExport, ReportExports } from "./ResultExports.js";
import { Finding } from "./Finding.js";

const h = React.createElement;

export function Results({
  lv,
  t,
  button,
  task,
  spec,
  items,
  coverage,
  snapshotInfo,
  rank,
  rankByPriority,
  feedback,
  setFeedback,
}) {
  const describe = createDescription(t, lv, spec);
  const coverageNotes = coverageSummary(t, coverage);
  // Keep the input index when ranking so ratings and exports stay in source order.
  const ordered = (items ?? []).map((x, i) => ({ x, i }));
  if (coverage && rank) ordered.sort((a, b) => priority(a.x) - priority(b.x));
  const span = items?.[0]?.start
    ? [
        Math.min(...items.map((x) => Date.parse(x.start))),
        Math.max(...items.map((x) => Date.parse(x.end))) + 86400000,
      ]
    : null;
  return h(
    React.Fragment,
    null,
    coverage &&
      h(
        "aside",
        { style: { background: "#fff3d8", padding: 14 } },
        ...coverageNotes.map((note, i) => h("div", { key: i }, note)),
      ),

    h(FeedbackExport, { coverage, items, task, feedback, button, t }),
    h(ResultSummary, { items, task, t }),
    h(ReportExports, {
      items,
      task,
      spec,
      lv,
      t,
      button,
      snapshotInfo,
      coverageNotes,
      describe,
    }),
    coverage &&
      items?.length > 0 &&
      h(
        "p",
        null,
        t(
          "Section agreement is not a probability. Verify every match.",
          "Sadaļu sakritība nenorāda varbūtību. Pārbaudiet katru atbilstību.",
        ),
      ),
    coverage &&
      items?.some((x) => x.sections > 1) &&
      button(
        rank
          ? t("Restore original order", "Atjaunot sākotnējo secību")
          : t("Check disagreements first", "Vispirms pārbaudīt nesakritības"),
        () => rankByPriority(!rank),
      ),

    ...ordered.map(({ x, i }) =>
      h(Finding, {
        key: i,
        item: x,
        index: i,
        description: describe(x),
        t,
        coverage,
        feedback,
        setFeedback,
        span,
      }),
    ),
  );
}
