// Run from a trusted workstation against the operator-approved HTTPS sandbox.
// Expected labels only enter the local scoring function, never the API request.
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import cases from "./evaluation.json" with { type: "json" };
import { evaluate } from "./evaluate.mjs";

export async function benchmark(origin, token, send = fetch, pause = sleep) {
  const url = new URL(origin);
  if (
    url.protocol !== "https:" ||
    url.origin !== origin ||
    !token ||
    /\s/.test(token)
  )
    throw Error("Invalid sandbox configuration");
  async function post(path, body) {
    for (let attempt = 0; ; attempt++) {
      const response = await send(origin + path, {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(660000),
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (response.status !== 429 || attempt >= 2) return response;
      const wait = Number(response.headers.get("Retry-After"));
      if (!Number.isInteger(wait) || wait < 1 || wait > 60) return response;
      await response.body?.cancel();
      await pause(wait * 1000);
    }
  }
  const access = await post("/access", {});
  if (!access.ok) throw Error("Access denied");
  const { available } = await access.json();
  if (
    !Array.isArray(available) ||
    cases.some((c) => !available.includes(c.task))
  )
    throw Error("Missing workflows");
  const actual = {},
    incomplete = [];
  for (const { id, task, source } of cases) {
    const r = await post("/review", { task, source });
    if (r.status === 422) {
      incomplete.push({ id, status: 422 });
      continue;
    }
    if (!r.ok) throw Error("Review failed");
    const result = await r.json();
    if (
      result.reviewRequired !== true ||
      !Array.isArray(result.items) ||
      result.coverage?.capped !== false ||
      !result.coverage.ranges?.length
    )
      throw Error("Incomplete review");
    actual[id] = result.items.map(({ line, label }) => [line, label]);
  }
  if (incomplete.length) return { incomplete };
  return evaluate(actual);
}

if (import.meta.main) {
  try {
    if (process.stdin.isTTY) throw Error();
    const result = await benchmark(
      process.env.MI_SANDBOX_ORIGIN,
      readFileSync(0, "utf8").trim(),
    );
    console.log(JSON.stringify(result, null, 2));
    if (result.incomplete) process.exitCode = 1;
  } catch {
    console.error(
      "Sandbox evaluation incomplete. Check the HTTPS origin, delegated access, quotas and service readiness.",
    );
    process.exitCode = 1;
  }
}
