"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { CatalogSnapshot, Category, Product, ProductVideo } from "@/lib/catalog-types";
import { filterProducts, getCategoryBySlug, getProductById, getProductBySlug, getRelatedProducts, type CatalogFilterParams } from "@/lib/catalog";
import { getFeedVideos, getProductMedia, getVideosForProduct, type MediaItem } from "@/lib/videos";
import { buildGeneralWhatsAppUrl, buildProductQuestionUrl, buildWhatsAppUrl } from "@/lib/whatsapp";

interface CatalogContextValue extends CatalogSnapshot {
  productById: (id: string) => Product | undefined;
  productBySlug: (slug: string) => Product | undefined;
  categoryBySlug: (slug: string) => Category | undefined;
  filter: (params: CatalogFilterParams) => Product[];
  related: (product: Product, limit?: number) => Product[];
  feedVideos: () => ProductVideo[];
  videosForProduct: (id: string) => ProductVideo[];
  productMedia: (product: Product) => MediaItem[];
  whatsappUrl: (message: string) => string;
  generalWhatsAppUrl: () => string;
  productQuestionUrl: (name: string, sku: string) => string;
  categoryPhotos: () => Array<{ category: Category; image: string | null }>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ value, children }: { value: CatalogSnapshot; children: ReactNode }) {
  const catalog = useMemo<CatalogContextValue>(
    () => ({
      ...value,
      productById: (id) => getProductById(value.products, id),
      productBySlug: (slug) => getProductBySlug(value.products, slug),
      categoryBySlug: (slug) => getCategoryBySlug(value.categories, slug),
      filter: (params) => filterProducts(value.products, value.categories, params),
      related: (product, limit = 8) => getRelatedProducts(value.products, product, limit),
      feedVideos: () => getFeedVideos(value.videos, value.products),
      videosForProduct: (id) => getVideosForProduct(value.videos, id),
      productMedia: (product) => getProductMedia(product, value.videos),
      whatsappUrl: (message) => buildWhatsAppUrl(message, value.store),
      generalWhatsAppUrl: () => buildGeneralWhatsAppUrl(value.store),
      productQuestionUrl: (name, sku) => buildProductQuestionUrl(value.store, name, sku),
      categoryPhotos: () => value.categories.map((category) => ({ category, image: value.categoryImages[category.slug] ?? null })),
    }),
    [value],
  );
  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const value = useContext(CatalogContext);
  if (!value) throw new Error("useCatalog must be used within CatalogProvider");
  return value;
}
