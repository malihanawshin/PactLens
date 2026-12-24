import { useState } from "react";
import type { Contract } from "../db/store";
import { timeline } from "../lib/dates.mjs";
import { Evidence, type Review } from "./pdf-import";

export const format = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
type Terms = Pick<Contract, "notice" | "noticeMonths" | "renewal" | "renewalMonths" | "end">;
export function renewalLabel(r: Terms) {
  if (r.renewal === "manual") return "No auto-renewal";
  if (r.renewal !== "automatic") return "Renewal unknown";
  return r.renewalMonths ? "Auto-renews every " + r.renewalMonths + " mo" : "Auto-renews";
}
export function Explanation({ terms, today }: { terms: Terms; today: string }) {
  const result = timeline(terms, today);
  const next = result.projection;
  return (
    <div className="calculation">
      <small>GIVE NOTICE BY</small>
      <h3>{format(result.date)}</h3>
      <div>
        {format(terms.end)} − {result.period} = {format(result.date)}
      </div>
      <p>
        {result.clamped
          ? "The target month has no day " +
            terms.end.slice(-2) +
            ", so the last day of the month is used."
          : terms.noticeMonths
            ? "The same day of the month is used."
            : "Calendar days include weekends and holidays."}
      </p>
      <div>{renewalLabel(terms)}</div>
      {terms.renewal === "automatic" && (
        <p>
          {next ? (
            <>
              If renewed for {next.cycles} more {next.cycles === 1 ? "term" : "terms"}, the
              projected term ends {format(next.end)}. Projected notice date: {format(next.date)}.
            </>
          ) : terms.renewalMonths ? (
            "Projection outside the supported date range."
          ) : (
            "Add the renewal interval to project a future deadline."
          )}
        </p>
      )}
      {result.remaining < 0 && (
        <p role="alert">
          This notice date has passed. Check the current term before relying on a projection.
        </p>
      )}
    </div>
  );
}

export function TermsEditor({
  initial,
  review,
  today,
}: {
  initial?: Contract;
  review?: Review;
  today: string;
}) {
  const draft = review?.draft;
  const single = (key: keyof Review["draft"]) =>
    draft?.[key]?.length === 1 ? draft[key]![0] : undefined;
  const [end, setEnd] = useState(initial?.end ?? single("end")?.value ?? "");
  const [amount, setAmount] = useState(
    initial
      ? String(initial.noticeMonths ?? initial.notice)
      : review
        ? (single("notice")?.value ?? "")
        : "30",
  );
  const [unit, setUnit] = useState(
    initial?.noticeMonths ? "months" : (single("notice")?.unit ?? "days"),
  );
  const [renewal, setRenewal] = useState(initial?.renewal ?? single("renewal")?.value ?? "unknown");
  const [months, setMonths] = useState(
    initial?.renewalMonths?.toString() ??
      (single("renewal")?.value === "automatic" ? single("renewalMonths")?.value : "") ??
      "",
  );
  const monthly = unit === "months";
  const valid = (n: string, min: number, max: number) =>
    n !== "" && Number.isInteger(+n) && +n >= min && +n <= max;
  const interval = renewal === "automatic" ? months : "";
  return (
    <>
      <label>
        Term end date
        <input
          required
          type="date"
          min="1900-01-01"
          max="9999-12-31"
          name="end"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
        />
        {review && <Evidence items={draft?.end} />}
      </label>
      <div className="notice-fields">
        <label>
          Notice period
          <input
            required
            name="notice"
            type="number"
            min={monthly ? 1 : 0}
            max={monthly ? 120 : 3650}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label>
          Unit
          <select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
            <option value="days">Calendar days</option>
            <option value="months">Calendar months</option>
          </select>
        </label>
      </div>
      {review && <Evidence items={draft?.notice} />}
      <label>
        Automatic renewal
        <select name="renewal" value={renewal} onChange={(e) => setRenewal(e.target.value)}>
          <option value="unknown">Unknown / check clause</option>
          <option value="automatic">Yes</option>
          <option value="manual">No</option>
        </select>
        {review && <Evidence items={draft?.renewal} />}
      </label>
      {renewal === "automatic" && (
        <label>
          Renewal interval in months (optional)
          <input
            name="renewalMonths"
            type="number"
            min="1"
            max="120"
            value={months}
            onChange={(e) => setMonths(e.target.value)}
            placeholder="Leave blank if unknown"
          />
          {review && <Evidence items={draft?.renewalMonths} />}
        </label>
      )}
      {end >= "1900-01-01" &&
        end.length === 10 &&
        valid(amount, monthly ? 1 : 0, monthly ? 120 : 3650) &&
        (!interval || valid(interval, 1, 120)) && (
          <Explanation
            today={today}
            terms={{
              end,
              notice: monthly ? 0 : +amount,
              noticeMonths: monthly ? +amount : null,
              renewal: renewal as Contract["renewal"],
              renewalMonths: interval ? +interval : null,
            }}
          />
        )}
    </>
  );
}
