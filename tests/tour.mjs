import { test } from "node:test";
import assert from "node:assert/strict";
import { destination, steps } from "../src/services/tour.ts";
test("sete etapas apontam para opções disponíveis no dispositivo", () => {
  assert.deepEqual(
    steps.map((_, i) => destination(i, false).path),
    [
      "Visão geral",
      "Viagens",
      "Mapa e Rotas",
      "Combustível",
      "Meu roteiro",
      "Planejamento",
      "Relatório",
    ],
  );
  assert.deepEqual(
    steps.map((_, i) => destination(i, true).path),
    [
      "Início",
      "Mais → Minhas viagens",
      "Mapa",
      "Mais → Combustível",
      "Mais → Meu roteiro",
      "Mais → Planejamento",
      "Mais → Relatórios",
    ],
  );
});
