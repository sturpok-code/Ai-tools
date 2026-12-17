# mi-tools
This is some tools you might be able to use in Microsoft ecosystem

# MI Tools | Microsoft Entra review API

Pilot for internal reviewers. Six extractive workflows. No autonomous actions, document retrieval, chat history or professional decisions. Paste only approved synthetic plain text during evaluation. No access to local Windows AD directly.

| Entra app role | Required active product SKU | Tasks |
|---|---|---|
| MI.Legal | LEGAL_SKU | legal.clauses, legal.privacy |
| MI.Finance | FINANCE_SKU | finance.invoice, finance.budget |
| MI.Project | PROJECT_SKU | project.status, project.risks |

Each task labels source lines. A variance flag identifies a statement in the source. It does not recompute numbers or establish correctness. A missing flag never proves absence. Have an authorized reviewer compare the entire original before using any finding.

## Employee interface

[Open the bilingual web client setup and instructions](web/README.md). The optional employee interface uses Microsoft Fluent UI and MSAL Browser. Configure the API below before testing sign-in.

## Test configuration

1. Use Node.js 24 in a clean directory. Run `npm test` for offline policy and simulated request checks. Run `npm install --ignore-scripts`, inspect and commit the generated lockfile after dependency review. Use `npm ci --ignore-scripts` for repeat installations. Run `npm audit` and resolve findings before any deployment.
2. In a sandbox Entra tenant register a single-tenant API with v2 access tokens, delegated scope MI.Run and the three user app roles above. Require assignment on the enterprise application. Assign roles to approved security groups. Register a separate approved interactive client using authorization code with PKCE. Require MFA and compliant devices via Conditional Access. Avoid application-only grants to this API.
3. Set TENANT_ID, API_ID and CLIENT_ID to the tenant, API application and allowed client application GUIDs. Set all three SKU variables to the lowercase product skuId values approved by IT from Graph subscribedSkus. These are tenant policy choices, not hardcoded Microsoft licensing requirements. Assign products directly or via group licensing. A product alone grants nothing. Service plan entitlements are not checked. Allow for directory propagation and token expiry after revocation. Test disabled users, missing roles, expired tokens and cross-domain denial in your tenant.
4. Use a dedicated Azure VM system-assigned managed identity. Review the broad directory read exposure before granting Microsoft Graph User.Read.All application permission. Verify the selected fields return for a test member. Assign Cognitive Services User on the Content Safety resource and Cognitive Services OpenAI User on the Azure OpenAI resource. No client secrets. Set SAFETY_RESOURCE and OPENAI_RESOURCE to resource names and DEPLOYMENT to an Azure OpenAI deployment supporting v1 Chat Completions, JSON mode and max_completion_tokens. Use approved regions and private endpoints. Limit egress to required Microsoft services.
5. Run `npm start` behind a same-host HTTPS reverse proxy on a dedicated host. Enforce rate limits per verified user, body size, timeouts and logging redaction there. Never expose port 8080. Send POST /review with a delegated API bearer access token, Content-Type application/json and Content-Length. Example body:

```json
{"task":"project.risks","source":"Delivery depends on the supplier.\nRisk of a two-week delay."}
```

Only task and source are accepted. Use LF newlines and at most 4000 UTF-16 code units. Expect reviewRequired and items with label, 1-based line and verbatim evidence. Render as plain text using textContent. Never interpret as HTML, formulas, links, instructions or tool calls. 401/403 indicate token or entitlement failure, 400 invalid input, 422 blocked scan, 429 capacity limit, 503 upstream or validation failure.

## Security boundary

Content Safety checks the fixed prompt and untrusted document before inference. No classifier catches every injection. Only approved labels and valid line numbers can leave the model. Quoted lines remain untrusted. Do not feed them into another agent. No financial posting, legal approval or project edits. Raw documents go to two Azure services. Local pattern checks do not replace DLP. Configure Purview or equivalent controls at ingress, validate document access and retention policies, and prohibit sensitive material until reviewed. Restrict audit log access and retention because object IDs identify users. Disable gateway body/header logging.

Before release, verify identity isolation, real token signature checks, service failures, license removal, prompt injection blocking in supported languages, record-level permissions, reviewer sign-off and rollback. Stop the service and revoke identity grants to disable the pilot. No production certification or live tenant validation is included.

[Token claims](https://learn.microsoft.com/en-us/entra/identity-platform/access-token-claims-reference) · [License state](https://learn.microsoft.com/en-us/graph/api/resources/licenseassignmentstate) · [Prompt Shields](https://learn.microsoft.com/en-us/rest/api/contentsafety/text-operations/shield-prompt?view=rest-contentsafety-2024-09-01)
