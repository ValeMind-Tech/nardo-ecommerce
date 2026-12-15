import type { Campaign } from "../lib/catalog-types.ts";

export type { Campaign };

/** Campanhas da vitrine inicial. O painel edita esta lista no banco. */
export const CAMPAIGNS: Campaign[] = [
  { id: "camp-perfume", productId: "nv-004", photo: "/campaigns/perfume.webp", title: "Perfume árabe", line: "Eau de parfum Luxo · 100 ml" },
  {
    id: "camp-copos",
    productId: "nv-016",
    photo: "/campaigns/copos.webp",
    title: "Dupla térmica.",
    line: "Dois copos de 1,2 L com alça e canudo",
    videos: ["nv-004", "nv-010", "nv-006", "nv-005", "nv-002", "nv-007"],
  },
  { id: "camp-audio", productId: "nv-010", photo: "/campaigns/audio.webp", title: "Som sem fio.", line: "Headphone + fone TWS recarregável" },
  {
    id: "camp-make",
    productId: "nv-006",
    photo: "/campaigns/make.webp",
    title: "Tons de rosa.",
    line: "Gloss, blush, paleta e pincéis",
    videos: ["nv-010", "nv-008", "nv-004", "nv-003", "nv-009", "nv-001"],
  },
];
