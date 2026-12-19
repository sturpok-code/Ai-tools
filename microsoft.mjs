import { OnBehalfOfCredential } from "@azure/identity";

// Only transport and Microsoft wire formats live here. Treat all replies as untrusted.
export function createMicrosoft({
  env,
  graph,
  tenant,
  audience,
  ManagedIdentityCredential,
  DelegatedCredential = OnBehalfOfCredential,
  fetch,
}) {
  if (!["delegated", "application"].includes(graph))
    throw Error("Unknown Graph mode");
  const identity = new ManagedIdentityCredential();
  const aiScope = "https://cognitiveservices.azure.com/.default";

  async function azure(url, scope, body, credential = identity) {
    const { token } = await credential.getToken(scope);
    if (typeof token !== "string" || !token.trim())
      throw Error("Missing service token");
    const r = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(25000),
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) throw Error();
    return r.json();
  }

  function lookupUser(oid, assertion) {
    const delegated = graph === "delegated";
    const credential = delegated
      ? new DelegatedCredential({
          tenantId: tenant,
          clientId: audience,
          certificatePath: env.MI_OBO_CERTIFICATE,
          userAssertionToken: assertion,
        })
      : identity;
    return azure(
      "https://graph.microsoft.com/v1.0/" +
        (delegated ? "me" : "users/" + oid) +
        "?$select=id,accountEnabled,userType,licenseAssignmentStates",
      "https://graph.microsoft.com/" + (delegated ? "User.Read" : ".default"),
      undefined,
      credential,
    );
  }

  function shield(prompt, source) {
    return azure(
      "https://" +
        env.SAFETY_RESOURCE +
        ".cognitiveservices.azure.com/contentsafety/text:shieldPrompt?api-version=2024-09-01",
      aiScope,
      { userPrompt: prompt, documents: [source] },
    );
  }

  function classify(prompt, lines) {
    return azure(
      "https://" +
        env.OPENAI_RESOURCE +
        ".openai.azure.com/openai/v1/chat/completions",
      aiScope,
      {
        model: env.DEPLOYMENT,
        store: false,
        max_completion_tokens: 1300,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompt },
          {
            role: "user",
            content: JSON.stringify(
              lines.map((text, i) => ({ line: i + 1, text })),
            ),
          },
        ],
      },
    );
  }

  return { lookupUser, shield, classify };
}
