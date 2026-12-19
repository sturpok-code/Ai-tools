Object.assign(process.env,{MI_MODE:"enterprise",MI_GRAPH_MODE:"application",MI_AI_ENABLED:"true",MI_HISTORY_DB:"",MI_HISTORY_KEY:"ab".repeat(32)});
delete process.env.MI_TASKS;
import assert from "node:assert/strict";
import {
  generateKeyPair,
  exportJWK,
  SignJWT,
  createLocalJWKSet,
  jwtVerify,
} from "jose";
const t = "11111111-1111-1111-1111-111111111111",
  a = "22222222-2222-2222-2222-222222222222",
  c = "33333333-3333-3333-3333-333333333333";
const user = "44444444-4444-4444-4444-444444444444",
  sku = "55555555-5555-5555-5555-555555555555";
Object.assign(process.env, {
  TENANT_ID: t,
  API_ID: a,
  CLIENT_ID: c,
  LEGAL_SKU: sku,
  FINANCE_SKU: sku,
  PROJECT_SKU: sku,
  INFRASTRUCTURE_SKU: sku,
  MAINTENANCE_SKU: a,
  SAFETY_RESOURCE: "test",
  OPENAI_RESOURCE: "test",
  DEPLOYMENT: "test",
});
const { buildHandler } = await import("../../backend/api/handler.mjs");
const keys = await generateKeyPair("RS256"),
  other = await generateKeyPair("RS256");
const jwk = await exportJWK(keys.publicKey);
jwk.kid = "test";
const issuer = "https://login.microsoftonline.com/" + t + "/v2.0";
let graphCalls = 0,
  license = sku,
  enabled = true;
const handle = buildHandler({
  ManagedIdentityCredential: class {
    getToken() {
      return { token: "mock" };
    }
  },
  createRemoteJWKSet: () => createLocalJWKSet({ keys: [jwk] }),
  jwtVerify,
  fetch: async (url) => {
    assert.match(url, /graph.microsoft.com\/v1.0\/users\//);
    graphCalls++;
    return Response.json({
      id: user,
      accountEnabled: enabled,
      userType: "Member",
      licenseAssignmentStates: [
        { skuId: license, state: "Active", error: "None" },
      ],
    });
  },
});
async function token(delta = {}, opts = {}) {
  return new SignJWT({
    oid: user,
    tid: t,
    azp: c,
    ver: "2.0",
    scp: "MI.Run",
    roles: ["MI.Infrastructure"],
    ...delta,
  })
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .setIssuer(opts.issuer ?? issuer)
    .setAudience(opts.aud ?? a)
    .setIssuedAt()
    .setNotBefore("0s")
    .setExpirationTime(opts.exp ?? "5m")
    .sign(opts.key ?? keys.privateKey);
}
async function run(
  bearer,
  task = "infra.health",
  source = "Test | 20 | 30 | 40",
  expected = 200,
) {
  const payload = Buffer.from(JSON.stringify({ task, source }));
  let status;
  await handle(
    {
      method: "POST",
      url: "/review",
      headers: {
        authorization: "Bearer " + bearer,
        "content-type": "application/json",
        "content-length": payload.length,
      },
      async *[Symbol.asyncIterator]() {
        yield payload;
      },
    },
    { writeHead: (s) => (status = s), end: () => {} },
  );
  assert.equal(status, expected);
}
await run(await token());
const before = graphCalls;
for (const options of [
  { key: other.privateKey },
  { aud: "other" },
  { issuer: "https://other.invalid" },
  { exp: "-1h" },
])
  await run(
    await token({}, options),
    "infra.health",
    "Test | 20 | 30 | 40",
    401,
  );
for (const delta of [
  { tid: "other" },
  { azp: "other" },
  { scp: "MI.RunAll" },
  { roles: ["MI.Maintenance"] },
  { idtyp: "app" },
])
  await run(await token(delta), "infra.health", "Test | 20 | 30 | 40", 403);
assert.equal(graphCalls, before);
await run(
  await token({ roles: ["MI.Maintenance"] }),
  "maint.parts",
  "Part | 1 | 2 | 0",
  403,
);
license = a;
await run(
  await token({ roles: ["MI.Maintenance"] }),
  "maint.parts",
  "Part | 1 | 2 | 0",
);
enabled = false;
await run(
  await token({ roles: ["MI.Maintenance"] }),
  "maint.parts",
  "Part | 1 | 2 | 0",
  403,
);
console.log(
  "Real RSA signatures, issuer/audience/expiry, delegated scope, cross-role, distinct SKU and disabled-account tests passed (local keys; simulated Graph)",
);
