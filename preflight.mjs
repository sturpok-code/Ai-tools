// Local configuration check only. Never print environment values or acquire tokens.
import { accessSync, constants } from "node:fs";
import { isAbsolute, dirname } from "node:path";
import { deployment } from "./backend/operations/deployment.mjs";
import { tasks } from "./backend/policy/policy.mjs";
import { evidencePrompt } from "./backend/review/prompts.mjs";
import { historyOptions } from "./backend/operations/history.mjs";

export function checkConfig(env) {
  const { mode, graph, enabled } = deployment(env);
  if (graph === "delegated") {
    try {
      accessSync(env.MI_OBO_CERTIFICATE, constants.R_OK);
    } catch {
      throw Error("Cannot read the configured certificate path");
    }
  }
  if (env.MI_LIMIT_DB) {
    try {
      accessSync(dirname(env.MI_LIMIT_DB), constants.W_OK);
    } catch {
      throw Error("Limit directory is not writable");
    }
  }
  if (env.MI_HISTORY_DB) {
    historyOptions(env);
    if (!isAbsolute(env.MI_HISTORY_DB))
      throw Error("Use an absolute history path");
    try {
      accessSync(dirname(env.MI_HISTORY_DB), constants.W_OK);
    } catch {
      throw Error("History directory is not writable");
    }
  }
  let ai = 0;
  for (const id of enabled) {
    if (tasks.get(id).length > 1) {
      evidencePrompt(id);
      ai++;
    }
  }
  return {
    mode,
    graph,
    history: Boolean(env.MI_HISTORY_DB),
    ai,
    structured: enabled.size - ai,
    enabled: [...enabled],
  };
}
if (import.meta.main) {
  try {
    console.log(checkConfig(process.env));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
