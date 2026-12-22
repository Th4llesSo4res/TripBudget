import { z } from "zod";
import { routeSchema, type Place, type Journey, key } from "./routes.ts";
import type { Trip, Plan } from "../types/model.ts";

export const kinds = [
  "Atrativo",
  "Restaurante",
  "Hospedagem",
  "Outro",
] as const;
export const states = ["Planejado", "Visitado", "Cancelado"] as const;
const time = z.union([
  z.literal(""),
  z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
]);
export const visitSchema = z
  .strictObject({
    id: z.uuid(),
    name: z.string().trim().min(1).max(150),
    kind: z.enum(kinds),
    day: z.iso.date(),
    time,
    until: z.iso.date(),
    endTime: time,
    address: z.string().trim().max(250),
    pos: z
      .tuple([z.number().min(-85).max(85), z.number().min(-180).max(180)])
      .optional(),
    url: z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(2048)]),
    photo: z
      .string()
      .max(36000)
      .regex(/^(?:data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*)?$/),
    status: z.enum(states),
    note: z.string().max(1200),
    price: z.int().min(0).max(1e11),
    plan: z.union([z.literal(""), z.uuid()]),
  })
  .refine((v) => v.day <= v.until);
export const daySchema = z.strictObject({
  day: z.iso.date(),
  loop: z.boolean(),
  route: routeSchema,
  include: z.boolean(),
});
export type Visit = z.infer<typeof visitSchema>;
export type Day = z.infer<typeof daySchema>;
export const visits = (t: Trip, day: string) =>
  (t.agenda ?? []).filter((v) => v.kind !== "Hospedagem" && v.day === day);
export const lodging = (t: Trip, day: string) =>
  (t.agenda ?? []).find(
    (v) =>
      v.kind === "Hospedagem" &&
      v.day <= day &&
      v.until >= day &&
      v.status !== "Cancelado",
  );
export function stops(t: Trip, day: string, loop: boolean) {
  const stay = lodging(t, day),
    list = visits(t, day).filter((v) => v.status !== "Cancelado");
  if (loop && stay && list.length) return [stay, ...list, stay];
  return list;
}
export function points(t: Trip, day: string, loop: boolean): Place[] {
  const places = stops(t, day, loop);
  if (places.some((v) => !v.pos)) return [];
  return places.map((v) => ({ name: v.name, pos: v.pos! }));
}
export function validDay(t: Trip, d: Day) {
  const pts = points(t, d.day, d.loop);
  return (
    pts.length === d.route.points.length &&
    pts.every(
      (p, i) =>
        p.name === d.route.points[i].name && key(p) === key(d.route.points[i]),
    )
  );
}
export const kmOf = (route: Journey) =>
  Math.round(route.legs.reduce((n, l) => n + l.km, 0) * 100) / 100;
export const tourKm = (t: Trip) =>
  (t.days ?? []).reduce(
    (n, d) => n + (d.include && validDay(t, d) ? kmOf(d.route) : 0),
    0,
  );
export function clean(t: Trip): Trip {
  if (!t.agenda) return t;
  const agenda = t.agenda.map((v) => {
    const p = t.plans.find((x) => x.id === v.plan);
    return p ? { ...v, price: p.value } : { ...v, plan: "" };
  });
  return { ...t, agenda, days: t.days?.filter((d) => validDay(t, d)) };
}
export function changeVisit(
  t: Trip,
  v: Visit,
  include: boolean,
  remove = false,
): Trip {
  const old = t.agenda?.find((i) => i.id === v.id);
  const plan = old?.plan ?? "";
  const linked = t.plans.find((p) => p.id === plan);
  const active = include && !remove && v.price > 0 && v.status !== "Cancelado";
  const id = active ? linked?.id || crypto.randomUUID() : "";
  const cat =
    linked?.cat ??
    {
      Hospedagem: "Hospedagem",
      Atrativo: "Passeios",
      Restaurante: "Alimentação",
      Outro: "Outros",
    }[v.kind];
  const plans = t.plans.filter((p) => p.id !== plan);
  if (active) {
    const p: Plan = {
      id,
      cat: t.cats.includes(cat) ? cat : t.cats.at(-1)!,
      value: v.price,
      title: v.name,
      note: linked?.note ?? "",
      people: linked?.people ?? t.people,
    };
    plans.push(p);
  }
  const expenses = t.expenses.map((e) =>
    plan && !active && e.plan === plan ? { ...e, plan: "" } : e,
  );
  const agenda = (t.agenda ?? []).filter((x) => x.id !== v.id);
  if (!remove) {
    const item = { ...v, plan: id };
    let index =
      old && old.day === v.day && old.time === v.time
        ? t.agenda!.indexOf(old)
        : agenda.findIndex(
            (x) =>
              x.day === v.day &&
              x.kind !== "Hospedagem" &&
              (x.time || "99") > (v.time || "99"),
          );
    agenda.splice(index < 0 ? agenda.length : index, 0, item);
  }
  return clean({ ...t, plans, expenses, agenda });
}
export function shift(t: Trip, v: Visit, step: number) {
  const list = visits(t, v.day),
    other = list[list.findIndex((x) => x.id === v.id) + step];
  if (!other) return t;
  const agenda = t.agenda!.map((x) =>
    x.id === v.id ? other : x.id === other.id ? v : x,
  );
  return clean({ ...t, agenda });
}
