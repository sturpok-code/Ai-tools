import React from "react";
const h = React.createElement;
export function ResultSummary({ items, task, t }) {
  return h(
    React.Fragment,
    null,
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
  );
}
