import { test } from "node:test";
import assert from "node:assert/strict";
import { PRODUCTS, type Product } from "../data/products.ts";
import { CATEGORY_AFFINITY } from "../data/affinity.ts";
import {
  SORT_OPTIONS,
  affinityFor,
  minOrderClosers,
  parseSort,
  rankProducts,
  relatedProducts,
  textMatch,
} from "./recommend.ts";

const ids = (list: readonly Product[]) => list.map((p) => p.id).sort();
const withStock = (p: Product, inStock: boolean): Product => ({ ...p, inStock });

test("every sort is a permutation and puts out-of-stock last", () => {
  const catalog = PRODUCTS.map((p, i) => (i % 5 === 0 ? withStock(p, false) : p));
  for (const { value } of SORT_OPTIONS) {
    const ranked = rankProducts(catalog, value);
    assert.deepEqual(ids(ranked), ids(catalog), value);
    const firstOut = ranked.findIndex((p) => !p.inStock);
    assert.ok(ranked.slice(firstOut).every((p) => !p.inStock), `${value}: stock order`);
  }
});

test("price sorts are monotonic", () => {
  const asc = rankProducts(PRODUCTS, "menor-preco").map((p) => p.price);
  const desc = rankProducts(PRODUCTS, "maior-preco").map((p) => p.price);
  assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
  assert.deepEqual(desc, [...desc].sort((a, b) => b - a));
});

test("relevance puts an exact SKU match first", () => {
  const target = PRODUCTS[7];
  assert.equal(rankProducts(PRODUCTS, "relevancia", { query: target.sku.toLowerCase() })[0].id, target.id);
});

test("text match ignores accents and needs every term", () => {
  const perfume = PRODUCTS.find((p) => p.categorySlug === "perfumes-arabes")!;
  assert.ok(textMatch(perfume, "PERFUME ARABE") > 0);
  assert.equal(textMatch(perfume, "perfume furadeira"), 0);
});

test("unknown sort falls back to relevance", () => {
  assert.equal(parseSort("qualquer"), "relevancia");
  assert.equal(parseSort(null), "relevancia");
  assert.equal(parseSort("novidades"), "novidades");
});

test("closers always reach the minimum, skip cart items and stock-outs", () => {
  const catalog = PRODUCTS.map((p, i) => (i === 1 ? withStock(p, false) : p));
  const cart = new Set([PRODUCTS[0].id]);
  for (let subtotal = 0; subtotal <= 160; subtotal += 0.5) {
    const closers = minOrderClosers(catalog, { subtotal, minOrder: 150, cartProductIds: cart });
    if (subtotal >= 150) {
      assert.equal(closers.length, 0, `met at ${subtotal}`);
      continue;
    }
    assert.ok(closers.length > 0 && closers.length <= 3, `count at ${subtotal}`);
    for (const c of closers) {
      assert.ok(subtotal + c.total >= 150, `reaches min at ${subtotal}`);
      assert.ok(c.product.inStock && !cart.has(c.product.id));
      assert.ok(c.quantity >= (c.product.minSuggestedQty ?? 1));
    }
  }
});

test("closers prefer the smallest overshoot", () => {
  const [best, ...rest] = minOrderClosers(PRODUCTS, { subtotal: 140, minOrder: 150, cartProductIds: new Set() });
  assert.ok(rest.every((c) => c.overshoot >= best.overshoot - 12));
  assert.ok(best.total < 60, "a R$10 gap never suggests a big-ticket item");
});

test("closers: empty catalog and all-in-cart give nothing", () => {
  assert.deepEqual(minOrderClosers([], { subtotal: 0, minOrder: 150, cartProductIds: new Set() }), []);
  const all = new Set(PRODUCTS.map((p) => p.id));
  assert.deepEqual(minOrderClosers(PRODUCTS, { subtotal: 10, minOrder: 150, cartProductIds: all }), []);
});

test("related: same category first, never itself, never out of stock", () => {
  for (const product of PRODUCTS) {
    const related = relatedProducts(product, PRODUCTS, CATEGORY_AFFINITY, 8);
    assert.ok(!related.some((p) => p.id === product.id));
    assert.ok(related.every((p) => p.inStock));
    const firstOther = related.findIndex((p) => p.categorySlug !== product.categorySlug);
    if (firstOther >= 0) {
      assert.ok(related.slice(firstOther).every((p) => p.categorySlug !== product.categorySlug));
    }
  }
});

test("affinity map only names real categories", async () => {
  const { CATEGORIES } = await import("../data/categories.ts");
  const slugs = new Set(CATEGORIES.map((c) => c.slug));
  for (const [from, to] of Object.entries(CATEGORY_AFFINITY)) {
    assert.ok(slugs.has(from), from);
    to.forEach((s) => assert.ok(slugs.has(s), `${from} -> ${s}`));
  }
  assert.ok(affinityFor(["perfumes-arabes"], CATEGORY_AFFINITY).has("make-beleza"));
});
