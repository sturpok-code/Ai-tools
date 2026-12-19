import { limitOptions } from "./limits.mjs";
import { tasks, guid } from "../policy/policy.mjs";
export const pilotTasks = [
  "maint.cost",
  "procurement.quotes",
  "it.tickets",
  "project.risks",
  "infra.incident",
];
export function apiPort(env) {
  const value = env.MI_PORT ?? "8080";
  if (
    !/^[1-9]\d{3,4}$/.test(value) ||
    Number(value) < 1024 ||
    Number(value) > 65535
  )
    throw Error("Invalid MI_PORT");
  return Number(value);
}
function validateEnvironment(env) {
  if (
    ![env.TENANT_ID, env.CLIENT_ID, env.API_ID].every((x) => guid.test(x)) ||
    env.CLIENT_ID.toLowerCase() === env.API_ID.toLowerCase()
  )
    throw Error("Check Entra IDs");
  limitOptions(env);
  for (const option of ["MI_REQUEST_LOG", "MI_AUDIT"])
    if (env[option] !== undefined && !["true", "false"].includes(env[option]))
      throw Error("Invalid logging setting");
  if ((env.MI_REDACT_CONTACTS ?? "true") !== "true")
    throw Error("Invalid redaction setting");
  const mode = env.MI_MODE ?? "pilot";
  if (!["pilot", "enterprise"].includes(mode))
    throw Error("Use pilot or enterprise. Demo is a separate offline page.");
  const graph = env.MI_GRAPH_MODE ?? "delegated";
  if (
    !["delegated", "application"].includes(graph) ||
    (graph === "delegated" && !env.MI_OBO_CERTIFICATE)
  )
    throw Error("Check Graph mode and certificate");
  if (mode === "pilot" && env.MI_HISTORY_DB)
    throw Error("History requires enterprise mode");
  return { mode, graph };
}
function selectTasks(env, mode) {
  const selected =
    env.MI_TASKS === undefined
      ? mode === "pilot"
        ? pilotTasks
        : [...tasks.keys()]
      : env.MI_TASKS.split(",").map((x) => x.trim());
  if (selected.some((id) => !tasks.has(id))) throw Error("Unknown workflow");
  if (!["true", "false"].includes(env.MI_AI_ENABLED ?? "false"))
    throw Error("Invalid MI_AI_ENABLED");
  return selected;
}
function entitlements(env, selected) {
  const skus = {},
    enabled = new Set();
  for (const id of selected) {
    const [role, ...labels] = tasks.get(id);
    if (labels.length && env.MI_AI_ENABLED !== "true") continue;
    const sku = env[role.toUpperCase() + "_SKU"];
    if (!sku) continue;
    if (!guid.test(sku)) throw Error("Invalid SKU");
    skus[role] = sku;
    enabled.add(id);
  }
  if (!enabled.size) throw Error("No entitled workflow configured");
  return { skus, enabled };
}
export function deployment(env) {
  apiPort(env);
  const { mode, graph } = validateEnvironment(env);
  const { skus, enabled } = entitlements(env, selectTasks(env, mode));
  if ([...enabled].some((id) => tasks.get(id).length > 1)) {
    for (const name of ["SAFETY_RESOURCE", "OPENAI_RESOURCE", "DEPLOYMENT"])
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(env[name] ?? "")) throw Error(name);
  }
  return { mode, graph, skus, enabled };
}
