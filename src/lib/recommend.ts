import type { Product } from "./catalog-types";
import { offPct } from "./price.ts";

export type SortOption = "relevancia" | "menor-preco" | "maior-preco" | "ofertas" | "novidades";

export const SORT_OPTIONS: ReadonlyArray<{ value: SortOption; label: string }> = [
  { value: "relevancia", label: "Mais relevantes" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "ofertas", label: "Maior desconto" },
  { value: "novidades", label: "Novidades" },
];

export function parseSort(raw: string | null | undefined): SortOption {
  return SORT_OPTIONS.some((o) => o.value === raw) ? (raw as SortOption) : "relevancia";
}

export type AffinityMap = Record<string, readonly string[]>;

export interface RankContext {
  query?: string;
  categoryNames?: Record<string, string>;
  /** Categorias ligadas ao que a pessoa viu ou pôs no carrinho. */
  affinity?: ReadonlySet<string>;
}

export function discountPct(p: Product): number {
  return offPct(p.price, p.compareAtPrice);
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** 0 = não casa. SKU exato vence tudo; depois nome, categoria, descrição. */
export function textMatch(p: Product, query: string, categoryName = ""): number {
  const q = normalize(query);
  if (!q) return 0;
  if (normalize(p.sku) === q) return 3;
  const terms = q.split(/\s+/);
  const fields: Array<[string, number]> = [
    [normalize(p.name), 1],
    [normalize(categoryName), 0.7],
    [normalize(`${p.shortDescription} ${p.description}`), 0.5],
    [normalize(p.sku), 0.4],
  ];
  let total = 0;
  for (const term of terms) {
    const best = Math.max(0, ...fields.filter(([text]) => text.includes(term)).map(([, w]) => w));
    if (best === 0) return 0;
    total += best;
  }
  return total / terms.length;
}

function relevanceScore(p: Product, ctx: RankContext = {}): number {
  const match = ctx.query ? textMatch(p, ctx.query, ctx.categoryNames?.[p.categorySlug]) : 0;
  return (
    100 * match +
    (p.inStock ? 30 : 0) +
    (p.badge === "Mais Vendido" ? 20 : 0) +
    (p.featured ? 15 : 0) +
    discountPct(p) / 10 +
    (ctx.affinity?.has(p.categorySlug) ? 8 : 0)
  );
}

const byPriceThenName = (a: Product, b: Product) => a.price - b.price || a.name.localeCompare(b.name, "pt-BR");

const COMPARATORS: Record<SortOption, (ctx: RankContext) => (a: Product, b: Product) => number> = {
  // Sem busca, vale a ordem definida no painel (a lista já chega nela e o sort é estável).
  relevancia: (ctx) => (a, b) =>
    ctx.query
      ? relevanceScore(b, ctx) - relevanceScore(a, ctx) || byPriceThenName(a, b)
      : Number(ctx.affinity?.has(b.categorySlug) ?? false) - Number(ctx.affinity?.has(a.categorySlug) ?? false),
  "menor-preco": () => byPriceThenName,
  "maior-preco": () => (a, b) => b.price - a.price || a.name.localeCompare(b.name, "pt-BR"),
  ofertas: () => (a, b) => discountPct(b) - discountPct(a) || byPriceThenName(a, b),
  novidades: (ctx) => (a, b) =>
    Number(b.badge === "Novidade") - Number(a.badge === "Novidade") ||
    relevanceScore(b, ctx) - relevanceScore(a, ctx),
};

/** Fora de estoque sempre vai para o fim, em qualquer ordenação. */
export function rankProducts(list: readonly Product[], sort: SortOption, ctx: RankContext = {}): Product[] {
  const cmp = COMPARATORS[sort](ctx);
  return [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock) || cmp(a, b));
}

export function affinityFor(categorySlugs: Iterable<string>, map: AffinityMap): Set<string> {
  const out = new Set<string>();
  for (const slug of categorySlugs) {
    out.add(slug);
    for (const linked of map[slug] ?? []) out.add(linked);
  }
  return out;
}

/** Mesma categoria primeiro, depois categorias afins, cada grupo por relevância. */
export function relatedProducts(
  product: Product,
  all: readonly Product[],
  map: AffinityMap,
  limit = 8,
): Product[] {
  const linked = new Set(map[product.categorySlug] ?? []);
  const tier = (p: Product) => (p.categorySlug === product.categorySlug ? 0 : linked.has(p.categorySlug) ? 1 : 2);
  return rankProducts(
    all.filter((p) => p.id !== product.id && p.inStock),
    "relevancia",
  )
    .sort((a, b) => tier(a) - tier(b))
    .slice(0, limit);
}

export interface Closer {
  product: Product;
  quantity: number;
  total: number;
  /** Quanto passa do mínimo depois de adicionar. */
  overshoot: number;
}

export interface CloserInput {
  subtotal: number;
  minOrder: number;
  cartProductIds: ReadonlySet<string>;
  affinity?: ReadonlySet<string>;
  limit?: number;
}

/**
 * Itens que, sozinhos, levam o carrinho ao pedido mínimo passando o mínimo possível.
 * Respeita a quantidade mínima sugerida de cada SKU.
 */
export function minOrderClosers(all: readonly Product[], input: CloserInput): Closer[] {
  const gap = Math.round((input.minOrder - input.subtotal) * 100) / 100;
  if (gap <= 0) return [];
  const maxOvershoot = Math.max(30, gap * 0.5);
  const key = (c: Closer) =>
    c.overshoot - (input.affinity?.has(c.product.categorySlug) ? 8 : 0) - (c.product.badge === "Mais Vendido" ? 4 : 0);

  return all
    .filter((p) => p.inStock && p.price > 0 && !input.cartProductIds.has(p.id))
    .map((product) => {
      const quantity = Math.max(product.minSuggestedQty ?? 1, Math.ceil(gap / product.price));
      const total = Math.round(product.price * quantity * 100) / 100;
      return { product, quantity, total, overshoot: Math.round((total - gap) * 100) / 100 };
    })
    .filter((c) => c.overshoot <= maxOvershoot && c.quantity <= 24)
    .sort((a, b) => key(a) - key(b) || a.product.price - b.product.price)
    .slice(0, input.limit ?? 3);
}
