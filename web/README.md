# Employee review screen v0.2

[Offline demo and deployment modes](../docs/v0.2.md). Optional browser integrations are shown only in enterprise mode. AI reports show processed line ranges and a manual review warning. Ratings are kept locally until the result is cleared.

Microsoft [Fluent UI React v9](https://github.com/microsoft/fluentui/tree/master/packages/react-components) and [MSAL Browser v5](https://github.com/AzureAD/microsoft-authentication-library-for-js/tree/dev/lib/msal-browser) are dependencies. This is a custom application. Retain dependency notices. The language switch changes the interface and labels, not the original evidence.

## For staff

Sign in with your work account, choose the review, and paste fictional test data with one fact per line. Changing tasks clears the form. Compare suggested lines with the original. Zero matches does not rule out an issue. Clear the session before leaving. This clears the app cache only. Sign out of Microsoft separately on shared computers.

## Darbiniekiem

Piesakieties ar darba kontu. Izvēlieties pārbaudi un ielīmējiet izdomātus testa datus. Katru faktu rakstiet savā rindā. Mainot pārbaudes veidu, ievadītais teksts tiks dzēsts. Salīdziniet norādītās rindas ar oriģinālu. Ja nav atbilstību, dokumentā joprojām var būt kļūdas. Pēc darba notīriet vietējo sesiju. Koplietotā datorā atsevišķi izrakstieties arī no Microsoft konta.

## For administrators

1. Complete the root README setup first. Register CLIENT_ID as a single-tenant SPA with the exact HTTPS redirect URI ending /redirect.html. Grant delegated api://API_ID/MI.Run. Keep the default API identifier URI or adjust the scope in src/auth/session.js. See [Microsoft redirect bridge guidance](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/redirect-bridge).
2. From the full checkout run npm ci --ignore-scripts in web and then npm run build. Build from a complete checkout with backend/catalog and integrations available. Deploy the entire public/chunks directory together with app.js and index.html. The PDF parser loads on demand. Serve pdf.worker.mjs with a JavaScript MIME type. Copy config.example.json to public/config.json and replace the values with the three application/directory GUIDs. No credentials, licenses or client secrets belong in the browser.
3. Serve only web/public at the root of a dedicated internal HTTPS origin. Forward POST /access and POST /review to the local API, retaining Authorization and Content-Length. Disable caching and request body capture. Do not serve the redirect bridge with Cross-Origin-Opener-Policy. Keep scripts local and restrict connections to the same origin and Microsoft identity endpoints. Test CSP with Fluent styles and MSAL popup flows before enforcing it. Do not use public GitHub Pages for internal documents.
4. Verify login, popup cancellation, unauthorized roles, text clearing, keyboard access and both languages in managed Edge. The menu lists tasks returned by /access. Only the server grants access. Do not infer access from visibility. Test each tenant policy with fictional samples before any real use.

Sample for project.risks

> Piegāde ir atkarīga no piegādātāja apstiprinājuma.  
> Pastāv divu nedēļu kavējuma risks.

## File imports

Choose a fictional UTF-8 TXT, CSV or TSV file, text PDF, DOCX or XLSX up to 5 MiB. Imports replace the editor. Inspect the text before sending it. CSV is read as plain text, so convert comma-separated fields to pipes, tabs or semicolons for calculations. PDF extraction supports up to 80 text pages and has no OCR. If any page has no extractable text the entire import is rejected. Word reads main body paragraphs. XLSX reads raw values from xl/worksheets/sheet1.xml, including potentially hidden rows, and rejects formulas. Dates may be serial numbers. Formatting, comments, other sheets, headers, reading order and tracked changes may be missing or misleading. Only import trusted samples. Browser extraction is not malware scanning.

## Optional Microsoft features

Enable each browser setting only after internal approval. Configure delegated permissions on the SPA separately from the API managed identity. Use an isolated tenant for evaluation. Allow approved Graph and tenant download hosts in connect-src and the local PDF worker in worker-src.

| config.json key | Value | Effect |
|---|---|---|
| oneDrive | true | Requests Files.Read and shows supported files among the first 100 root entries |
| driveId | Approved SharePoint document library drive ID | Requests Files.Read.All and shows supported files among the first 100 root entries |
| outlook | true | Requests Mail.Read and lists the latest 20 inbox subjects. Select one to import plain text |
| teamsRecipient | Approved test user UPN | Opens a Teams chat draft containing only the application origin. The employee decides whether to send it |

Files.Read.All and Mail.Read are broad delegated grants. The configured drive is a UI selection, not a permission boundary. Disable optional features and revoke their grants if the scopes are inappropriate. The file reader accepts HTTPS download hosts ending in .sharepoint.com. Keep temporary download URLs out of logs. Test popups, consent, denied items, network timeouts, licence revocation, expired tokens and account changes with a non-admin test user. Confirm that no file body is submitted to the review API until the review button is pressed.

[Graph files](https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0) · [Graph mail](https://learn.microsoft.com/en-us/graph/api/user-list-messages?view=graph-rest-1.0) · [Teams chat links](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/build-and-test/deep-link-teams)

## Infrastructure and maintenance

Select the entitled department from the grouped menu. Structured reviews give calculated metrics and screening flags. Supported JSON snapshots are converted in the browser and previewed in the editor. See [integration schemas](../integrations/README.md). AI evidence tools extract relevant source lines; they do not control production equipment. Structured calculations and imports are evaluation aids, not safety certification.

## Input handling and tests

The editor removes soft hyphens (U+00AD) on paste and file import before review. Other hidden control characters are still blocked by the API. DOCX inline tabs and line breaks are kept, but tab-stop definitions in paragraph properties are ignored. Invalid format (400), blocked content (422) and capacity limiting (429) have separate messages in English and Latvian. Run `npm test` in web/ for fictional import and interface-message regression tests.
