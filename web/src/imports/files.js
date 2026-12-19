import { normalizeReviewText } from "./input.js";
import { unzipSync, strFromU8 } from "fflate";
const limit = 5 * 1024 * 1024;
function check(value) {
  if (!value) throw Error("Unsupported or oversized document");
}
const nodes = (element, name) =>
  Array.from(element.getElementsByTagNameNS("*", name));
const text = (e) =>
  nodes(e, "t")
    .map((t) => t.textContent)
    .join("");
// Collect inline Word text and controls in document order. Paragraph/run
// properties contain formatting definitions (e.g. tab stops), not content.
function wordParagraphText(paragraph) {
  const ns = paragraph.namespaceURI;
  function collect(element) {
    if (element.nodeType !== 1) return "";
    if (element.namespaceURI === ns) {
      switch (element.localName) {
        case "pPr":
        case "rPr":
          return "";
        case "t":
          return element.textContent;
        case "tab":
          return "\t";
        case "br":
        case "cr":
          return "\n";
      }
    }
    return Array.from(element.childNodes).map(collect).join("");
  }
  return collect(paragraph);
}
function office(bytes, word) {
  let remaining = 12 * 1024 * 1024;
  const parts = unzipSync(bytes, {
    filter: (entry) => {
      if (
        !(word
          ? entry.name === "word/document.xml"
          : /^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(entry.name))
      )
        return false;
      remaining -= entry.originalSize;
      check(remaining >= 0);
      return true;
    },
  });
  function xml(path) {
    check(parts[path]);
    const raw = strFromU8(parts[path]);
    check(!/<!DOCTYPE/i.test(raw));
    const doc = new DOMParser().parseFromString(raw, "application/xml");
    check(!nodes(doc, "parsererror").length);
    return doc;
  }
  if (word)
    return nodes(xml("word/document.xml"), "p")
      .map(wordParagraphText)
      .join("\n");
  const strings = parts["xl/sharedStrings.xml"]
    ? nodes(xml("xl/sharedStrings.xml"), "si").map(text)
    : [];
  return nodes(xml("xl/worksheets/sheet1.xml"), "row")
    .map((row) => {
      const cells = [];
      for (const cell of nodes(row, "c")) {
        const ref = cell.getAttribute("r")?.match(/^([A-Z]+)\d+$/)?.[1];
        check(ref && !nodes(cell, "f").length);
        const index =
          [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        check(index < 256);
        const type = cell.getAttribute("t"),
          v = nodes(cell, "v")[0]?.textContent ?? "";
        cells[index] =
          type === "s"
            ? strings[Number(v)]
            : type === "inlineStr"
              ? text(cell)
              : v;
      }
      return cells.join("\t");
    })
    .join("\n");
}
export async function readFile(file) {
  check(file.size > 0 && file.size <= limit);
  const ext = file.name.split(".").pop().toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let value;
  if (ext === "pdf") {
    const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
    if (typeof window !== "undefined")
      GlobalWorkerOptions.workerSrc = "/pdf.worker.mjs";
    const job = getDocument({
      data: bytes,
      isEvalSupported: false,
      useWorkerFetch: false,
      disableFontFace: true,
      stopAtErrors: true,
    });
    job.onPassword = () => job.destroy();
    try {
      const doc = await job.promise;
      check(doc.numPages <= 80);
      const pages = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((x) => (x.str ?? "") + (x.hasEOL ? "\n" : " "))
          .join("")
          .trim();
        if (!normalizeReviewText(pageText).trim())
          throw Object.assign(Error("Unsupported or oversized document"), {
            status: "scanned",
          });
        pages.push(pageText);
      }
      value = pages.join("\n");
    } finally {
      await job.destroy();
    }
  } else if (["docx", "xlsx"].includes(ext))
    value = office(bytes, ext === "docx");
  else {
    check(["txt", "tsv", "csv"].includes(ext));
    value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  value = normalizeReviewText(value);
  check(value.trim() && value.length <= 40000);
  return value;
}
// Always request delegated scopes separately from the review API.
export async function graphImport(auth, account, config, kind, selection) {
  const mail = kind === "mail";
  const scopes = [
    mail
      ? "Mail.Read"
      : kind === "sharepoint"
        ? "Files.Read.All"
        : "Files.Read",
  ];
  const params = { account, scopes };
  let token;
  try {
    token = await auth.acquireTokenSilent(params);
  } catch (e) {
    if (e.name !== "InteractionRequiredAuthError") throw e;
    token = await auth.acquireTokenPopup(params);
  }
  check(token.account.homeAccountId === account.homeAccountId);
  const drive =
    kind === "sharepoint"
      ? "/drives/" + encodeURIComponent(config.driveId)
      : "/me/drive";
  const path = mail ? "/me/mailFolders/inbox/messages" : drive;
  async function get(suffix) {
    const response = await fetch(
      "https://graph.microsoft.com/v1.0" + path + suffix,
      {
        redirect: "error",
        cache: "no-store",
        credentials: "omit",
        headers: {
          Authorization: "Bearer " + token.accessToken,
          Prefer: 'outlook.body-content-type="text"',
        },
      },
    );
    check(response.ok);
    return response.json();
  }
  if (!selection) {
    const data = await get(
      mail
        ? "?$top=20&$select=id,subject&$orderby=receivedDateTime desc"
        : "/root/children?$top=100&$select=id,name,file,size",
    );
    return data.value
      .filter(
        (x) =>
          mail ||
          (x.file &&
            x.size <= limit &&
            /\.(pdf|docx|xlsx|txt|tsv|csv)$/i.test(x.name)),
      )
      .map((x) => ({ id: x.id, name: mail ? x.subject : x.name }));
  }
  if (mail) {
    const msg = await get(
      "/" + encodeURIComponent(selection.id) + "?$select=body",
    );
    check(msg.body.contentType.toLowerCase() === "text");
    const value = normalizeReviewText(msg.body.content);
    check(value.trim() && value.length <= 40000);
    return value;
  }
  const item = await get(
    "/items/" +
      encodeURIComponent(selection.id) +
      "?$select=id,name,size,file,@microsoft.graph.downloadUrl",
  );
  check(item.file && item.size <= limit);
  const url = new URL(item["@microsoft.graph.downloadUrl"]);
  check(url.protocol === "https:" && url.hostname.endsWith(".sharepoint.com"));
  const r = await fetch(url, {
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  check(r.ok);
  return readFile(new File([await r.blob()], item.name));
}
