export function coverageSummary(t, coverage) {
  return coverage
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
}
export function createDescription(t, lv, spec) {
  const translate = (label) => {
    if (!lv || !spec?.[4]) return label;
    return spec[5].split("|")[spec[4].split("|").indexOf(label)] ?? label;
  };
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
  return (x) =>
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
}
