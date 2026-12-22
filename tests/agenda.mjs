import { test } from "node:test";
import assert from "node:assert/strict";
import { sample, uid } from "../src/data/start.ts";
import {
  changeVisit,
  shift,
  visits,
  points,
  clean,
  validDay,
  tourKm,
} from "../src/services/agenda.ts";
import { schema } from "../src/types/model.ts";
import { fuelKm, calculate } from "../src/services/math.ts";
import { parseRoute } from "../src/services/routes.ts";
const D = "2026-12-25",
  next = "2026-12-26";
function visit(name, lat, kind = "Atrativo", time = "09:00") {
  return {
    id: uid(),
    name,
    kind,
    day: D,
    until: kind === "Hospedagem" ? next : D,
    time,
    endTime: "",
    status: "Planejado",
    address: "",
    pos: [lat, -49],
    url: "",
    note: "",
    photo: "",
    price: 15000,
    plan: "",
  };
}
function fixture() {
  let t = sample().trips[0];
  t.fuel.extra = 50;
  for (const v of [
    visit("Pousada", -15, "Hospedagem"),
    visit("Almoço", -16, "Restaurante", "12:00"),
    visit("Trilha", -17),
  ])
    t = changeVisit(t, v, true);
  const p = points(t, D, true);
  const route = parseRoute(
    {
      routes: [
        {
          geometry: { coordinates: p.map((x) => [...x.pos].reverse()) },
          legs: p.slice(1).map(() => ({ duration: 1350, distance: 23000 })),
        },
      ],
    },
    p,
    2,
  );
  return { ...t, days: [{ day: D, route, loop: true, include: true }] };
}
function data(t) {
  return { trips: [t], active: t.id, version: 1 };
}
test("aceita backup 2.0 e roteiro 2.1", () => {
  assert.deepEqual(
    schema.parse(data(sample().trips[0])).trips[0].agenda,
    undefined,
  );
  const t = fixture();
  assert.deepEqual(schema.parse(JSON.parse(JSON.stringify(data(t)))), data(t));
});
test("ordena por hora e começa e termina na hospedagem", () => {
  const t = fixture();
  assert.deepEqual(
    points(t, D, true).map((p) => p.name),
    ["Pousada", "Trilha", "Almoço", "Pousada"],
  );
  assert.equal(points(t, next, true).length, 0);
  assert.equal(validDay(t, t.days[0]), true);
});
test("mover um lugar invalida apenas o percurso afetado", () => {
  const t = fixture(),
    s = shift(t, visits(t, D)[0], 1);
  assert.equal(visits(s, D)[0].name, "Almoço");
  assert.equal(s.days.length, 0);
  assert.equal(s.out, t.out);
});
test("deslocamentos locais usam a margem sem duplicar", () => {
  const t = fixture(),
    base = fuelKm({ ...t, days: [] });
  assert.equal(tourKm(t), 69);
  assert.equal(fuelKm(t), base + 19);
  assert.equal(fuelKm(t, { ...t.fuel, extra: 90 }), base + 40);
  assert.ok(calculate(t).cost > calculate({ ...t, days: [] }).cost);
});
test("edição atualiza uma só previsão e preserva a rota se pontos não mudam", () => {
  const t = fixture(),
    v = visits(t, D)[0],
    s = changeVisit(t, { ...v, price: 3100 }, true);
  assert.equal(s.plans.length, t.plans.length);
  assert.equal(s.plans.find((p) => p.id === v.plan).value, 3100);
  assert.equal(s.days.length, 1);
  const without = clean({
    ...s,
    plans: s.plans.filter((p) => p.id !== v.plan),
  });
  assert.equal(visits(without, D)[0].plan, "");
});
test("cancelamento remove previsão, preserva gasto e refaz a lista de pontos", () => {
  const t = fixture(),
    v = visits(t, D)[0];
  t.expenses.push({
    ...t.expenses[0],
    id: uid(),
    cat: "Passeios",
    plan: v.plan,
  });
  const s = changeVisit(t, { ...v, status: "Cancelado" }, true);
  assert.equal(s.expenses.at(-1).plan, "");
  assert.equal(s.expenses.length, t.expenses.length);
  assert.equal(s.plans.length, t.plans.length - 1);
  assert.equal(points(s, D, true).length, 3);
  assert.equal(s.days.length, 0);
  schema.parse(data(s));
});
test("não permite URLs executáveis nem datas de fora da viagem", () => {
  const t = fixture();
  t.agenda[0].url = "javascript:alert(1)";
  assert.equal(schema.safeParse(data(t)).success, false);
  t.agenda[0].url = "https://www.airbnb.com.br/rooms/123";
  schema.parse(data(t));
  t.agenda[0].until = "2027-01-01";
  assert.equal(schema.safeParse(data(t)).success, false);
});
