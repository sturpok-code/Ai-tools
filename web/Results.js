import React from "react";
import { save, calendar } from "./reports.js";
import { priority, columns, spreadsheet } from "./pilot.js";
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
  const translate = (label) => {
    if (!lv || !spec?.[4]) return label;
    return spec[5].split("|")[spec[4].split("|").indexOf(label)] ?? label;
  };
  const coverageNotes = coverage
    ? [
        t(
          "Line ranges sent for classification",
          "Klasifikācijai nosūtītās rindas",
        ) +
          " · " +
          coverage.ranges.map((r) => r.join("–")).join(", ") +
          " / " +
          coverage.lines,
        t("Model", "Modelis") +
          " · " +
          (coverage.models.join(", ") || t("unreported", "nav norādīts")),
        t(
          "Matches can be wrong or incomplete. Check the entire original, even if no matches appear.",
          "Rezultāti var būt kļūdaini vai nepilnīgi. Pārbaudiet visu oriģinālu arī tad, ja atbilstību nav.",
        ),
        ...(coverage.capped
          ? [
              t(
                "A section reached the 25-match limit.",
                "Sadaļa sasniedza 25 atbilstību limitu.",
              ),
            ]
          : []),
      ]
    : [];
  const titles = {
    aboveLowestEUR: t("Above lowest EUR", "Virs zemākās cenas EUR"),
    variancePct: t("Variance %", "Novirze %"),
    vat: t("VAT", "PVN"),
    gross: t("Gross", "Kopā"),
    total: t("Total", "Kopā"),
    delta: t("Actual − target", "Faktiskais − plāns"),
    reminder: t("Reminder", "Atgādinājums"),
    duplicate: t("Possible duplicate", "Iespējams dublikāts"),
    cpuPct: t("CPU %", "CPU %"),
    memoryPct: t("Memory %", "RAM %"),
    diskPct: t("Disk %", "Disks %"),
    screening: t("Screening", "Pārbaude"),
    ageDays: t("Age (days)", "Vecums (dienas)"),
    needed: t("Needed", "Nepieciešami"),
    failed: t("Failed", "Neizdevās"),
    windowsClass: t("Windows build group", "Windows būvējuma grupa"),
    remainingDays: t("Days remaining", "Atlikušās dienas"),
    availabilityPct: t("Availability %", "Pieejamība %"),
    missed: t("Missed", "Neizpildīti"),
    chargePct: t("Charge %", "Uzlāde %"),
    runtimeMinutes: t("Runtime (min)", "Darbības laiks (min)"),
    unassigned: t("Unassigned seats", "Nepiešķirtas licences"),
    assignedWithoutActivity: t(
      "Assigned without activity",
      "Piešķirtas bez aktivitātes",
    ),
    unassignedMonthlyEUR: t(
      "Unassigned cost EUR/month",
      "Nepiešķirto izmaksas EUR/mēn.",
    ),
    monthsToFull: t("Months to full", "Mēneši līdz pilnai ietilpībai"),
    warrantyDays: t("Warranty days", "Garantijas dienas"),
    replacementDays: t("Replacement days", "Dienas līdz nomaiņai"),
    downtimeHours: t("Downtime hours", "Dīkstāves stundas"),
    failures: t("Failures", "Atteices"),
    meanOperatingHoursPerFailure: t(
      "Operating hours per failure",
      "Darbības stundas uz atteici",
    ),
    shortfallNow: t("Shortfall now", "Pašreizējais deficīts"),
    shortfallAfterIncoming: t(
      "Shortfall after incoming stock",
      "Deficīts pēc piegādes",
    ),
    energyCostEUR: t("Energy cost EUR", "Elektroenerģijas izmaksas EUR"),
    slaPct: t("SLA %", "SLA %"),
    repairScenarioEUR: t("Repair scenario EUR", "Remonta scenārijs EUR"),
    replacementScenarioEUR: t(
      "Replacement scenario EUR",
      "Nomaiņas scenārijs EUR",
    ),
    lowerCost: t("Lower modelled cost", "Zemākās modelētās izmaksas"),
  };
  const statuses = {
    review: t("Review needed", "Jāpārbauda"),
    unknown: t("Unknown", "Nav zināms"),
    "11-era build (verify edition)": t(
      "Windows 11-era build (verify edition)",
      "Windows 11 paaudzes būvējums (pārbaudiet izdevumu)",
    ),
    "pre-11-era build": t(
      "Pre-Windows 11 build",
      "Par Windows 11 vecāks būvējums",
    ),
    "not Windows": t("Other operating system", "Cita operētājsistēma"),
    "no positive growth": t("No positive growth", "Nav pieauguma"),
    "no failures recorded": t("No failures recorded", "Nav reģistrētu atteiču"),
    repair: t("Repair", "Remonts"),
    replacement: t("Replacement", "Nomaiņa"),
    equal: t("Equal", "Vienādas izmaksas"),
    ok: t("Within screening threshold", "Iekļaujas pārbaudes slieksnī"),
  };
  const describe = (x) =>
    [
      x.line ? "#" + x.line : "",
      translate(x.label),
      x.sections
        ? t("Sections reporting", "Norādīts sadaļās") +
          " " +
          x.support +
          "/" +
          x.sections
        : "",
      ...Object.keys(titles)
        .filter((k) => x[k] !== undefined && x[k] !== false)
        .map(
          (k) =>
            titles[k] +
            (x[k] === true
              ? ""
              : " " + (Object.hasOwn(statuses, x[k]) ? statuses[x[k]] : x[k])),
        ),
    ]
      .filter(Boolean)
      .join(" · ");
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
      ),
    items?.some((x) => x.screening) &&
      h(
        "p",
        null,
        t("Rows requiring review", "Jāpārbauda rindas") +
          " · " +
          items.filter((x) => x.screening === "review").length +
          " / " +
          items.length,
      ),
    items &&
      task === "management.kpi" &&
      h(
        "div",
        null,
        t("Above / equal / below target", "Virs mērķa / atbilst / zem mērķa"),
        " · ",
        [1, 0, -1]
          .map(
            (n) => items.filter((x) => Math.sign(Number(x.delta)) === n).length,
          )
          .join(" / "),
      ),
    items &&
      task === "it.assets" &&
      h(
        "div",
        null,
        ...Array.from(
          items.reduce((map, x) => {
            const state = x.evidence.split(/[|\t;]/)[2].trim();
            map.set(state, (map.get(state) || 0) + 1);
            return map;
          }, new Map()),
          ([state, total]) => h("p", { key: state }, state + " · " + total),
        ),
      ),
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
      h(
        "section",
        {
          key: i,
          style: {
            padding: 12,
            borderLeft:
              "4px solid " +
              (x.duplicate || x.screening === "review" ? "#ac4500" : "#00736b"),
            background: "#f4f8fa",
            overflowWrap: "anywhere",
          },
        },
        h("strong", null, describe(x)),
        coverage &&
          h(
            "label",
            { style: { display: "block", marginTop: 8 } },
            t("Finding assessment ", "Atbilstības vērtējums "),
            h(
              "select",
              {
                value: feedback[i] || "unreviewed",
                onChange: (e) =>
                  setFeedback({ ...feedback, [i]: e.target.value }),
              },
              ...[
                ["unreviewed", t("Unreviewed", "Nav pārbaudīts")],
                ["correct", t("Correct", "Pareizi")],
                ["incorrect", t("Incorrect", "Nepareizi")],
                ["uncertain", t("Uncertain", "Neskaidrs")],
              ].map(([v, name]) => h("option", { key: v, value: v }, name)),
            ),
          ),
        span &&
          h(
            "div",
            { style: { background: "#d9e3ed" } },
            h("div", {
              style: {
                height: 14,
                background: "#00736b",
                marginLeft:
                  (100 * (Date.parse(x.start) - span[0])) /
                    (span[1] - span[0]) +
                  "%",
                width:
                  (100 * (Date.parse(x.end) + 86400000 - Date.parse(x.start))) /
                    (span[1] - span[0]) +
                  "%",
              },
            }),
          ),
        h("p", { style: { whiteSpace: "pre-wrap" } }, x.evidence),
      ),
    ),
  );
}
