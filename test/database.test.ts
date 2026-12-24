import test from "node:test";
import assert from "node:assert/strict";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { store } from "../db/store";

test("migration, validation, exact cents and workspace isolation", async () => {
  const db = drizzle();
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    const a = store(db, "one"),
      b = store(db, "two");
    const data = {
      subscription: null,
      noticeMonths: null,
      renewal: "unknown",
      renewalMonths: null,
      vendor: "Example",
      annual: 120.01,
      end: "2028-02-29",
      notice: 30,
    };
    const saved = await a.create(data);
    assert.deepEqual(await a.list(), [{ ...data, id: saved.id }]);
    assert.deepEqual(await b.list(), []);
    assert.equal(await b.remove(saved.id), false);
    const updated = {
      ...data,
      notice: 0,
      noticeMonths: 3,
      renewal: "automatic",
      renewalMonths: 12,
    };
    await assert.rejects(b.update(saved.id, updated));
    assert.deepEqual(await a.list(), [saved]);
    assert.deepEqual(await a.update(saved.id, updated), { ...updated, id: saved.id });
    assert.deepEqual(await a.list(), [{ ...updated, id: saved.id }]);
    for (const invalid of [
      { noticeMonths: 3 },
      { renewalMonths: 6 },
      { renewal: "automatic", renewalMonths: 0 },
      { notice: 0, noticeMonths: 121 },
      { end: "2027-02-29" },
      { annual: 1.123 },
      { notice: -1 },
      { vendor: " " },
    ])
      await assert.rejects(a.create({ ...data, ...invalid }));
    assert.equal(await a.remove(saved.id), true);
    assert.deepEqual(await a.list(), []);
  } finally {
    await db.$client.close();
  }
});

import { workspaceFor } from "../lib/workspace";
test("workspace requires an identity and follows the same user across sessions", () => {
  assert.throws(() => workspaceFor(null));
  assert.throws(() => workspaceFor({ user: { id: "" } }));
  const first = workspaceFor({ user: { id: "a" } });
  assert.equal(first, workspaceFor({ user: { id: "a" } }));
  assert.notEqual(first, workspaceFor({ user: { id: "b" } }));
});

import { readFileSync } from "node:fs";
test("Phase 5 migration preserves existing day notices and leaves renewal unknown", async () => {
  const db = drizzle();
  try {
    await db.$client.exec(readFileSync("drizzle/0000_cloudy_marvel_zombies.sql", "utf8"));
    await db.$client.exec(
      "INSERT INTO contracts (workspace_hash,vendor,annual_eur,term_end,notice_days) VALUES ('old','Legacy',150,'2028-03-31',45)",
    );
    await db.$client.exec(readFileSync("drizzle/0001_deadline_terms.sql", "utf8"));
    await db.$client.exec(readFileSync("drizzle/0002_subscription_details.sql", "utf8"));
    const [r] = await store(db, "old").list();
    assert.equal(r.subscription, null);
    assert.equal(r.notice, 45);
    assert.equal(r.noticeMonths, null);
    assert.equal(r.renewal, "unknown");
    assert.equal(r.renewalMonths, null);
  } finally {
    await db.$client.close();
  }
});
