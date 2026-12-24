const day = 86400000;
function midnight(date) {
  const ms = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(ms) || iso(ms) !== date) throw new RangeError("Invalid date");
  return ms;
}
function iso(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
export function shift(date, days) {
  if (!Number.isInteger(days)) throw new RangeError("Expected whole calendar days");
  return iso(midnight(date) + days * day);
}
export function deadline(end, notice, today) {
  if (notice < 0) throw new RangeError("Negative notice");
  const date = shift(end, -notice);
  return { date, remaining: (midnight(date) - midnight(today)) / day };
}
