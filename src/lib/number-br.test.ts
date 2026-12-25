import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBrNumber } from "./number-br.ts";

test("lê preços como o lojista digita", () => {
  const cases: Array<[string, number]> = [
    ["1.500", 1500],
    ["1.500,00", 1500],
    ["1.234.567,89", 1234567.89],
    ["R$ 49,90", 49.9],
    ["49.90", 49.9],
    ["12.5", 12.5],
    ["1500", 1500],
    ["0,5", 0.5],
    ["0.500", 0.5],
  ];
  for (const [input, expected] of cases) assert.equal(parseBrNumber(input), expected, input);
});

test("vazio é diferente de inválido", () => {
  assert.equal(parseBrNumber("  "), undefined);
  for (const input of ["abc", "1,2,3", "1.50,00", "-5", "1.500.00", "10%"]) assert.ok(Number.isNaN(parseBrNumber(input)), input);
});
