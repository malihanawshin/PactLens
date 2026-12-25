"use client";
import { useEffect, useState } from "react";
import { VerifyReminderEmail } from "./identity";
import { loadReminders, saveReminders } from "./actions";
import { defaultDays, offsets, schedule, digest, type ScheduleRecord } from "../lib/reminders";

type Settings = Awaited<ReturnType<typeof loadReminders>>;
export function Reminders({
  rows,
  account,
  demo,
}: {
  rows: ScheduleRecord[];
  account?: string;
  demo: boolean;
}) {
  const [saved, setSaved] = useState<Settings>(null);
  const [enabled, setEnabled] = useState(false);
  const [days, setDays] = useState(defaultDays);
  const [busy, setBusy] = useState(Boolean(account));
  const [message, setMessage] = useState("");
  const [selected, select] = useState("");
  useEffect(() => {
    if (!account) return;
    let active = true;
    loadReminders()
      .then((data) => {
        if (active && data) {
          setSaved(data);
          setEnabled(data.enabled);
          setDays(data.days);
        }
      })
      .catch(() => {
        if (active)
          setMessage("Could not load preferences. Reload to check your current settings.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [account]);
  async function save() {
    setBusy(true);
    try {
      const next = await saveReminders({ enabled, days });
      setSaved(next);
      setMessage("Preferences saved.");
    } catch {
      setMessage("Could not save preferences. Reload and try again.");
    } finally {
      setBusy(false);
    }
  }
  const upcoming = schedule(rows, days, new Date().toISOString().slice(0, 10));
  const dates = [...new Set(upcoming.map((i) => i.send))];
  const date = dates.includes(selected) ? selected : dates[0];
  const email = digest(upcoming.filter((i) => i.send === date));
  return (
    <>
      <small>{demo ? "DEMO WORKSPACE" : "MY WORKSPACE"}</small>
      <h1>Deadline reminders</h1>
      <p>
        One email per day with all matching notice deadlines. Daily checks run at 08:00 UTC.
        Projected renewals are excluded.
      </p>
      <div className="reminder-grid">
        <div>
          <div className="panel reminder-card">
            <h2>Reminder settings</h2>
            {saved ? (
              <>
                <p>Emails are currently {saved.enabled ? "on" : "off"}.</p>
                <label>
                  <input
                    type="checkbox"
                    checked={enabled}
                    disabled={busy || (!saved.verified && !enabled)}
                    onChange={(e) => {
                      setEnabled(e.target.checked);
                      setMessage("");
                    }}
                  />
                  Email me at {account}
                </label>
                <p>
                  Emails include vendor names, deadlines and renewal details. The sender’s mailbox
                  may keep a copy.
                </p>
                {!saved.verified && account && <VerifyReminderEmail email={account} />}
              </>
            ) : (
              <p>
                {busy
                  ? "Loading settings…"
                  : message || "Preview only. Changes are temporary and no email will be sent."}
              </p>
            )}
            <fieldset disabled={busy}>
              <legend>Before the notice deadline</legend>
              {offsets.map((n) => (
                <label key={n}>
                  <input
                    type="checkbox"
                    checked={days.includes(n)}
                    disabled={days.length === 1 && days.includes(n)}
                    onChange={(e) => {
                      setDays(e.target.checked ? [...days, n] : days.filter((d) => d !== n));
                      setMessage("");
                    }}
                  />
                  {n === 0 ? "On the deadline" : n === 1 ? "1 day" : n + " days"}
                </label>
              ))}
            </fieldset>
            {saved && (
              <>
                <button disabled={busy} onClick={save}>
                  Save preferences
                </button>
                <div role="status">{message}</div>
              </>
            )}
          </div>
          {saved && saved.history.length > 0 && (
            <div className="panel reminder-card">
              <h2>Recent emails</h2>
              {saved.history.map((r) => (
                <p key={r.day}>
                  {r.day} · {r.count} deadlines · {r.status}
                </p>
              ))}
              <p>
                Accepted means the email provider accepted the message. Inbox delivery is
                unconfirmed.
              </p>
            </div>
          )}
        </div>
        <div className="panel reminder-card">
          <h2>Email preview</h2>
          {date ? (
            <>
              <p>Choose a date to preview that day’s email based on the settings shown.</p>
              <select
                aria-label="Preview date in UTC"
                value={date}
                onChange={(e) => select(e.target.value)}
              >
                {dates.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <div className="digest">
                <b>{email.subject}</b>
                <div>{email.text}</div>
              </div>
            </>
          ) : (
            <p>
              No upcoming reminders for these settings. Try a shorter lead time or add a contract.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
