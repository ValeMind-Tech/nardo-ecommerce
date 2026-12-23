import { PRODUCTS } from "./products.ts";
import { previewVideoFor } from "../lib/videos.ts";

/**
 * "reel": vídeo real da loja (ex.: Reels do Instagram exportado).
 * "preview": gerado da foto do produto por scripts/make-preview-videos.mjs; a interface o marca como prévia.
 */
import type { VideoSource, ProductVideo } from "../lib/catalog-types.ts";

export type { VideoSource, ProductVideo };

/**
 * Vídeos reais da loja. Para publicar um: salve o .mp4 vertical (9:16) e uma capa .webp em
 * public/videos/ e adicione uma linha aqui. Ele substitui a prévia daquele produto.
 */
export const REELS: ProductVideo[] = [];

const withReel = new Set(REELS.map((v) => v.productId));

export const VIDEOS: ProductVideo[] = [
  ...REELS,
  ...PRODUCTS.filter((p) => !withReel.has(p.id))
    .map(previewVideoFor)
    .filter((video): video is ProductVideo => video !== null),
];
