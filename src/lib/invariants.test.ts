import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { CATEGORIES } from "../data/categories.ts";
import { PRODUCTS, type Product } from "../data/products.ts";
import { STORE } from "../data/store.ts";
import { BADGE_PARAM, filterProducts, formatBRL } from "./catalog.ts";
import { OPENING_HOURS, storeStatus } from "./hours.ts";
import { offPct } from "./price.ts";
import { discountPct, minOrderClosers } from "./recommend.ts";
import { buildOrderSummaryText, buildWhatsAppUrl, type CartItem, type OrderCustomerDetails } from "./whatsapp.ts";

// Gerador com semente: a mesma falha volta igual em toda execução.
function random(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T,>(list: readonly T[]) => list[int(0, list.length - 1)];
  return { int, pick };
}

const RUNS = 3000;
const toCents = (value: number) => Math.round(value * 100);
const MIN_CENTS = STORE.wholesaleMinOrder * 100;

test("store status is right for every minute of the week (exhaustive)", () => {
  const sundayMidnightSP = Date.UTC(2026, 11, 6, 3, 0);
  for (let minute = 0; minute < 7 * 24 * 60; minute++) {
    const day = Math.floor(minute / 1440);
    const hour = (minute % 1440) / 60;
    const { open, close } = OPENING_HOURS[day];
    const expected =
      hour >= open && hour < close
        ? `Aberta agora · fecha às ${close}h`
        : hour < open
          ? `Fechada · abre hoje às ${open}h`
          : `Fechada · abre amanhã às ${OPENING_HOURS[(day + 1) % 7].open}h`;
    const status = storeStatus(new Date(sundayMidnightSP + minute * 60_000));
    assert.equal(status.label, expected, `dia ${day}, ${Math.floor(hour)}h${minute % 60}`);
    assert.equal(status.open, expected.startsWith("Aberta"));
  }
});

test("the hours written on the site match the opening table", () => {
  const [sunday, ...week] = OPENING_HOURS;
  assert.ok(week.every((d) => d.open === week[0].open && d.close === week[0].close), "segunda a sábado têm o mesmo horário");
  const span = (d: { open: number; close: number }) => `${d.open}h às ${d.close}h`;
  assert.equal(STORE.hoursWeek, `Segunda a Sábado: ${span(week[0])}`);
  assert.equal(STORE.hoursSunday, `Domingo: ${span(sunday)}`);
  assert.equal(STORE.hoursShort, `Seg–Sáb: ${span(week[0])} · Dom: ${span(sunday)}`);
});

test("catalog data is well formed", () => {
  const unique = (key: keyof Product) => new Set(PRODUCTS.map((p) => p[key])).size === PRODUCTS.length;
  assert.ok(unique("id") && unique("slug") && unique("sku"), "id, slug e SKU únicos");
  const categories = new Set(CATEGORIES.map((c) => c.slug));
  for (const p of PRODUCTS) {
    assert.equal(toCents(p.price) / 100, p.price, `${p.id}: preço em centavos inteiros`);
    assert.ok(p.price > 0, `${p.id}: preço positivo`);
    if (p.compareAtPrice !== undefined) {
      assert.equal(toCents(p.compareAtPrice) / 100, p.compareAtPrice, `${p.id}: preço antigo em centavos inteiros`);
      assert.ok(p.compareAtPrice > p.price, `${p.id}: preço antigo maior que o atual`);
    }
    assert.ok(categories.has(p.categorySlug), `${p.id}: categoria existe`);
    assert.ok(p.variants.length > 0, `${p.id}: ao menos uma variação para o botão Adicionar`);
    assert.ok(Number.isInteger(p.minSuggestedQty ?? 1) && (p.minSuggestedQty ?? 1) >= 1, `${p.id}: quantidade sugerida inteira`);
    assert.ok(existsSync(`public${p.image}`), `${p.id}: foto ${p.image} existe`);
  }
});

test("both discount formulas agree on every price pair", () => {
  for (const p of PRODUCTS) assert.equal(offPct(p.price, p.compareAtPrice), discountPct(p), p.id);
  const r = random(1);
  for (let i = 0; i < RUNS; i++) {
    const price = r.int(1, 500_000) / 100;
    const compareAtPrice = r.int(1, 500_000) / 100;
    const product = { ...PRODUCTS[0], price, compareAtPrice };
    const pct = offPct(price, compareAtPrice);
    assert.equal(pct, Math.max(0, discountPct(product)), `${price} de ${compareAtPrice}`);
    assert.ok(pct >= 0 && pct <= 100);
  }
});

const customer: OrderCustomerDetails = {
  name: "Cliente",
  phone: "12 99999-0000",
  city: "",
  fulfillment: "retirada",
  payment: "Pix",
  notes: "",
};

test("order message money adds up to the cent and states the minimum truthfully", () => {
  const r = random(2);
  for (let i = 0; i < RUNS; i++) {
    const items: CartItem[] = Array.from({ length: r.int(1, 6) }, (_, n) => ({
      productId: `p${n}`,
      slug: `p${n}`,
      sku: `SKU${n}`,
      name: `Produto ${n}`,
      price: r.int(1, 30_000) / 100,
      image: "",
      variant: "Padrão",
      quantity: r.int(1, 40),
    }));
    const lineCents = items.map((it) => toCents(it.price) * it.quantity);
    const totalCents = lineCents.reduce((a, b) => a + b, 0);
    const text = buildOrderSummaryText(STORE, items, customer);

    lineCents.forEach((c, n) => assert.ok(text.includes(`= *${formatBRL(c / 100)}*`), `linha ${n} = ${c} centavos`));
    assert.ok(text.includes(`*Subtotal estimado:* ${formatBRL(totalCents / 100)}`), `subtotal ${totalCents} centavos`);
    assert.ok(text.includes(`*Total de peças:* ${items.reduce((s, it) => s + it.quantity, 0)}`));
    assert.equal(text.includes("Condição atacado atingida"), totalCents >= MIN_CENTS, `mínimo com ${totalCents} centavos`);
  }
});

test("a cart of exactly R$ 150,00 counts as reaching the minimum", () => {
  const r = random(3);
  for (let i = 0; i < RUNS; i++) {
    const firstCents = r.int(1, MIN_CENTS - 1);
    const items = [firstCents, MIN_CENTS - firstCents].map((c, n) => ({
      productId: `p${n}`, slug: "", sku: "", name: "", image: "", variant: "", quantity: 1, price: c / 100,
    }));
    assert.ok(buildOrderSummaryText(STORE, items, customer).includes("Condição atacado atingida"), `${items[0].price} + ${items[1].price}`);
  }
});

test("WhatsApp link carries the message unchanged", () => {
  const r = random(4);
  const alphabet = ["a", "Ç", "ã", " ", "\n", "&", "#", "%", "?", "+", "=", "/", "*", "😀", "R$", " "];
  for (let i = 0; i < RUNS; i++) {
    const message = Array.from({ length: r.int(0, 60) }, () => r.pick(alphabet)).join("");
    const url = new URL(buildWhatsAppUrl(message, STORE));
    assert.equal(url.origin + url.pathname, `https://wa.me/${STORE.whatsappDigits}`);
    assert.equal(url.searchParams.get("text"), message);
  }
});

test("minimum-order suggestions reach the minimum with the fewest units", () => {
  const r = random(5);
  for (let i = 0; i < RUNS; i++) {
    const subtotalCents = r.int(0, MIN_CENTS - 1);
    const gapCents = MIN_CENTS - subtotalCents;
    const closers = minOrderClosers(PRODUCTS, {
      subtotal: subtotalCents / 100,
      minOrder: STORE.wholesaleMinOrder,
      cartProductIds: new Set(),
      limit: PRODUCTS.length,
    });
    for (const c of closers) {
      const unitCents = toCents(c.product.price);
      const fewest = Math.max(c.product.minSuggestedQty ?? 1, Math.ceil(gapCents / unitCents));
      assert.equal(c.quantity, fewest, `${c.product.id} com subtotal ${subtotalCents} centavos`);
      assert.equal(toCents(c.total), unitCents * c.quantity);
      assert.ok(subtotalCents + unitCents * c.quantity >= MIN_CENTS);
    }
  }
});

test("catalog filters return exactly the products that match", () => {
  const r = random(6);
  const slugs = [...CATEGORIES.map((c) => c.slug), "nao-existe", undefined];
  const badges = [...Object.values(BADGE_PARAM), undefined];
  for (let i = 0; i < RUNS / 10; i++) {
    const params = { categoria: r.pick(slugs), badge: r.pick(badges), ate: r.pick([undefined, r.int(1, 2000), r.pick(PRODUCTS).price]) };
    const got = new Set(filterProducts(PRODUCTS, CATEGORIES, params).map((p) => p.id));
    const expected = PRODUCTS.filter(
      (p) =>
        (!params.categoria || p.categorySlug === params.categoria) &&
        (!params.badge || p.badge === params.badge) &&
        (!params.ate || p.price <= params.ate),
    );
    assert.deepEqual(got, new Set(expected.map((p) => p.id)), JSON.stringify(params));
  }
});

test("order message carries the coupon, its discount and the total after it", () => {
  const items: CartItem[] = [
    { productId: "a", slug: "", sku: "A", name: "A", image: "", variant: "", price: 100, quantity: 2 },
  ];
  const text = buildOrderSummaryText(STORE, items, customer, { code: "BEMVINDO5", discount: 10 });
  assert.ok(text.includes(`*Cupom BEMVINDO5:* -${formatBRL(10)}`), text);
  assert.ok(text.includes(`*Total com cupom:* ${formatBRL(190)}`), text);
  assert.ok(text.includes("Condição atacado atingida"), "mínimo conta o valor dos produtos");
  assert.ok(!buildOrderSummaryText(STORE, items, customer).includes("Cupom"), "sem cupom, sem linha de cupom");
});

test("delivery and shipping include the address, but pickup never shares it", () => {
  const address = "Rua de Teste, 42, Apto 3, Centro, Aparecida/SP";
  for (const fulfillment of ["delivery", "envio", "retirada"] as const) {
    const message = buildOrderSummaryText(STORE, [], { ...customer, fulfillment, address });
    assert.equal(message.includes(address), fulfillment !== "retirada");
  }
});