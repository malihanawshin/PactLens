import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, chunks, grounded, retrieve, evidencePrompt } from "../lib/retrieval";
import type { Contract } from "../db/store";

const today = "2028-09-10";
const row: Contract = {
  vendor: "River Studio",
  id: "a",
  annual: 1300.3,
  end: "2028-12-31",
  notice: 0,
  noticeMonths: 3,
  renewal: "automatic",
  renewalMonths: 12,
  subscription: null,
};
const rows = [row, { ...row, vendor: "Other Labs", id: "b", end: "2027-01-01" }];
const pages = chunks([
  {
    name: "sample.pdf",
    pages: [
      "Provider: River Studio",
      "Invoices must be paid within 14 days.",
      "Die Kündigungsfrist beträgt drei Monate.",
    ],
  },
]);
test("BM25 finds matching payment text and German notice evidence with page numbers", () => {
  assert.equal(retrieve("When are invoices payable?", pages)[0].page, 2);
  assert.equal(retrieve("What is the notice period?", pages)[0].page, 3);
  assert.equal(
    answer("Where is the governing jurisdiction?", rows, today, pages, "pdf").kind,
    "empty",
  );
});
test("exact costs and notice windows use active records and reveal their sources", () => {
  const spend = answer("What is my total annual spend?", rows, today, [], "records");
  assert.match(spend.text, /1,300.30/);
  assert.equal(spend.sources.length, 1);
  const deadlines = answer(
    "Which notice deadlines are within 30 days?",
    rows,
    today,
    [],
    "records",
  );
  assert.match(deadlines.text, /2028-09-30/);
  assert.doesNotMatch(deadlines.text, /Other Labs/);
  assert.equal(answer("Annual cost for Mystery Co?", rows, today, [], "records").kind, "empty");
});
test("PDF mode never mixes in private workspace records and prompts have bounded context", () => {
  const result = answer("When is payment due?", rows, today, pages, "pdf");
  assert.equal(result.sources.length, 1);
  assert.doesNotMatch(
    JSON.stringify(evidencePrompt("When is payment due?", result.sources)),
    /Other Labs|River Studio/,
  );
  assert.equal(answer("What is my total spend?", [], today, pages, "records").kind, "empty");
  const long = chunks([{ name: "long", pages: ["Invoice ".repeat(1200)] }]);
  assert.ok(long.every((s) => s.text.length <= 520 && s.page === 1));
  assert.equal(retrieve("payment", long).length, 4);
});
test("rejects generated drafts with invalid citations or unsupported numbers", () => {
  const evidence = [pages[1]];
  assert.ok(grounded("Pay within 14 days [1].", evidence));
  assert.ok(!grounded("Pay within 60 days [1].", evidence));
  assert.ok(!grounded("Pay within 14 days [2].", evidence));
  assert.ok(!grounded("Pay within 14 days.", evidence));
});
import { citedDraft } from "../lib/retrieval";
test("auto-citations require a unique match and supported facts", () => {
  assert.equal(
    citedDraft("Invoices must be paid within 14 days.", pages),
    "Invoices must be paid within 14 days. [2]",
  );
  assert.equal(citedDraft("Invoices must be paid within 15 days.", pages), undefined);
  assert.equal(
    citedDraft("Invoices must be paid within 14 days.", [pages[1], pages[1]]),
    undefined,
  );
  assert.equal(citedDraft("The supplier has unlimited liability. [1]", pages), undefined);
});
test("show the complete clause and keep surrounding negations", () => {
  const ref = [{ label: "p", text: "This contract does not renew automatically." }];
  assert.equal(
    citedDraft("Renew automatically.", ref),
    "This contract does not renew automatically. [1]",
  );
  assert.equal(citedDraft("This contract renews automatically. [1]", ref), undefined);
});
test("record selection scopes savings and prevents double counting", () => {
  const plan = {
    ...row,
    annual: 120,
    subscription: {
      product: "Fictional",
      category: "Other" as const,
      cycle: "monthly" as const,
      pricing: "seat" as const,
      priceCents: 500,
      purchased: 2,
      assigned: 1,
      minimum: 1,
    },
  };
  const result = answer("How much can I save on unused seats?", [plan], today, [], "records");
  assert.match(result.text, /€60/);
  assert.equal(result.sources.length, 1);
  assert.match(
    answer("What is my total annual spend?", [plan], today, [], "records").text,
    /€120 per year/,
  );
});
