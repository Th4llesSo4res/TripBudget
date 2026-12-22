import test from "node:test";
import assert from "node:assert/strict";
import { sample, empty } from "../src/data/start.ts";
import { schema } from "../src/types/model.ts";
import { calculate, distance, totals, compare } from "../src/services/math.ts";
import { csv } from "../src/utils/format.ts";
const t = sample().trips[0];
test("ida, retorno e manual sem duplicação", () => {
  assert.equal(distance(t), 380);
  assert.equal(distance({ ...t, mode: "Total manual" }), 225);
  assert.equal(distance({ ...t, mode: "Trechos diferentes", back: 100 }), 325);
});
test("consumo, autonomia e preço", () => {
  const r = calculate(t);
  assert.equal(r.cost, 15580);
  assert.equal(r.range, 450);
  assert.equal(r.liters, 38);
  assert.equal(r.out, 6355);
});
test("mistura e margem", () =>
  assert.equal(
    calculate(t, { ...t.fuel, ec: 5, urban: 50, split: true, extra: 20 })
      .liters,
    45,
  ));
test("comparação por custo real", () => {
  assert.equal(compare(t).best, "Etanol");
  assert.equal(compare(t, { ...t.fuel, er: 7 }).best, "Gasolina");
});
test("consumo ausente ou trecho impossível", () => {
  for (const v of [
    { er: 0 },
    { er: -1 },
    { e: 0 },
    { split: true, urban: 800 },
  ])
    assert.equal(calculate(t, { ...t.fuel, ...v }), null);
});
test("saldo e previsão independentes", () => {
  assert.deepEqual(totals(t), {
    days: 4,
    left: 161600,
    spent: 138400,
    planned: 233000,
    pct: (138400 * 100) / 300000,
  });
});
test("backup e integridade referencial", () => {
  const d = sample();
  assert.deepEqual(schema.parse(JSON.parse(JSON.stringify(d))), d);
  assert.deepEqual(schema.parse(empty), empty);
  const a = d.trips[0];
  a.expenses.push({ ...a.expenses[0], id: crypto.randomUUID() });
  assert.throws(() => schema.parse(d));
  a.expenses.pop();
  a.budget = -1;
  assert.throws(() => schema.parse(d));
});
test("CSV neutraliza fórmulas", () => {
  const a = sample().trips[0];
  a.expenses[0].title = "=2+2";
  assert.ok(csv(a).includes("'=2+2"));
});
