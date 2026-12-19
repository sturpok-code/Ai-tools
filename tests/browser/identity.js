// Test-only esbuild alias. Never copied to the public site.
export class PublicClientApplication {
  async initialize() {}
  async loginPopup() {
    return { account: { username: "reviewer@example.invalid" } };
  }
  async acquireTokenSilent() {
    return { accessToken: "fixture" };
  }
  async clearCache() {}
}
