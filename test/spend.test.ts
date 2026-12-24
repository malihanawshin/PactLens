import { test } from "node:test";
import assert from "node:assert/strict";
import { analytics, annualCost, opportunity, planSchema, type Plan } from "../lib/spend";
import { input, store, type Contract } from "../db/store";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

const plan: Plan = {
  product: "Studio",
  category: "Design",
  pricing: "seat",
  cycle: "monthly",
  priceCents: 1299,
  purchased: 10,
  assigned: 4,
  minimum: 8,
};
const contract: Contract = {
  id: "test",
  vendor: "Example",
  annual: 1558.8,
  end: "2029-01-31",
  notice: 30,
  noticeMonths: null,
  renewal: "unknown",
  renewalMonths: null,
  subscription: plan,
};
test("seat pricing in cents and minimum commitment", () => {
  assert.equal(annualCost(plan), 155880);
  assert.deepEqual(opportunity(plan), { removable: 2, perSeat: 15588, savings: 31176 });
  assert.equal(opportunity({ ...plan, minimum: 0, assigned: 0 }).removable, 9);
  assert.equal(opportunity({ ...plan, minimum: 0, assigned: 10 }).savings, 0);
});
test("flat rates, expired and non-SaaS contracts cannot inflate savings", () => {
  const flat: Plan = {
    ...plan,
    pricing: "flat",
    cycle: "annual",
    minimum: 0,
    category: "Security",
  };
  const result = analytics(
    [
      contract,
      { ...contract, id: "flat", annual: 12.99, subscription: flat },
      { ...contract, id: "expired", end: "2029-01-30" },
      { ...contract, id: "other", subscription: null },
    ],
    "2029-01-31",
  );
  assert.equal(result.inventory.length, 3);
  assert.equal(result.active.length, 2);
  assert.equal(result.total, 157179);
  assert.equal(result.savings, 31176);
  assert.equal(result.assigned, 8);
  assert.equal(result.purchased, 20);
  assert.deepEqual(result.breakdown, [
    ["Design", 155880],
    ["Security", 1299],
  ]);
});
test("invalid plans and inconsistent costs are rejected", () => {
  for (const item of [
    { purchased: 0 },
    { assigned: 11 },
    { minimum: 11 },
    { priceCents: 0.1 },
    { priceCents: -1 },
    { assigned: 2.5 },
    { product: " " },
    { cycle: "weekly" },
  ])
    assert.throws(() => planSchema.parse({ ...plan, ...item }));
  assert.throws(() => input.parse({ ...contract, annual: 1 }));
});
test("a workspace can convert an existing contract, update seat counts and unlink without duplication", async () => {
  const db = drizzle();
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    const a = store(db, "mine"),
      b = store(db, "other");
    const original = await a.create({ ...contract, subscription: null });
    const linked = await a.update(original.id, contract);
    assert.deepEqual(linked.subscription, plan);
    await assert.rejects(b.update(original.id, contract));
    assert.deepEqual(await b.list(), []);
    await a.update(original.id, { ...contract, subscription: { ...plan, assigned: 9 } });
    const rows = await a.list();
    assert.equal(rows.length, 1);
    assert.equal(analytics(rows, "2028-01-01").savings, 15588);
    assert.deepEqual(await a.update(original.id, original), original);
  } finally {
    await db.$client.close();
  }
});
