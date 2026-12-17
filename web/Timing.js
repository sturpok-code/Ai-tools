import React, { useState } from "react";
import { summarize } from "./pilot.js";
import { save } from "./reports.js";
const h = React.createElement;
export function Timing({ task, t }) {
  const [pairs, set] = useState([]);
  const summary = summarize(pairs);
  function add(e) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form);
    const manual = Number(fields.get("manual")),
      assisted = Number(fields.get("assisted"));
    if (
      ![manual, assisted].every(
        (n) => Number.isInteger(n) && n > 0 && n <= 86400,
      )
    )
      return;
    set([
      ...pairs,
      { manual, assisted, correct: fields.get("quality") === "yes" },
    ]);
    form.reset();
  }
  return h(
    "details",
    null,
    h(
      "summary",
      null,
      t("Compare review times", "Salīdzināt pārbaudes ilgumu"),
    ),
    h(
      "p",
      null,
      t(
        "Time equivalent fictional cases, including preparation and verification. Entries clear on task change or reload.",
        "Izmēriet līdzvērtīgus izdomātus piemērus, ieskaitot sagatavošanu un pārbaudi. Mainot uzdevumu vai pārlādējot lapu, ieraksti pazūd.",
      ),
    ),
    h(
      "form",
      { onSubmit: add, style: { display: "grid", gap: 8 } },
      ...["manual", "assisted"].map((name) =>
        h(
          "label",
          { key: name },
          name === "manual"
            ? t("Manual (s) ", "Manuāli (s) ")
            : t("With MI Tools (s) ", "Ar MI Tools (s) "),
          h("input", {
            name,
            type: "number",
            required: true,
            min: 1,
            max: 86400,
          }),
        ),
      ),
      h(
        "label",
        null,
        t("Both results correct? ", "Abi rezultāti pareizi? "),
        h(
          "select",
          { name: "quality", required: true, defaultValue: "" },
          h("option", { value: "" }, "—"),
          h("option", { value: "yes" }, t("Yes", "Jā")),
          h("option", { value: "no" }, t("No", "Nē")),
        ),
      ),
      h("button", null, t("Record pair", "Pievienot pāri")),
    ),
    pairs.length > 0 &&
      h(
        "div",
        { "aria-live": "polite" },
        h(
          "p",
          null,
          t("Pairs", "Pāri") +
            " " +
            pairs.length +
            " · " +
            t("Net seconds saved", "Ietaupītās sekundes") +
            " " +
            summary.seconds +
            " · " +
            t("Slower", "Lēnāk") +
            " " +
            summary.slower +
            " · " +
            t("Quality issues", "Kvalitātes problēmas") +
            " " +
            summary.issues,
        ),
        summary.issues || summary.seconds <= 0
          ? h(
              "p",
              null,
              t(
                "Check errors and slow steps before expanding use.",
                "Pirms plašākas lietošanas pārbaudiet kļūdas un lēnos posmus.",
              ),
            )
          : null,
        h(
          "button",
          {
            onClick: () =>
              save(
                "timing.json",
                JSON.stringify({ task, pairs, summary }),
                "application/json",
              ),
          },
          t("Save timing JSON", "Saglabāt laiku JSON formātā"),
        ),
        h(
          "button",
          { onClick: () => set(pairs.slice(0, -1)) },
          t("Undo last pair", "Dzēst pēdējo pāri"),
        ),
      ),
  );
}
