import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  FluentProvider,
  webLightTheme,
  Button,
  Textarea,
  Select,
  Card,
  Title1,
} from "@fluentui/react-components";
import { PublicClientApplication } from "@azure/msal-browser";

const h = React.createElement;
import { catalog, findTask } from "../catalog.mjs";
import { readFile, graphImport } from "./files.js";
import { normalizeReviewText, reviewMessage } from "./input.js";
import { snapshotModes, convertSnapshot } from "../integrations/snapshots.mjs";
import { formats, save, calendar, examplesLV } from "./reports.js";
import { Timing } from "./Timing.js";
import { priority, columns, spreadsheet } from "./pilot.js";
let config;
let auth, scopes;

function App() {
  const [lv, language] = useState(navigator.language.startsWith("lv"));
  const t = (en, la) => (lv ? la : en);
  const [account, setAccount] = useState(null);
  const [access, setAccess] = useState({ available: [] });
  const [remote, setRemote] = useState(null);
  const choices = catalog.filter((x) => access.available.includes(x[0]));
  const [task, choose] = useState("");
  const [rank, rankByPriority] = useState(false);
  const [query, search] = useState("");
  const spec = findTask(task);
  const example = lv ? examplesLV[task] : spec?.[5];
  const translate = (label) => {
    if (!lv || !spec?.[4]) return label;
    return spec[5].split("|")[spec[4].split("|").indexOf(label)] ?? label;
  };
  const [source, setSource] = useState("");
  const edit = (value) => setSource(normalizeReviewText(value));
  const [snapshotInfo, setSnapshotInfo] = useState(null);
  const [coverage, setCoverage] = useState(null);
  const [feedback, setFeedback] = useState({});
  const [items, show] = useState(null);
  const [busy, wait] = useState(false);
  const [status, report] = useState(0);
  const [cell, setCell] = useState(null);
  const reset = () => {
    setCell(null);
    rankByPriority(false);
    show(null);
    setCoverage(null);
    setFeedback({});
    report(0);
  };
  const clear = () => {
    reset();
    search("");
    edit("");
    setSnapshotInfo(null);
    setRemote(null);
  };
  async function post(url, data, user) {
    const token = await auth.acquireTokenSilent({ scopes, account: user });
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(660000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token.accessToken,
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      if (response.status === 400) {
        const { row, column } = (await response.json().catch(() => null)) ?? {};
        setCell({ row, column });
      }
      throw Object.assign(Error(), { status: response.status });
    }
    return response.json();
  }
  async function act(action, arg) {
    if (busy) return;
    if (action !== "refresh") reset();
    wait(true);
    try {
      if (action === "sign") {
        const result = await auth.loginPopup({
          scopes,
          prompt: "select_account",
        });
        const grants = await post("/access", {}, result.account);
        choose(grants.available[0]);
        setAccess(grants);
        setAccount(result.account);
        return;
      }
      if (action === "clear") {
        clear();
        setAccount(null);
        setAccess({ available: [] });
        choose("");
        await auth.clearCache({ account });
        return;
      }
      if (action === "file") {
        clear();
        if (arg.name.toLowerCase().endsWith(".json")) {
          if (!snapshotModes[task] || arg.size > 1024 * 1024) throw Error();
          const envelope = JSON.parse(
            (await arg.text()).replace(/^\uFEFF/, ""),
          );
          edit(convertSnapshot(task, envelope));
          setSnapshotInfo({ mode: envelope.mode, asOf: envelope.asOf });
        } else edit(await readFile(arg));
        return;
      }
      if (action === "list") {
        setRemote(null);
        setRemote({
          kind: arg,
          files: await graphImport(auth, account, config, arg),
        });
        return;
      }
      if (action === "import") {
        clear();
        edit(await graphImport(auth, account, config, remote.kind, arg));
        return;
      }
      if (action === "refresh") {
        const grants = await post("/access", {}, account);
        setAccess(grants);
        if (!grants.available.includes(task)) {
          clear();
          choose(grants.available[0]);
        }
        return;
      }
      const result = await post("/review", { task, source }, account);
      if (result.reviewRequired !== true || !Array.isArray(result.items))
        throw Error();
      setCoverage(result.coverage ?? null);
      show(result.items);
    } catch (e) {
      if (e.status === 403) {
        clear();
        setAccount(null);
        setAccess({ available: [] });
        choose("");
        await auth.clearCache().catch(() => {});
      }
      report(e.status ?? (["file", "list", "import"].includes(action) ? 2 : 1));
    } finally {
      wait(false);
    }
  }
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
  const msg = reviewMessage(status, lv, cell);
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
  const roles = {
    Legal: t("Legal", "Juridiskie jautājumi"),
    Finance: t("Finance", "Finanses"),
    Project: t("Projects", "Projekti"),
    Procurement: t("Procurement", "Iepirkumi"),
    IT: "IT",
    Management: t("Management", "Vadība"),
    Infrastructure: t("IT infrastructure", "IT infrastruktūra"),
    Maintenance: t("Physical maintenance", "Iekārtu apkope"),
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
  const button = (label, fn, primary = false, disabled = false) =>
    h(
      Button,
      {
        appearance: primary ? "primary" : "secondary",
        disabled: busy || disabled,
        onClick: fn,
      },
      label,
    );
  return h(
    FluentProvider,
    { theme: webLightTheme, lang: lv ? "lv" : "en" },
    h(
      "main",
      { style: { maxWidth: 900, margin: "4vh auto", padding: 16 } },
      h(
        Card,
        { style: { padding: 24, gap: 16 } },
        h(
          "div",
          null,
          button(lv ? "English" : "Latviski", () => language(!lv)),
        ),
        h(
          Title1,
          { as: "h1" },
          t("MI Tools v0.2 · Review workspace", "MI Tools v0.2 · Pārbaudes"),
        ),
        h(
          "p",
          null,
          t(
            "Pilot · Use fictional data only. AI reviews send text to Azure. Verify every finding against the original.",
            "Izmēģinājums · Izmantojiet tikai izdomātus datus. MI pārbaudēm teksts tiek sūtīts uz Azure. Salīdziniet katru rezultātu ar oriģinālu.",
          ),
        ),
        !account
          ? button(
              t("Sign in with Microsoft", "Pieteikties ar Microsoft"),
              () => act("sign"),
              true,
            )
          : h(
              React.Fragment,
              null,
              h(
                "div",
                null,
                account.username,
                " · ",
                access.mode === "enterprise"
                  ? t("Enterprise", "Uzņēmums")
                  : t("Pilot", "Izmēģinājums"),
                " ",
                access.mode === "enterprise" &&
                  config.teamsRecipient &&
                  h(
                    "a",
                    {
                      target: "_blank",
                      rel: "noreferrer noopener",
                      href:
                        "https://teams.microsoft.com/l/chat/0/0?tenantId=" +
                        encodeURIComponent(config.tenantId) +
                        "&users=" +
                        encodeURIComponent(config.teamsRecipient) +
                        "&message=" +
                        encodeURIComponent(location.origin + "/"),
                    },
                    t(
                      "Open Teams with app link",
                      "Atvērt Teams ar lietotnes saiti",
                    ),
                  ),
                " ",
                button(t("Clear local session", "Notīrīt vietējo sesiju"), () =>
                  act("clear"),
                ),
              ),
              h(
                "label",
                { htmlFor: "task" },
                t("1. Choose a review", "1. Izvēlieties pārbaudi"),
              ),
              h("input", {
                type: "search",
                disabled: busy,
                value: query,
                placeholder: t(
                  "Filter tasks (current stays visible)",
                  "Filtrēt uzdevumus (pašreizējais paliek redzams)",
                ),
                "aria-label": t("Filter tasks", "Filtrēt uzdevumus"),
                onChange: (e) => search(e.target.value),
              }),
              h(
                Select,
                {
                  id: "task",
                  disabled: busy,
                  value: task,
                  onChange: (e) => {
                    clear();
                    choose(e.target.value);
                  },
                },
                ...Array.from(new Set(choices.map((x) => x[1]))).map((role) =>
                  h(
                    "optgroup",
                    { key: role, label: roles[role] ?? role },
                    ...choices
                      .filter(
                        (x) =>
                          x[1] === role &&
                          (x[0] === task ||
                            x
                              .slice(0, 4)
                              .join(" ")
                              .toLowerCase()
                              .includes(query.trim().toLowerCase())),
                      )
                      .map(([id, , en, la]) =>
                        h("option", { key: id, value: id }, t(en, la)),
                      ),
                  ),
                ),
              ),
              h(
                "label",
                { htmlFor: "source" },
                t(
                  "2. Paste or import text",
                  "2. Ielīmējiet vai importējiet tekstu",
                ),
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
                    t(
                      "Optional JSON snapshot adapter: ",
                      "Papildu JSON datu imports: ",
                    ) +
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
              button(
                t("Clear text and findings", "Dzēst tekstu un rezultātus"),
                clear,
              ),
              task && h(Timing, { key: task, task, t }),
            ),
        h(
          "div",
          { "aria-live": "polite" },
          busy
            ? t("Working…", "Apstrādā…")
            : status
              ? msg
              : items
                ? (formats[task]
                    ? t("Results", "Rezultāti")
                    : t("Suggested matches", "Iespējamās atbilstības")) +
                  " · " +
                  items.length
                : "",
        ),
        coverage &&
          h(
            "aside",
            { style: { background: "#fff3d8", padding: 14 } },
            ...coverageNotes.map((note, i) => h("div", { key: i }, note)),
          ),
        coverage &&
          items?.length > 0 &&
          button(
            t("Export feedback (.json)", "Eksportēt vērtējumu (.json)"),
            () =>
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
            t(
              "Above / equal / below target",
              "Virs mērķa / atbilst / zem mērķa",
            ),
            " · ",
            [1, 0, -1]
              .map(
                (n) =>
                  items.filter((x) => Math.sign(Number(x.delta)) === n).length,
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
          button(
            t("Download report (.txt)", "Lejupielādēt pārskatu (.txt)"),
            () =>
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
              : t(
                  "Check disagreements first",
                  "Vispirms pārbaudīt nesakritības",
                ),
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
                  (x.duplicate || x.screening === "review"
                    ? "#ac4500"
                    : "#00736b"),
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
                      (100 *
                        (Date.parse(x.end) + 86400000 - Date.parse(x.start))) /
                        (span[1] - span[0]) +
                      "%",
                  },
                }),
              ),
            h("p", { style: { whiteSpace: "pre-wrap" } }, x.evidence),
          ),
        ),
        account &&
          access.history &&
          h(
            "details",
            null,
            h("summary", null, t("Review activity", "Pārbaužu vēsture")),
            button(t("Refresh", "Atjaunināt"), () => act("refresh")),
            ...access.history.recent.map((x, i) =>
              h(
                "p",
                { key: i },
                new Date(x.at).toLocaleString(lv ? "lv-LV" : "en-GB") +
                  " · " +
                  (findTask(x.task)?.[lv ? 3 : 2] ?? x.task) +
                  " · " +
                  x.matches,
              ),
            ),
            access.history.totals.length > 0 &&
              h(
                "h3",
                null,
                t(
                  "Admin · runs by task (" + access.history.days + " days)",
                  "Administrators · pārbaudes " +
                    access.history.days +
                    " dienās",
                ),
              ),
            ...access.history.totals.map((x) =>
              h(
                "p",
                { key: x.task },
                (findTask(x.task)?.[lv ? 3 : 2] ?? x.task) + " · " + x.runs,
              ),
            ),
          ),
      ),
    ),
  );
}

async function start() {
  const r = await fetch("/config.json", {
    cache: "no-store",
    redirect: "error",
  });
  if (!r.ok || location.protocol !== "https:") throw Error();
  config = await r.json();
  const { tenantId, clientId, apiId } = config;
  if (
    ![tenantId, clientId, apiId].every((v) =>
      /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v),
    )
  )
    throw Error();
  scopes = ["api://" + apiId + "/MI.Run"];
  auth = new PublicClientApplication({
    auth: {
      clientId,
      authority: "https://login.microsoftonline.com/" + tenantId,
      redirectUri: location.origin + "/redirect.html",
    },
    cache: { cacheLocation: "memoryStorage" },
  });
  await auth.initialize();
  createRoot(document.getElementById("root")).render(h(App));
}
start().catch(() => {
  document.getElementById("root").textContent =
    "Contact IT · Sazinieties ar IT";
});
