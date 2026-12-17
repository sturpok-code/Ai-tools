import { infraFormats } from "../infrastructure-catalog.mjs";
export const formats = {
  ...infraFormats,
  "legal.compare": [
    "Old version, then --- on its own line, then new version",
    "Vecā versija, atsevišķā rindā --- un jaunā versija",
  ],
  "legal.renewals": [
    "Contract | renewal date | notice days",
    "Līgums | pagarināšanas datums | dienas iepriekš",
  ],
  "finance.vat": [
    "Supplier | invoice ID | net EUR | VAT %",
    "Piegādātājs | rēķina Nr. | summa bez PVN EUR | PVN %",
  ],
  "finance.reconcile": [
    "Category | budget EUR | actual EUR",
    "Kategorija | budžets EUR | faktiskie izdevumi EUR",
  ],
  "project.schedule": ["Task | start | end", "Uzdevums | sākums | beigas"],
  "procurement.quotes": [
    "Supplier | unit EUR | quantity | shipping EUR",
    "Piegādātājs | vienības cena EUR | skaits | piegāde EUR",
  ],
  "it.assets": [
    "Asset ID | department | status",
    "Aktīva ID | nodaļa | statuss",
  ],
  "management.kpi": [
    "Department and KPI | target | actual",
    "Nodaļa un KPI | mērķis | faktiskā vērtība",
  ],
};
formats["procurement.contracts"] = formats["legal.renewals"];
export function save(name, value, type = "text/plain") {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([value], { type: type + ";charset=utf-8" }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function calendar(items) {
  const day = (d) => d.replaceAll("-", "");
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const events = items.map((x) =>
    [
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@mi-tools",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + day(x.reminder),
      "SUMMARY:Review reminder / Atgadinajums " + x.line,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Verify the approved record",
      "TRIGGER:PT0S",
      "END:VALARM",
      "END:VEVENT",
    ].join("\r\n"),
  );
  save(
    "mi-reminders.ics",
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//MI Tools//Reminders//EN",
      ...events,
      "END:VCALENDAR",
      "",
    ].join("\r\n"),
    "text/calendar",
  );
}
