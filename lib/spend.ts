import { z } from "zod";
import type { Contract } from "../db/store";

export const categories = [
  "Collaboration",
  "Design",
  "Engineering",
  "Infrastructure",
  "Sales",
  "Productivity",
  "Finance",
  "Security",
  "Other",
] as const;
const seats = z.int().min(0).max(1000000);
const details = z
  .object({
    product: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[^\0]+$/),
    category: z.enum(categories),
    cycle: z.enum(["monthly", "annual"]),
    pricing: z.enum(["seat", "flat"]),
    priceCents: z.int().min(0).max(99999999900),
    purchased: seats.min(1),
    assigned: seats,
    minimum: seats,
  })
  .refine((p) => p.assigned <= p.purchased && p.minimum <= p.purchased)
  .refine((p) => p.pricing === "seat" || p.minimum === 0);
export const planSchema = details.refine((p) => annualCost(p) <= 99999999900);
export type Plan = z.infer<typeof details>;

export function annualCost(p: Omit<Plan, "category" | "product">) {
  return p.priceCents * (p.pricing === "seat" ? p.purchased : 1) * (p.cycle === "monthly" ? 12 : 1);
}
export function opportunity(p: Omit<Plan, "category" | "product">) {
  // Keep at least one license. Cancellation is a separate decision.
  const removable = p.pricing === "seat" ? p.purchased - Math.max(1, p.assigned, p.minimum) : 0;
  const perSeat = p.pricing === "seat" ? p.priceCents * (p.cycle === "monthly" ? 12 : 1) : 0;
  return { removable, perSeat, savings: removable * perSeat };
}
export function analytics(records: Contract[], today: string) {
  const inventory = records.flatMap((r) =>
    r.subscription
      ? [{ ...r, plan: r.subscription, active: r.end >= today, ...opportunity(r.subscription) }]
      : [],
  );
  const active = inventory.filter((r) => r.active);
  const categories = new Map<string, number>();
  let total = 0,
    purchased = 0,
    assigned = 0,
    savings = 0,
    removable = 0;
  for (const r of active) {
    const cost = annualCost(r.plan);
    total += cost;
    purchased += r.plan.purchased;
    assigned += r.plan.assigned;
    savings += r.savings;
    if (r.savings > 0) removable += r.removable;
    categories.set(r.plan.category, (categories.get(r.plan.category) ?? 0) + cost);
  }
  return {
    inventory,
    active,
    total,
    purchased,
    assigned,
    savings,
    removable,
    breakdown: [...categories].sort((a, b) => b[1] - a[1]),
    opportunities: active.filter((r) => r.savings > 0).sort((a, b) => b.savings - a.savings),
  };
}
export const euro = (cents: number) =>
  (cents / 100).toLocaleString("en-IE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: Math.round(cents) % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
