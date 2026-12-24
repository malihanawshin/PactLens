import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extract } from "../lib/extract";
import { readPdf } from "../lib/pdf";

test("two-page PDF distinguishes end from effective date and cancellation from payment", async () => {
  const pages = await readPdf(
    new Blob([new Uint8Array(readFileSync("public/pactlens-sample.pdf"))]),
  );
  assert.equal(pages.length, 2);
  const draft = extract(pages);
  assert.equal(draft.vendor?.[0].value, "Willow Peak Systems GmbH");
  assert.equal(draft.end?.[0].value, "2028-12-31");
  assert.equal(draft.annual?.[0].value, "2400");
  assert.equal(draft.notice?.length, 1);
  assert.equal(draft.notice[0].value, "3");
  assert.equal(draft.notice[0].unit,"months")
  assert.equal(draft.renewal?.[0].value,"automatic")
  assert.equal(draft.renewalMonths?.[0].value,"12")
  assert.equal(draft.notice[0].page, 2);
  assert.match(draft.notice[0].quote, /written notice/);
});
test("German dates, prices and notice periods", () => {
  const d = extract([
    "Anbieter: Winter GmbH\nJahresgebühr: 1.234,56 EUR\nVertragsende: 29.02.2028\nKündigungsfrist: 45 Tage",
  ]);
  assert.equal(d.vendor?.[0].value, "Winter GmbH");
  assert.equal(d.end?.[0].value, "2028-02-29");
  assert.equal(d.annual?.[0].value, "1234.56");
  assert.equal(d.notice?.[0].value, "45");
});
test("retains contradictory dates with separate sources", () => {
  const d = extract(["Term ends on 2028-12-01", "Expiration date: 2029-01-15"]);
  assert.deepEqual(
    d.end?.map((x) => x.value),
    ["2028-12-01", "2029-01-15"],
  );
});
test("ignores unsupported time units, fees and invalid dates", () => {
  assert.deepEqual(
    extract([
      "Notice period: 10 business days\nAnnual cost: USD 80\nMonthly fee: 100 EUR\nVertragsende: 31.02.2028\nKündigungsfrist: 3 Wochen\nPayment due within 14 days",
    ]),
    {},
  );
});
test("invalid and oversized files are rejected before parsing", async () => {
  await assert.rejects(readPdf(new Blob(["hello"])), /not a PDF/);
  await assert.rejects(readPdf(new Blob([new Uint8Array(10500000)])), /10 MB/);
});
test("separates automatic extension from the cancellation period", () => {
  for (const line of [
    "Automatically renews for one year unless cancelled with three months' written notice.",
    "Der Vertrag verlängert sich automatisch um 12 Monate, Kündigungsfrist: 3 Monate.",
  ]) {
    const d = extract([line]);
    assert.equal(d.notice?.[0].value, "3");
    assert.equal(d.notice?.[0].unit, "months");
    assert.equal(d.renewal?.[0].value, "automatic");
    assert.equal(d.renewalMonths?.[0].value, "12");
  }
});
test("negated or conditional renewal language never implies certain renewal", () => {
  for (const text of [
    "Does not renew automatically",
    "Keine automatische Verlängerung",
    "This may automatically renew for 12 months.",
  ]) {
    const d = extract([text]);
    assert.notEqual(d.renewal?.[0].value, "automatic");
    assert.equal(d.renewalMonths, undefined);
  }
});
