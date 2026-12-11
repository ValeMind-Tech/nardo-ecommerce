import { CATEGORIES, type Category } from "@/data/categories";
import { PRODUCTS, type Product, type ProductBadge } from "@/data/products";
import { CATEGORY_AFFINITY } from "@/data/affinity";
import { rankProducts, relatedProducts, textMatch, type SortOption } from "@/lib/recommend";

export type { SortOption };

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function getCategories(): Category[] {
  return CATEGORIES;
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function getAllProducts(): Product[] {
  return PRODUCTS;
}

export function getFeaturedProducts(): Product[] {
  return PRODUCTS.filter((p) => p.featured);
}

export function getOfferProducts(): Product[] {
  return PRODUCTS.filter((p) => p.badge === "Oferta" || p.compareAtPrice);
}

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function getRelatedProducts(product: Product, limit = 8): Product[] {
  return relatedProducts(product, PRODUCTS, CATEGORY_AFFINITY, limit);
}

export const CATEGORY_NAMES: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.slug, c.name]),
);

export interface CatalogFilterParams {
  categoria?: string;
  q?: string;
  ordenar?: SortOption;
  badge?: ProductBadge;
  /** Preço máximo por unidade. */
  ate?: number;
}

export const BADGE_PARAM: Record<string, ProductBadge> = {
  "mais-vendido": "Mais Vendido",
  oferta: "Oferta",
  novidade: "Novidade",
};

export function filterProducts(params: CatalogFilterParams): Product[] {
  const query = params.q?.trim() ?? "";
  const list = PRODUCTS.filter(
    (p) =>
      (!params.categoria || p.categorySlug === params.categoria) &&
      (!params.badge || p.badge === params.badge) &&
      (!params.ate || p.price <= params.ate) &&
      (!query || textMatch(p, query, CATEGORY_NAMES[p.categorySlug]) > 0),
  );
  return rankProducts(list, params.ordenar ?? "relevancia", { query, categoryNames: CATEGORY_NAMES });
}
