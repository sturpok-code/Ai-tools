import { apiPort } from "./backend/operations/deployment.mjs";
import { ManagedIdentityCredential } from "@azure/identity";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { createServer } from "node:http";
import { buildHandler } from "./backend/api/handler.mjs";

export function apiServer(handle) {
  const server = createServer(
    { requestTimeout: 15000, headersTimeout: 10000 },
    (req, res) => {
      if (
        req.method !== "GET" ||
        !["/health/live", "/health/ready"].includes(req.url)
      )
        return handle(req, res);
      let status = 200;
      if (req.url === "/health/ready") {
        try {
          handle.checkReady();
        } catch {
          status = 503;
        }
      }
      res.writeHead(status, {
        "Cache-Control": "no-store",
        "Content-Type": "text/plain",
      });
      res.end(status === 200 ? "ok" : "unavailable");
    },
  );
  server.once("close", () => handle.close?.());
  return server;
}

// Bind only behind a same-host authenticated HTTPS gateway.
if (import.meta.main) {
  const handle = buildHandler({
    ManagedIdentityCredential,
    createRemoteJWKSet,
    jwtVerify,
    fetch,
  });
  apiServer(handle).listen(apiPort(process.env), "127.0.0.1");
}
