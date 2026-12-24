import test from "node:test";
import assert from "node:assert/strict";
import { coverFor } from "../src/services/cover.ts";

test("seleciona capas locais por cidade, sem confundir o estado", () => {
  for (const [input, expected] of [
    ["Goiânia, Goiás", "goiania"],
    ["GOIANIA/GO", "goiania"],
    ["Pirenópolis - GO", "pirenopolis"],
    ["Pirenopolis", "pirenopolis"],
    ["Ilhabela, SP", "litoral"],
    ["Ubatuba", "litoral"],
    ["Petrópolis, Rio de Janeiro", "serra"],
    ["", "serra"],
  ])
    assert.equal(coverFor(input), expected);
});
