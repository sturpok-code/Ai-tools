import React from "react";
const h = React.createElement;
export function Finding({
  item: x,
  index: i,
  description,
  t,
  coverage,
  feedback,
  setFeedback,
  span,
}) {
  return h(
    "section",
    {
      style: {
        padding: 12,
        borderLeft:
          "4px solid " +
          (x.duplicate || x.screening === "review" ? "#ac4500" : "#00736b"),
        background: "#f4f8fa",
        overflowWrap: "anywhere",
      },
    },
    h("strong", null, description),
    coverage &&
      h(
        "label",
        { style: { display: "block", marginTop: 8 } },
        t("Finding assessment ", "Atbilstības vērtējums "),
        h(
          "select",
          {
            value: feedback[i] || "unreviewed",
            onChange: (e) => setFeedback({ ...feedback, [i]: e.target.value }),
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
              (100 * (Date.parse(x.start) - span[0])) / (span[1] - span[0]) +
              "%",
            width:
              (100 * (Date.parse(x.end) + 86400000 - Date.parse(x.start))) /
                (span[1] - span[0]) +
              "%",
          },
        }),
      ),
    h("p", { style: { whiteSpace: "pre-wrap" } }, x.evidence),
  );
}
