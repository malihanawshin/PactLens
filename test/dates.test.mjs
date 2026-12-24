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
