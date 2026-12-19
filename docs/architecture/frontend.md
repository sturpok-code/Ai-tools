# Frontend module map

The browser build starts at `web/app.js`. Microsoft sign-in returns through the separate `web/redirect.js` entry. Both paths are stable build inputs.

| Folder | Responsibility | Start here |
| --- | --- | --- |
| [auth](../../web/src/auth/) | Validate browser configuration, start MSAL, sign in and clear the session | session.js |
| [api](../../web/src/api/) | Attach the token and validate the review response | reviewApi.js |
| [workspace](../../web/src/workspace/) | Compose the UI, switch tasks and reset state | AppView.js and useWorkspace.js |
| [imports](../../web/src/imports/) | Read files, convert snapshots and edit source text | imports.js and SourceEditor.js |
| [results](../../web/src/results/) | Display evidence, ratings, summaries and downloads | Results.js |

A review starts in SourceEditor. The workspace passes the selected task and text to submitReview. The API response supplies items and optional coverage. Results creates a description for each item using resultText.js. The same description feeds Finding and ReportExports. Rank changes presentation order only. Feedback stays keyed by the original item index.

[Change a feature](../developer-guide/frontend.md) · [Run focused tests](../testing/frontend.md) · [Troubleshoot a release](../operations/frontend.md)
