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

// Shift once from the original anchor. Chaining monthly shifts can drift after February.
export function calendarShift(anchor, months) {
  if (!Number.isInteger(months)) throw new RangeError("Expected whole months");
  const source = new Date(midnight(anchor));
  const y = source.getUTCFullYear(),
    m = source.getUTCMonth() + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const target = Date.UTC(y, m, Math.min(source.getUTCDate(), last));
  if (!Number.isFinite(target) || new Date(target).getUTCFullYear() > 9999)
    throw new RangeError("Date out of range");
  return iso(target);
}

/** @param {{end:string,notice:number,noticeMonths?:number|null,renewal?:string,renewalMonths?:number|null}} terms
 * @param {string} today */
export function timeline(
  { end, notice, noticeMonths = null, renewal = "unknown", renewalMonths = null },
  today,
) {
  const byMonths = noticeMonths !== null;
  const count = byMonths ? noticeMonths : notice;
  if (!Number.isInteger(count) || count < (byMonths ? 1 : 0) || count > (byMonths ? 120 : 3650))
    throw new RangeError("Invalid notice period");
  const subtract = (anchor) => (byMonths ? calendarShift(anchor, -count) : shift(anchor, -count));
  const date = subtract(end);
  const remaining = (midnight(date) - midnight(today)) / day;
  let projection = null;
  if (renewal === "automatic" && renewalMonths !== null) {
    if (!Number.isInteger(renewalMonths) || renewalMonths < 1 || renewalMonths > 120)
      throw new RangeError("Invalid renewal interval");
    // Find the first upcoming notice after the recorded term without mutating that term.
    const monthIndex = (s) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7));
    let cycles = Math.max(1, Math.floor((monthIndex(today) - monthIndex(date)) / renewalMonths));
    while (monthIndex(end) + cycles * renewalMonths < 120000) {
      const nextEnd = calendarShift(end, cycles * renewalMonths);
      const nextDate = subtract(nextEnd);
      if (nextDate >= today) {
        projection = { end: nextEnd, date: nextDate, cycles };
        break;
      }
      cycles++;
    }
  }
  return {
    date,
    remaining,
    projection,
    clamped: byMonths && date.slice(-2) !== end.slice(-2),
    period: count + " " + (byMonths ? "month" : "day") + (count === 1 ? "" : "s"),
  };
}
