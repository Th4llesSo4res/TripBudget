import test from "node:test";
import assert from "node:assert/strict";
import { preview } from "../src/services/preview.ts";
const start = "2026-12-24",
  day = "2026-12-26",
  end = "2026-12-27";
const stay = { kind: "Hospedagem", day: start, until: end };
const t = {
  start,
  end,
  agenda: [
    stay,
    { day, status: "Cancelado" },
    ...[1, 2, 3, 4].map((id) => ({ day, id, kind: "Atrativo" })),
  ],
};
test("Antes e depois da viagem abre o mesmo dia inicial do roteiro", () => {
  for (const d of ["2026-12-20", "2026-12-29"])
    assert.equal(preview(t, d).day, start);
});
test("Dia atual mantém a ordem, ignora cancelados e limita a três além da hospedagem", () => {
  const p = preview(t, day);
  assert.equal(p.day, day);
  assert.equal(p.stay, stay);
  assert.equal(p.more, 1);
  assert.deepEqual(
    p.places.map((v) => v.id),
    [1, 2, 3],
  );
  assert.equal(preview(t, end).stay, stay);
});
test("Viagem sem roteiro", () =>
  assert.deepEqual(preview({ start, end }, day), {
    day,
    places: [],
    stay: undefined,
    more: 0,
  }));
