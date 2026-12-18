# Engineering privacy review

Scope covers the pilot code and its deployment interfaces. This review does not certify a tenant, determine legal compliance or authorise use of employee data. Continue with fictional records only.

| Boundary | Data and retention | Owner action before real use |
| --- | --- | --- |
| Browser and delegated imports | File names, subjects, selected text, original evidence and sign-in state can appear in the session. Exported files and calendar entries survive a session reset. | IT must verify delegated scopes, approved source permissions, workstation controls, exports and downloads. |
| Gateway and API | Requests contain tokens and the original source. Graph entitlement calls use the identity and return account and licence fields. Default request events contain request ID, stage, status, elapsed time and timestamp. | Operations must disable header, body and query capture in proxies, tracing, crash reports and service logs. Test with unique fictional markers. |
| Optional audit | Task, time, HTTP status and a per-process HMAC of the verified object ID. Unavailable fields are null. Logs can still be correlated. | Restrict readers, set a deletion period in the log service and verify removal from backups. Leave audit off without approval. |
| Optional shared limits | Dedicated SQLite stores a keyed pseudonym, random reservation ID, time and active flag. Released rows older than a minute are purged every minute while running. Stopped processes cannot purge. Crash reservations require offline recovery. | Restrict directory and key access. Check cleanup after restart and exclude ephemeral state from backups. |
| Optional enterprise history | Tenant, keyed user pseudonym, workflow, timestamp and match count. Retention is 1–30 days, default 30. Purge on open and hourly while running. Admin totals may expose small groups. | Agree the purpose, retention, admin access and backup expiry. Test user isolation, group removal and deletion. Keep history disabled otherwise. |
| Azure AI and Content Safety | Prepared sections and prompts leave the API. Default masking covers common emails and Latvian mobile or telephone formats only. Original evidence returns to the user. Structured calculations skip the model. | Confirm resource regions, provider retention, abuse monitoring, DLP, contract terms and permitted classifications for the actual deployment. |

The browser's delegated read does not transfer a file's access controls to submitted text. Local filtering and Prompt Shields can miss unsafe content. Treat returned evidence as untrusted. Do not infer consent or employee performance from request or usage counts.

## Release decisions still required

The service owner and privacy lead should document purpose, applicable legal basis, employee notice, rights handling, retention and incident response. Review whether a formal impact assessment is needed. Record the deployment owner, review date and evidence of expected denials. Verify removal from local files, snapshots, logs and backups separately. A database row purge alone cannot prove all copies disappeared.
