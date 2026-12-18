# Architecture

server.mjs owns HTTP lifecycle; handler.mjs orchestrates requests; policy.mjs enforces identity and entitlement; review.mjs handles evidence; privacy-policy.mjs handles restricted indicators; history.mjs owns persistence. Keep dependencies directed toward pure domain modules. See [existing architecture](../architecture.svg).
