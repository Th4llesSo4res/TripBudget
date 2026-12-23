import test from "node:test";
import assert from "node:assert/strict";
import { carregarMunicipios, citiesFor } from "../src/services/cities.ts";
import { itinerary, routeSummary } from "../src/services/tripRoute.ts";
import cars from "../src/data/vehicles.json" with { type: "json" };
const api = await carregarMunicipios();
const a = citiesFor("Morrinhos, GO", api)[0],
  b = citiesFor("pirenopolis", api)[0];
test("lista cidades sem acentos e separa homônimas pela UF", () => {
  assert.equal(a.name, "Morrinhos, GO");
  assert.equal(b.name, "Pirenópolis, GO");
  assert.equal(citiesFor("Morrinhos, CE", api)[0].name, "Morrinhos, CE");
  assert.ok(a.pos[0] < -17 && a.pos[1] < -49);
  assert.deepEqual(citiesFor("x", api), []);
});
test("ida, volta e duração usam trechos independentes", () => {
  assert.deepEqual(itinerary(a, b, true).points, [a, b, a]);
  assert.deepEqual(itinerary(a, b, false).points, [a, b]);
  assert.throws(() => itinerary(a, a, false));
  assert.deepEqual(
    routeSummary({
      destination: 1,
      legs: [
        { km: 248.9, seconds: 90 },
        { km: 257.62, seconds: 105 },
      ],
    }),
    { out: 248.9, back: 257.62, seconds: 195 },
  );
});
test("mantém paradas na edição e exclui apenas o retorno se desmarcado", () => {
  const x = citiesFor("Goiânia", api)[0],
    y = citiesFor("Anápolis", api)[0];
  const original = { destination: 2, points: [a, x, b, y, a] };
  assert.deepEqual(itinerary(a, b, true, original), original);
  assert.deepEqual(itinerary(a, b, false, original).points, [a, x, b]);
});
test("capacidades sugeridas têm referência e versões genéricas ficam em branco", () => {
  for (const c of cars) {
    if (c.tank != null) {
      assert.ok(c.tank > 0);
      assert.match(c.tankSource, /^https:\/\//);
    }
    if (!c.engine) assert.equal(c.tank, null);
  }
});
