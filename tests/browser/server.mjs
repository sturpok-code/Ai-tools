// Start with a clean environment from browser_test.py. Only Microsoft services are simulated.
import assert from "node:assert/strict";
const id = "11111111-1111-1111-1111-111111111111";
Object.assign(process.env, {
  TENANT_ID: id,
  CLIENT_ID: id.replaceAll("1", "2"),
  API_ID: id.replaceAll("1", "3"),
  FINANCE_SKU: id,
  MI_TASKS: "finance.vat",
  MI_GRAPH_MODE: "application",
  MI_REQUEST_LOG: "false",
});
const { buildHandler } = await import("../../backend/api/handler.mjs");
const { apiServer } = await import("../../server.mjs");
const handler = buildHandler({
  ManagedIdentityCredential: class {
    getToken() {
      return { token: "fixture" };
    }
  },
  createRemoteJWKSet: () => ({}),
  jwtVerify: async (token) => {
    assert.equal(token, "fixture");
    return {
      payload: {
        oid: id,
        tid: id,
        azp: process.env.CLIENT_ID,
        ver: "2.0",
        scp: "MI.Run",
        roles: ["MI.Finance"],
      },
    };
  },
  fetch: async (url) => {
    assert.equal(new URL(url).hostname, "graph.microsoft.com");
    return Response.json({
      id,
      accountEnabled: true,
      userType: "Member",
      licenseAssignmentStates: [{ skuId: id, state: "Active", error: "None" }],
    });
  },
});
const server = apiServer(handler);
server.listen(0, "127.0.0.1", () => console.log(server.address().port));
