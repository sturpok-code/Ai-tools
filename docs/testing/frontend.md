# Verify frontend changes

Run commands from the repository root with Node 24. Use `npm run setup` on a fresh checkout.

| Check | Command |
| --- | --- |
| Import parsing and bilingual labels | `node --test web/src/imports/input.test.js` |
| Warnings, exports and output order | `node --test web/src/results/views.test.js` |
| Sign-in, review, rating changes and sign-out | `node --test web/src/workspace/workspace.test.js` |
| Feature folder layout | `node --test web/src/workspace/structure.test.js` |

Run `npm run verify` for lint, coverage and the production build. Run `npm run test:reverse` to check for dependencies between suites. The interaction tests use jsdom and mock responses. Check the redirect and access permissions separately in a sandbox tenant.

## Chromium and invoice accuracy

Build with `npm run verify`. In a Python virtual environment with Google Chrome or Chromium available, install `playwright==1.55.0` and run `python tests/browser/browser_test.py` from the repository root.

The production page must reach the sign-in button below 800,000 startup JavaScript bytes. A separate temporary build substitutes the identity library. The test forwards requests to the local Node API with fictional identity and licence data. Python Decimal independently checks the returned tax, gross amount, line number, duplicate flag and evidence. The test compares the rendered rows and downloaded CSV before and after changing a net amount. It also checks invalid input, on-demand PDF parsing and sign-out.

This exercise does not assess live Microsoft access or AI classification accuracy.
