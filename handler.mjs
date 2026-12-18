import { privacyAllowed } from "./privacy-policy.mjs";
import { openLimits } from "./limits.mjs";
import { checkConfig } from "./preflight.mjs";
import { evidencePrompt } from "./prompts.mjs";
import { deployment } from "./deployment.mjs";
import { reviewEvidence, redactContacts } from "./review.mjs";
import { OnBehalfOfCredential } from "@azure/identity";
import { calculate } from "./calculations.mjs";
import { openHistory } from "./history.mjs";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import {
  tasks,
  policy,
  clean,
  validSourceFormat,
  cleared,
  extract,
  guid,
  tenant,
  client,
} from "./policy.mjs";

export function buildHandler({
  ManagedIdentityCredential,
  DelegatedCredential = OnBehalfOfCredential,
  createRemoteJWKSet,
  jwtVerify,
  fetch,
}) {
  const env = process.env;
  const audience = env.API_ID;
  const { mode, graph, skus, enabled } = deployment(env);
  if (env.MI_REDACT_CONTACTS === "false") throw Error("Privacy minimisation cannot be disabled");
  const redact = true;
  const history = openHistory(env.MI_HISTORY_DB, tenant);
  const authority = "https://login.microsoftonline.com/" + tenant;
  const issuer = authority + "/v2.0";
  const keys = createRemoteJWKSet(new URL(authority + "/discovery/v2.0/keys"));
  const identity = new ManagedIdentityCredential();
  const aiScope = "https://cognitiveservices.azure.com/.default";

  async function azure(url, scope, body, credential = identity) {
    const { token } = await credential.getToken(scope);
    const r = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(25000),
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) throw Error();
    return r.json();
  }

  async function screen(prompt, source, phase) {
    phase("shields");
    const scan = await azure(
      "https://" +
        env.SAFETY_RESOURCE +
        ".cognitiveservices.azure.com/contentsafety/text:shieldPrompt?api-version=2024-09-01",
      aiScope,
      { userPrompt: prompt, documents: [source] },
    );
    return cleared(scan);
  }

  async function analyzeChunk(task, prompt, source) {
    const [, ...labels] = tasks.get(task);
    const lines = source.split("\n");
    const result = await azure(
      "https://" +
        env.OPENAI_RESOURCE +
        ".openai.azure.com/openai/v1/chat/completions",
      aiScope,
      {
        model: env.DEPLOYMENT,
        store: false,
        max_completion_tokens: 1300,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompt },
          {
            role: "user",
            content: JSON.stringify(
              lines.map((text, i) => ({ line: i + 1, text })),
            ),
          },
        ],
      },
    );
    const choice = result.choices[0];
    if (choice.finish_reason !== "stop" || choice.message.refusal)
      throw Error();
    const parsed = JSON.parse(choice.message.content);
    if (
      !parsed ||
      Object.keys(parsed).length !== 1 ||
      !Array.isArray(parsed.items)
    )
      throw Error();
    return {
      items: extract(JSON.stringify(parsed.items), labels, lines),
      model: typeof result.model === "string" ? result.model : undefined,
    };
  }

  async function analyze(task, source, res, phase) {
    if (tasks.get(task).length === 1) return { items: calculate(task, source) };
    if (env.MI_AI_ENABLED !== "true") throw Error();
    const prompt = evidencePrompt(task);
    const prepared = redact ? redactContacts(source) : source;
    return reviewEvidence(
      source,
      (text) => {
        phase("model");
        return analyzeChunk(task, prompt, text);
      },
      () => res.destroyed,
      (text) => screen(prompt, text, phase),
      prepared,
    );
  }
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
      if (req.method !== "POST" || !["/review", "/access"].includes(req.url))
        return end(404);
      if (req.headers["content-type"]?.split(";")[0] !== "application/json")
        return end(415);
      const size = Number(req.headers["content-length"]);
      if (!Number.isInteger(size) || size < 1 || size > 160000) return end(413);
      stage = "auth";
      const auth = req.headers.authorization;
      if (!auth?.startsWith("Bearer ")) return end(401);
      verification = jwtVerify(auth.slice(7), keys, {
        issuer,
        audience,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "iat", "nbf", "oid", "tid", "azp"],
      });
      verifying.add(verification);
      const { payload: c } = await verification;
      verifying.delete(verification);
      if (
        typeof c.oid !== "string" ||
        !guid.test(c.oid) ||
        c.tid !== tenant ||
        c.azp !== client ||
        c.ver !== "2.0" ||
        c.idtyp === "app" ||
        typeof c.scp !== "string" ||
        !c.scp.split(" ").includes("MI.Run")
      )
        return end(403);
      oid = c.oid;
      if (audit)
        userHash = createHmac("sha256", key)
          .update(oid.toLowerCase())
          .digest("hex");
      stage = "limits";
      slot = limits.acquire(oid);
      if (slot.retry) return end(429, undefined, slot.retry);
      stage = "input";
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const data = JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
      );
      const discovery = req.url === "/access";
      if (discovery) {
        if (
          !data ||
          Array.isArray(data) ||
          typeof data !== "object" ||
          Object.keys(data).length
        )
          return end(400);
      } else {
        if (!tasks.has(data?.task)) return end(400);
        task = data.task;
        if (
          Object.keys(data).length !== 2 ||
          !validSourceFormat(data.source, 40000)
        )
          return end(400);
        if (!clean(data.source, 40000) || !privacyAllowed(data.source)) return end(422);
        const [domain] = tasks.get(task);
        if (
          !enabled.has(task) ||
          !skus[domain] ||
          !Array.isArray(c.roles) ||
          !c.roles.includes("MI." + domain)
        )
          return end(403);
      }
      stage = "entitlement";
      const delegated = graph === "delegated";
      const credential = delegated
        ? new DelegatedCredential({
            tenantId: tenant,
            clientId: audience,
            certificatePath: env.MI_OBO_CERTIFICATE,
            userAssertionToken: auth.slice(7),
          })
        : identity;
      const user = await azure(
        "https://graph.microsoft.com/v1.0/" +
          (delegated ? "me" : "users/" + oid) +
          "?$select=id,accountEnabled,userType,licenseAssignmentStates",
        "https://graph.microsoft.com/" + (delegated ? "User.Read" : ".default"),
        undefined,
        credential,
      );
      const allowed = (t) =>
        enabled.has(t) && policy(c, t, user, skus[tasks.get(t)[0]]);
      if (discovery) {
        const available = [...tasks.keys()].filter(allowed);
        if (!available.length) return end(403);
        const admin =
          c.roles.includes("MI.Admin") && available.includes("management.kpi");
        return end(200, {
          available,
          mode,
          redact,
          history: history?.read(oid, admin),
        });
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
