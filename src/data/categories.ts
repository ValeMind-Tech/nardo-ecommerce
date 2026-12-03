export type CategoryIconKey =
  | "smartphone"
  | "sparkles"
  | "speaker"
  | "droplets"
  | "baby"
  | "palette"
  | "wrench"
  | "cup";

export interface Category {
  slug: string;
  name: string;
  shortName: string;
  description: string;
  icon: CategoryIconKey;
}

export const CATEGORIES: Category[] = [
  {
    slug: "capas-peliculas",
    name: "Capas & Películas",
    shortName: "Capas",
    description: "Capas MagSafe, antichoque e películas 3D com giro diário para revenda.",
    icon: "smartphone",
  },
  {
    slug: "personalizadas",
    name: "Personalizadas",
    shortName: "Personalizadas",
    description: "Capas temáticas de Nossa Senhora Aparecida e modelos exclusivos.",
    icon: "sparkles",
  },
  {
    slug: "eletronicos",
    name: "Eletrônicos & Áudio",
    shortName: "Eletrônicos",
    description: "Caixas de som potentes, fones Bluetooth, acessórios e mobilidade elétrica.",
    icon: "speaker",
  },
  {
    slug: "perfumes-arabes",
    name: "Perfumes Árabes",
    shortName: "Perfumes",
    description: "Fragrâncias orientais de alta fixação em embalagens presentes.",
    icon: "droplets",
  },
  {
    slug: "brinquedos",
    name: "Brinquedos & Reborn",
    shortName: "Brinquedos",
    description: "Bebê Reborn, blocos educativos e brinquedos campeões de saída.",
    icon: "baby",
  },
  {
    slug: "make-beleza",
    name: "Make & Beleza",
    shortName: "Make",
    description: "Gloss, paletas, kits e boxes fechados com ótima margem para lojistas.",
    icon: "palette",
  },
  {
    slug: "ferramentas",
    name: "Ferramentas",
    shortName: "Ferramentas",
    description: "Maletas completas, jogos de soquetes e utilidades para casa e oficina.",
    icon: "wrench",
  },
  {
    slug: "verao-utilidades",
    name: "Verão & Utilidades",
    shortName: "Verão",
    description: "Copos e garrafas térmicas inox e artigos sazonais de alta procura.",
    icon: "cup",
  },
];
