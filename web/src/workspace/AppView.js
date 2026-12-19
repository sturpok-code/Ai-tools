import React, { useState } from "react";
import {
  FluentProvider,
  webLightTheme,
  Button,
  Card,
  Title1,
} from "@fluentui/react-components";
const h = React.createElement;
import { findTask } from "../../../backend/catalog/catalog.mjs";
import { reviewMessage } from "../imports/input.js";
import { formats } from "../results/reports.js";
import { Results } from "../results/Results.js";
import { History } from "../results/History.js";
import { TaskPicker } from "./TaskPicker.js";
import { SourceEditor } from "../imports/SourceEditor.js";
import { useWorkspace } from "./useWorkspace.js";
export function App({ auth, scopes, config }) {
  const [lv, language] = useState(navigator.language.startsWith("lv"));
  const t = (en, la) => (lv ? la : en);
  const {
    account,
    access,
    remote,
    task,
    choose,
    rank,
    rankByPriority,
    query,
    search,
    source,
    edit,
    snapshotInfo,
    setSnapshotInfo,
    coverage,
    feedback,
    setFeedback,
    items,
    busy,
    status,
    cell,
    reset,
    clear,
    act,
  } = useWorkspace(auth, scopes, config);
  const spec = findTask(task);
  const msg = reviewMessage(status, lv, cell);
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
              h(TaskPicker, {
                t,
                access,
                busy,
                query,
                search,
                task,
                clear,
                choose,
              }),
              h(SourceEditor, {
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
              }),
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
        items &&
          h(Results, {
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
          }),
        account &&
          h(History, {
            lv,
            t,
            button,
            history: access.history,
            onRefresh: () => act("refresh"),
          }),
      ),
    ),
  );
}
