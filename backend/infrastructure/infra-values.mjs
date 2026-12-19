import { check as need } from "../calculations/rows.mjs";
export function num(v, col) {
  need(/^\d{1,10}([.,]\d{1,4})?$/.test(v), col);
  return Number(v.replace(",", "."));
}
export function integer(v, col) {
  const n = num(v, col);
  need(Number.isInteger(n), col);
  return n;
}
export function percent(v, col) {
  const n = num(v, col);
  need(n <= 100, col);
  return n;
}
export function date(v, col) {
  need(
    /^20\d\d-\d\d-\d\d$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v,
    col,
  );
  return Date.parse(v);
}
export const day = 86400000;
export function age(older, asOf, col) {
  const n = (date(asOf, col) - date(older, col - 1)) / day;
  need(n >= 0, col);
  return n;
}
export function remaining(d, asOf, col, asOfCol) {
  return (date(d, col) - date(asOf, asOfCol)) / day;
}
// Inputs are non-negative integers in matching units. Round only the displayed value.
export function twoDecimals(numerator, denominator) {
  return Number((numerator * 100n + denominator / 2n) / denominator) / 100;
}

export function serviceLevel(total, good, target) {
  const n = integer(total, 2),
    g = integer(good, 3);
  need(n > 0, 2);
  need(g <= n, 3);
  const targetUnits = fixed(target, 4, 4);
  // 100 percent in ten-thousandths of a percentage point.
  const fullScale = 1000000n;
  need(targetUnits <= fullScale, 4);
  return {
    percentage: twoDecimals(BigInt(g) * 100n, BigInt(n)),
    missed: n - g,
    screening: status(BigInt(g) * fullScale < targetUnits * BigInt(n)),
  };
}
export function status(flag) {
  return flag ? "review" : "ok";
}
export function days(v, col) {
  const x = integer(v, col);
  need(x <= 3650, col);
  return x;
}
export function fixed(v, col, precision = 2) {
  need(new RegExp("^\\d{1,10}([.,]\\d{1," + precision + "})?$").test(v), col);
  const [whole, fraction = ""] = v.replace(",", ".").split(".");
  return BigInt(whole + fraction.padEnd(precision, "0"));
}
export function money(c) {
  return (c / 100n).toString() + "." + String(c % 100n).padStart(2, "0");
}
