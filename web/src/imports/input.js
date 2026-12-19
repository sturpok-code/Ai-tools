// Normalize the editor value, so the preview and request contain identical text.
// Do not remove any other hidden controls; server-side policy still rejects them.
export function normalizeReviewText(value) {
  return value.replace(/\u00ad/g, "").replace(/\r\n?/g, "\n");
}

export const messages = {
  scanned: [
    "A PDF page has no extractable text. Scanned documents are not supported. Use a text PDF.",
    "PDF lapā nav nolasāma teksta. Skenēti dokumenti netiek atbalstīti. Izmantojiet PDF ar tekstu.",
  ],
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
  fallback: [
    "Request failed. Clear the session and sign in again or contact IT.",
    "Pieprasījums neizdevās. Notīriet sesiju un piesakieties vēlreiz vai sazinieties ar IT.",
  ],
};
export function reviewMessage(status, lv, cell) {
  const message = (messages[status] ?? messages.fallback)[Number(lv)];
  if (
    status !== 400 ||
    ![cell?.row, cell?.column].every((n) => Number.isSafeInteger(n) && n > 0)
  )
    return message;
  return (
    (lv
      ? `${cell.row}. rinda, ${cell.column}. kolonna. `
      : `Row ${cell.row}, column ${cell.column}. `) + message
  );
}
