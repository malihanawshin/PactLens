import type { Plan } from "../lib/spend";
import {
  pgTable,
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
