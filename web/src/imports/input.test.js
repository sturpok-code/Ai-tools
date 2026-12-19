import test from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import { zipSync, strToU8 } from "fflate";
import { readFile, graphImport } from "./files.js";
import { normalizeReviewText, reviewMessage } from "./input.js";
import { clean } from "../../../backend/policy/policy.mjs";

globalThis.DOMParser = DOMParser;

test("editor normalization removes only soft hyphens and normalizes line endings", () => {
  const pasted = "Agree\u00adment\r\nReceipt\u00ad\tapproved";
  const preview = normalizeReviewText(pasted);
  assert.equal(preview, "Agreement\nReceipt\tapproved");
  assert.equal(JSON.parse(JSON.stringify({ source: preview })).source, preview);
  assert.equal(clean(preview), true);
  for (const control of ["\u202e", "\u2066", "\u200b", "\u0000"]) {
    const input = "a" + control + "\u00adb";
    assert.equal(normalizeReviewText(input), "a" + control + "b");
    assert.equal(clean(normalizeReviewText(input)), false);
  }
});

test("DOCX imports inline tabs and both breaks without paragraph tab definitions", async () => {
  const xml = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:body><w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="1440"/></w:tabs></w:pPr>
    <w:r><w:t>Agree\u00adment</w:t><w:tab/><w:t>A</w:t><w:br/></w:r>
    <w:hyperlink><w:r><w:t>Evidence</w:t><w:cr/><w:t>Approved</w:t></w:r></w:hyperlink>
    </w:p><w:p><w:r><w:t>Next paragraph</w:t></w:r></w:p></w:body></w:document>`;
  const file = new File(
    [zipSync({ "word/document.xml": strToU8(xml) })],
    "fictional.docx",
  );
  const imported = await readFile(file);
  assert.equal(imported, "Agreement\tA\nEvidence\nApproved\nNext paragraph");
  assert.equal(clean(imported), true);
});

test("text import also strips soft hyphen but preserves hidden controls for rejection", async () => {
  const text = await readFile(
    new File(["In\u00advoice\r\nA\u202eB"], "fictional.txt"),
  );
  assert.equal(text, "Invoice\nA\u202eB");
  assert.equal(clean(text), false);
});

test("Outlook plain text import normalizes the preview", async (t) => {
  const account = { homeAccountId: "fictional" };
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      body: { contentType: "text", content: "Re\u00adport\r\nApproved" },
    }),
  );
  const auth = {
    acquireTokenSilent: async () => ({ account, accessToken: "fictional" }),
  };
  assert.equal(
    await graphImport(auth, account, {}, "mail", { id: "fictional" }),
    "Report\nApproved",
  );
});

test("400, 422 and 429 produce distinct English and Latvian messages", () => {
  assert.match(reviewMessage(400, false), /format/i);
  assert.match(reviewMessage(422, false), /blocked/i);
  assert.match(reviewMessage(429, false), /too many requests/i);
  assert.match(reviewMessage(400, true), /formāts/i);
  assert.match(reviewMessage(422, true), /bloķēja saturu/i);
  assert.match(reviewMessage(429, true), /pārāk daudz pieprasījumu/i);
  for (const lv of [false, true])
    assert.equal(
      new Set([400, 422, 429].map((s) => reviewMessage(s, lv))).size,
      3,
    );
});
import { priority, spreadsheet, summarize } from "../results/pilot.js";
test("Order conflicting sections before single and repeated matches", () => {
  assert.deepEqual(
    [
      [1, 2],
      [1, 1],
      [2, 2],
    ].map(([support, sections]) => priority({ support, sections })),
    [0, 1, 2],
  );
});
test("CSV excludes source strings and rejects non-numeric expressions", () => {
  const row = {
    line: 1,
    label: "=1+1",
    evidence: "example",
    delta: "-4.00",
    variancePct: "—",
  };
  assert.equal(
    spreadsheet("finance.reconcile", [row]),
    "line,delta,variancePct\r\n1,-4.00,",
  );
  assert.throws(() =>
    spreadsheet("management.kpi", [{ ...row, delta: "-4+1" }]),
  );
});
test("Paired time includes losses and flags quality issues", () => {
  assert.deepEqual(
    summarize([
      { manual: 30, assisted: 35, correct: false },
      { manual: 30, assisted: 20, correct: true },
    ]),
    { seconds: 5, issues: 1, slower: 1 },
  );
});

import { GlobalWorkerOptions } from "pdfjs-dist";
import { globSync, readFileSync } from "node:fs";
import { parsers } from "prettier/plugins/babel";
import { catalog } from "../../../backend/catalog/catalog.mjs";
import { calculate } from "../../../backend/calculations/calculations.mjs";
import { formats, examplesLV } from "../results/reports.js";
import { messages } from "./input.js";

test("An actual textless PDF returns the bilingual scan error", async () => {
  GlobalWorkerOptions.workerSrc = import.meta
    .resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << >> >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += i + 1 + " 0 obj\n" + body + "\nendobj\n";
    return String(offset).padStart(10, "0") + " 00000 n \n";
  });
  const start = pdf.length;
  pdf +=
    "xref\n0 4\n0000000000 65535 f \n" +
    offsets.join("") +
    "trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n" +
    start +
    "\n%%EOF\n";
  await assert.rejects(readFile(new File([pdf], "fictional.pdf")), {
    status: "scanned",
  });
  assert.match(
    reviewMessage("scanned", false),
    /Scanned documents are not supported/,
  );
  assert.match(
    reviewMessage("scanned", true),
    /Skenēti dokumenti netiek atbalstīti/,
  );
});

test("Calculator messages use validated input positions in either language", () => {
  const cell = { row: 7, column: 3 };
  assert.match(reviewMessage(400, false, cell), /Row 7, column 3/);
  assert.match(reviewMessage(400, true, cell), /7\. rinda, 3\. kolonna/);
  assert.equal(
    reviewMessage(400, false, { row: "unsafe", column: 2 }),
    reviewMessage(400, false),
  );
});

test("English and Latvian message keys, tool names, labels and hints match", () => {
  function pair(values, key) {
    assert.equal(values?.length, 2, key);
    for (const i of [0, 1])
      assert.ok(typeof values[i] === "string" && values[i].trim(), key);
  }
  for (const key of ["fallback", "scanned", 2, 400, 403, 422, 429])
    pair(messages[key], String(key));
  for (const [key, value] of Object.entries(messages)) pair(value, key);
  for (const [id, , en, lv, labels, translated] of catalog) {
    pair([en, lv], id);
    if (!labels) {
      pair(formats[id], id);
      pair([translated, examplesLV[id]], id);
      assert.ok(clean(examplesLV[id], 40000), id);
      assert.ok(calculate(id, examplesLV[id]).length, id);
    } else {
      const a = labels.split("|"),
        b = translated.split("|");
      assert.equal(a.length, b.length, id);
      a.forEach((v, i) => pair([v, b[i]], id));
    }
  }
  // Existing React components express each translation as t(English, Latvian).
  let count = 0;
  const root = new URL("../../", import.meta.url);
  for (const file of globSync(["*.js", "src/**/*.js"], { cwd: root })) {
    if (!file.endsWith(".js") || file.endsWith(".test.js")) continue;
    const ast = parsers.babel.parse(readFileSync(new URL(file, root), "utf8"));
    function visit(node) {
      if (!node || typeof node !== "object") return;
      if (node.type === "CallExpression" && node.callee.name === "t") {
        count++;
        const key = file + " at " + node.start;
        assert.equal(node.arguments.length, 2, key);
        for (const arg of node.arguments) {
          assert.ok(
            ["StringLiteral", "BinaryExpression", "Identifier"].includes(
              arg.type,
            ),
            key,
          );
          if (arg.type === "StringLiteral") assert.ok(arg.value.trim(), key);
        }
      }
      for (const value of Object.values(node)) visit(value);
    }
    visit(ast.program);
  }
  assert.ok(count > 0, "No translation calls found");
});
