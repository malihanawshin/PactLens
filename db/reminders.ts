import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import { pgSchema, uuid, text, boolean } from "drizzle-orm/pg-core";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { z } from "zod";
import { contracts as c, reminderPreferences as prefs, reminderRuns as runs } from "./schema";
import { defaultDays, offsets, schedule, digest, type ScheduleRecord } from "../lib/reminders";
import { workspaceFor } from "../lib/workspace";

// Read-only mapping to the Neon-managed schema. Never include this in migrations.
const users = pgSchema("neon_auth").table("user", {
  id: uuid().primaryKey(),
  email: text(),
  verified: boolean("emailVerified"),
  banned: boolean(),
});
type Database = Pick<PgDatabase<any>, "select" | "insert" | "update">;
type Identity = { id: string; emailVerified: boolean };
export const choices = z.object({
  enabled: z.boolean(),
  days: z
    .array(z.int().refine((n) => offsets.includes(n)))
    .min(1)
    .max(offsets.length)
    .transform((a) => [...new Set(a)].sort((a, b) => b - a)),
});

export function preferences(db: Database, user: Identity) {
  const workspace = workspaceFor({ user });
  return {
    async read() {
      const [row] = await db
        .select({ days: prefs.days, enabled: prefs.enabled })
        .from(prefs)
        .where(eq(prefs.workspace, workspace));
      const history = await db
        .select({ day: runs.day, status: runs.status, count: runs.count })
        .from(runs)
        .where(eq(runs.workspace, workspace))
        .orderBy(desc(runs.day))
        .limit(5);
      return {
        days: row?.days ?? defaultDays,
        enabled: row?.enabled ?? false,
        verified: user.emailVerified,
        history,
      };
    },
    async save(raw: unknown) {
      const data = choices.parse(raw);
      if (data.enabled && !user.emailVerified) throw Error("Verify your email first");
      await db
        .insert(prefs)
        .values({ workspace, userId: user.id, ...data })
        .onConflictDoUpdate({ target: prefs.workspace, set: { ...data, updated: new Date() } });
    },
  };
}

export type Delivery = { to: string; key: string; subject: string; text: string };
export async function monitor(
  db: Database,
  now: Date,
  send?: (delivery: Delivery) => Promise<void>,
  onlyWorkspace?: string,
) {
  const day = now.toISOString().slice(0, 10);
  const result = { preview: !send, due: 0, digests: 0, accepted: 0, skipped: 0, failed: 0 };
  const records = await db
    .select({
      workspace: prefs.workspace,
      userId: prefs.userId,
      email: users.email,
      days: prefs.days,
      contract: {
        id: c.id,
        vendor: c.vendor,
        end: c.end,
        notice: c.notice,
        noticeMonths: c.noticeMonths,
        renewal: c.renewal,
        renewalMonths: c.renewalMonths,
      },
    })
    .from(prefs)
    .innerJoin(users, eq(users.id, prefs.userId))
    .innerJoin(c, eq(c.workspace, prefs.workspace))
    .where(
      and(
        eq(prefs.enabled, true),
        onlyWorkspace === undefined ? undefined : eq(prefs.workspace, onlyWorkspace),
        eq(users.verified, true),
        sql`${users.banned} is not true`,
        isNotNull(users.email),
        gte(c.end, day),
      ),
    );
  const groups = new Map<string, { to: string; days: number[]; contracts: ScheduleRecord[] }>();
  for (const r of records) {
    if (!r.email || workspaceFor({ user: { id: r.userId } }) !== r.workspace) continue;
    if (!groups.has(r.workspace))
      groups.set(r.workspace, { to: r.email, days: r.days, contracts: [] });
    groups.get(r.workspace)!.contracts.push(r.contract);
  }
  for (const [workspace, group] of groups) {
    const items = schedule(group.contracts, group.days, day).filter((i) => i.send === day);
    if (!items.length) continue;
    result.due += items.length;
    result.digests++;
    if (!send) continue;
    // Only one invocation may claim a digest. A crashed worker's lease lasts five minutes.
    const [claim] = await db
      .insert(runs)
      .values({ workspace, day, status: "pending", count: items.length, updated: now })
      .onConflictDoUpdate({
        target: [runs.workspace, runs.day],
        set: { status: "pending", updated: now, count: items.length },
        setWhere: sql`${runs.status} = 'failed' or (${runs.status} = 'pending' and ${runs.updated} < ${new Date(now.getTime() - 300000).toISOString()}::timestamptz)`,
      })
      .returning({ day: runs.day });
    if (!claim) {
      result.skipped++;
      continue;
    }
    let status: "failed" | "accepted" = "failed";
    try {
      await send({ to: group.to, key: "pactlens/" + day + "/" + workspace, ...digest(items) });
      status = "accepted";
    } catch {
      /* Persist a retryable failure without storing addresses or provider payloads. */
    }
    await db
      .update(runs)
      .set({ status, updated: new Date() })
      .where(
        and(
          eq(runs.workspace, workspace),
          eq(runs.day, day),
          eq(runs.status, "pending"),
          eq(runs.updated, now),
        ),
      );
    result[status]++;
  }
  return result;
}
