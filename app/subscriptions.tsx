"use client";
import { useState } from "react";
import { Wallet, Users, TrendingDown, Plus } from "lucide-react";
import type { Contract } from "../db/store";
import {
  analytics,
  annualCost,
  opportunity,
  categories,
  euro,
  planSchema,
  type Plan,
} from "../lib/spend";
import { format } from "./terms";
import { timeline } from "../lib/dates.mjs";

export function pricingData(form: FormData) {
  if (!form.has("saas")) return { annual: Number(form.get("annual")), subscription: null };
  const subscription = planSchema.parse({
    product: form.get("product"),
    category: form.get("category"),
    cycle: form.get("cycle"),
    pricing: form.get("pricing"),
    priceCents: Math.round(Number(form.get("price")) * 100),
    purchased: Number(form.get("purchased")),
    assigned: Number(form.get("assigned")),
    minimum: Number(form.get("minimum")),
  });
  return { subscription, annual: annualCost(subscription) / 100 };
}

export function Pricing({
  initial,
  annual,
  start,
}: {
  initial?: Plan | null;
  annual: number | string;
  start: boolean;
}) {
  const [enabled, setEnabled] = useState(!!initial || start);
  const [pricing, setPricing] = useState(initial?.pricing ?? (annual !== "" ? "flat" : "seat"));
  const [cycle, setCycle] = useState(initial?.cycle ?? (annual !== "" ? "annual" : "monthly"));
  const [price, setPrice] = useState(String(initial ? initial.priceCents / 100 : annual));
  const [count, setCount] = useState(String(initial?.purchased ?? 1));
  const [used, setUsed] = useState(String(initial?.assigned ?? 1));
  const [minimum, setMinimum] = useState(String(initial?.minimum ?? 0));
  const calc = {
    priceCents: Math.round(+price * 100),
    pricing,
    cycle,
    purchased: +count,
    assigned: +used,
    minimum: pricing === "seat" ? +minimum : 0,
  };
  const total = annualCost(calc);
  const estimate = opportunity(calc);
  const ready =
    !!price &&
    +count >= 1 &&
    !!used &&
    +used <= +count &&
    calc.minimum <= +count &&
    +used >= 0 &&
    +price >= 0;
  return (
    <>
      <label className="confirm">
        <input
          type="checkbox"
          name="saas"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        Track as SaaS subscription
      </label>
      {!enabled ? (
        <label>
          Annual cost (€)
          <input
            required
            type="number"
            min="0"
            max="999999999"
            step="0.01"
            name="annual"
            defaultValue={annual}
          />
        </label>
      ) : (
        <fieldset className="plan-fields">
          <legend>Subscription details</legend>
          <label>
            Product or plan
            <input
              name="product"
              required
              maxLength={80}
              pattern=".*[^ ].*"
              defaultValue={initial?.product}
              placeholder="e.g. Studio Pro"
            />
          </label>
          <label>
            Category
            <select name="category" defaultValue={initial?.category ?? "Other"}>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="pair">
            <label>
              Billing cycle
              <select
                name="cycle"
                value={cycle}
                onChange={(e) => {
                  setCycle(e.target.value as Plan["cycle"]);
                  setPrice("");
                }}
              >
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </select>
            </label>
            <label>
              Pricing
              <select
                name="pricing"
                value={pricing}
                onChange={(e) => {
                  setPricing(e.target.value as Plan["pricing"]);
                  setPrice("");
                }}
              >
                <option value="seat">Per seat</option>
                <option value="flat">Flat rate</option>
              </select>
            </label>
          </div>
          <label>
            {cycle === "monthly" ? "Monthly" : "Annual"}{" "}
            {pricing === "seat" ? "price per seat" : "plan total"} (€)
            <input
              name="price"
              type="number"
              required
              min={0}
              step="0.01"
              max={
                999999999 /
                (cycle === "monthly" ? 12 : 1) /
                (pricing === "seat" ? Math.max(1, +count) : 1)
              }
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <div className="pair">
            <label>
              Seats purchased
              <input
                name="purchased"
                type="number"
                min={1}
                max={1000000}
                required
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
            </label>
            <label>
              Assigned
              <input
                type="number"
                name="assigned"
                required
                min={0}
                max={count}
                value={used}
                onChange={(e) => setUsed(e.target.value)}
              />
            </label>
          </div>
          {pricing === "seat" && (
            <label>
              Minimum required seats
              <input
                name="minimum"
                type="number"
                min={0}
                max={count}
                required
                value={minimum}
                onChange={(e) => setMinimum(e.target.value)}
              />
            </label>
          )}
          {ready ? (
            <div className="summary">
              {euro(total)} per year · {euro(estimate.savings)} potential annual savings
            </div>
          ) : (
            <p>
              Enter the price and seat counts. Assigned and minimum seats cannot exceed purchased
              seats.
            </p>
          )}
        </fieldset>
      )}
    </>
  );
}

export function Subscriptions({
  rows,
  today,
  demo,
  edit,
  add,
  disabled,
}: {
  rows: Contract[];
  today: string;
  demo: boolean;
  edit: (r: Contract) => void;
  add: () => void;
  disabled: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [link, setLink] = useState("");
  const [cuts, setCuts] = useState<Record<string, number>>({});
  const report = analytics(rows, today);
  const unlinked = rows.filter((r) => !r.subscription);
  const visible = report.inventory.filter(
    (r) =>
      (filter === "All" || filter === r.plan.category) &&
      [r.vendor, r.plan.product].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const reduction = report.opportunities.reduce(
    (sum, r) => sum + Math.min(cuts[r.id] ?? r.removable, r.removable) * r.perSeat,
    0,
  );
  const unused = report.purchased - report.assigned;
  return (
    <div className="subscriptions">
      <section>
        <div>
          <small>{demo ? "DEMO WORKSPACE" : "MY WORKSPACE"}</small>
          <h1>Subscriptions</h1>
        </div>
        {!demo && (
          <button disabled={disabled} onClick={add}>
            <Plus size={18} />
            Add subscription
          </button>
        )}
      </section>
      <p>
        {demo ? "Explore fictional plans and try different seat counts below. " : ""}Active SaaS
        plans are included in contract spend. Billing and renewal intervals can differ.
      </p>
      {!demo && unlinked.length > 0 && (
        <div className="convert">
          <select
            aria-label="Existing contract"
            disabled={disabled}
            value={link}
            onChange={(e) => setLink(e.target.value)}
          >
            <option value="">Choose an existing contract</option>
            {unlinked.map((r) => (
              <option value={r.id} key={r.id}>
                {r.vendor} · {format(r.end)} · {euro(Math.round(r.annual * 100))}
              </option>
            ))}
          </select>
          <button
            className="switch"
            disabled={disabled || !link}
            onClick={() => {
              const r = unlinked.find((r) => r.id === link);
              if (r) edit(r);
              setLink("");
            }}
          >
            Add SaaS details
          </button>
        </div>
      )}
      <div className="stats">
        <article>
          <Wallet />
          Annual SaaS spend<b>{euro(report.total)}</b>
          <div>{euro(report.total / 12)} monthly average</div>
        </article>
        <article>
          <Users />
          Seats assigned
          <b>
            {report.assigned} / {report.purchased}
          </b>
          <div>
            {unused} unassigned across {report.active.length} active{" "}
            {report.active.length === 1 ? "plan" : "plans"}
          </div>
        </article>
        <article>
          <TrendingDown />
          Potential annual savings<b>{euro(report.savings)}</b>
          <div>
            {report.removable} {report.removable === 1 ? "seat" : "seats"} to review
          </div>
        </article>
      </div>
      {report.active.length > 0 && (
        <div className="insights">
          <div className="panel">
            <h2>Annual spend by category</h2>
            {report.breakdown.map(([label, amount], i) => (
              <div className="bar" key={label}>
                <div>
                  {label}
                  <span>{euro(amount)}</span>
                </div>
                <div className="track">
                  <div
                    style={{
                      width: (report.total ? (100 * amount) / report.total : 0) + "%",
                      background: ["#5644c8", "#209988", "#e1a34b", "#7783ce"][i % 4],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="panel">
            <h2>Seat savings simulator</h2>
            {report.opportunities.length === 0 ? (
              <p>
                No paid seats above the assigned or minimum count. Flat plans have no per-seat
                savings.
              </p>
            ) : (
              <>
                <p>
                  Adjust seats to remove at renewal. This estimate does not change any contract.
                </p>
                {report.opportunities.map((r) => {
                  const n = Math.min(cuts[r.id] ?? r.removable, r.removable);
                  const t = timeline(r, today);
                  return (
                    <div key={r.id} className="scenario">
                      <label>
                        {r.plan.product} · {n} × {euro(r.perSeat)} / year{" "}
                        <span>{euro(n * r.perSeat)}</span>
                        <input
                          type="range"
                          min={0}
                          max={r.removable}
                          value={n}
                          aria-label={"Seats to remove from " + r.plan.product}
                          onChange={(e) => setCuts({ ...cuts, [r.id]: Number(e.target.value) })}
                        />
                      </label>
                      <div>
                        {r.plan.assigned} assigned · {r.plan.minimum} minimum ·{" "}
                        {t.remaining < 0 ? "Notice passed" : "Notice by " + format(t.date)}
                      </div>
                    </div>
                  );
                })}
                <div className="summary" aria-live="polite">
                  Save {euro(reduction)} per year · New annual spend{" "}
                  {euro(report.total - reduction)}
                </div>
                <p>
                  Assumes unchanged per-seat prices and at least one retained seat. Confirm
                  reductions with the vendor.
                </p>
              </>
            )}
          </div>
        </div>
      )}
      <div className="panel">
        <section>
          <h2>Plans ({visible.length})</h2>
          <div className="convert">
            <input
              aria-label="Search plans"
              placeholder="Search product or vendor"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Filter by category"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="All">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </section>
        {visible.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Product",
                    "Category",
                    "Rate",
                    "Assigned",
                    "Annual cost",
                    "Term ends",
                    ...(!demo ? ["Manage"] : []),
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.plan.product}
                      <div className="subtle">{r.vendor}</div>
                    </td>
                    <td>{r.plan.category}</td>
                    <td>
                      {euro(r.plan.priceCents)} / {r.plan.cycle === "monthly" ? "mo" : "yr"}
                      <div className="subtle">
                        {r.plan.pricing === "seat" ? "Per seat" : "Flat rate"}
                      </div>
                    </td>
                    <td>
                      {r.plan.assigned} / {r.plan.purchased}
                    </td>
                    <td>{euro(annualCost(r.plan))}</td>
                    <td>
                      {format(r.end)}
                      {!r.active && <div className="subtle">Ended · excluded</div>}
                    </td>
                    {!demo && (
                      <td>
                        <button className="switch" disabled={disabled} onClick={() => edit(r)}>
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {report.inventory.length
              ? "No matching plans."
              : "Add a subscription or choose an existing contract to start tracking costs."}
          </p>
        )}
      </div>
    </div>
  );
}
