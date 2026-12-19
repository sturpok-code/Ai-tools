# MI Tools roadmap

**Pilot only.** Use fictional documents and sandbox accounts. The 39 workflows include structured tools and optional AI evidence suggestions. Human reviewers remain responsible for the original document and the decision.

This roadmap tracks work required before an organisation can evaluate a wider rollout. An unchecked item needs evidence. Passing CI alone cannot establish production readiness.

## 1. Prove access and privacy boundaries

- [ ] In a sandbox Entra tenant, test each department with an entitled reviewer, a user from another department, an unlicensed account and an administrator. Record expected and actual outcomes for both task discovery and direct review. Include a disabled account and revoked access.
- [ ] Demonstrate that administrative reporting grants no extra document access. Test history isolation across users and tenants, expiry, deletion and recovery from backups with fictional records.
- [ ] Simulate Graph, Prompt Shields and model outages. Verify that entitlement failures deny access, a failed or blocked screen prevents inference and an invalid model reply cannot appear as a successful empty review.
- [ ] Complete the [privacy checklist](docs/privacy-layer.md) with the deploying organisation. Record approved data flows, retention, processor terms and incident ownership before considering real data.

## 2. Independently check the dashboard

Propose a separate, read-only monitoring service. It should run independently of the dashboard and its orchestrator. Compare the dashboard’s reported state with direct service observations. Keep existing authorisation in the API.

- [ ] Check liveness and readiness from a trusted network. Run a scheduled fictional calculator with a least-privileged sandbox identity and a known expected result. Track AI availability separately when enabled.
- [ ] Test a frozen dashboard, a healthy listener with a failing review, stale observations and an unavailable monitor. A missing signal must display as unknown. Use an external heartbeat alert for monitor failure.
- [ ] Record only check name, time, outcome and latency. Exclude request bodies, identities and tokens. Demonstrate alert delivery, acknowledgement and recovery without giving the monitor permission to change access or restart services.

## 3. Measure value and operational readiness

- [ ] Run all 52 fictional evaluation cases against the intended deployment. Report missed evidence, false alerts, blocked calls, failures and latency separately in English and Latvian. Repeat on an independent labelled set.
- [ ] Compare manual and assisted reviews of matched fictional cases, alternating which method goes first. Include verification and correction time. Agree on acceptable error rates and cost per completed review before testing.
- [ ] Rehearse upgrade, rollback, credential rotation and service restoration. Record the tested version, topology, recovery time, outstanding risks and responsible support team.
- [ ] Before distribution, obtain the repository owner's licence decision and agree on support coverage, operating costs and release approval. Publish only sanitised evidence.

## Where to contribute

Start with one reproducible fictional case, one expected outcome and a focused test. Good first tasks include bilingual error examples, dashboard freshness tests and rollback documentation. Follow the [developer guide](CONTRIBUTING.md) and [operations guide](docs/operations.md). Keep sensitive incident details out of public issues.

The [local edition](https://github.com/sturpok-code/Ai-local-host) has separate Windows and local inference requirements.
