# Working on MI Tools

See the [backend module map](docs/architecture/backend.md) and [frontend module map](docs/architecture/frontend.md) for feature owners and focused checks.

Use Node 24 and a clean checkout. Use fictional examples only. Leave tenant credentials and production settings out of your development shell.

```sh
npm run setup
npm run verify
```

Setup replaces both node_modules directories from the lockfiles with dependency lifecycle scripts disabled. It needs registry access. Verification runs the API checks, web tests and browser build without Microsoft sign-in. CI also runs both dependency audits and a container smoke test.

## Find the change and reproduce it

| Symptom | Start here | Focused check from the root |
| --- | --- | --- |
| Sign-in or token rejection | server.mjs, backend/api/authorization.mjs, backend/policy/policy.mjs | `node tests/api/auth.test.mjs` |
| Forbidden workflow, wrong role or SKU | backend/catalog/catalog.mjs, backend/operations/deployment.mjs, backend/api/authorization.mjs | `node tests/api/workflow.test.mjs` |
| Graph, Prompt Shields or Azure OpenAI request failure | backend/providers/microsoft.mjs | `node tests/api/pilot.test.mjs` |
| Blocked document or unexpected provider response | backend/api/validation.mjs, backend/policy/policy.mjs, backend/api/processing.mjs | `node tests/api/flow.test.mjs` |
| Incorrect evidence or chunk boundaries | backend/review/prompts.mjs, backend/review/examples.mjs, backend/review/review.mjs | `node tests/api/review.test.mjs` |
| Wrong totals or input positions | backend/calculations/rows.mjs, backend/calculations/calculations.mjs | `npm test` |
| Infrastructure import | integrations/snapshots.mjs, backend/infrastructure/infrastructure.mjs, infra-*.mjs | `node tests/api/infrastructure.test.mjs` |
| Import, preview or bilingual messages | web/src/imports/files.js, web/src/imports/input.js, web/src/imports/imports.js, web/src/imports/SourceEditor.js | `node --test web/src/imports/input.test.js` |
| Session, task changes or submission | web/src/workspace/useWorkspace.js, web/src/auth/session.js, web/src/api/reviewApi.js | `node --test web/src/workspace/workspace.test.js` |
| Result ordering, warnings or history display | web/src/results/Results.js, web/src/results/History.js, web/src/results/pilot.js | `node --test web/src/results/views.test.js` |
| Readiness, shared limits or diagnostics | preflight.mjs, backend/operations/limits.mjs, backend/api/handler.mjs | `node --test tests/api/operations.test.mjs` |

For failures on a running host, use the [operations guide](docs/operations.md). Reproduce with the smallest fictional case. Put it in the focused suite, confirm it fails before the fix, then run the full verification.
## Automated checks

- Name new suites `*.test.mjs` or `*.test.js`. Put API suites under tests/api/ and browser suites under web/src/<feature>/. The root runner discovers both recursively, plus the legacy tests/api/test.mjs. Run `npm test` for the API, `npm run test:web` for the web app, and `npm run test:reverse` to replay the suites in reverse file order.
- CI calls `npm run verify`. It runs ESLint, both suites with Node coverage, then the production web build. Coverage must reach 88% of lines, 85% of branches and 82% of functions across loaded source modules. Unloaded files, test code, dependencies and generated browser bundles do not count.
- ESLint limits cyclomatic complexity to 20 per function. This limit applies to every module without exceptions.
- The interaction tests mount React in jsdom with simulated sign-in and API responses. Verify real Microsoft redirects and tenant access separately in the sandbox.

## Module map

- web/app.js starts the app. AppView composes TaskPicker, SourceEditor, Results and History. useWorkspace owns state and resets. session handles Microsoft sign-in, imports handles local and Graph files, and reviewApi handles authenticated requests.
- backend/api/handler.mjs coordinates concurrency, limits, logging and responses. backend/api/validation.mjs checks request headers and content. backend/api/authorization.mjs verifies identity and checks entitlements before backend/api/processing.mjs runs calculations or screened reviews.
- backend/infrastructure/infrastructure.mjs dispatches rules to backend/infrastructure/infra-operations.mjs for service health and capacity, backend/infrastructure/infra-compliance.mjs for devices, accounts and licences, and backend/infrastructure/infra-maintenance.mjs for physical assets and costs. Shared parsers and arithmetic live in backend/infrastructure/infra-values.mjs.

## Keep the boundaries clear

- Keep Microsoft URLs, credentials and request formats in backend/providers/microsoft.mjs. Keep token checks in backend/api/authorization.mjs and model response validation in backend/api/processing.mjs. Test changes with injected credentials and fetch, then run `node tests/api/flow.test.mjs` to check denial paths.
- The API decides access. The browser only displays the tasks and history returned by the API. Keep denied, malformed and unavailable-service cases covered alongside successful requests.
- Results can be sorted, but ratings belong to the original input index. Keep exports tied to that index. Use paired English and Latvian arguments to t() in web feature modules.
- For a new calculator, follow finance.vat through the catalogue, parser, calculation and web/src/results/reports.js. Test the English and Latvian examples, one invalid row and the role denial. Check the pilot allowlist separately. Keep CSV output restricted to approved fields.
- For AI changes, update fictional cases in evaluation.json. Simulated responses check application behavior. Measure model quality separately in an approved sandbox. Preserve redaction, Prompt Shields and evidence validation on every path.
- When adding a runtime module, check both Dockerfile and .dockerignore. For a host move, start with [deployment](docs/deploy.md) and run preflight under the service identity. Changing identity or AI providers requires separate integration work and denial tests.

Before opening a PR, run `npm run verify`, `npm audit` and `npm --prefix web audit`. Describe how to reproduce the issue and which checks used mocks. Keep documents, identifiers, credentials and raw request logs out of tickets and fixtures.
