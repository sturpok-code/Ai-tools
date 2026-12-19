import React from "react";
import { Textarea } from "@fluentui/react-components";
import { snapshotModes } from "../../../integrations/snapshots.mjs";
const h = React.createElement;
import { formats, examplesLV } from "../results/reports.js";
import { Timing } from "../results/Timing.js";
export function SourceEditor({
  task,
  lv,
  t,
  button,
  act,
  access,
  config,
  remote,
  source,
  busy,
  clear,
  edit,
  reset,
  snapshotInfo,
  setSnapshotInfo,
  spec,
}) {
  const example = lv ? examplesLV[task] : spec?.[5];
  return h(
    React.Fragment,
    null,
    h(
      "label",
      { htmlFor: "source" },
      t("2. Paste or import text", "2. Ielīmējiet vai importējiet tekstu"),
    ),
    h(
      "div",
      null,
      h("input", {
        type: "file",
        disabled: busy,
        accept:
          ".pdf,.docx,.xlsx,.txt,.csv,.tsv" +
          (snapshotModes[task] ? ",.json" : ""),
        onChange: (e) => {
          const f = e.target.files[0];
          e.target.value = "";
          if (f) act("file", f);
        },
      }),
      h(
        "p",
        null,
        t(
          "5 MiB max. XLSX reads sheet1.xml, raw values only. Check extracted text before review. Import replaces text.",
          "Līdz 5 MiB. XLSX nolasa tikai sheet1.xml vērtības. Imports aizstāj tekstu. Pārbaudiet rezultātu.",
        ),
      ),
      snapshotModes[task] &&
        h(
          "p",
          null,
          t("Optional JSON snapshot adapter: ", "Papildu JSON datu imports: ") +
            snapshotModes[task] +
            ". " +
            t(
              "Use the documented export schema. Check the report date and coverage before review.",
              "Izmantojiet dokumentēto shēmu. Pārbaudiet pārskata datumu un tvērumu.",
            ),
        ),
      access.mode === "enterprise" &&
        config.oneDrive === true &&
        button("OneDrive", () => act("list", "drive")),
      access.mode === "enterprise" &&
        config.driveId &&
        button("SharePoint", () => act("list", "sharepoint")),
      access.mode === "enterprise" &&
        config.outlook === true &&
        button("Outlook", () => act("list", "mail")),
      remote &&
        h(
          "div",
          null,
          remote.files.length
            ? remote.files.map((f) =>
                h(
                  "div",
                  { key: f.id },
                  button(f.name || "—", () => act("import", f)),
                ),
              )
            : t("No matching files", "Nav atbilstošu failu"),
        ),
    ),
    formats[task]
      ? h(
          "div",
          null,
          h("strong", null, formats[task][Number(lv)]),
          h(
            "p",
            null,
            task !== "legal.compare" &&
              t(
                "Separate columns with |, a tab or a semicolon. Up to 500 records. One text header is optional for tables with numeric columns.",
                "Atdaliet kolonnas ar |, tabulāciju vai semikolu. Līdz 500 ierakstiem. Tabulām ar skaitliskām kolonnām drīkst pievienot vienu teksta virsrakstu rindu.",
              ),
          ),
          h("pre", { style: { whiteSpace: "pre-wrap" } }, example),
          button(
            t("Use example", "Ievietot piemēru"),
            () => {
              reset();
              setSnapshotInfo(null);
              edit(example);
            },
            false,
            !!source,
          ),
        )
      : h(
          "div",
          null,
          t(
            "Azure AI · One fact per line, up to 4,000 characters per line.",
            "Azure AI · Viens fakts rindā, līdz 4000 rakstzīmēm rindā.",
          ),
        ),
    h(Textarea, {
      id: "source",
      disabled: busy,
      rows: 9,
      maxLength: 40000,
      spellCheck: false,
      autoComplete: "off",
      value: source,
      onChange: (e) => {
        reset();
        setSnapshotInfo(null);
        edit(e.target.value);
      },
    }),
    snapshotInfo &&
      h(
        "p",
        null,
        t(
          "Operator-declared snapshot date (UTC)",
          "Operatora norādītais datu datums (UTC)",
        ) +
          " · " +
          snapshotInfo.asOf +
          " · " +
          snapshotInfo.mode,
      ),
    h("div", null, source.length + " / 40000"),
    button(
      t("Review text", "Pārbaudīt tekstu"),
      () => act("review"),
      true,
      !source.trim(),
    ),
    button(t("Clear text and findings", "Dzēst tekstu un rezultātus"), clear),
    task && h(Timing, { key: task, task, t }),
  );
}
