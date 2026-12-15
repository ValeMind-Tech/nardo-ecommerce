import type { Product, ProductVideo } from "./catalog-types";

export type MediaItem = { kind: "video"; video: ProductVideo } | { kind: "image"; src: string; alt: string };

export function getVideosForProduct(videos: readonly ProductVideo[], productId: string): ProductVideo[] {
  return videos.filter((video) => video.productId === productId);
}

export function getVideoById(videos: readonly ProductVideo[], id: string): ProductVideo | undefined {
  return videos.find((video) => video.id === id);
}

export function getFeedVideos(videos: readonly ProductVideo[], products: readonly Product[]): ProductVideo[] {
  const bestSellers = new Set(products.filter((product) => product.badge === "Mais Vendido").map((product) => product.id));
  const ordered = [
    ...videos.filter((video) => bestSellers.has(video.productId)),
    ...videos.filter((video) => !bestSellers.has(video.productId)),
  ];
  const seen = new Set<string>();
  return ordered.filter((video) => !seen.has(video.src) && seen.add(video.src));
}

export function getProductMedia(product: Product, videos: readonly ProductVideo[]): MediaItem[] {
  return [
    ...getVideosForProduct(videos, product.id).map((video): MediaItem => ({ kind: "video", video })),
    { kind: "image", src: product.image, alt: product.name },
  ];
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
