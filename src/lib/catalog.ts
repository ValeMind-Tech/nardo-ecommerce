import type { Category, Product, ProductBadge } from "./catalog-types";
import { CATEGORY_AFFINITY } from "../data/affinity.ts";
import { rankProducts, relatedProducts, textMatch, type SortOption } from "./recommend.ts";

export type { Category, Product, ProductBadge, SortOption };

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function getCategoryBySlug(categories: readonly Category[], slug: string): Category | undefined {
  return categories.find((category) => category.slug === slug);
}

export function getProductById(products: readonly Product[], id: string): Product | undefined {
  return products.find((product) => product.id === id);
}

export function getProductBySlug(products: readonly Product[], slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function getRelatedProducts(products: readonly Product[], product: Product, limit = 8): Product[] {
  return relatedProducts(product, products, CATEGORY_AFFINITY, limit);
}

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

export function categoryNames(categories: readonly Category[]): Record<string, string> {
  const bySlug = new Map(categories.map((category) => [category.slug, category]));
  return Object.fromEntries(
    categories.map((category) => {
      const parent = category.parentSlug ? bySlug.get(category.parentSlug) : undefined;
      return [category.slug, parent ? `${parent.name} ${category.name}` : category.name];
    }),
  );
}

export function rootCategories(categories: readonly Category[]): Category[] {
  return categories.filter((category) => !category.parentSlug);
}

export function childCategories(categories: readonly Category[], parentSlug: string): Category[] {
  return categories.filter((category) => category.parentSlug === parentSlug);
}

/** Slugs que o filtro de uma categoria abrange: ela mesma e suas subcategorias diretas. */
export function categoryScope(categories: readonly Category[], slug: string): Set<string> {
  const scope = new Set<string>([slug]);
  for (const category of categories) {
    if (category.parentSlug === slug) scope.add(category.slug);
  }
  return scope;
}

/** Um produto pertence à categoria principal quando está nela ou em uma subcategoria dela. */
export function inCategory(categories: readonly Category[], productCategorySlug: string, filterSlug: string): boolean {
  if (productCategorySlug === filterSlug) return true;
  return categories.some((category) => category.slug === productCategorySlug && category.parentSlug === filterSlug);
}

export function filterProducts(
  products: readonly Product[],
  categories: readonly Category[],
  params: CatalogFilterParams,
): Product[] {
  const query = params.q?.trim() ?? "";
  const names = categoryNames(categories);
  const list = products.filter(
    (product) =>
      (!params.categoria || inCategory(categories, product.categorySlug, params.categoria)) &&
      (!params.badge || product.badge === params.badge) &&
      (!params.ate || product.price <= params.ate) &&
      (!query || textMatch(product, query, names[product.categorySlug]) > 0),
  );
  return rankProducts(list, params.ordenar ?? "relevancia", { query, categoryNames: names });
}
