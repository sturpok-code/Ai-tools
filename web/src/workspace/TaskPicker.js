import React from "react";
import { Select } from "@fluentui/react-components";
import { catalog } from "../../../backend/catalog/catalog.mjs";
const h = React.createElement;
export function TaskPicker({
  t,
  access,
  busy,
  query,
  search,
  task,
  clear,
  choose,
}) {
  const choices = catalog.filter((x) => access.available.includes(x[0]));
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
  return h(
    React.Fragment,
    null,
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
  );
}
