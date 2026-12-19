// One-based positions always refer to the unmodified input, including blank lines.
export function check(value, column) {
  if (!value) throw Object.assign(new RangeError("Check input"), { column });
}

export function table(source, width, numeric, calculate) {
  const rows = source
    .split("\n")
    .map((row, i) => ({ row, line: i + 1 }))
    .filter(({ row }) => row.trim());
  check(rows.length);
  const split = (row) => row.split(/[|\t;]/).map((value) => value.trim());
  const first = split(rows[0].row);
  // Never discard mixed data, empty cells, or malformed numeric literals.
  if (
    rows.length > 1 &&
    numeric.length &&
    first.length === width &&
    first.every((cell) => /\p{L}/u.test(cell)) &&
    numeric.every((col) => !/\p{N}/u.test(first[col - 1]))
  )
    rows.shift();
  if (rows.length > 500)
    throw Object.assign(new RangeError("Check input"), {
      row: rows[500].line,
      column: 1,
    });
  return rows.map(({ row, line }) => {
    const fields = split(row);
    try {
      check(fields.length === width, Math.min(fields.length, width) + 1);
      fields.forEach((value, i) => check(value, i + 1));
      return calculate(fields, row, line);
    } catch (error) {
      if (error instanceof RangeError) error.row = line;
      throw error;
    }
  });
}
