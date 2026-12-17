// Keep complete lines. Include up to three prior lines when they fit alongside
// the next line. Drop overlap if it would push a valid input over 12 chunks.
function partition(lines, overlap) {
  const chunks = [];
  for (let i = 0; i < lines.length;) {
    let start = i,
      size = 0;
    while (
      overlap &&
      start > 0 &&
      i - start < 3 &&
      size + lines[start - 1].length + 1 + lines[i].length <= 4000
    ) {
      size += lines[--start].length + 1;
    }
    while (i < lines.length && size + lines[i].length <= 4000)
      size += lines[i++].length + 1;
    chunks.push({ start, end: i, text: lines.slice(start, i).join("\n") });
  }
  return chunks;
}
export async function reviewEvidence(
  source,
  classify,
  disconnected,
  screen,
  prepared = source,
) {
  const lines = prepared.split("\n");
  const original = source.split("\n");
  if (lines.length !== original.length) throw Error("Line mapping changed");
  if (
    original.some((line) => line.length > 4000) ||
    lines.some((line) => line.length > 4000)
  )
    throw new RangeError();
  let chunks = partition(lines, true);
  if (chunks.length > 12) chunks = partition(lines, false);
  if (chunks.length > 12) throw new RangeError();
  // No section may reach the classifier until the entire submission clears.
  chunks = chunks.filter(({ text }) => text.trim());
  for (const { text } of chunks) {
    if (disconnected()) throw Error();
    if ((await screen(text)) !== true) return null;
  }
  const found = new Map(),
    ranges = [],
    models = new Set();
  let capped = false;
  for (const { start, end, text } of chunks) {
    if (disconnected()) throw Error();

    const result = await classify(text);
    if (!result) return null;
    if (result.model) models.add(result.model);
    if (result.items.length === 25) capped = true;
    ranges.push([start + 1, end]);
    for (const item of result.items) {
      const line = start + item.line;
      found.set(line + "|" + item.label, {
        ...item,
        line,
        evidence: original[line - 1],
      });
    }
  }
  return {
    items: [...found.values()],
    coverage: { ranges, lines: lines.length, capped, models: [...models] },
  };
}
export function redactContacts(s) {
  return s
    .replace(/[\w.+-]{1,128}@[\w.-]{1,255}\.[a-z]{2,}/gi, "[email]")
    .replace(/\+371[ -]?(?:\d[ -]?){7}\d/g, "[phone]");
}
