import { useState } from "react";
import { normalizeReviewText } from "../imports/input.js";
import { signIn, signOut } from "../auth/session.js";
import { createPost, submitReview } from "../api/reviewApi.js";
import { localImport, listFiles, remoteImport } from "../imports/imports.js";
export function useWorkspace(auth, scopes, config) {
  const [account, setAccount] = useState(null);
  const [access, setAccess] = useState({ available: [] });
  const [remote, setRemote] = useState(null);
  const [task, choose] = useState("");
  const [rank, rankByPriority] = useState(false);
  const [query, search] = useState("");
  const [source, setSource] = useState("");
  const edit = (value) => setSource(normalizeReviewText(value));
  const [snapshotInfo, setSnapshotInfo] = useState(null);
  const [coverage, setCoverage] = useState(null);
  const [feedback, setFeedback] = useState({});
  const [items, show] = useState(null);
  const [busy, wait] = useState(false);
  const [status, report] = useState(0);
  const [cell, setCell] = useState(null);
  const reset = () => {
    setCell(null);
    rankByPriority(false);
    show(null);
    setCoverage(null);
    setFeedback({});
    report(0);
  };
  const clear = () => {
    reset();
    search("");
    edit("");
    setSnapshotInfo(null);
    setRemote(null);
  };
  const post = createPost(auth, scopes, setCell);
  function endSession() {
    clear();
    setAccount(null);
    setAccess({ available: [] });
    choose("");
  }
  async function act(action, arg) {
    if (busy) return;
    if (action !== "refresh") reset();
    wait(true);
    try {
      if (action === "sign") {
        const { account: user, grants } = await signIn(auth, scopes, post);
        choose(grants.available[0]);
        setAccess(grants);
        setAccount(user);
        return;
      }
      if (action === "clear") {
        endSession();
        await signOut(auth, account);
        return;
      }
      if (action === "file") {
        clear();
        const { text, snapshot } = await localImport(task, arg);
        edit(text);
        setSnapshotInfo(snapshot ?? null);
        return;
      }
      if (action === "list") {
        setRemote(null);
        setRemote(await listFiles(auth, account, config, arg));
        return;
      }
      if (action === "import") {
        clear();
        edit(await remoteImport(auth, account, config, remote.kind, arg));
        return;
      }
      if (action === "refresh") {
        const grants = await post("/access", {}, account);
        setAccess(grants);
        if (!grants.available.includes(task)) {
          clear();
          choose(grants.available[0]);
        }
        return;
      }
      if (action !== "review") throw Error();
      const result = await submitReview(post, account, task, source);
      setCoverage(result.coverage ?? null);
      show(result.items);
    } catch (e) {
      if (e.status === 403) {
        endSession();
        await signOut(auth).catch(() => {});
      }
      report(e.status ?? (["file", "list", "import"].includes(action) ? 2 : 1));
    } finally {
      wait(false);
    }
  }
  return {
    account,
    access,
    remote,
    task,
    choose,
    rank,
    rankByPriority,
    query,
    search,
    source,
    edit,
    snapshotInfo,
    setSnapshotInfo,
    coverage,
    feedback,
    setFeedback,
    items,
    busy,
    status,
    cell,
    reset,
    clear,
    act,
  };
}
