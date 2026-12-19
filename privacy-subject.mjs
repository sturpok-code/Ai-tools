import { openHistory } from "./backend/operations/history.mjs";
import { isAbsolute } from "node:path";
import { readFileSync } from "node:fs";
// Offline operator utility. Use only after identity, authority and legal hold checks.
// Subject ID is read from stdin, not command arguments or logs.
const [action] = process.argv.slice(2);
if (!["export","erase"].includes(action) || process.argv.length !== 3) throw Error("Use export or erase");
const path = process.env.MI_HISTORY_DB, tenant = process.env.TENANT_ID;
const guid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
if (!path || !isAbsolute(path) || !guid.test(tenant || "")) throw Error("Invalid history configuration");
const id = readFileSync(0,"utf8").trim();
if (!guid.test(id)) throw Error("Invalid subject identifier");
const db = openHistory(path,tenant);
try {
 process.stdout.write(JSON.stringify(action === "export" ? {records:db.exportSubject(id)} : {deleted:db.eraseSubject(id)})+"\n");
} finally { db.close(); }
