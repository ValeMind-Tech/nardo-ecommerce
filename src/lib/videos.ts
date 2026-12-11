import { PRODUCTS, type Product } from "../data/products.ts";
import { VIDEOS, type ProductVideo } from "../data/videos.ts";

export type MediaItem = { kind: "video"; video: ProductVideo } | { kind: "image"; src: string; alt: string };

export function getVideosForProduct(productId: string): ProductVideo[] {
  return VIDEOS.filter((v) => v.productId === productId);
}

export function getVideoById(id: string): ProductVideo | undefined {
  return VIDEOS.find((v) => v.id === id);
}

export function getFeedVideos(): ProductVideo[] {
  const bestSellers = new Set(PRODUCTS.filter((p) => p.badge === "Mais Vendido").map((p) => p.id));
  const ordered = [...VIDEOS.filter((v) => bestSellers.has(v.productId)), ...VIDEOS.filter((v) => !bestSellers.has(v.productId))];
  const seen = new Set<string>();
  return ordered.filter((v) => !seen.has(v.src) && seen.add(v.src));
}

export function getProductMedia(product: Product): MediaItem[] {
  return [
    ...getVideosForProduct(product.id).map((video): MediaItem => ({ kind: "video", video })),
    { kind: "image", src: product.image, alt: product.name },
  ];
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
