import { PublicClientApplication } from "@azure/msal-browser";
export async function initialize() {
  const r = await fetch("/config.json", {
    cache: "no-store",
    redirect: "error",
  });
  if (!r.ok || location.protocol !== "https:") throw Error();
  const config = await r.json();
  const { tenantId, clientId, apiId } = config;
  if (
    ![tenantId, clientId, apiId].every((v) =>
      /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v),
    )
  )
    throw Error();
  const scopes = ["api://" + apiId + "/MI.Run"];
  const auth = new PublicClientApplication({
    auth: {
      clientId,
      authority: "https://login.microsoftonline.com/" + tenantId,
      redirectUri: location.origin + "/redirect.html",
    },
    cache: { cacheLocation: "memoryStorage" },
  });
  await auth.initialize();
  return { auth, scopes, config };
}
export async function signIn(auth, scopes, post) {
  const result = await auth.loginPopup({
    scopes,
    prompt: "select_account",
  });
  const grants = await post("/access", {}, result.account);
  return { account: result.account, grants };
}
export async function signOut(auth, account) {
  await auth.clearCache(account ? { account } : undefined);
}
