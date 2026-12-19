import { privacyAllowed } from "../policy/privacy-policy.mjs";
import { tasks, clean, validSourceFormat } from "../policy/policy.mjs";
export function requestError(req) {
  if (req.method !== "POST" || !["/review", "/access"].includes(req.url))
    return 404;
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    return 415;
  const size = Number(req.headers["content-length"]);
  if (!Number.isInteger(size) || size < 1 || size > 160000) return 413;
  return null;
}
export async function readInput(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const data = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
  );
  const discovery = req.url === "/access";

  if (discovery)
    return {
      status:
        data &&
        typeof data === "object" &&
        !Array.isArray(data) &&
        !Object.keys(data).length
          ? 0
          : 400,
    };
  if (!tasks.has(data?.task)) return { status: 400 };
  const { task, source } = data;
  if (Object.keys(data).length !== 2 || !validSourceFormat(source, 40000))
    return { task, status: 400 };
  if (!clean(source, 40000) || !privacyAllowed(source))
    return { task, status: 422 };
  return { task, source };
}
