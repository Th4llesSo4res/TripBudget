import { visitSchema, daySchema } from "../services/agenda.ts";
import { routeSchema } from "../services/routes.ts";
import { z } from "zod";
const id = z.uuid(),
  str = z.string().trim().min(1).max(150),
  note = z.string().max(2000),
  qty = z.int().positive().max(10000),
  money = z.int().nonnegative().max(1e11),
  num = z.number().min(0).max(1e6),
  date = z.iso.date().refine((x) => x >= "1900-01-01");
export const payments = [
  "PIX",
  "Dinheiro",
  "Cartão de crédito",
  "Cartão de débito",
] as const;
const item = z.strictObject({
  id,
  title: str,
  cat: str,
  value: money.positive(),
  note,
});
const plan = item.extend({ people: qty }),
  expense = item.extend({
    date,
    method: z.enum(payments),
    plan: z.union([id, z.literal("")]),
  });
const fuel = z.strictObject({
  car: note,
  tank: num,
  kind: z.enum(["Etanol", "Gasolina"]),
  split: z.boolean(),
  urban: num,
  extra: num,
  e: money,
  g: money,
  ec: num,
  er: num,
  gc: num,
  gr: num,
});
const trip = z
  .strictObject({
    id,
    name: str,
    from: str,
    to: str,
    start: date,
    end: date,
    people: qty,
    budget: money.positive(),
    mode: z.enum(["Ida e volta iguais", "Trechos diferentes", "Total manual"]),
    out: num,
    route: routeSchema.optional(),
    agenda: z.array(visitSchema).optional(),
    days: z.array(daySchema).optional(),
    pendingMap: z.boolean().optional(),
    back: num,
    more: num,
    note,
    fuel,
    limits: z.array(money).default([]),
    cats: z.array(str).min(1),
    plans: z.array(plan),
    expenses: z.array(expense),
  })
  .refine((t) => {
    const used = new Set(t.expenses.map((e) => e.plan).filter(Boolean));
    return (
      (t.out > 0 || t.pendingMap === true) &&
      t.start <= t.end &&
      (t.agenda ?? []).every((v) => v.day >= t.start && v.until <= t.end) &&
      new Set((t.days ?? []).map((d) => d.day)).size ===
        (t.days ?? []).length &&
      new Set((t.agenda ?? []).filter((v) => v.plan).map((v) => v.plan))
        .size === (t.agenda ?? []).filter((v) => v.plan).length &&
      (t.mode !== "Trechos diferentes" || t.back > 0) &&
      t.cats[0] === "Combustível" &&
      new Set(t.cats.map((c) => c.toLowerCase())).size === t.cats.length &&
      used.size === t.expenses.filter((e) => e.plan).length &&
      t.expenses.every(
        (e) =>
          !e.plan || t.plans.some((p) => p.id === e.plan && p.cat === e.cat),
      ) &&
      [...t.plans, ...t.expenses].every((i) => t.cats.includes(i.cat))
    );
  });
export const schema = z
  .strictObject({
    version: z.literal(1),
    active: z.union([id, z.literal("")]),
    trips: z.array(trip),
  })
  .refine((d) => {
    const ids = d.trips.flatMap((t) => [
      t.id,
      ...(t.agenda ?? []).map((v) => v.id),
      ...[...t.expenses, ...t.plans].map((i) => i.id),
    ]);
    return (
      ids.length < 50000 &&
      new Set(ids).size === ids.length &&
      (d.trips.length ? d.trips.some((t) => t.id === d.active) : !d.active)
    );
  });
export type Data = z.infer<typeof schema>;
export type Trip = z.infer<typeof trip>;
export type Fuel = Trip["fuel"];
export type Expense = z.infer<typeof expense>;
export type Plan = z.infer<typeof plan>;
