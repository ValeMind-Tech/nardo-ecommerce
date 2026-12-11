import { PRODUCTS, type Product } from "./products.ts";

/**
 * "reel": vídeo real da loja (ex.: Reels do Instagram exportado).
 * "preview": gerado da foto do produto por scripts/make-preview-videos.mjs; a interface o marca como prévia.
 */
export type VideoSource = "reel" | "preview";

export interface ProductVideo {
  id: string;
  productId: string;
  src: string;
  poster: string;
  source: VideoSource;
  durationSec: number;
}

/**
 * Vídeos reais da loja. Para publicar um: salve o .mp4 vertical (9:16) e uma capa .webp em
 * public/videos/ e adicione uma linha aqui. Ele substitui a prévia daquele produto.
 */
export const REELS: ProductVideo[] = [];

function previewFor(p: Product): ProductVideo {
  const name = p.image.replace(/^\/products\/prod-/, "").replace(/\.[a-z]+$/, "");
  return {
    id: `prev-${p.id}`,
    productId: p.id,
    src: `/videos/${name}.mp4`,
    poster: `/videos/${name}.webp`,
    source: "preview",
    durationSec: 6,
  };
}

const withReel = new Set(REELS.map((v) => v.productId));

export const VIDEOS: ProductVideo[] = [...REELS, ...PRODUCTS.filter((p) => !withReel.has(p.id)).map(previewFor)];
