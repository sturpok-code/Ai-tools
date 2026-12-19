import { readFile, graphImport } from "./files.js";
import { snapshotModes, convertSnapshot } from "../../../integrations/snapshots.mjs";
export async function localImport(task, arg) {
  if (arg.name.toLowerCase().endsWith(".json")) {
    if (!snapshotModes[task] || arg.size > 1024 * 1024) throw Error();
    const envelope = JSON.parse((await arg.text()).replace(/^\uFEFF/, ""));
    return {
      text: convertSnapshot(task, envelope),
      snapshot: { mode: envelope.mode, asOf: envelope.asOf },
    };
  }
  return { text: await readFile(arg) };
}
export async function listFiles(auth, account, config, kind) {
  return { kind, files: await graphImport(auth, account, config, kind) };
}
export { graphImport as remoteImport };
