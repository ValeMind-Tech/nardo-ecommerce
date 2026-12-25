import { test } from "node:test";
import assert from "node:assert/strict";
import { PRODUCTS } from "../data/products.ts";
import { reconcileCart } from "./cart.ts";
import type { CartItem } from "./whatsapp.ts";

const line = (index: number, extra: Partial<CartItem> = {}): CartItem => {
  const { id, slug, sku, name, price, image, variants } = PRODUCTS[index];
  return { productId: id, slug, sku, name, price, image, variant: variants[0], quantity: 2, ...extra };
};

test("o carrinho salvo usa o preço atual e separa o que não dá mais para comprar", () => {
  const catalog = PRODUCTS.map((p, i) => (i === 0 ? { ...p, price: 77 } : i === 1 ? { ...p, inStock: false } : p));
  const { items, unavailable } = reconcileCart(
    [line(0, { price: 1 }), line(1), line(2, { productId: "apagado" }), line(3, { variant: "não existe mais" })],
    catalog,
  );
  assert.deepEqual(items.map((i) => [i.productId, i.price, i.quantity]), [[PRODUCTS[0].id, 77, 2]]);
  assert.equal(unavailable.length, 3);
});
