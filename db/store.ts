import { planSchema, annualCost } from "../lib/spend";
import { and, eq } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { z } from "zod";
import { contracts as table } from "./schema";

export const input = z
  .object({
    vendor: z
      .string()
      .trim()
      .min(1)
      .max(70)
      .regex(/^[^\0]+$/),
    subscription: planSchema.nullable().default(null),
    annual: z
      .number()
      .min(0)
      .max(999999999)
      .refine((n) => Number(n.toFixed(2)) === n),
    notice: z.int().min(0).max(3650),
    noticeMonths: z.int().min(1).max(120).nullable().default(null),
    renewal: z.enum(["unknown", "automatic", "manual"]).default("unknown"),
    renewalMonths: z.int().min(1).max(120).nullable().default(null),
    end: z.iso.date().refine((d) => d >= "1900-01-01"),
  })
  .refine((r) => !r.subscription || annualCost(r.subscription) === Math.round(r.annual * 100))
  .refine((r) => r.noticeMonths === null || r.notice === 0)
  .refine((r) => r.renewalMonths === null || r.renewal === "automatic");
export type Contract = z.infer<typeof input> & { id: string };
const fields = {
  id: table.id,
  vendor: table.vendor,
  annual: table.annual,
  subscription: table.subscription,
  notice: table.notice,
  noticeMonths: table.noticeMonths,
  renewal: table.renewal,
  renewalMonths: table.renewalMonths,
  end: table.end,
};
const decode = (r: Omit<Contract, "annual"> & { annual: string }) => ({
  ...r,
  annual: Number(r.annual),
});

export function store(
  db: Pick<PgDatabase<any>, "select" | "insert" | "update" | "delete">,
  workspace: string,
) {
  const owned = eq(table.workspace, workspace);
  return {
    async list() {
      return (await db.select(fields).from(table).where(owned)).map(decode);
    },
    async create(value: unknown) {
      const r = input.parse(value);
      const [row] = await db
        .insert(table)
        .values({ ...r, annual: r.annual.toFixed(2), workspace })
        .returning(fields);
      return decode(row);
    },
    async update(id: string, value: unknown) {
      const r = input.parse(value);
      const [row] = await db
        .update(table)
        .set({ ...r, annual: r.annual.toFixed(2) })
        .where(and(owned, eq(table.id, z.uuid().parse(id))))
        .returning(fields);
      if (!row) throw Error("Contract unavailable");
      return decode(row);
    },
    async remove(id: string) {
      const deleted = await db
        .delete(table)
        .where(and(owned, eq(table.id, z.uuid().parse(id))))
        .returning({ id: table.id });
      return deleted.length === 1;
    },
  };
}
