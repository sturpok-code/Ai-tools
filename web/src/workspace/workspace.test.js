import { calculate } from "../../../backend/calculations/calculations.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act } from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "https://example.test",
  pretendToBeVisual: true,
});
const { window } = dom;
for (const name of [
  "window",
  "document",
  "HTMLElement",
  "Element",
  "Node",
  "NodeFilter",
  "MutationObserver",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "location",
])
  globalThis[name] = window[name];
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.matchMedia = () => ({
  matches: false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
});
const { createRoot } = await import("react-dom/client");
const { App } = await import("./AppView.js");
after(() => window.close());

async function workspace(t, replies) {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const calls = [];
  const auth = {
    loginPopup: async () => ({ account: { username: "test@example.test" } }),
    acquireTokenSilent: async () => ({ accessToken: "mock" }),
    clearCache: t.mock.fn(async () => {}),
  };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, JSON.parse(options.body)]);
    assert.equal(options.headers.Authorization, "Bearer mock");
    if (url === "/access")
      return Response.json({
        available: ["finance.vat", "legal.clauses"],
        mode: "pilot",
      });
    const { task, source } = JSON.parse(options.body);
    if (task === "finance.vat" && !replies.length) {
      return Response.json({
        reviewRequired: true,
        items: calculate(task, source),
      });
    }
    const [status, body] = replies.shift();
    return Response.json(body, { status });
  });
  t.after(async () => {
    await act(async () => root.unmount());
    host.remove();
  });
  await act(async () =>
    root.render(
      React.createElement(App, { auth, scopes: ["mock"], config: {} }),
    ),
  );
  const click = async (label) => {
    const button = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === label,
    );
    assert.ok(
      button && !button.disabled,
      label + " unavailable: " + host.textContent.slice(0, 250),
    );
    await act(async () => button.click());
  };
  await click("Sign in with Microsoft");
  assert.match(host.textContent, /test@example.test/);
  return { host, click, calls, auth };
}

test("sign in, review an example, clear results and sign out", async (t) => {
  const { host, click, calls, auth } = await workspace(t, []);
  await click("Use example");
  const source = host.querySelector("#source").value;
  assert.ok(source.length);
  await click("Review text");
  assert.deepEqual(calls, [
    ["/access", {}],
    ["/review", { task: "finance.vat", source }],
  ]);
  assert.match(host.textContent, /Results · 2/);
  assert.match(host.textContent, /VAT 21\.00 · Gross 121\.00/);
  assert.match(
    host.textContent,
    /VAT 22\.05 · Gross 127\.05 · Possible duplicate/,
  );
  await click("Clear text and findings");
  assert.equal(host.querySelector("#source").value, "");
  assert.doesNotMatch(host.textContent, /Results ·/);
  await click("Clear local session");
  assert.equal(auth.clearCache.mock.callCount(), 1);
  assert.doesNotMatch(host.textContent, /test@example.test/);
});

test("import text, locate an input error, retry and clear revoked access", async (t) => {
  const { host, click, auth } = await workspace(t, [
    [400, { row: 2, column: 3 }],
    [403, {}],
  ]);
  const input = host.querySelector("input[type=file]");
  const text = "Example|INV|100|21\nExample|INV2|bad|21";
  Object.defineProperty(input, "files", {
    value: [new File([text], "example.txt")],
  });
  await act(async () => {
    input.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  assert.equal(host.querySelector("#source").value, text);
  await click("Review text");
  assert.match(host.textContent, /Row 2, column 3/);
  await click("Review text");
  assert.equal(host.querySelector("#source"), null);
  assert.match(host.textContent, /assigned role and license/);
  assert.equal(auth.clearCache.mock.callCount(), 1);
});

test("switching from a calculation to an AI task clears the document and findings", async (t) => {
  const { host, click, calls } = await workspace(t, []);
  await click("Use example");
  await click("Review text");
  assert.match(host.textContent, /VAT 21\.00 · Gross 121\.00/);
  assert.match(
    host.textContent,
    /VAT 22\.05 · Gross 127\.05 · Possible duplicate/,
  );
  const picker = host.querySelector("#task");
  await act(async () => {
    picker.value = "legal.clauses";
    picker.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  assert.equal(picker.value, "legal.clauses");
  assert.equal(host.querySelector("#source").value, "");
  assert.doesNotMatch(host.textContent, /VAT 21/);
  assert.equal(
    [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Review text",
    ).disabled,
    true,
  );
  assert.equal(calls.length, 2);
});

test("rate a disagreement and restore the source order without moving the rating", async (t) => {
  const { host, click } = await workspace(t, [
    [
      200,
      {
        reviewRequired: true,
        coverage: { ranges: [[1, 2]], lines: 2, models: ["mock"] },
        items: [
          {
            line: 1,
            label: "deadline",
            evidence: "Payment due by 1 January",
            sections: 2,
            support: 2,
          },
          {
            line: 2,
            label: "renewal",
            evidence: "Renewal every year",
            sections: 2,
            support: 1,
          },
        ],
      },
    ],
  ]);
  await act(async () => {
    const task = host.querySelector("#task");
    task.value = "legal.clauses";
    task.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  const source = host.querySelector("#source");
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      "value",
    ).set.call(source, "Payment due by 1 January\nRenewal every year");
    source.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  await click("Review text");
  await click("Check disagreements first");
  const ratings = () => [...host.querySelectorAll("section select")];
  assert.match(
    ratings()[0].closest("section").textContent,
    /Renewal every year/,
  );
  await act(async () => {
    const select = ratings()[0];
    select.value = "incorrect";
    select.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  await click("Restore original order");
  assert.match(
    ratings()[0].closest("section").textContent,
    /Payment due by 1 January/,
  );
  assert.deepEqual(
    ratings().map((s) => s.value),
    ["unreviewed", "incorrect"],
  );
});
