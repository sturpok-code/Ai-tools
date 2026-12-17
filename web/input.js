// Normalize the editor value, so the preview and request contain identical text.
// Do not remove any other hidden controls; server-side policy still rejects them.
export function normalizeReviewText(value) {
  return value.replace(/\u00ad/g, "").replace(/\r\n?/g, "\n");
}

export function reviewMessage(status, lv) {
  const messages = {
    2: [
      "Import failed. Check access, format and file size.",
      "Importēšana neizdevās. Pārbaudiet piekļuvi, formātu un izmēru.",
    ],
    400: [
      "Invalid input format. Check the example, required fields and line lengths.",
      "Nederīgs ievades formāts. Pārbaudiet piemēru, obligātos laukus un rindu garumu.",
    ],
    403: [
      "Ask IT to check your assigned role and license.",
      "Lūdziet IT pārbaudīt piešķirto lomu un licenci.",
    ],
    422: [
      "Content blocked by safety checks. Remove credentials or unsafe instructions, or ask IT to review the text.",
      "Drošības pārbaudes bloķēja saturu. Izņemiet piekļuves datus vai nedrošas instrukcijas, vai lūdziet IT pārbaudīt tekstu.",
    ],
    429: [
      "Too many requests. Wait a moment and try again.",
      "Pārāk daudz pieprasījumu. Uzgaidiet un mēģiniet vēlreiz.",
    ],
  };
  return (messages[status] ?? [
    "Request failed. Clear the session and sign in again or contact IT.",
    "Pieprasījums neizdevās. Notīriet sesiju un piesakieties vēlreiz vai sazinieties ar IT.",
  ])[lv ? 1 : 0];
}
