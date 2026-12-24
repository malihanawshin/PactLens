import {
  pgTable,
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
    created: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("contracts_workspace_idx").on(t.workspace),
    check("vendor_length", sql`length(trim(${t.vendor})) between 1 and 70`),
    check("annual_range", sql`${t.annual} between 0 and 999999999`),
    check("notice_range", sql`${t.notice} between 0 and 3650`),
  ],
);
