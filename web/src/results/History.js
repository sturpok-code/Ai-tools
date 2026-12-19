import React from "react";
import { findTask } from "../../../backend/catalog/catalog.mjs";
const h = React.createElement;

export function History({ lv, t, button, history, onRefresh }) {
  if (!history) return null;
  return h(
    "details",
    null,
    h("summary", null, t("Review activity", "Pārbaužu vēsture")),
    button(t("Refresh", "Atjaunināt"), onRefresh),
    ...history.recent.map((x, i) =>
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
    history.totals.length > 0 &&
      h(
        "h3",
        null,
        t(
          "Admin · runs by task (" + history.days + " days)",
          "Administrators · pārbaudes " + history.days + " dienās",
        ),
      ),
    ...history.totals.map((x) =>
      h(
        "p",
        { key: x.task },
        (findTask(x.task)?.[lv ? 3 : 2] ?? x.task) + " · " + x.runs,
      ),
    ),
  );
}
