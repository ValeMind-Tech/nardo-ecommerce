import { CATEGORIES, type Category } from "@/data/categories";
import { PRODUCTS, type Product } from "@/data/products";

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

export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function getRelatedProducts(product: Product, limit = 4): Product[] {
  const sameCategory = PRODUCTS.filter(
    (p) => p.categorySlug === product.categorySlug && p.id !== product.id,
  );
  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }
  const others = PRODUCTS.filter(
    (p) => p.categorySlug !== product.categorySlug && p.id !== product.id,
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export type SortOption = "relevancia" | "menor-preco" | "maior-preco" | "ofertas";

export interface CatalogFilterParams {
  categoria?: string;
  q?: string;
  ordenar?: SortOption;
  badge?: string;
}

export function filterProducts(params: CatalogFilterParams): Product[] {
  const query = params.q?.trim().toLowerCase() ?? "";
  let list = [...PRODUCTS];

  if (params.categoria) {
    list = list.filter((p) => p.categorySlug === params.categoria);
  }

  if (params.badge) {
    const normalized = params.badge.toLowerCase();
    list = list.filter((p) => p.badge?.toLowerCase() === normalized);
  }

  if (query) {
    list = list.filter((p) => {
      const cat = getCategoryBySlug(p.categorySlug);
      return (
        p.name.toLowerCase().includes(query) ||
        p.shortDescription.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query) ||
        (cat?.name.toLowerCase().includes(query) ?? false)
      );
    });
  }

  switch (params.ordenar) {
    case "menor-preco":
      list.sort((a, b) => a.price - b.price);
      break;
    case "maior-preco":
      list.sort((a, b) => b.price - a.price);
      break;
    case "ofertas":
      list.sort((a, b) => {
        const discA = a.compareAtPrice ? (a.compareAtPrice - a.price) / a.compareAtPrice : 0;
        const discB = b.compareAtPrice ? (b.compareAtPrice - b.price) / b.compareAtPrice : 0;
        return discB - discA;
      });
      break;
    default:
      list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  return list;
}
