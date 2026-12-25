import { shift, timeline } from "./dates.mjs";
import type { Contract } from "../db/store";

export const offsets = [90, 30, 7, 1, 0];
export const defaultDays = [90, 30, 7];
export type ScheduleRecord = Pick<
  Contract,
  "id" | "vendor" | "end" | "notice" | "noticeMonths" | "renewal" | "renewalMonths"
>;
export function schedule(rows: ScheduleRecord[], days: number[], today: string) {
  return rows
    .flatMap((r) => {
      const t = timeline(r, today);
      return days
        .filter((n) => n <= t.remaining)
        .map((n) => ({
          id: r.id,
          vendor: r.vendor,
          deadline: t.date,
          send: shift(t.date, -n),
          end: r.end,
          lead: n,
          automatic: r.renewal === "automatic",
        }));
    })
    .sort(
      (a, b) =>
        a.send.localeCompare(b.send) ||
        a.deadline.localeCompare(b.deadline) ||
        a.id.localeCompare(b.id),
    );
}
export type Due = ReturnType<typeof schedule>;
export function digest(items: Due) {
  const lines = items.map((i) =>
    [
      i.vendor.replace(/[\r\n\t]+/g, " "),
      "Give notice by " +
        i.deadline +
        " (" +
        (i.lead === 0 ? "today" : i.lead === 1 ? "tomorrow" : "in " + i.lead + " days") +
        ")",
      "Term ends " + i.end + (i.automatic ? " · Automatic renewal" : ""),
    ].join("\n"),
  );
  return {
    subject:
      "PactLens • " +
      items.length +
      " notice deadline" +
      (items.length === 1 ? "" : "s") +
      " to review",
    text: [
      "Your contract reminders",
      ...lines,
      "Check the original terms, including any delivery requirements. Projected renewals are excluded.",
      "To change or stop these emails, open Reminders in your PactLens workspace.",
    ].join("\n\n"),
  };
}
