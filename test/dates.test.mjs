import test from "node:test";
import assert from "node:assert/strict";
import { deadline } from "../lib/dates.mjs";

test("includes deadlines falling today", () => {
  assert.deepEqual(deadline("2027-01-15", 30, "2026-12-16"), { date: "2026-12-16", remaining: 0 });
});
test("handles leap days", () => {
  assert.equal(deadline("2028-03-01", 1, "2028-02-28").date, "2028-02-29");
});
test("past deadlines stay negative", () => {
  assert.equal(deadline("2027-04-01", 0, "2027-04-02").remaining, -1);
});
test("rejects invalid dates and notice periods", () => {
  for (const [end, n] of [
    ["2027-02-29", 1],
    ["2027-03-01", -1],
    ["2027-03-01", 0.5],
  ])
    assert.throws(() => deadline(end, n, "2027-01-01"), RangeError);
});

import { timeline, calendarShift } from "../lib/dates.mjs";
test("calendar months clamp to the last valid day without month drift", () => {
  assert.equal(calendarShift("2027-12-31", -3), "2027-09-30");
  assert.equal(calendarShift("2028-03-31", -1), "2028-02-29");
  assert.equal(calendarShift("2027-03-31", -1), "2027-02-28");
  assert.equal(calendarShift("2027-02-28", -1), "2027-01-28");
  assert.equal(calendarShift("2028-01-15", -3), "2027-10-15");
});
test("missed notice remains visible while projections keep the original anchor", () => {
  const r = timeline(
    { end: "2028-01-31", notice: 0, noticeMonths: 1, renewal: "automatic", renewalMonths: 1 },
    "2028-02-01",
  );
  assert.equal(r.date, "2027-12-31");
  assert.ok(r.remaining < 0);
  assert.deepEqual(r.projection, { end: "2028-03-31", date: "2028-02-29", cycles: 2 });
});
test("legacy records default to days and do not assume renewal", () => {
  const r = timeline({ end: "2028-03-31", notice: 30 }, "2028-03-01");
  assert.equal(r.date, "2028-03-01");
  assert.equal(r.projection, null);
  assert.equal(r.remaining, 0);
});
