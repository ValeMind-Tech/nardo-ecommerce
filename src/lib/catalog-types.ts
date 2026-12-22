/** Tipos compartilhados pela loja, pelo painel e pelo banco. */

export type ProductBadge = "Mais Vendido" | "Oferta" | "Novidade";

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  categorySlug: string;
  price: number;
  compareAtPrice?: number;
  unitLabel: string;
  minSuggestedQty?: number;
  image: string;
  badge?: ProductBadge;
  featured?: boolean;
  inStock: boolean;
  shortDescription: string;
  description: string;
  specs: string[];
  variants: string[];
}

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
  /** Categoria principal à qual esta subcategoria pertence (vazio nas categorias principais). */
  parentSlug?: string;
}

export type Promo = { code: string; label: string; minSubtotal?: number } & (
  | { kind: "percent"; percent: number }
  | { kind: "fixed"; amount: number }
);

/**
 * "reel": vídeo real da loja (Reels exportado ou enviado no painel).
 * "preview": gerado da foto do produto; a interface o marca como prévia.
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

export interface Campaign {
  id: string;
  productId: string;
  /** Caminho público da foto de campanha, ex.: /campaigns/perfume.webp */
  photo: string;
  title: string;
  line: string;
  /** IDs de produtos exibidos no carrossel de vídeos ao lado da campanha. */
  videos?: string[];
}

export interface OpeningHours {
  open: number;
  close: number;
}

export interface StoreInfo {
  name: string;
  shortName: string;
  tagline: string;
  city: string;
  address: string;
  addressShort: string;
  landmark: string;
  mapsUrl: string;
  hoursShort: string;
  hoursWeek: string;
  hoursSunday: string;
  whatsappDigits: string;
  whatsappDisplay: string;
  secondaryPhone: string;
  instagramHandle: string;
  instagramUrl: string;
  wholesaleMinOrder: number;
  deliveryNote: string;
}

export interface DeliverySettings {
  cities: string[];
  pickupNote: string;
  shippingNote: string;
}

/** O que o checkout precisa saber sobre pagamento online (Mercado Pago). */
export interface PaymentsInfo {
  /** Pagamento online disponível: ativado no painel e com credenciais no servidor. */
  online: boolean;
  /** Pix transparente disponível (usa o Access Token). */
  pix: boolean;
  /** Cartão transparente via Brick disponível (usa Access Token + Public Key). */
  card: boolean;
}

/** Tudo que a loja precisa para renderizar uma página, já hidratado do banco. */
export interface CatalogSnapshot {
  products: Product[];
  categories: Category[];
  promos: Promo[];
  videos: ProductVideo[];
  campaigns: Campaign[];
  store: StoreInfo;
  hours: OpeningHours[];
  delivery: DeliverySettings;
  /** Foto de vitrine de cada departamento, derivada dos produtos. */
  categoryImages: Record<string, string | null>;
  payments: PaymentsInfo;
}
