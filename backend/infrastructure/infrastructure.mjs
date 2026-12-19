// All thresholds are screening settings or explicitly supplied by the reviewer.
// No machine, account, or live infrastructure changes are performed.
import { check as need, table } from "../calculations/rows.mjs";
import { operations } from "./infra-operations.mjs";
import { compliance } from "./infra-compliance.mjs";
import { maintenance } from "./infra-maintenance.mjs";
const checks = { ...operations, ...compliance, ...maintenance };
export function calculateInfrastructure(task, source) {
  const rule = checks[task];
  need(rule);
  const [width, numeric, evaluate] = rule;
  return table(source, width, numeric, (fields, row, line) => ({
    line,
    label: fields[0],
    evidence: row,
    ...evaluate(fields),
  }));
}
