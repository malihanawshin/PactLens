import type { Plan } from "../lib/spend";
import {
  pgTable,
  boolean,
  primaryKey,
  jsonb,
  uuid,
  text,
  integer,
  date,
  numeric,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const contracts = pgTable(
  "contracts",
  {
    id: uuid().defaultRandom().primaryKey(),
    workspace: text("workspace_hash").notNull(),
    vendor: text().notNull(),
    annual: numeric("annual_eur", { precision: 11, scale: 2 }).notNull(),
    end: date("term_end").notNull(),
    notice: integer("notice_days").notNull(),
    noticeMonths: integer("notice_months"),
    renewal: text("renewal", { enum: ["unknown", "automatic", "manual"] })
      .notNull()
      .default("unknown"),
    renewalMonths: integer("renewal_months"),
    subscription: jsonb("subscription").$type<Plan>(),
    created: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("contracts_workspace_idx").on(t.workspace),
    check("vendor_length", sql`length(trim(${t.vendor})) between 1 and 70`),
    check("annual_range", sql`${t.annual} between 0 and 999999999`),
    check(
      "notice_months_range",
      sql`${t.noticeMonths} is null or (${t.notice}=0 and ${t.noticeMonths} between 1 and 120)`,
    ),
    check(
      "renewal_rule",
      sql`${t.renewal} in ('unknown','automatic','manual') and (${t.renewalMonths} is null or (${t.renewal}='automatic' and ${t.renewalMonths} between 1 and 120))`,
    ),
    check("notice_range", sql`${t.notice} between 0 and 3650`),
  ],
);

export const reminderPreferences = pgTable(
  "reminder_preferences",
  {
    workspace: text("workspace_hash").primaryKey(),
    userId: uuid("user_id").notNull(),
    enabled: boolean().notNull().default(false),
    days: integer("lead_days").array().notNull(),
    updated: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check(
      "valid_leads",
      sql`cardinality(${t.days}) between 1 and 5 and ${t.days} <@ ARRAY[90,30,7,1,0]`,
    ),
  ],
);

export const reminderRuns = pgTable(
  "reminder_runs",
  {
    workspace: text("workspace_hash").notNull(),
    day: date("run_day").notNull(),
    status: text({ enum: ["pending", "accepted", "failed"] }).notNull(),
    count: integer("deadline_count").notNull(),
    updated: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.workspace, t.day] }),
    check("valid_run_status", sql`${t.status} in ('pending','accepted','failed')`),
  ],
);
