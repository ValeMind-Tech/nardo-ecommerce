import { test } from "node:test";
import assert from "node:assert/strict";
import type { Promo } from "../data/promos.ts";
import { applyPromo } from "./promo.ts";

const PROMOS: Promo[] = [
  { code: "BEMVINDO5", kind: "percent", percent: 5, label: "5% de desconto" },
  { code: "ATACADO20", kind: "fixed", amount: 20, minSubtotal: 300, label: "R$ 20 a partir de R$ 300" },
];

test("code is found regardless of case and spaces", () => {
  const r = applyPromo("  bem vindo5 ", 200, PROMOS);
  assert.equal(r.status, "applied");
  assert.equal(r.status === "applied" && r.discount, 10);
});

test("unknown and empty codes are reported as unknown", () => {
  assert.equal(applyPromo("NAOEXISTE", 200, PROMOS).status, "unknown");
  assert.equal(applyPromo("   ", 200, PROMOS).status, "empty");
});

test("a code below its minimum says how much is missing", () => {
  const r = applyPromo("ATACADO20", 280.5, PROMOS);
  assert.deepEqual(r.status === "below-min" && r.missing, 19.5);
  assert.equal(applyPromo("ATACADO20", 300, PROMOS).status, "applied", "exatamente o mínimo vale");
});

test("discount is whole cents, never negative and never above the subtotal", () => {
  let seed = 7;
  const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
  for (let i = 0; i < 3000; i++) {
    const subtotalCents = rand(1_000_000);
    const subtotal = subtotalCents / 100;
    const promos: Promo[] = [
      { code: "P", kind: "percent", percent: 1 + rand(100), label: "" },
      { code: "F", kind: "fixed", amount: (1 + rand(50_000)) / 100, label: "" },
    ];
    for (const code of ["P", "F"]) {
      const r = applyPromo(code, subtotal, promos);
      assert.equal(r.status, "applied");
      if (r.status !== "applied") continue;
      const cents = Math.round(r.discount * 100);
      assert.equal(cents / 100, r.discount, `${code} ${subtotal}: centavos inteiros`);
      assert.ok(cents >= 0 && cents <= subtotalCents, `${code} ${subtotal}: desconto ${r.discount}`);
      assert.equal(Math.round(r.total * 100), subtotalCents - cents, `${code} ${subtotal}: total`);
    }
    const p = promos[0];
    const r = applyPromo("P", subtotal, promos);
    if (r.status === "applied" && p.kind === "percent") {
      assert.equal(Math.round(r.discount * 100), Math.round((subtotalCents * p.percent) / 100), `percentual sobre ${subtotal}`);
    }
  }
});
