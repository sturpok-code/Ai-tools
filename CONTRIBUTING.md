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
| Sign-in or token rejection | server.mjs, authorization.mjs, policy.mjs | `node auth.test.mjs` |
| Forbidden workflow, wrong role or SKU | catalog.mjs, deployment.mjs, authorization.mjs | `node workflow.test.mjs` |
| Graph, Prompt Shields or Azure OpenAI request failure | microsoft.mjs | `node pilot.test.mjs` |
| Blocked document or unexpected provider response | validation.mjs, policy.mjs, processing.mjs | `node flow.test.mjs` |
| Incorrect evidence or chunk boundaries | prompts.mjs, examples.mjs, review.mjs | `node review.test.mjs` |
| Wrong totals or input positions | rows.mjs, calculations.mjs | `npm test` |
| Infrastructure import | integrations/snapshots.mjs, infrastructure.mjs, infra-*.mjs | `node infrastructure.test.mjs` |
| Import, preview or bilingual messages | web/files.js, web/input.js, web/imports.js, web/SourceEditor.js | `node --test web/input.test.js` |
| Session, task changes or submission | web/useWorkspace.js, web/session.js, web/reviewApi.js | `node --test web/workspace.test.js` |
| Result ordering, warnings or history display | web/Results.js, web/History.js, web/pilot.js | `node --test web/views.test.js` |
| Readiness, shared limits or diagnostics | preflight.mjs, limits.mjs, handler.mjs | `node --test operations.test.mjs` |

For failures on a running host, use the [operations guide](docs/operations.md). Reproduce with the smallest fictional case. Put it in the focused suite, confirm it fails before the fix, then run the full verification.
## Automated checks

- Name new suites `*.test.mjs` or `*.test.js`. Put browser suites under web/. The root runner discovers both recursively, plus the legacy test.mjs. Run `npm test` for the API, `npm run test:web` for the web app, and `npm run test:reverse` to replay the suites in reverse file order.
- CI calls `npm run verify`. It runs ESLint, both suites with Node coverage, then the production web build. Coverage must reach 88% of lines, 85% of branches and 82% of functions across loaded source modules. Unloaded files, test code, dependencies and generated browser bundles do not count.
- ESLint limits cyclomatic complexity to 20 per function. Three existing files have temporary ceilings matching their current maxima. Reduce or remove each exception in eslint.config.mjs when simplifying that file.
- The interaction tests mount React in jsdom with simulated sign-in and API responses. Verify real Microsoft redirects and tenant access separately in the sandbox.

## Module map

- web/app.js starts the app. AppView composes TaskPicker, SourceEditor, Results and History. useWorkspace owns state and resets. session handles Microsoft sign-in, imports handles local and Graph files, and reviewApi handles authenticated requests.
- handler.mjs coordinates concurrency, limits, logging and responses. validation.mjs checks request headers and content. authorization.mjs verifies identity and checks entitlements before processing.mjs runs calculations or screened reviews.
- infrastructure.mjs dispatches rules to infra-operations.mjs for service health and capacity, infra-compliance.mjs for devices, accounts and licences, and infra-maintenance.mjs for physical assets and costs. Shared parsers and arithmetic live in infra-values.mjs.

## Keep the boundaries clear

- Keep Microsoft URLs, credentials and request formats in microsoft.mjs. Keep token checks in authorization.mjs and model response validation in processing.mjs. Test changes with injected credentials and fetch, then run `node flow.test.mjs` to check denial paths.
- The API decides access. The browser only displays the tasks and history returned by the API. Keep denied, malformed and unavailable-service cases covered alongside successful requests.
- Results can be sorted, but ratings belong to the original input index. Keep exports tied to that index. Use paired English and Latvian arguments to t() in top-level web modules.
- For a new calculator, follow finance.vat through the catalogue, parser, calculation and web/reports.js. Test the English and Latvian examples, one invalid row and the role denial. Check the pilot allowlist separately. Keep CSV output restricted to approved fields.
- For AI changes, update fictional cases in evaluation.json. Simulated responses check application behavior. Measure model quality separately in an approved sandbox. Preserve redaction, Prompt Shields and evidence validation on every path.
- When adding a runtime module, check both Dockerfile and .dockerignore. For a host move, start with [deployment](docs/deploy.md) and run preflight under the service identity. Changing identity or AI providers requires separate integration work and denial tests.

Before opening a PR, run `npm run verify`, `npm audit` and `npm --prefix web audit`. Describe how to reproduce the issue and which checks used mocks. Keep documents, identifiers, credentials and raw request logs out of tickets and fixtures.
