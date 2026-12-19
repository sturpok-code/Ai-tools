# Verify frontend changes

Run commands from the repository root with Node 24. Use `npm run setup` on a fresh checkout.

| Check | Command |
| --- | --- |
| Import parsing and bilingual labels | `node --test web/src/imports/input.test.js` |
| Warnings, exports and output order | `node --test web/src/results/views.test.js` |
| Sign-in, review, rating changes and sign-out | `node --test web/src/workspace/workspace.test.js` |
| Feature folder layout | `node --test web/src/workspace/structure.test.js` |

Run `npm run verify` for lint, coverage and the production build. Run `npm run test:reverse` to check for dependencies between suites. The interaction tests use jsdom and mock responses. Check the redirect and access permissions separately in a sandbox tenant.
