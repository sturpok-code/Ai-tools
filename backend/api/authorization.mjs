import { tenant, client, guid, policy, tasks } from "../policy/policy.mjs";
export function createVerifier(createRemoteJWKSet, jwtVerify, audience) {
  const authority = "https://login.microsoftonline.com/" + tenant;
  const issuer = authority + "/v2.0";
  const keys = createRemoteJWKSet(new URL(authority + "/discovery/v2.0/keys"));
  return (auth) =>
    jwtVerify(auth.slice(7), keys, {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "nbf", "oid", "tid", "azp"],
    });
}
export function validIdentity(c) {
  return !(
    typeof c.oid !== "string" ||
    !guid.test(c.oid) ||
    c.tid !== tenant ||
    c.azp !== client ||
    c.ver !== "2.0" ||
    c.idtyp === "app" ||
    typeof c.scp !== "string" ||
    !c.scp.split(" ").includes("MI.Run")
  );
}
export function hasRole(c, task, enabled, skus) {
  const [domain] = tasks.get(task);
  return !(
    !enabled.has(task) ||
    !skus[domain] ||
    !Array.isArray(c.roles) ||
    !c.roles.includes("MI." + domain)
  );
}
export function permissions(c, user, enabled, skus) {
  const allowed = (t) =>
    enabled.has(t) && policy(c, t, user, skus[tasks.get(t)[0]]);
  return allowed;
}
export function discover(allowed, c, mode, history, oid) {
  const available = [...tasks.keys()].filter(allowed);
  if (!available.length) return null;
  const admin =
    c.roles.includes("MI.Admin") && available.includes("management.kpi");
  return { available, mode, redact: true, history: history?.read(oid, admin) };
}
