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
    const data = { vendor: "Example", annual: 120.01, end: "2028-02-29", notice: 30 };
    const saved = await a.create(data);
    assert.deepEqual(await a.list(), [{ ...data, id: saved.id }]);
    assert.deepEqual(await b.list(), []);
    assert.equal(await b.remove(saved.id), false);
    for (const invalid of [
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
