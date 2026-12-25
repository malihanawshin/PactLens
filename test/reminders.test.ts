import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { GET } from "../app/api/cron/reminders/route";
import { monitor, preferences, type Delivery } from "../db/reminders";
import { store } from "../db/store";
import { workspaceFor } from "../lib/workspace";
import { resend } from "../lib/resend";
import { schedule } from "../lib/reminders";

const now = new Date("2028-09-23T08:15:00.123Z");
const terms = {
  vendor: "Fictional Labs",
  end: "2028-12-31",
  notice: 0,
  noticeMonths: 3,
  annual: 100,
  renewal: "automatic" as const,
  renewalMonths: 12,
};
test("only recorded notice dates trigger reminders, with calendar months and day-of support", () => {
  const rows = [{ id: "sample", ...terms }];
  const scheduled = schedule(rows, [90, 30, 7, 0], "2028-09-23");
  assert.deepEqual(
    scheduled.map((r) => r.send),
    ["2028-09-23", "2028-09-30"],
  );
  assert.equal(schedule(rows, [90, 30, 7, 0], "2028-10-01").length, 0);
});
test("cron rejects missing, short and incorrect secrets before any database access", async () => {
  const original = process.env.CRON_SECRET;
  try {
    for (const [secret, header] of [
      ["", ""],
      ["short", "Bearer short"],
      ["A".repeat(64), "Bearer " + "B".repeat(64)],
    ]) {
      process.env.CRON_SECRET = secret;
      const response = await GET(
        new Request("https://example.test/api/cron/reminders", {
          headers: { authorization: header },
        }),
      );
      assert.equal(response.status, 401);
    }
  } finally {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  }
});
test("Resend request retries a network failure with the same idempotency key and text", async () => {
  const requests: RequestInit[] = [];
  const mock: typeof fetch = async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    requests.push(init!);
    if (requests.length === 1) throw Error("timeout");
    return Response.json({ id: "mock" });
  };
  await resend(
    "fake",
    "PactLens <alerts@example.test>",
    mock,
  )({ key: "test", to: "user@example.test", subject: "Reminder", text: "Sample" });
  assert.equal(requests.length, 2);
  assert.equal(new Headers(requests[0].headers).get("Idempotency-Key"), "test");
  assert.deepEqual(requests[0].headers, requests[1].headers);
  assert.equal(requests[0].body, requests[1].body);
});
test("verified opt-in, private digests, preview, retries and concurrent invocation safety", async () => {
  const db = drizzle();
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    await db.$client.exec(
      'create schema neon_auth; create table neon_auth."user"(id uuid primary key,email text,"emailVerified" boolean,banned boolean)',
    );
    const setup = async (email: string, verified = true) => {
      const user = { id: randomUUID(), emailVerified: verified };
      await db.$client.query('insert into neon_auth."user" values ($1,$2,$3,false)', [
        user.id,
        email,
        verified,
      ]);
      return { user, settings: preferences(db, user), records: store(db, workspaceFor({ user })) };
    };
    const a = await setup("alice@example.test"),
      b = await setup("bob@example.test"),
      c = await setup("unverified@example.test", false);
    const opt = { enabled: true, days: [7, 30, 7] };
    await assert.rejects(c.settings.save(opt));
    await assert.rejects(a.settings.save({ ...opt, days: [-1] }));
    assert.equal((await a.settings.read()).enabled, false);
    await a.records.create(terms);
    await a.records.create({
      ...terms,
      vendor: "Second",
      noticeMonths: null,
      notice: 30,
      end: "2028-10-30",
    });
    await b.records.create({ ...terms, vendor: "Other account" });
    assert.equal((await monitor(db, now)).due, 0);
    await a.settings.save(opt);
    await b.settings.save(opt);
    assert.deepEqual((await a.settings.read()).days, [30, 7]);
    // A personal schedule must never include a second eligible workspace.
    const restricted = await monitor(db, now, undefined, workspaceFor({ user: a.user }));
    assert.equal(restricted.due, 2);
    assert.equal(restricted.digests, 1);
    assert.equal((await monitor(db, now, undefined, "")).due, 0);
    assert.equal((await monitor(db, now)).due, 3);
    await db.$client.query('update neon_auth."user" set "emailVerified"=false where id=$1', [
      b.user.id,
    ]);
    const preview = await monitor(db, now);
    assert.equal(preview.due, 2);
    assert.equal(preview.digests, 1);
    assert.deepEqual((await a.settings.read()).history, []);
    const messages: Delivery[] = [];
    const failure = await monitor(db, now, async () => {
      throw Error("mock failure");
    });
    assert.equal(failure.failed, 1);
    assert.equal((await a.settings.read()).history[0].status, "failed");
    const deliver = async (d: Delivery) => {
      messages.push(d);
    };
    await Promise.all([monitor(db, now, deliver), monitor(db, now, deliver)]);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].to, "alice@example.test");
    assert.match(messages[0].text, /Second/);
    assert.match(messages[0].text, /Fictional Labs/);
    assert.doesNotMatch(messages[0].text, /Other account/);
    assert.equal((await a.settings.read()).history[0].status, "accepted");
    assert.deepEqual((await b.settings.read()).history, []);
    assert.equal((await monitor(db, now, deliver)).skipped, 1);
    await a.settings.save({ ...opt, enabled: false });
    assert.equal((await monitor(db, now)).due, 0);
  } finally {
    await db.$client.close();
  }
});
