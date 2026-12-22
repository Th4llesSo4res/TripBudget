import { tourKm } from "./agenda.ts";
import type { Trip, Fuel } from "../types/model.ts";
export const sum = (a: { value: number }[]) =>
  a.reduce((s, x) => s + x.value, 0);
export function totals(t: Trip) {
  const spent = sum(t.expenses),
    planned = sum(t.plans);
  return {
    spent,
    planned,
    left: t.budget - spent,
    pct: (spent * 100) / t.budget,
    days: 1 + (Date.parse(t.end) - Date.parse(t.start)) / 86400000,
  };
}
export function distance(t: Trip) {
  return (
    t.out +
    (t.mode === "Total manual"
      ? 0
      : t.mode === "Trechos diferentes"
        ? t.back
        : t.out) +
    t.more
  );
}
export const fuelKm = (t: Trip, f = t.fuel) =>
  distance(t) + Math.max(tourKm(t), f.extra);
export function calculate(t: Trip, f: Fuel = t.fuel, kind = f.kind) {
  if (t.pendingMap) return null;
  const km = fuelKm(t, f),
    city = f.split ? f.urban : 0,
    road = km - city;
  const [price, c, r] =
    kind === "Etanol" ? [f.e, f.ec, f.er] : [f.g, f.gc, f.gr];
  if (!(
    km > 0 &&
    city >= 0 &&
    road >= 0 &&
    price > 0 &&
    (!city || c > 0) &&
    (!road || r > 0) &&
    f.tank >= 0 &&
    f.extra >= 0
  ))
    return null;
  const liters = (city ? city / c : 0) + (road ? road / r : 0),
    cost = Math.round(liters * price),
    rate = (liters * price) / km;
  if (
    !Number.isSafeInteger(cost) ||
    cost <= 0 ||
    cost > 1e11 ||
    !Number.isFinite((km / liters) * (f.tank || 1))
  )
    return null;
  return {
    liters,
    cost,
    rate,
    range: (f.tank * km) / liters,
    out: Math.round(rate * t.out),
    back: Math.round(rate * (t.mode === "Trechos diferentes" ? t.back : t.out)),
  };
}
export function compare(t: Trip, f = t.fuel) {
  const e = calculate(t, f, "Etanol"),
    g = calculate(t, f, "Gasolina");
  return e && g
    ? {
        e: e.cost,
        g: g.cost,
        best:
          e.cost === g.cost
            ? "Empate"
            : e.cost < g.cost
              ? "Etanol"
              : "Gasolina",
        saving: Math.abs(g.cost - e.cost),
      }
    : null;
}
