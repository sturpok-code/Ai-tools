# Troubleshoot the browser build

- **Module missing after a move** — Check path spelling and case against the [module map](../architecture/frontend.md). Run `npm --prefix web run build` from the repository root.
- **Sign-in fails before a review** — Check the HTTPS origin, registered redirect and public configuration against the [web setup](../../web/README.md). Keep tokens and document contents out of incident reports.
- **Ratings appear on the wrong finding** — Reproduce with two fictional clauses. Rank disagreements first, rate the first visible result and restore the original order. Verify the rating follows the clause. Run the [workspace test](../testing/frontend.md).
- **Release regression** — Restore the last verified browser assets and matching API release using the host's deployment procedure. Retain the environment's configuration. Check sign-in, a fictional review and sign-out before reopening access.

Deploy the HTML, entry points, worker and hashed `public/chunks/` assets as a single release. Keep previous chunks available to open browser sessions during deployment. A missing PDF chunk can leave text review working while PDF import fails.
