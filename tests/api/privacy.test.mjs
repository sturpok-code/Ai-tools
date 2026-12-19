import test from "node:test";
import assert from "node:assert/strict";
import { redactContacts } from "../../backend/review/review.mjs";
test("privacy patterns preserve line mapping", () => {
  const input = "demo@example.invalid\n+371 20000000\n20000000\n000000-00000\nLV00TEST0000000000000";
  assert.equal(redactContacts(input), "[email]\n[phone]\n[phone]\n[personal-id]\n[iban]");
});
test("ordinary text remains unchanged", () => {
  assert.equal(redactContacts("Review section 12\nTotal 150 EUR"), "Review section 12\nTotal 150 EUR");
});

import { openHistory } from "../../backend/operations/history.mjs";
test("subject rights isolate users", () => {
 const db = openHistory(":memory:", "tenant-a", {MI_HISTORY_KEY:"ab".repeat(32)});
 try {
  db.record("subject-a","finance.test",1);
  db.record("subject-b","finance.test",2);
  assert.equal(db.exportSubject("subject-a").length,1);
  assert.equal(db.eraseSubject("subject-a"),1);
  assert.equal(db.exportSubject("subject-a").length,0);
  assert.equal(db.exportSubject("subject-b").length,1);
  assert.equal(db.eraseSubject("subject-a"),0);
 } finally { db.close(); }
});

import { classifyPrivacy, privacyAllowed } from "../../backend/policy/privacy-policy.mjs";
test("restricted labelled synthetic fields are denied", () => {
 assert.equal(privacyAllowed("Medical diagnosis: fictional"), false);
 assert.equal(privacyAllowed("Pacienta diagnoze: fictional"), false);
 assert.equal(privacyAllowed("Review medical diagnosis policy"), true);
 assert.deepEqual(classifyPrivacy("demo@example.invalid").indicators, ["email"]);
});
