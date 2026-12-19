# Working on MI Tools

Use Node 24 and a clean checkout. Use fictional examples only. Leave tenant credentials and production settings out of your development shell.

```sh
npm run setup
npm run verify
```

Setup replaces both node_modules directories from the lockfiles with dependency lifecycle scripts disabled. It needs registry access. Verification runs the API checks, web tests and browser build without Microsoft sign-in. CI also runs both dependency audits and a container smoke test.

## Find the change and reproduce it

| Symptom | Start here | Focused check from the root |
| --- | --- | --- |
| Sign-in or token rejection | server.mjs, handler.mjs, policy.mjs | `node auth.test.mjs` |
| Forbidden workflow, wrong role or SKU | catalog.mjs, deployment.mjs, handler.mjs | `node workflow.test.mjs` |
| Graph, Prompt Shields or Azure OpenAI request failure | microsoft.mjs | `node pilot.test.mjs` |
| Blocked document or unexpected provider response | policy.mjs, handler.mjs | `node flow.test.mjs` |
| Incorrect evidence or chunk boundaries | prompts.mjs, examples.mjs, review.mjs | `node review.test.mjs` |
| Wrong totals or input positions | rows.mjs, calculations.mjs | `npm test` |
| Infrastructure import | integrations/snapshots.mjs, infrastructure.mjs | `node infrastructure.test.mjs` |
| Import, preview or bilingual messages | web/files.js, web/input.js, web/app.js | `node --test web/input.test.js` |
| Result ordering, warnings or history display | web/Results.js, web/History.js, web/pilot.js | `node --test web/views.test.js` |
| Readiness, shared limits or diagnostics | preflight.mjs, limits.mjs, handler.mjs | `node --test operations.test.mjs` |

For failures on a running host, use the [operations guide](docs/operations.md). Reproduce with the smallest fictional case. Put it in the focused suite, confirm it fails before the fix, then run the full verification. New web tests named *.test.js run automatically via `npm run test:web`. Register new API suites in the root test script.

## Keep the boundaries clear

- Keep Microsoft URLs, credentials and request formats in microsoft.mjs. The handler validates token claims and provider replies. Test changes with injected credentials and fetch, then run `node flow.test.mjs` to check denial paths.
- The API decides access. The browser only displays the tasks and history returned by the API. Keep denied, malformed and unavailable-service cases covered alongside successful requests.
- The browser entry point owns sign-in, request state and reset on edit. Results can be sorted, but ratings belong to the original input index. Keep exports tied to that index. Use paired English and Latvian arguments to t() in top-level web modules.
- For a new calculator, follow finance.vat through the catalogue, parser, calculation and web/reports.js. Test the English and Latvian examples, one invalid row and the role denial. Check the pilot allowlist separately. Keep CSV output restricted to approved fields.
- For AI changes, update fictional cases in evaluation.json. Simulated responses check application behavior. Measure model quality separately in an approved sandbox. Preserve redaction, Prompt Shields and evidence validation on every path.
- When adding a runtime module, check both Dockerfile and .dockerignore. For a host move, start with [deployment](docs/deploy.md) and run preflight under the service identity. Changing identity or AI providers requires separate integration work and denial tests.

Before opening a PR, run `npm run verify`, `npm audit` and `npm --prefix web audit`. Describe how to reproduce the issue and which checks used mocks. Keep documents, identifiers, credentials and raw request logs out of tickets and fixtures.
