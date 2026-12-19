# Backend module map

Start at [server.mjs](../../server.mjs). It exposes health checks and passes other requests to the handler. The root also retains the preflight, evaluation, offline privacy and test commands.

| Folder | Responsible for |
| --- | --- |
| [api](../../backend/api/) | HTTP handling, request validation, authorisation and review coordination |
| [operations](../../backend/operations/) | Deployment validation, capacity limits and history |
| [policy](../../backend/policy/) | Entitlements, privacy checks and allowed inputs |
| [providers](../../backend/providers/) | Microsoft calls and credentials |
| [review](../../backend/review/) | Prompt construction, redaction and evidence mapping |
| [calculations](../../backend/calculations/) | Row parsing, currency calculations, dates and comparisons |
| [infrastructure](../../backend/infrastructure/) | Maintenance, compliance and service health calculations |
| [catalog](../../backend/catalog/) | Shared browser and API task definitions |

Use [the contributor guide](../../CONTRIBUTING.md) to select a focused test. Add runtime modules to the explicit Docker allowlist. Keep test identities and input fixtures outside the container. Run the full CI container check after moving imports.
