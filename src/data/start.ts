import type { Trip, Data } from "../types/model";
import { today } from "../utils/format.ts";
export const uid = () => crypto.randomUUID();
export const empty: Data = { version: 1, active: "", trips: [] };
export const fresh = (): Trip => ({
  id: uid(),
  name: "",
  from: "",
  to: "",
  people: 1,
  start: today(),
  end: today(),
  budget: 0,
  mode: "Ida e volta iguais",
  out: 0,
  back: 0,
  more: 0,
  note: "",
  limits: [],
  cats: [
    "Combustível",
    "Hospedagem",
    "Alimentação",
    "Pedágios",
    "Passeios",
    "Estacionamento",
    "Compras",
    "Emergências",
    "Outros",
  ],
  plans: [],
  expenses: [],
  fuel: {
    car: "",
    tank: 0,
    kind: "Etanol",
    split: false,
    urban: 0,
    extra: 0,
    e: 0,
    g: 0,
    ec: 0,
    er: 0,
    gc: 0,
    gr: 0,
  },
});
export function sample(): Data {
  const t = fresh();
  Object.assign(t, {
    name: "Natal na serra",
    from: "Brasília, DF",
    to: "Pirenópolis, GO",
    people: 2,
    start: "2026-12-24",
    end: "2026-12-27",
    out: 155,
    more: 70,
    budget: 300000,
  });
  Object.assign(t.fuel, {
    car: "Fiat Argo",
    tank: 45,
    e: 410,
    g: 625,
    er: 10,
    gr: 14,
  });
  [
    "Abastecimento",
    "Pousada Serra Azul",
    "Almoço no centro",
    "Pedágio",
    "Trilha das cachoeiras",
  ].forEach((title, i) => {
    const p = {
      id: uid(),
      cat: t.cats[i],
      title,
      value: [20000, 120000, 52000, 6000, 35000][i],
      people: 1,
      note: "",
    };
    t.plans.push(p);
    if (i !== 3)
      t.expenses.unshift({
        id: uid(),
        plan: p.id,
        cat: p.cat,
        title,
        note: "",
        date: "2026-12-" + (i === 1 ? 23 : i === 4 ? 25 : 24),
        method: i === 1 ? "Cartão de crédito" : "PIX",
        value: [16000, 92000, 12400, 0, 18000][i],
      });
  });
  return { version: 1, active: t.id, trips: [t] };
}
