import { infraFormats } from "../../../backend/catalog/infrastructure-catalog.mjs";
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
export function calendar(items, lv) {
  const t = (en, la) => (lv ? la : en);
  const day = (d) => d.replaceAll("-", "");
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const events = items.map((x) =>
    [
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@mi-tools",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + day(x.reminder),
      "SUMMARY:" + t("Review reminder ", "Pārbaudes atgādinājums ") + x.line,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:" +
        t("Verify the approved record", "Pārbaudiet apstiprināto ierakstu"),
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

// Keep literal status codes in the input language required by the calculators.
export const examplesLV = {
  "legal.compare": "Apmaksa 14 dienās.\n---\nApmaksa 30 dienās.",
  "legal.renewals": "Līgums A | 2027-05-01 | 30",
  "finance.vat":
    "Piegādātājs A | R-01 | 100,00 | 21\nPiegādātājs A | R-01 | 105,00 | 21",
  "finance.reconcile": "Piegāde | 1000 | 1150",
  "project.schedule":
    "Projektēšana | 2027-02-01 | 2027-02-08\nPārbaude | 2027-02-09 | 2027-02-20",
  "procurement.quotes":
    "Piegādātājs A | 12 | 50 | 8\nPiegādātājs B | 10 | 50 | 120",
  "procurement.contracts": "Piegādātājs A | 2027-06-30 | 60",
  "it.assets": "PC-001 | IT | Piešķirts\nPC-002 | IT | Pieejams",
  "management.kpi": "Darbība · Piegādes | 100 | 92",
  "infra.health": "Serveris-A | 73 | 81 | 92",
  "infra.updates": "PC-A | 2027-01-10 | 2027-01-12 | 2 | 1",
  "infra.intune":
    "PC-A | windows | 10.0.19045 | noncompliant | 2027-01-10 | 2027-01-12",
  "infra.backups": "Serveris-A | 2027-01-01 | 2027-01-03 | 1 | failed",
  "infra.certificates": "Pakalpojums-A | 2027-02-01 | 2027-01-12 | 30",
  "infra.network": "Vieta-A | 1000 | 992 | 99,5",
  "infra.ups": "UPS-A | 88 | 20 | 30 | OL",
  "infra.accounts": "Konts-A | enabled | 2026-09-10 | 2027-01-12 | 90",
  "infra.licences": "Produkts-A | 120 | 100 | 90 | 15",
  "infra.capacity": "Sējums-A | 640 | 1000 | 30",
  "maint.lifecycle": "Šķirotājs-A | 2027-03-01 | 2029-01-01 | 2027-01-12",
  "maint.schedule": "Iekārta-A | 2027-02-20 | 14",
  "maint.failures": "Šķirotājs-A | 620 | 14 | 7",
  "maint.parts": "Siksna-A | 4 | 10 | 3",
  "maint.energy": "Iekārta-A | 2500 | 0,18",
  "maint.sla": "Piegādātājs-A | 50 | 47 | 95",
  "maint.cost": "Iekārta-A | 300 | 1200 | 3500 | 200",
};
