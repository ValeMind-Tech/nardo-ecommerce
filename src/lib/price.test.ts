import { test } from "node:test";
import assert from "node:assert/strict";
import { offPct, priceParts } from "./price.ts";

test("price splits into reais with thousands dot and two-digit cents", () => {
  assert.deepEqual(priceParts(12.5), { reais: "12", cents: "50" });
  assert.deepEqual(priceParts(1490), { reais: "1.490", cents: "00" });
  assert.deepEqual(priceParts(0.9), { reais: "0", cents: "90" });
});

test("discount only when the old price is higher", () => {
  assert.equal(offPct(12.5, 22), 43);
  assert.equal(offPct(10, undefined), 0);
  assert.equal(offPct(10, 8), 0);
});
