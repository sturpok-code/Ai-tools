import { openLimits } from "../operations/limits.mjs";
import { checkConfig } from "../../preflight.mjs";
import { deployment } from "../operations/deployment.mjs";
import { createMicrosoft } from "../providers/microsoft.mjs";
import { openHistory } from "../operations/history.mjs";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { tenant } from "../policy/policy.mjs";
import { requestError, readInput } from "./validation.mjs";
import {
  createVerifier,
  validIdentity,
  hasRole,
  permissions,
  discover,
} from "./authorization.mjs";
import { createProcessor } from "./processing.mjs";
export function buildHandler({
  ManagedIdentityCredential,
  DelegatedCredential,
  createRemoteJWKSet,
  jwtVerify,
  fetch,
}) {
  const env = process.env;
  const audience = env.API_ID;
  const { mode, graph, skus, enabled } = deployment(env);
  if (env.MI_REDACT_CONTACTS === "false")
    throw Error("Privacy minimisation cannot be disabled");
  const history = openHistory(env.MI_HISTORY_DB, tenant);
  const verify = createVerifier(createRemoteJWKSet, jwtVerify, audience);
  const microsoft = createMicrosoft({
    env,
    graph,
    tenant,
    audience,
    ManagedIdentityCredential,
    DelegatedCredential,
    fetch,
  });

  const analyze = createProcessor(env, microsoft);
  const limits = openLimits(env);
  const log = env.MI_REQUEST_LOG !== "false";
  const audit = env.MI_AUDIT === "true";
  const key = randomBytes(32);
  let active = 0,
    waiting = 0;
  const verifying = new Set();
  async function handle(req, res) {
    const id = randomUUID();
    let stage = "request",
      task,
      oid,
      userHash,
      slot;
    const started = performance.now();
    function end(status, result, retry = 1) {
      if (audit)
        console.info(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            task: task ?? null,
            status,
            userHash: userHash ?? null,
          }),
        );
      else if (log)
        console.info(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            id,
            stage,
            status,
            durationMs: Math.round(performance.now() - started),
          }),
        );
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        Connection: "close",
        ...(status === 429 && { "Retry-After": String(retry) }),
      });
      res.end(
        JSON.stringify(
          status !== 200
            ? { id, status, ...result }
            : req.url === "/access"
              ? result
              : { id, reviewRequired: true, ...result },
        ),
      );
    }

    async function checkEntitlementAndReview(c, auth, data) {
      stage = "entitlement";
      const user = await microsoft.lookupUser(oid, auth.slice(7));
      const allowed = permissions(c, user, enabled, skus);
      if (req.url === "/access") {
        const access = discover(allowed, c, mode, history, oid);
        return access ? end(200, access) : end(403);
      }
      if (!allowed(task)) return end(403);
      stage = "analysis";
      let result;
      try {
        result = await analyze(task, data.source, res, (next) => {
          stage = next;
        });
      } catch (e) {
        if (e instanceof RangeError)
          return end(
            400,
            e.row && e.column ? { row: e.row, column: e.column } : undefined,
          );
        throw e;
      }
      if (!result) return end(422);
      if (history) {
        stage = "history";
        history.record(oid, task, result.items.length);
      }
      return end(200, result);
    }
    // Keep eight total slots. Allow a short burst to finish identity checks
    // before treating unverified requests as eight distinct admitted users.
    if (active >= 8 && verifying.size && waiting < 8) {
      waiting++;
      try {
        await Promise.allSettled(verifying);
      } finally {
        waiting--;
      }
    }
    if (active >= 8) return end(429);
    active++;
    let verification;
    try {
      const error = requestError(req);
      if (error) return end(error);
      stage = "auth";
      const auth = req.headers.authorization;
      if (!auth?.startsWith("Bearer ")) return end(401);
      verification = verify(auth);
      verifying.add(verification);
      const { payload: c } = await verification;
      verifying.delete(verification);
      if (!validIdentity(c)) return end(403);
      oid = c.oid;
      if (audit)
        userHash = createHmac("sha256", key)
          .update(oid.toLowerCase())
          .digest("hex");
      stage = "limits";
      slot = limits.acquire(oid);
      if (slot.retry) return end(429, undefined, slot.retry);
      stage = "input";
      const data = await readInput(req);
      task = data.task;
      if (data.status) return end(data.status);
      if (task && !hasRole(c, task, enabled, skus)) return end(403);
      return await checkEntitlementAndReview(c, auth, data);
    } catch {
      return end(stage === "auth" ? 401 : stage === "input" ? 400 : 503);
    } finally {
      verifying.delete(verification);
      slot?.release?.();
      active--;
    }
  }
  handle.checkReady = () => {
    checkConfig(env);
    limits.check();
    history?.check();
  };
  handle.close = () => {
    limits.close?.();
    history?.close();
  };
  return handle;
}
