# Employee review screen

Microsoft [Fluent UI React v9](https://github.com/microsoft/fluentui/tree/master/packages/react-components) and [MSAL Browser v5](https://github.com/AzureAD/microsoft-authentication-library-for-js/tree/dev/lib/msal-browser) are dependencies. This is a custom application. Retain dependency notices. The language switch changes the interface and labels, not the original evidence.

## For staff

Sign in with your work account, choose the review, and paste fictional test data with one fact per line. Changing tasks clears the form. Compare suggested lines with the original. Zero matches does not rule out an issue. Clear the session before leaving. This clears the app cache only. Sign out of Microsoft separately on shared computers.

## Darbiniekiem

Piesakieties ar darba kontu. Izvēlieties pārbaudi un ielīmējiet izdomātus testa datus. Katru faktu rakstiet savā rindā. Mainot pārbaudes veidu, ievadītais teksts tiks dzēsts. Salīdziniet norādītās rindas ar oriģinālu. Ja nav atbilstību, dokumentā joprojām var būt kļūdas. Pēc darba notīriet vietējo sesiju. Koplietotā datorā atsevišķi izrakstieties arī no Microsoft konta.

## For administrators

1. Complete the root README setup first. Register CLIENT_ID as a single-tenant SPA with the exact HTTPS redirect URI ending /redirect.html. Grant delegated api://API_ID/MI.Run. Keep the default API identifier URI or adjust the scope in app.js. See [Microsoft redirect bridge guidance](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/redirect-bridge).
2. In web run npm install, review dependencies and lockfile, then npm run build. Copy config.example.json to public/config.json and replace the values with the three application/directory GUIDs. No credentials, licenses or client secrets belong in the browser.
3. Serve only web/public at the root of a dedicated internal HTTPS origin. Forward POST /review to the local API, retaining Authorization and Content-Length. Disable caching and request body capture. Do not serve the redirect bridge with Cross-Origin-Opener-Policy. Keep scripts local and restrict connections to the same origin and Microsoft identity endpoints. Test CSP with Fluent styles and MSAL popup flows before enforcing it. Do not use public GitHub Pages for internal documents.
4. Verify login, popup cancellation, unauthorized roles, text clearing, keyboard access and both languages in managed Edge. The menu presents every task. Only the server grants access. Do not infer access from visibility. Test each tenant policy with fictional samples before any real use.

Sample for project.risks

> Piegāde ir atkarīga no piegādātāja apstiprinājuma.  
> Pastāv divu nedēļu kavējuma risks.
