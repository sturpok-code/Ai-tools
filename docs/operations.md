# Operating and adapting MI Tools

## Isolate a failure

Run `npm run preflight` under the service identity with the intended runtime settings. Start in the isolated pilot with fictional data. Keep probes inside the trusted network namespace. The listener remains on 127.0.0.1. Set MI_PORT to a free port from 1024 to 65535 if the default 8080 is occupied.

| Signal | First action |
| --- | --- |
| GET /health/live fails | Check the service manager, port conflict, container namespace and Node 24 installation. |
| Live succeeds, GET /health/ready returns 503 | Run preflight. Check certificate readability, database permissions and shared configuration. Restore the last working mounts. |
| Both probes pass but sign-in fails | Check issuer, tenant, API audience, client ID and delegated scope. A readable certificate can still be expired. |
| 403 after a role change | Confirm enabled tasks, current role claims, account state and active SKU. Test with a fresh sandbox sign-in. |
| 400 or 422 | Check format, row and column, then the safety outcome. Reproduce with fictional text. Never disable filtering to diagnose. |
| 429 | Honour Retry-After. Compare gateway limits, available process slots and shared reservations. |
| 503 at limits or history | Check local disk space, locks and the database directory. Keep the affected process out of rotation until recovery. |
| 503 at entitlement, shields or model | Check Graph consent, managed identity, resource permissions, DNS, quota and service health for that stage. |

Readiness checks the local configuration, file access and open stores. It does not sign in, validate certificate contents, test an actual database write or contact external services. Test those paths separately with a synthetic signed-in request. A failed readiness probe should stop routing to the worker. Restart only after identifying the cause.

In default logging mode, match the response ID to the JSON log event. The stage shows the last operation reached. The optional audit mode emits a different minimal event. The gateway must preserve response status and Retry-After. Keep access tokens, raw identifiers and documents out of support tickets.

## Sharing limits on one host

By default there is no shared file. For multiple processes on **one host**, configure all workers with the same absolute MI_LIMIT_DB on a private local volume, a dedicated random 32-byte MI_LIMIT_KEY encoded as 64 hex characters, the same tenant and API IDs and identical user limits. Supply the key through the service manager. Keep both file and key separate from history. Use different loopback ports or separate container network namespaces. Never put SQLite on a network share.

The user concurrency and rolling-minute limits span those workers. The eight-slot capacity remains per process. Configure a central gateway limit across hosts. A shared-store error denies work. There is no automatic switch to local-only limits.

An abrupt stop can leave an active reservation. To recover, drain and stop **all** processes using that file. Check no other writer remains. Wait at least 60 seconds after the last request. With the service stopped, retire the dedicated limit database and its SQLite sidecars according to the retention policy. Never remove the history database. Restart one worker, verify readiness and the user limits, then restart its peers. Follow the same procedure for coordinated changes to the key or limit settings. Do not mix old and new processes with different stores.

## Evaluate the Azure sandbox

1. Use a disposable tenant with fictional records, a dedicated authorised test identity, AI enabled, all 13 AI workflows enabled, appropriate department roles and active test SKUs. Confirm sufficient Azure quota and approval for test charges. Keep history off. Do not expand any employee's normal rights.
2. On a trusted workstation set MI_SANDBOX_ORIGIN to the approved HTTPS origin only, without a trailing slash. Check the hostname independently before providing any credential. Use the approved client to supply a short-lived delegated MI.Run token to `npm run --silent evaluate:sandbox` via standard input through a secure pipe. Avoid terminal input, command arguments, files and CI secrets.
3. The runner verifies /access and submits 52 sequential /review requests. Only task and fictional text enter the body. The runner waits for bounded Retry-After responses. Blocked cases prevent scoring. Missing access, truncated results and service errors stop evaluation. Renew expired test access through the approved client before retrying.
4. Save the aggregate precision, recall and F1 by task and language with the commit and model deployment revision. The output also identifies mismatched cases by ID, line and label. Review misses with bilingual colleagues. CI uses simulated responses and proves the request path only.

## Moving environments

| Change | Scope and first verification |
| --- | --- |
| New VM or container runtime | Rebuild from both lockfiles, mount secrets, adjust the loopback proxy and verify private probes, a denied request and a permitted calculation. |
| Different Microsoft tenant | Recreate app registrations, redirect URLs, roles, SKU mapping, consent, identity grants and resource configuration. Update the browser configuration and restart the API. Token settings are loaded at process startup. Use separate databases and keys. |
| More than one host | Use gateway-wide rate limits. Local history will diverge across hosts. Leave it off until a shared history adapter and access tests exist. |
| Another cloud, sovereign endpoints or on-premises identity | Plan a code change. Public Microsoft endpoints and claims appear in handler.mjs, policy.mjs, web/app.js and web/files.js. A replacement needs provider-specific identity, entitlement, screening and model adapters plus equivalent denial tests. |

Before rollout, run npm run verify and both audits. Roll back by restoring the prior image, compatible configuration and gateway routes together. Stop writers before changing stores. Recheck anonymous denial and role separation after rollback.
