"use client";

import { useEffect, useRef, useState } from "react";
import { Aperture, CalendarClock, Files, Plus, Search, Trash2, Wallet, X } from "lucide-react";
import { Explanation, TermsEditor, format, renewalLabel } from "./terms";
import { timeline, shift } from "../lib/dates.mjs";

import { ImportPdf, Evidence, type Review } from "./pdf-import";
import { Pricing, Subscriptions, pricingData } from "./subscriptions";
import { Reminders } from "./reminders";
import { Assistant } from "./assistant";
import { SignOut } from "./identity";
import type { Contract } from "../db/store";
import { listContracts, createContract, removeContract, updateContract } from "./actions";
const key = "pactlens.records.v1";
const todayLocal = () => new Date().toLocaleDateString("sv-SE");
const money = (n: number) =>
  n.toLocaleString("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: 0 });
function samples(today: string): Contract[] {
  const plans: Contract["subscription"][] = [
    {
      product: "Cloud Pro",
      category: "Infrastructure",
      pricing: "seat",
      cycle: "monthly",
      priceCents: 3500,
      purchased: 20,
      assigned: 15,
      minimum: 17,
    },
    {
      product: "Studio Plus",
      category: "Design",
      pricing: "seat",
      cycle: "annual",
      priceCents: 21600,
      purchased: 10,
      assigned: 8,
      minimum: 5,
    },
    null,
    {
      product: "CRM Team",
      category: "Sales",
      pricing: "seat",
      cycle: "monthly",
      priceCents: 2500,
      purchased: 20,
      assigned: 19,
      minimum: 0,
    },
    {
      product: "Docs Unlimited",
      category: "Productivity",
      pricing: "flat",
      cycle: "annual",
      priceCents: 96000,
      purchased: 30,
      assigned: 18,
      minimum: 0,
    },
  ];
  return ["Northstar Cloud", "Forma Studio", "Orbit Analytics", "Helio CRM", "Papertrail Docs"].map(
    (vendor, i) => ({
      id: String(i),
      subscription: plans[i],
      vendor,
      annual: [8400, 2160, 4800, 6000, 960][i],
      end: shift(today, [35, 49, 102, 125, 240][i]),
      notice: [30, 0, 60, 30, 0][i],
      noticeMonths: [null, 1, null, null, 3][i],
      renewal: i === 2 ? "manual" : i === 3 ? "unknown" : "automatic",
      renewalMonths: [12, 6, null, null, 12][i],
    }),
  );
}

export default function Dashboard({
  account,
  preview = false,
}: {
  account?: string;
  preview?: boolean;
}) {
  const cloud = account !== undefined;
  const [tab, setTab] = useState("contracts");
  const [asPlan, setAsPlan] = useState(false);
  const [busy, setBusy] = useState(cloud);
  const [failed, setFailed] = useState(false);
  const [today, setToday] = useState("");
  const [records, setRecords] = useState<Contract[]>([]);
  const [demo, setDemo] = useState(true);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [review, setReview] = useState<Review>();
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<Contract>();
  const [selected, setSelected] = useState<Contract>();
  const detail = useRef<HTMLDialogElement>(null);
  function openForm(data?: Review, record?: Contract, plan = false) {
    setAsPlan(plan);
    setEditing(record);
    setReview(data);
    setFormKey((k) => k + 1);
    setError("");
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  function suggestion(field: keyof Review["draft"]) {
    const items = review?.draft[field];
    return items?.length === 1 ? items[0].value : "";
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const syncTab = () => setTab(location.hash.slice(1) || "contracts");
    syncTab();
    window.addEventListener("hashchange", syncTab);
    setToday(todayLocal());
    let current = true;
    if (cloud) {
      listContracts()
        .then((rows) => {
          if (current) {
            setRecords(rows);
            setDemo(false);
          }
        })
        .catch(() => {
          if (current) {
            setFailed(true);
            setError("Could not load contracts. Refresh to retry.");
          }
        })
        .finally(() => {
          if (current) setBusy(false);
        });
    } else if (!preview)
      try {
        const saved = localStorage.getItem(key);
        if (saved) {
          setRecords(JSON.parse(saved));
          setDemo(false);
        }
      } catch {
        setError("Browser storage unavailable. Changes may be lost on refresh.");
      }
    const timer = setInterval(() => setToday(todayLocal()), 60000);
    return () => {
      current = false;
      window.removeEventListener("hashchange", syncTab);
      clearInterval(timer);
    };
  }, [cloud, preview]);
  function save(next: Contract[]) {
    setRecords(next);
    if (cloud) return;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setError("Changes are temporary because browser storage is unavailable.");
    }
  }
  if (!today) return <main>Loading PactLens…</main>;
  const rows = (demo ? samples(today) : records)
    .map((r) => ({ ...r, ...timeline(r, today) }))
    .sort((a, b) => a.remaining - b.remaining);
  const visible = rows.filter((r) => r.vendor.toLowerCase().includes(query.trim().toLowerCase()));
  const active = rows.filter((r) => r.end >= today);
  return (
    <>
      <header>
        <nav>
          <strong>
            <Aperture size={28} /> PactLens
          </strong>
          {preview ? (
            <a href="/">Open PactLens</a>
          ) : (
            <div className="account">
              {account && <span>{account}</span>}
              <button
                className="switch"
                onClick={() => {
                  setDemo(!demo);
                  setQuery("");
                }}
              >
                {demo ? "My workspace" : "View demo"}
              </button>
              {cloud && <SignOut />}
            </div>
          )}
        </nav>
      </header>
      <main>
        <div className="views" role="group" aria-label="Workspace view">
          <button
            aria-pressed={tab === "contracts"}
            onClick={() => {
              location.hash = "contracts";
              setTab("contracts");
            }}
          >
            Contracts
          </button>
          <button
            aria-pressed={tab === "subscriptions"}
            onClick={() => {
              location.hash = "subscriptions";
              setTab("subscriptions");
            }}
          >
            Subscriptions
          </button>
          <button
            aria-pressed={tab === "assistant"}
            onClick={() => {
              location.hash = "assistant";
              setTab("assistant");
            }}
          >
            Assistant
          </button>
          <button
            aria-pressed={tab === "reminders"}
            onClick={() => {
              location.hash = "reminders";
              setTab("reminders");
            }}
          >
            Reminders
          </button>
        </div>
        {tab === "reminders" ? (
          busy || failed ? (
            <p role="status">{error || "Loading workspace…"}</p>
          ) : (
            <Reminders
              key={String(demo)}
              rows={rows}
              account={demo ? undefined : account}
              demo={demo}
            />
          )
        ) : tab === "assistant" ? (
          busy || failed ? (
            <p role="status">{error || "Loading workspace…"}</p>
          ) : (
            <Assistant key={String(demo)} rows={rows} today={today} demo={demo} />
          )
        ) : tab === "subscriptions" ? (
          <>
            {error && <p role="alert">{error}</p>}
            <Subscriptions
              key={String(demo) + formKey}
              rows={rows}
              demo={demo}
              today={today}
              disabled={busy || failed}
              add={() => openForm(undefined, undefined, true)}
              edit={(r) => openForm(undefined, r, true)}
            />
          </>
        ) : (
          <>
            <section>
              <div>
                <small>{demo ? "DEMO WORKSPACE" : "MY WORKSPACE"}</small>
                <h1>Contract overview</h1>
              </div>
              <div className="account">
                <ImportPdf disabled={busy || failed} review={openForm} />
                {!preview && (
                  <button disabled={busy || failed} onClick={() => openForm()}>
                    <Plus size={18} /> Add contract
                  </button>
                )}
              </div>
            </section>
            <p>
              {preview
                ? "Explore fictional contracts and their notice deadlines."
                : demo
                  ? "Exploring sample data. New contracts go to your personal workspace."
                  : cloud
                    ? "Your contracts are saved to your PactLens account."
                    : "Your entries are stored only in this browser."}
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="stats">
              <article>
                <Wallet />
                Annual spend
                <b>{money(active.reduce((sum, r) => sum + Math.round(r.annual * 100), 0) / 100)}</b>
              </article>
              <article>
                <Files />
                Active contracts<b>{active.length}</b>
              </article>
              <article>
                <CalendarClock />
                Notice due within 30 days
                <b>{rows.filter((r) => r.remaining >= 0 && r.remaining <= 30).length}</b>
              </article>
            </div>
            <div className="panel">
              <section>
                <h2>Notice deadlines</h2>
                <label className="search">
                  <Search size={17} />
                  <input
                    aria-label="Search vendors"
                    placeholder="Search vendors"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              </section>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Vendor",
                        "Annual cost",
                        "Term ends",
                        "Notice",
                        "Give notice by",
                        "Status",
                      ].map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                      {!demo && <th>Remove</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <span className={"avatar a" + (r.vendor.charCodeAt(0) % 4)}>
                            {r.vendor[0].toUpperCase()}
                          </span>
                          {r.vendor}
                          <div className="renewal">{renewalLabel(r)}</div>
                        </td>
                        <td>{money(r.annual)}</td>
                        <td>{format(r.end)}</td>
                        <td>{r.period}</td>
                        <td>
                          <button
                            className="date-link"
                            aria-label={"Explain deadline for " + r.vendor}
                            onClick={() => {
                              setSelected(r);
                              detail.current?.showModal();
                            }}
                          >
                            {format(r.date)}
                          </button>
                        </td>
                        <td>
                          <span
                            className={
                              r.remaining <= 7 ? "hot" : r.remaining <= 30 ? "soon" : "later"
                            }
                          >
                            {r.end < today
                              ? "Term ended"
                              : r.remaining < 0
                                ? "Notice passed"
                                : r.remaining === 0
                                  ? "Due today"
                                  : r.remaining === 1
                                    ? "1 day left"
                                    : r.remaining + " days left"}
                          </span>
                        </td>
                        {!demo && (
                          <td>
                            <button
                              className="icon"
                              aria-label={"Remove " + r.vendor}
                              disabled={busy}
                              onClick={async () => {
                                if (!confirm("Remove " + r.vendor + "?")) return;
                                setBusy(true);
                                try {
                                  if (cloud && !(await removeContract(r.id)))
                                    throw Error("Contract unavailable");

                                  save(records.filter((x) => x.id !== r.id));
                                } catch {
                                  setError("Could not remove the contract. Refresh to check.");
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!visible.length && (
                <p>
                  {rows.length
                    ? "No matching vendors."
                    : "Add your first contract to see its notice deadline."}
                </p>
              )}
            </div>
            <p>
              Select a notice date to see the calculation. Check the original clause for special
              rules.
            </p>
          </>
        )}
      </main>
      <dialog ref={detail} aria-label="Deadline calculation">
        <section>
          <h2>{selected?.vendor}</h2>
          <button className="icon" aria-label="Close" onClick={() => detail.current?.close()}>
            <X />
          </button>
        </section>
        {selected && <Explanation terms={selected} today={today} />}
        {!demo && selected && (
          <button
            disabled={busy}
            onClick={() => {
              detail.current?.close();
              openForm(undefined, selected);
            }}
          >
            Edit contract
          </button>
        )}
      </dialog>
      <dialog
        ref={dialog}
        className="review"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => setReview(undefined)}
      >
        <form
          key={formKey}
          onSubmit={async (e) => {
            e.preventDefault();
            if (preview || busy) return;
            const form = e.currentTarget;
            const data = new FormData(form);
            setBusy(true);
            setError("");
            try {
              const value = {
                vendor: String(data.get("vendor")).trim(),
                ...pricingData(data),
                end: String(data.get("end")),
                notice: data.get("unit") === "days" ? Number(data.get("notice")) : 0,
                noticeMonths: data.get("unit") === "months" ? Number(data.get("notice")) : null,
                renewal: data.get("renewal") as Contract["renewal"],
                renewalMonths: Number(data.get("renewalMonths")) || null,
              };
              const row = cloud
                ? editing
                  ? await updateContract(editing.id, value)
                  : await createContract(value)
                : { ...value, id: editing?.id ?? crypto.randomUUID() };
              save(
                editing ? records.map((r) => (r.id === editing.id ? row : r)) : [...records, row],
              );
              setDemo(false);
              setQuery("");
              form.reset();
              dialog.current?.close();
            } catch {
              setError("Save failed. Refresh to check your sign-in and try again.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <section>
            <h2>
              {review
                ? "Review contract"
                : asPlan
                  ? editing
                    ? "Edit subscription"
                    : "Add subscription"
                  : editing
                    ? "Edit contract"
                    : "Add contract"}
            </h2>
            <button
              className="icon"
              type="button"
              aria-label="Close"
              disabled={busy || failed}
              onClick={() => {
                setError("");
                dialog.current?.close();
              }}
            >
              <X />
            </button>
          </section>
          {review ? (
            <div className="fileinfo">
              <b>{review.name}</b>
              <p>
                Check each suggestion against the original.{" "}
                {preview
                  ? "This demo will not save changes."
                  : "Only the fields below will be saved."}
              </p>
              {!!review.missingPages.length && (
                <p role="alert">No text on pages {review.missingPages.join(", ")}.</p>
              )}
            </div>
          ) : (
            <p>
              {cloud
                ? "Saved to your personal workspace."
                : "Saved in this browser under My workspace."}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <label>
            Vendor
            <input
              required
              name="vendor"
              defaultValue={editing?.vendor ?? suggestion("vendor")}
              maxLength={70}
              pattern=".*[^ ].*"
            />
            {review && <Evidence items={review.draft.vendor} />}
          </label>
          <Pricing
            initial={editing?.subscription}
            annual={editing?.annual ?? suggestion("annual")}
            start={asPlan}
          />
          {review && <Evidence items={review.draft.annual} />}
          {editing?.subscription && (
            <p>Uncheck SaaS tracking to keep the contract without its subscription details.</p>
          )}
          <TermsEditor initial={editing} review={review} today={today} />
          {preview ? (
            <a href="/">Open PactLens to save contracts</a>
          ) : (
            <>
              {review && (
                <label className="confirm">
                  <input type="checkbox" required />I checked these fields against the PDF.
                </label>
              )}
              <button disabled={busy}>{asPlan ? "Save changes" : "Save contract"}</button>
            </>
          )}
        </form>
      </dialog>
    </>
  );
}
