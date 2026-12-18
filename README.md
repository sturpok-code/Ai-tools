# MI Tools v0.2 | Microsoft Entra review workspace

Pilot for internal reviewers. 39 workflows across eight departments. Test with fictional data only. AI suggests evidence for human review. Structured tools use ordinary code for arithmetic, dates and comparisons. No autonomous approvals, postings or changes to Microsoft records. No access to local Windows AD directly.

**[Try the offline demo](demo.html)** by downloading the HTML and opening it locally. It uses fictional examples, two interactive calculators and three clearly labelled simulations. No cloud account is required.

**[Read the v0.2 rollout guide](docs/v0.2.md)** before upgrading. The API now defaults to pilot mode, delegated Graph access, AI off and history off. The default pilot list includes two calculators and three optional AI reviews. Enterprise mode makes all 39 workflows configurable. Only tasks with configured SKUs and the required user entitlements are available. Server-side role and SKU checks remain required in both modes.

Run `npm run preflight` after loading the API settings. It checks local configuration and lists eligible workflows without signing in or contacting Microsoft. The [rollout guide](docs/v0.2.md) describes the remaining sandbox checks.

See the [developer guide](CONTRIBUTING.md) for a code map and focused tests. On Node 24, run `npm run setup` from a clean checkout, then `npm run verify` at the root for both test suites and the web build. Keep the two dependency audits and deployment preflight separate.

Filter authorised tasks in English or Latvian. For AI matches, check disagreements between overlapping sections first. For budget, KPI, VAT and quote reviews, download numeric results by input row for Excel. See the [pilot measurement guide](docs/v0.2.md#evaluation) for paired timing and 52 fictional evaluation cases.

## Architecture

![MI Tools review flow from Entra sign-in through structured calculations or Azure AI classification to human review, with proposed extensions shown separately](docs/architecture.svg)

## Workflow access

| Entra app role | Required active product SKU | Tasks |
|---|---|---|
| MI.Legal | LEGAL_SKU | legal.clauses, legal.privacy, legal.compare, legal.renewals |
| MI.Finance | FINANCE_SKU | finance.invoice, finance.budget, finance.vat, finance.reconcile |
| MI.Project | PROJECT_SKU | project.status, project.risks, project.schedule |
| MI.Procurement | PROCUREMENT_SKU | procurement.quotes, procurement.tender, procurement.contracts |
| MI.IT | IT_SKU | it.tickets, it.knowledge, it.assets |
| MI.Management | MANAGEMENT_SKU | management.kpi, management.summary |
| MI.Infrastructure | INFRASTRUCTURE_SKU | 13 infrastructure reporting workflows |
| MI.Maintenance | MAINTENANCE_SKU | 7 physical maintenance reporting workflows |

AI reviews label original lines. A variance flag identifies a statement in the source. It does not recompute numbers or establish correctness. A missing flag never proves absence. Have an authorized reviewer compare the entire original before using any finding.

## How to use the tools

- Choose a task after sign-in. The server returns the available tasks through POST /access with an empty JSON object. POST /review rechecks the role, enabled membership and product on every request. Active assignments accept either null or the literal "None" in the error field. Missing or unknown error values fail closed.
- AI reviews cover legal and privacy terms, invoice and budget evidence, project progress and risks, tender criteria, IT tickets, knowledge articles and executive briefings. They extract relevant passages. Reviewers must interpret them and check omissions.
- Use the in-app examples for structured tools. Separate columns with a pipe, tab or semicolon and use one record per line. Tables with numeric fields can start with one text header followed by data. Every header cell must contain letters and numeric columns must contain no digits in that header. Do not include headers for text-only or date-only formats. Invalid cells report one-based row and column positions including headers and blank lines. Supply at most 500 records. Enter amounts with a dot or comma and up to two decimals without digit grouping. All monetary examples assume EUR. VAT is rounded half up per row from user-entered rates. Only nonnegative invoices are supported. Duplicate warnings mark later occurrences of a supplier and invoice ID pair or an asset ID in that submission. No historical invoice matching.
- Budget and KPI deltas are actual less target. A positive delta can be undesirable. Supplier comparisons sort unit price times quantity plus delivery, without tax or quality scoring. Gantt bars include the end date. Dates use YYYY-MM-DD in 2000–2099. Reminder dates subtract calendar days. Import the ICS file into a test calendar to create events. The app does not schedule background jobs. Events use row numbers to avoid exposing names.
- Compare two versions by placing a line containing only --- between them. The line diff omits unchanged text and ignores trailing whitespace at the end of each version. Large edits may exceed the comparison limit. Save results as plain text and handle downloads as sensitive material.

## Infrastructure and maintenance

The new roles are optional and fail closed until an admin configures the app role and matching active SKU. A product assignment alone never grants access. Both roles may be assigned the same eligible product SKU if approved; role separation remains enforced.

- Infrastructure: health utilization, WSUS update counts, Intune compliance and Windows build screening, backup age, certificate expiry, network availability, UPS status, account inactivity, licence allocation/activity, documentation evidence, incident evidence, change evidence and capacity projections.
- Maintenance: lifecycle/warranty, approved maintenance schedule and calendar, downtime/failure metrics, spares, energy cost, supplier SLA and like-for-like repair/replacement scenario cost.
- Structured reports identify values to review. Thresholds for CPU/memory/disk are 90%, device reporting age is over seven days, storage capacity is 90% or three months to full, and warranty/replacement warnings are 30/90 days. These screening defaults are examples, not site-specific or manufacturer limits. Intune Windows version flags do not establish Windows edition, support or patch status. Unknown sign-in or backup dates require review. Licence inactivity is based on the provided observation window, not proof of waste. No account or licence is automatically removed. For UPS, OL indicates the reported online state; other states require review. Backup age does not establish restorability. Use the existing approved restore-testing process.
- Maintenance dates are taken from the approved plan, not calculated from manufacturer instructions. Availability = (planned operating hours minus unplanned downtime) / planned operating hours. Operating hours per recorded failure is a sample-period mean, not a reliability certification. Energy cost excludes tariff complexity unless reflected in the entered rate. Repair/replacement comparison assumes the same evaluation period and excludes unentered costs, residual value, financing and tax. Never make equipment safety decisions based on the tool.

[Read-only integration adapters and examples](integrations/README.md) support seven snapshot formats, plus an optional Microsoft Graph PowerShell export. Integration data must be approved and manually imported. The UI previews it before review. No monitoring endpoints are contacted by the review API and no third-party tool source is vendored.

## Employee interface

[Open the bilingual web client setup and instructions](web/README.md). The optional employee interface uses Microsoft Fluent UI and MSAL Browser. Configure the API below before testing sign-in.

## Test configuration

1. Use Node.js 24 in a clean checkout. Run `npm ci --ignore-scripts` and `npm test` for offline policy and simulated request checks. Run `npm audit` and resolve findings before any deployment.
2. In a sandbox Entra tenant register a single-tenant API with v2 access tokens, delegated scope MI.Run and the required user app roles above. Require assignment on the enterprise application. Assign roles to approved security groups. Register a separate approved interactive client using authorization code with PKCE. Require MFA and compliant devices via Conditional Access. Avoid application-only grants to this API.
3. Set TENANT_ID, API_ID and CLIENT_ID to the tenant, API application and allowed client application GUIDs. Set the SKU variables for the selected departments to the lowercase product skuId values approved by IT from Graph subscribedSkus. These are tenant policy choices, not hardcoded Microsoft licensing requirements. Assign products directly or via group licensing. A product alone grants nothing. Service plan entitlements are not checked. Omitted optional SKUs disable their workflows. Allow for directory propagation and token expiry after revocation. Test disabled users, missing roles, expired tokens and cross-domain denial in your tenant.
4. For delegated Graph access configure MI_OBO_CERTIFICATE and delegated User.Read as described in the rollout guide. Application mode requires explicit selection and a managed identity with User.Read.All. A calculator-only pilot with delegated Graph needs no Azure AI resources.
5. Only when enabling AI, set MI_AI_ENABLED=true and allow the relevant tasks. Grant the managed identity Cognitive Services User on Content Safety and Cognitive Services OpenAI User on Azure OpenAI. Set SAFETY_RESOURCE, OPENAI_RESOURCE and DEPLOYMENT. Use a deployment supporting v1 Chat Completions, JSON mode and max_completion_tokens. Use approved regions and private endpoints. Limit egress to required Microsoft services.
6. Run `npm start` behind a same-host HTTPS reverse proxy on a dedicated host. Enforce rate limits per verified user, body size, timeouts and logging redaction there. Never expose port 8080. Send POST /review with a delegated API bearer access token, Content-Type application/json and Content-Length. The following fictional request works with the guide’s maintenance-only settings and a correctly entitled user.

```json
{"task":"maint.cost","source":"Asset-A | 300 | 1200 | 3500 | 200"}
```

Only task and source are accepted. Use LF newlines and at most 40,000 UTF-16 code units. AI reviews process up to 12 sections of 4,000 units on line boundaries, with up to 25 matches per section. The API screens all sections before starting inference. A failed or inconclusive scan stops the review. A single longer line is rejected. Cross-chunk context can be lost. Budget for repeated Azure calls. Set a 160,000-byte gateway body limit and align upstream timeouts with the client (660 seconds). Expect reviewRequired and items with label, 1-based line and verbatim evidence. Render as plain text using textContent. Never interpret as HTML, formulas, links, instructions or tool calls. 401/403 indicate token or entitlement failure, 400 invalid format, 422 content blocked by local policy or Prompt Shields, 429 capacity limit, 503 upstream or validation failure.

## Optional history and usage dashboard

History is disabled by default and restricted to enterprise mode. Successful reviews store tenant, a keyed pseudonym, timestamp, task and result count. Users can inspect their last 20 retained reviews. MI.Admin plus an entitled MI.Management role is required for aggregate usage. See [retention and migration](docs/v0.2.md#migration-and-privacy) before upgrading.

## Pilot validation

`npm test` exercises all catalog workflows, license/role rejection, invalid input, history, chunking, structured calculations and snapshot conversion with fictional data. A local-key RSA test verifies signature, issuer, audience and expiry enforcement using the real verification library with simulated Graph. Mock Graph and Azure tests do not establish live service behavior. The optional PowerShell collector requires validation against a sandbox tenant before operational use.

## Security boundary

The local filter screens English and Latvian instruction overrides. Azure Prompt Shields still scans accepted AI requests. The editor accepts “The system prompts for a password” in ordinary prose. A password field can contain a multiword passphrase, so `Password: changed yesterday` remains blocked. Write `The password was changed yesterday` instead. The existing limited reset-status exceptions still apply.

Content Safety checks the task-specific prompt and the prepared document sections. Default masking covers common email addresses and Latvian +371 phone numbers only. The API and returned evidence retain original text. No classifier catches every injection. The API validates label names and line numbers. A valid pair can still point to irrelevant evidence. Quoted lines remain untrusted. Do not feed them into another agent. No financial posting, legal approval or project edits. AI review text goes to two Azure services. Structured tasks run on the API host without model calls. Online imports rely on delegated Graph access at selection time. Pasted content and local files have no server-verified provenance. The API cannot enforce the originating file ACL or sensitivity label. Keep these paths restricted to approved evaluation data. Local pattern checks do not replace DLP. They recognize explicit password assignments, common bearer credential shapes and instructions targeting prompts. Opaque credentials and natural language can be ambiguous. Never supply real secrets. The web editor removes U+00AD soft hyphens and normalizes newlines before sending the previewed text. Direct API clients must supply normalized text; other hidden controls are rejected. Configure Purview or equivalent controls at ingress, validate document access and retention policies, and prohibit sensitive material until reviewed. Routine API logs omit user object IDs. Restrict log access and retention across all services. Disable gateway body/header logging.

Before release, verify identity isolation, real token signature checks, service failures, license removal, prompt injection blocking in supported languages, record-level permissions, reviewer sign-off and rollback. Stop the service and revoke identity grants to disable the pilot. No production certification or live tenant validation is included.

[Token claims](https://learn.microsoft.com/en-us/entra/identity-platform/access-token-claims-reference) · [License state](https://learn.microsoft.com/en-us/graph/api/resources/licenseassignmentstate) · [Prompt Shields](https://learn.microsoft.com/en-us/rest/api/contentsafety/text-operations/shield-prompt?view=rest-contentsafety-2024-09-01)

## Traffic limits and audit

Both endpoints share eight concurrent work slots per API process. A verified user can occupy two at once by default (`MI_USER_CONCURRENCY`, 1–7) and start 60 requests per rolling minute (`MI_USER_RPM`, 1–600). The key comes from the verified Entra object ID. HTTP 429 includes `Retry-After` in seconds. By default each process has separate in-memory counters that reset on restart. [Optional shared user limits](docs/operations.md#sharing-limits-on-one-host) cover multiple processes on a single host. Keep gateway limits for unauthenticated traffic and multiple hosts.

Operational logging defaults on. Each API request produces a JSON event with timestamp, random request ID, stage, HTTP status and duration. No user or task ID appears in this mode. Set `MI_REQUEST_LOG=false` to disable these events. Health probes do not produce request events.

`MI_AUDIT` defaults to off. Audit mode replaces the operational event even if operational logging is disabled. Set `MI_AUDIT=true` to emit one JSON line per API request to stdout. Fields are UTC `timestamp`, allowlisted `task` ID, HTTP `status` and `userHash` (HMAC-SHA-256 of the verified object ID with a random per-process key). Hashes change on restart. Unverified identities and unavailable task IDs produce null values. Treat pseudonymous logs as sensitive. The audit excludes documents, tokens and raw identifiers.

[API container deployment](docs/deploy.md) · [Troubleshooting, migration and sandbox evaluation](docs/operations.md) · [Privacy review](docs/privacy-review.md)


## Privacy layer

See [privacy architecture and GDPR acceptance checklist](docs/privacy-layer.md). Real personal data requires deployment-specific controller approval.

## Developer handbook

Start with [getting started](docs/developer-guide/getting-started.md), [architecture](docs/architecture/README.md), [testing](docs/testing/README.md) and [troubleshooting](docs/operations/troubleshooting.md).
