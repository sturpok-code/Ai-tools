// Keep complete lines. Include the preceding line only when it fits alongside
// the next line. Drop overlap if it would push a valid input over 12 chunks.
function partition(lines, overlap) {
  const chunks = [];
  for (let i = 0; i < lines.length;) {
    const start =
      overlap && i > 0 && lines[i - 1].length + 1 + lines[i].length <= 4000
        ? i - 1
        : i;
    let size = start < i ? lines[start].length + 1 : 0;
    while (i < lines.length && size + lines[i].length <= 4000)
      size += lines[i++].length + 1;
    chunks.push({ start, end: i, text: lines.slice(start, i).join("\n") });
  }
  return chunks;
}
export async function reviewEvidence(source, classify, disconnected) {
  const lines = source.split("\n");
  if (lines.some((line) => line.length > 4000)) throw new RangeError();
  let chunks = partition(lines, true);
  if (chunks.length > 12) chunks = partition(lines, false);
  if (chunks.length > 12) throw new RangeError();
  const found = new Map(),
    ranges = [],
    models = new Set();
  let capped = false;
  for (const { start, end, text } of chunks) {
    if (disconnected()) throw Error();
    if (!text.trim()) continue;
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
        evidence: lines[line - 1],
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
