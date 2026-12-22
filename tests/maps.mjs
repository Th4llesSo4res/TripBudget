import test from "node:test";
import assert from "node:assert/strict";
import { sample } from "../src/data/start.ts";
import { calculate, distance } from "../src/services/math.ts";
import { schema } from "../src/types/model.ts";
import {
  applyRoute,
  navigation,
  parseRoute,
  routeSchema,
  parsePlaces,
} from "../src/services/routes.ts";
import demo from "../src/data/demo-route.json" with { type: "json" };
const r = routeSchema.parse(demo),
  d = sample(),
  t = d.trips[0];
test("rota de ida e volta, sem duplicar os km adicionais ou alterar despesas", () => {
  const a = applyRoute(t, r);
  assert.equal(a.out, 155.9);
  assert.equal(a.back, 150.29);
  assert.equal(distance(a), 376.19);
  assert.deepEqual(a.expenses, t.expenses);
  assert.equal(calculate(a).cost, 15424);
  assert.deepEqual(
    schema.parse(JSON.parse(JSON.stringify({ ...d, trips: [a] }))).trips[0],
    a,
  );
});
test("ida simples e paradas no retorno", () => {
  const a = applyRoute(
    { ...t, more: 0 },
    { ...r, legs: r.legs.slice(0, 1), points: r.points.slice(0, 2) },
  );
  assert.equal(a.mode, "Total manual");
  assert.equal(distance(a), 155.9);
  const stop = { name: "Parada", pos: [-16, -48] };
  const b = applyRoute(
    t,
    routeSchema.parse({
      ...r,
      legs: [...r.legs, { km: 11, seconds: 900 }],
      points: [...r.points.slice(0, 2), stop, r.points[0]],
    }),
  );
  assert.equal(b.back, 161.29);
  const links = navigation(b.route, 2);
  assert.equal(
    new URL(links.google).searchParams.get("waypoints"),
    r.points[1].pos.join(",") + "|-16,-48",
  );
  assert.equal(new URL(links.waze).searchParams.get("ll"), "-16,-48");
});
test("troca longitude por latitude e converte metros", () => {
  const x = parseRoute(
    {
      routes: [
        {
          legs: [{ distance: 15320, duration: 900 }],
          geometry: {
            coordinates: [
              [-48, -15],
              [-48, -16],
            ],
          },
        },
      ],
    },
    r.points.slice(0, 2),
    1,
  );
  assert.deepEqual(x.line[0], [-15, -48]);
  assert.equal(x.legs[0].km, 15.32);
  assert.throws(() => parseRoute({ routes: [] }, r.points, 1));
  assert.throws(() =>
    routeSchema.parse({
      ...r,
      line: [
        [120, -2],
        [0, 0],
      ],
    }),
  );
  assert.equal(calculate({ ...t, pendingMap: true }), null);
});
test("busca deduplica coordenadas e nomes de cidade", () => {
  const f = {
    geometry: { coordinates: [-49, -16] },
    properties: {
      name: "Cidade",
      city: "Cidade",
      state: "Goiás",
      countrycode: "BR",
    },
  };
  assert.deepEqual(parsePlaces({ features: [f, f] }), [
    { name: "Cidade, Goiás", pos: [-16, -49] },
  ]);
});
