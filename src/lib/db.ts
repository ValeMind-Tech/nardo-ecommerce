import { mkdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import Database from "better-sqlite3";
import type {
  Campaign,
  CatalogSnapshot,
  Category,
  DeliverySettings,
  OpeningHours,
  Product,
  ProductVideo,
  Promo,
  StoreInfo,
} from "./catalog-types";
import { PRODUCTS } from "../data/products.ts";
import { CATEGORIES } from "../data/categories.ts";
import { PROMOS } from "../data/promos.ts";
import { CAMPAIGNS } from "../data/campaigns.ts";
import { REELS } from "../data/videos.ts";
import { CUSTOMER_SCHEMA_SQL, ORDERS_CUSTOMER_COLUMN_SQL, ORDERS_CUSTOMER_INDEX_SQL } from "./customer-schema.ts";
import { STORE } from "../data/store.ts";
import { OPENING_HOURS } from "./hours.ts";
import { previewVideoFor } from "./videos.ts";
import { isMercadoPagoCardConfigured, isMercadoPagoConfigured } from "./payments/config.ts";
import { countsAsRevenue, type PaymentFlow, type PaymentStatus } from "./payments/status.ts";

export type { PaymentFlow, PaymentStatus } from "./payments/status.ts";

export type StoreSettings = Omit<StoreInfo, "hoursShort" | "hoursWeek" | "hoursSunday">;

export interface Settings {
  store: StoreSettings;
  hours: OpeningHours[];
  delivery: DeliverySettings;
}

export interface Reel {
  id: string;
  productId: string;
  src: string;
  poster: string;
  durationSec: number;
  active: boolean;
}

export interface AdminUser {
  id: string;
  username: string;
  name: string;
  createdAt: string;
}

/** Escolhas da vitrine que não são dados do produto: oferta fixada e afins. */
export interface StorefrontSettings {
  /** Produto fixado como oferta do dia; vazio usa o maior desconto. */
  dealProductId?: string;
}

/** Aparência do site. Sem cor definida, a loja usa o degradê azul padrão. */
export interface AppearanceSettings {
  /** Cor de fundo do site em hexadecimal (#rrggbb). */
  background?: string;
}

export type OrderStatus = "novo" | "concluido" | "cancelado";
export type FulfillmentKind = "retirada" | "delivery" | "envio";

export interface OrderItem {
  productId: string;
  name: string;
  variant: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

/** Pedido enviado pelo checkout. A confirmação acontece no WhatsApp ou na loja. */
export interface Order {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  city: string;
  address: string;
  fulfillment: FulfillmentKind;
  payment: string;
  notes: string;
  couponCode?: string;
  discount: number;
  subtotal: number;
  total: number;
  status: OrderStatus;
  items: OrderItem[];
  /** Preenchidos apenas em pedidos com pagamento online (Mercado Pago). */
  paymentFlow?: PaymentFlow;
  paymentStatus?: PaymentStatus;
  paymentMethod?: string;
  paymentDetail?: string;
  mpPaymentId?: string;
  mpPreferenceId?: string;
  mpInitPoint?: string;
  publicToken?: string;
  paidAt?: string;
}

/** Configuração de pagamento online salva pelo painel. */
export interface PaymentsSettings {
  /** Quando true (padrão), o checkout oferece pagar pelo Mercado Pago se houver credenciais. */
  onlineEnabled: boolean;
}

export interface PaymentEvent {
  id: number;
  orderId: string;
  mpPaymentId: string;
  eventType: string;
  mpStatus: string;
  mpStatusDetail: string;
  amount: number | null;
  outcome: string;
  message: string;
  receivedAt: string;
}

export interface SalesReport {
  today: { orders: number; revenue: number };
  week: { orders: number; revenue: number };
  previousWeek: { orders: number; revenue: number };
  month: { orders: number; revenue: number };
  avgTicket: number;
  pieces: number;
  customers: number;
  days: Array<{ date: string; label: string; orders: number; revenue: number }>;
  topProducts: Array<{ productId: string; name: string; quantity: number; revenue: number }>;
  recent: Order[];
  counts: Record<OrderStatus, number>;
}

const DEFAULT_DELIVERY: DeliverySettings = {
  cities: ["Aparecida", "Guaratinguetá"],
  pickupNote: "Retire na loja em Aparecida",
  shippingNote: "Frete sob consulta no WhatsApp",
};

/** Corrige o nome da segunda cidade caso o seed antigo tenha sido digitado errado. */
function normalizeDelivery(value: Partial<DeliverySettings> | null | undefined): DeliverySettings {
  const cities = Array.isArray(value?.cities) ? value.cities.filter((c): c is string => typeof c === "string" && c.trim().length > 0) : DEFAULT_DELIVERY.cities;
  return {
    cities: cities.length ? cities : DEFAULT_DELIVERY.cities,
    pickupNote: value?.pickupNote?.trim() || DEFAULT_DELIVERY.pickupNote,
    shippingNote: value?.shippingNote?.trim() || DEFAULT_DELIVERY.shippingNote,
  };
}

function hoursCopy(hours: OpeningHours[]): OpeningHours[] {
  return Array.from({ length: 7 }, (_, day) => {
    const value = hours[day] ?? OPENING_HOURS[day];
    return { open: Number(value?.open ?? 8), close: Number(value?.close ?? 17) };
  });
}

export function hoursLabels(hours: OpeningHours[]) {
  const span = (h: OpeningHours) => `${h.open}h às ${h.close}h`;
  const week = hours[1] ?? hours[0];
  const sunday = hours[0];
  return {
    hoursWeek: `Segunda a Sábado: ${span(week)}`,
    hoursSunday: `Domingo: ${span(sunday)}`,
    hoursShort: `Seg–Sáb: ${span(week)} · Dom: ${span(sunday)}`,
  };
}

function categoryImages(categories: Category[], products: Product[]): Record<string, string | null> {
  const used = new Set<string>();
  const parentBySlug = new Map(categories.map((category) => [category.slug, category.parentSlug]));
  const belongs = (productCategory: string, categorySlug: string) => {
    let current: string | undefined = productCategory;
    for (let depth = 0; current && depth < 4; depth++) {
      if (current === categorySlug) return true;
      current = parentBySlug.get(current);
    }
    return false;
  };
  return Object.fromEntries(
    categories.map((category) => {
      const list = products.filter((product) => belongs(product.categorySlug, category.slug));
      const pick = list.find((product) => !used.has(product.image)) ?? list[0];
      if (pick) used.add(pick.image);
      return [category.slug, pick?.image ?? null];
    }),
  );
}

export function buildVideos(products: Product[], reels: Reel[]): ProductVideo[] {
  const withReel = new Set(reels.map((reel) => reel.productId));
  return [
    ...reels.map(({ id, productId, src, poster, durationSec }) => ({
      id,
      productId,
      src,
      poster,
      source: "reel" as const,
      durationSec,
    })),
    ...products
      .filter((product) => !withReel.has(product.id))
      .map(previewVideoFor)
      .filter((video): video is ProductVideo => video !== null),
  ];
}

interface DbGlobal {
  __nvDb?: Database.Database;
  __nvDbReady?: boolean;
}

const globalForDb = globalThis as unknown as DbGlobal;

function dbFile(): string {
  if (process.env.DB_PATH) return process.env.DB_PATH;
  const dataDir = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
  return path.join(dataDir, "store.db");
}

function createConnection(): Database.Database {
  const file = dbFile();
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  migrate(db);
  seed(db);
  return db;
}

export function getDb(): Database.Database {
  if (!globalForDb.__nvDb) {
    globalForDb.__nvDb = createConnection();
    globalForDb.__nvDbReady = true;
  }
  return globalForDb.__nvDb;
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      parent_slug TEXT REFERENCES categories(slug) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT NOT NULL,
      name TEXT NOT NULL,
      category_slug TEXT NOT NULL REFERENCES categories(slug) ON DELETE RESTRICT,
      price REAL NOT NULL,
      compare_at_price REAL,
      unit_label TEXT NOT NULL,
      min_suggested_qty INTEGER,
      image TEXT NOT NULL,
      badge TEXT,
      featured INTEGER NOT NULL DEFAULT 0,
      in_stock INTEGER NOT NULL DEFAULT 1,
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      specs TEXT NOT NULL DEFAULT '[]',
      variants TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_slug);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
    CREATE TABLE IF NOT EXISTS promos (
      code TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('percent', 'fixed')),
      percent REAL,
      amount REAL,
      min_subtotal REAL,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      photo TEXT NOT NULL,
      title TEXT NOT NULL,
      line TEXT NOT NULL,
      videos TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS reels (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      src TEXT NOT NULL,
      poster TEXT NOT NULL,
      duration_sec INTEGER NOT NULL DEFAULT 6,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      last_used_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_admin_sessions_user ON admin_sessions(user_id);
    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0,
      window_start INTEGER NOT NULL,
      blocked_until INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      fulfillment TEXT NOT NULL CHECK (fulfillment IN ('retirada', 'delivery', 'envio')),
      payment TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      coupon_code TEXT,
      discount REAL NOT NULL DEFAULT 0,
      subtotal REAL NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo', 'concluido', 'cancelado'))
    );
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE TABLE IF NOT EXISTS order_items (
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      variant TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      PRIMARY KEY (order_id, product_id, variant)
    );
    CREATE TABLE IF NOT EXISTS payment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL DEFAULT '',
      mp_payment_id TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL DEFAULT '',
      mp_status TEXT NOT NULL DEFAULT '',
      mp_status_detail TEXT NOT NULL DEFAULT '',
      amount REAL,
      outcome TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      received_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_payment_events_order ON payment_events(order_id);
    CREATE INDEX IF NOT EXISTS idx_payment_events_received ON payment_events(received_at);
  `);

  // Bancos criados antes do endereço no pedido ganham a coluna sem perder dados.
  const orderColumns = db.prepare("PRAGMA table_info(orders)").all() as Array<{ name: string }>;
  if (!orderColumns.some((column) => column.name === "address")) {
    db.exec("ALTER TABLE orders ADD COLUMN address TEXT NOT NULL DEFAULT ''");
  }
  // Bancos antigos ganham as colunas de pagamento online (Mercado Pago) sem perder pedidos.
  const paymentColumns: Array<[string, string]> = [
    ["customer_email", "TEXT NOT NULL DEFAULT ''"],
    ["payment_flow", "TEXT"],
    ["payment_status", "TEXT"],
    ["payment_method", "TEXT"],
    ["payment_detail", "TEXT"],
    ["mp_payment_id", "TEXT"],
    ["mp_preference_id", "TEXT"],
    ["mp_init_point", "TEXT"],
    ["public_token", "TEXT"],
    ["paid_at", "TEXT"],
  ];
  const existingOrderColumns = new Set(orderColumns.map((column) => column.name));
  for (const [name, type] of paymentColumns) {
    if (!existingOrderColumns.has(name)) {
      db.exec(`ALTER TABLE orders ADD COLUMN ${name} ${type}`);
    }
  }

  // Área do cliente: tabelas novas e a coluna orders.customer_id (nula para convidados). Só acrescenta.
  db.exec(CUSTOMER_SCHEMA_SQL);
  if (!orderColumns.some((column) => column.name === "customer_id")) {
    db.exec(ORDERS_CUSTOMER_COLUMN_SQL);
  }
  db.exec(ORDERS_CUSTOMER_INDEX_SQL);

  // Bancos criados antes das subcategorias ganham a coluna de categoria pai sem perder dados.
  const categoryColumns = db.prepare("PRAGMA table_info(categories)").all() as Array<{ name: string }>;
  if (!categoryColumns.some((column) => column.name === "parent_slug")) {
    db.exec("ALTER TABLE categories ADD COLUMN parent_slug TEXT REFERENCES categories(slug) ON DELETE RESTRICT");
  }
}

function seed(db: Database.Database) {
  const ready = db.prepare("SELECT value FROM meta WHERE key = 'seed_version'").get() as { value?: string } | undefined;
  if (ready?.value) return;

  const insertCategory = db.prepare(
    `INSERT OR IGNORE INTO categories (slug, name, short_name, description, icon, sort_order)
     VALUES (@slug, @name, @shortName, @description, @icon, @sortOrder)`,
  );
  const insertProduct = db.prepare(
    `INSERT OR IGNORE INTO products
      (id, slug, sku, name, category_slug, price, compare_at_price, unit_label, min_suggested_qty, image, badge, featured, in_stock, short_description, description, specs, variants, sort_order)
     VALUES
      (@id, @slug, @sku, @name, @categorySlug, @price, @compareAtPrice, @unitLabel, @minSuggestedQty, @image, @badge, @featured, @inStock, @shortDescription, @description, @specs, @variants, @sortOrder)`,
  );
  const insertPromo = db.prepare(
    `INSERT OR IGNORE INTO promos (code, label, kind, percent, amount, min_subtotal, active)
     VALUES (@code, @label, @kind, @percent, @amount, @minSubtotal, 1)`,
  );
  const insertCampaign = db.prepare(
    `INSERT OR IGNORE INTO campaigns (id, product_id, photo, title, line, videos, sort_order, active)
     VALUES (@id, @productId, @photo, @title, @line, @videos, @sortOrder, 1)`,
  );
  const insertReel = db.prepare(
    `INSERT OR IGNORE INTO reels (id, product_id, src, poster, duration_sec, active)
     VALUES (@id, @productId, @src, @poster, @durationSec, 1)`,
  );
  const insertSetting = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
  const markSeeded = db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seed_version', '1')");

  const storeSeed: StoreSettings = {
    name: STORE.name,
    shortName: STORE.shortName,
    tagline: STORE.tagline,
    city: STORE.city,
    address: STORE.address,
    addressShort: STORE.addressShort,
    landmark: STORE.landmark,
    mapsUrl: STORE.mapsUrl,
    whatsappDigits: STORE.whatsappDigits,
    whatsappDisplay: STORE.whatsappDisplay,
    secondaryPhone: STORE.secondaryPhone,
    instagramHandle: STORE.instagramHandle,
    instagramUrl: STORE.instagramUrl,
    wholesaleMinOrder: STORE.wholesaleMinOrder,
    deliveryNote: STORE.deliveryNote,
  };

  db.transaction(() => {
    CATEGORIES.forEach((category, index) => insertCategory.run({ ...category, sortOrder: index }));
    PRODUCTS.forEach((product, index) =>
      insertProduct.run({
        id: product.id,
        slug: product.slug,
        sku: product.sku,
        name: product.name,
        categorySlug: product.categorySlug,
        price: product.price,
        compareAtPrice: product.compareAtPrice ?? null,
        unitLabel: product.unitLabel,
        minSuggestedQty: product.minSuggestedQty ?? null,
        image: product.image,
        badge: product.badge ?? null,
        featured: product.featured ? 1 : 0,
        inStock: product.inStock ? 1 : 0,
        shortDescription: product.shortDescription,
        description: product.description,
        specs: JSON.stringify(product.specs),
        variants: JSON.stringify(product.variants),
        sortOrder: index,
      }),
    );
    PROMOS.forEach((promo) =>
      insertPromo.run({
        code: promo.code,
        label: promo.label,
        kind: promo.kind,
        percent: promo.kind === "percent" ? promo.percent : null,
        amount: promo.kind === "fixed" ? promo.amount : null,
        minSubtotal: promo.minSubtotal ?? null,
      }),
    );
    CAMPAIGNS.forEach((campaign, index) =>
      insertCampaign.run({
        id: campaign.id,
        productId: campaign.productId,
        photo: campaign.photo,
        title: campaign.title,
        line: campaign.line,
        videos: JSON.stringify(campaign.videos ?? []),
        sortOrder: index,
      }),
    );
    REELS.forEach((reel) => insertReel.run({ ...reel }));
    insertSetting.run("store", JSON.stringify(storeSeed));
    insertSetting.run("hours", JSON.stringify(hoursCopy(OPENING_HOURS as OpeningHours[])));
    insertSetting.run("delivery", JSON.stringify(normalizeDelivery({ cities: ["Aparecida", "Guaratinguetá"] })));
    markSeeded.run();
  })();
}

type ProductRow = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  category_slug: string;
  price: number;
  compare_at_price: number | null;
  unit_label: string;
  min_suggested_qty: number | null;
  image: string;
  badge: string | null;
  featured: number;
  in_stock: number;
  short_description: string;
  description: string;
  specs: string;
  variants: string;
};

type CategoryRow = {
  slug: string;
  name: string;
  short_name: string;
  description: string;
  icon: string;
  sort_order: number;
  parent_slug: string | null;
};

type PromoRow = {
  code: string;
  label: string;
  kind: string;
  percent: number | null;
  amount: number | null;
  min_subtotal: number | null;
  active: number;
};

type CampaignRow = {
  id: string;
  product_id: string;
  photo: string;
  title: string;
  line: string;
  videos: string;
  sort_order: number;
  active: number;
};

type ReelRow = {
  id: string;
  product_id: string;
  src: string;
  poster: string;
  duration_sec: number;
  active: number;
};

function parseArray(raw: string): string[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    name: row.name,
    categorySlug: row.category_slug,
    price: row.price,
    compareAtPrice: row.compare_at_price ?? undefined,
    unitLabel: row.unit_label,
    minSuggestedQty: row.min_suggested_qty ?? undefined,
    image: row.image,
    badge: (row.badge as Product["badge"]) ?? undefined,
    featured: row.featured === 1,
    inStock: row.in_stock === 1,
    shortDescription: row.short_description,
    description: row.description,
    specs: parseArray(row.specs),
    variants: parseArray(row.variants),
  };
}

function toCategory(row: CategoryRow): Category {
  return {
    slug: row.slug,
    name: row.name,
    shortName: row.short_name,
    description: row.description,
    icon: row.icon as Category["icon"],
    ...(row.parent_slug ? { parentSlug: row.parent_slug } : {}),
  };
}

function toPromo(row: PromoRow): Promo {
  const base = {
    code: row.code,
    label: row.label,
    ...(row.min_subtotal != null ? { minSubtotal: row.min_subtotal } : {}),
  };
  return row.kind === "percent"
    ? { ...base, kind: "percent" as const, percent: row.percent ?? 0 }
    : { ...base, kind: "fixed" as const, amount: row.amount ?? 0 };
}

function toCampaign(row: CampaignRow): Campaign {
  return {
    id: row.id,
    productId: row.product_id,
    photo: row.photo,
    title: row.title,
    line: row.line,
    ...(parseArray(row.videos).length ? { videos: parseArray(row.videos) } : {}),
  };
}

function toReel(row: ReelRow): Reel {
  return {
    id: row.id,
    productId: row.product_id,
    src: row.src,
    poster: row.poster,
    durationSec: row.duration_sec,
    active: row.active === 1,
  };
}

export function listProducts(): Product[] {
  const rows = getDb().prepare("SELECT * FROM products ORDER BY sort_order, name COLLATE NOCASE").all() as ProductRow[];
  return rows.map(toProduct);
}

export function findProductById(id: string): Product | undefined {
  const row = getDb().prepare("SELECT * FROM products WHERE id = ?").get(id) as ProductRow | undefined;
  return row ? toProduct(row) : undefined;
}

export function findProductBySlug(slug: string): Product | undefined {
  const row = getDb().prepare("SELECT * FROM products WHERE slug = ?").get(slug) as ProductRow | undefined;
  return row ? toProduct(row) : undefined;
}

export function productSlugExists(slug: string, exceptId?: string): boolean {
  const row = getDb().prepare("SELECT id FROM products WHERE slug = ? AND id <> ?").get(slug, exceptId ?? "") as { id: string } | undefined;
  return Boolean(row);
}

export function listCategories(): Category[] {
  const rows = getDb().prepare("SELECT * FROM categories ORDER BY sort_order, name COLLATE NOCASE").all() as CategoryRow[];
  const all = rows.map(toCategory);
  const roots = all.filter((category) => !category.parentSlug || !all.some((parent) => parent.slug === category.parentSlug));
  const ordered: Category[] = [];
  const seen = new Set<string>();
  for (const root of roots) {
    if (seen.has(root.slug)) continue;
    seen.add(root.slug);
    ordered.push(root);
    for (const child of all) {
      if (child.parentSlug === root.slug && !seen.has(child.slug)) {
        seen.add(child.slug);
        ordered.push(child);
      }
    }
  }
  for (const category of all) if (!seen.has(category.slug)) ordered.push(category);
  return ordered;
}

export function findCategoryBySlug(slug: string): Category | undefined {
  const row = getDb().prepare("SELECT * FROM categories WHERE slug = ?").get(slug) as CategoryRow | undefined;
  return row ? toCategory(row) : undefined;
}

export function listPromos(onlyActive = false): Promo[] {
  const rows = getDb()
    .prepare(`SELECT * FROM promos ${onlyActive ? "WHERE active = 1" : ""} ORDER BY code COLLATE NOCASE`)
    .all() as PromoRow[];
  return rows.map(toPromo);
}

export function listPromosWithStatus(): Array<{ promo: Promo; active: boolean }> {
  const rows = getDb().prepare("SELECT * FROM promos ORDER BY code COLLATE NOCASE").all() as PromoRow[];
  return rows.map((row) => ({ promo: toPromo(row), active: row.active === 1 }));
}

export function listCampaigns(onlyActive = false): Campaign[] {
  const rows = getDb()
    .prepare(`SELECT * FROM campaigns ${onlyActive ? "WHERE active = 1" : ""} ORDER BY sort_order, id`)
    .all() as CampaignRow[];
  return rows.map(toCampaign);
}

export function listCampaignsWithMeta(): Array<{ campaign: Campaign; active: boolean; sortOrder: number }> {
  const rows = getDb().prepare("SELECT * FROM campaigns ORDER BY sort_order, id").all() as CampaignRow[];
  return rows.map((row) => ({ campaign: toCampaign(row), active: row.active === 1, sortOrder: row.sort_order }));
}

export function listReels(onlyActive = false): Reel[] {
  const rows = getDb()
    .prepare(`SELECT * FROM reels ${onlyActive ? "WHERE active = 1" : ""} ORDER BY product_id`)
    .all() as ReelRow[];
  return rows.map(toReel);
}

export function findReelById(id: string): Reel | undefined {
  const row = getDb().prepare("SELECT * FROM reels WHERE id = ?").get(id) as ReelRow | undefined;
  return row ? toReel(row) : undefined;
}

export function isReelMediaInUse(publicPath: string): boolean {
  if (!publicPath) return false;
  return Boolean(getDb().prepare("SELECT 1 FROM reels WHERE src = ? OR poster = ? LIMIT 1").get(publicPath, publicPath));
}

export function isProductImageInUse(image: string): boolean {
  if (!image) return false;
  return Boolean(getDb().prepare("SELECT 1 FROM products WHERE image = ? LIMIT 1").get(image));
}

export function isCampaignPhotoInUse(photo: string): boolean {
  if (!photo) return false;
  return Boolean(getDb().prepare("SELECT 1 FROM campaigns WHERE photo = ? LIMIT 1").get(photo));
}

function readSetting<T>(key: string, fallback: T): T {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export function readSettings(): Settings {
  return {
    store: readSetting<StoreSettings>("store", {
      name: STORE.name,
      shortName: STORE.shortName,
      tagline: STORE.tagline,
      city: STORE.city,
      address: STORE.address,
      addressShort: STORE.addressShort,
      landmark: STORE.landmark,
      mapsUrl: STORE.mapsUrl,
      whatsappDigits: STORE.whatsappDigits,
      whatsappDisplay: STORE.whatsappDisplay,
      secondaryPhone: STORE.secondaryPhone,
      instagramHandle: STORE.instagramHandle,
      instagramUrl: STORE.instagramUrl,
      wholesaleMinOrder: STORE.wholesaleMinOrder,
      deliveryNote: STORE.deliveryNote,
    }),
    hours: hoursCopy(readSetting<OpeningHours[]>("hours", OPENING_HOURS as OpeningHours[])),
    delivery: normalizeDelivery(readSetting<DeliverySettings>("delivery", DEFAULT_DELIVERY)),
  };
}

export function writeSettings(input: Settings) {
  const db = getDb();
  const store = {
    ...input.store,
    wholesaleMinOrder: Math.max(0, Number(input.store.wholesaleMinOrder) || 0),
  };
  db.transaction(() => {
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('store', ?)").run(JSON.stringify(store));
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('hours', ?)").run(JSON.stringify(hoursCopy(input.hours)));
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('delivery', ?)").run(JSON.stringify(normalizeDelivery(input.delivery)));
  })();
}

export function readStorefront(): StorefrontSettings {
  const value = readSetting<StorefrontSettings>("storefront", {});
  const dealProductId = typeof value.dealProductId === "string" && value.dealProductId ? value.dealProductId : undefined;
  return { dealProductId };
}

export function writeStorefront(value: StorefrontSettings) {
  const normalized: StorefrontSettings = value.dealProductId ? { dealProductId: value.dealProductId } : {};
  getDb()
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('storefront', ?)")
    .run(JSON.stringify(normalized));
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function normalizeBackground(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const color = value.trim().toLowerCase();
  return HEX_COLOR.test(color) ? color : undefined;
}

export function readAppearance(): AppearanceSettings {
  const value = readSetting<AppearanceSettings>("appearance", {});
  const background = normalizeBackground(value?.background);
  return background ? { background } : {};
}

export function writeAppearance(value: AppearanceSettings) {
  const background = normalizeBackground(value.background);
  const normalized: AppearanceSettings = background ? { background } : {};
  getDb()
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('appearance', ?)")
    .run(JSON.stringify(normalized));
}

export function readPayments(): PaymentsSettings {
  const value = readSetting<Partial<PaymentsSettings>>("payments", {});
  return { onlineEnabled: value.onlineEnabled !== false };
}

export function writePayments(value: Partial<PaymentsSettings>) {
  const normalized: PaymentsSettings = { onlineEnabled: value.onlineEnabled !== false };
  getDb()
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('payments', ?)")
    .run(JSON.stringify(normalized));
}

export function getCatalog(): CatalogSnapshot {
  const products = listProducts();
  const categories = listCategories();
  const settings = readSettings();
  return {
    products,
    categories,
    promos: listPromos(true),
    campaigns: listCampaigns(true),
    videos: buildVideos(products, listReels(true)),
    store: { ...settings.store, ...hoursLabels(settings.hours) },
    hours: settings.hours,
    delivery: settings.delivery,
    categoryImages: categoryImages(categories, products),
    payments: (() => {
      const online = readPayments().onlineEnabled && isMercadoPagoConfigured();
      return { online, pix: online, card: online && isMercadoPagoCardConfigured() };
    })(),
  };
}

/* ---------- Escrita (painel) ---------- */

export function nextProductId(): string {
  return `nv-${randomUUID().slice(0, 8)}`;
}

export function insertProduct(product: Product) {
  const db = getDb();
  const order = (db.prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM products").get() as { next: number }).next;
  db.prepare(
    `INSERT INTO products
      (id, slug, sku, name, category_slug, price, compare_at_price, unit_label, min_suggested_qty, image, badge, featured, in_stock, short_description, description, specs, variants, sort_order)
     VALUES
      (@id, @slug, @sku, @name, @categorySlug, @price, @compareAtPrice, @unitLabel, @minSuggestedQty, @image, @badge, @featured, @inStock, @shortDescription, @description, @specs, @variants, @sortOrder)`,
  ).run({
    ...product,
    compareAtPrice: product.compareAtPrice ?? null,
    minSuggestedQty: product.minSuggestedQty ?? null,
    badge: product.badge ?? null,
    featured: product.featured ? 1 : 0,
    inStock: product.inStock ? 1 : 0,
    specs: JSON.stringify(product.specs),
    variants: JSON.stringify(product.variants),
    sortOrder: order,
  });
}

export function updateProduct(id: string, product: Product) {
  getDb()
    .prepare(
      `UPDATE products SET
        slug = @slug, sku = @sku, name = @name, category_slug = @categorySlug, price = @price,
        compare_at_price = @compareAtPrice, unit_label = @unitLabel, min_suggested_qty = @minSuggestedQty,
        image = @image, badge = @badge, featured = @featured, in_stock = @inStock,
        short_description = @shortDescription, description = @description, specs = @specs, variants = @variants,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = @id`,
    )
    .run({
      id,
      slug: product.slug,
      sku: product.sku,
      name: product.name,
      categorySlug: product.categorySlug,
      price: product.price,
      compareAtPrice: product.compareAtPrice ?? null,
      unitLabel: product.unitLabel,
      minSuggestedQty: product.minSuggestedQty ?? null,
      image: product.image,
      badge: product.badge ?? null,
      featured: product.featured ? 1 : 0,
      inStock: product.inStock ? 1 : 0,
      shortDescription: product.shortDescription,
      description: product.description,
      specs: JSON.stringify(product.specs),
      variants: JSON.stringify(product.variants),
    });
}

export function deleteProduct(id: string) {
  getDb().prepare("DELETE FROM products WHERE id = ?").run(id);
}

/**
 * Grava a ordem de prioridade dos produtos na ordem recebida.
 * Ids desconhecidos são ignorados e produtos que não vieram na lista ficam no fim, na ordem atual.
 */
export function reorderProducts(ids: readonly string[]) {
  const db = getDb();
  const rows = db
    .prepare("SELECT id FROM products ORDER BY sort_order, name COLLATE NOCASE")
    .all() as Array<{ id: string }>;
  const known = new Set(rows.map((row) => row.id));
  const ordered: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (known.has(id) && !seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }
  for (const row of rows) if (!seen.has(row.id)) ordered.push(row.id);

  db.transaction(() => {
    const update = db.prepare("UPDATE products SET sort_order = ? WHERE id = ?");
    ordered.forEach((id, index) => update.run(index, id));
  })();
}

export function insertCategory(category: Category) {
  const db = getDb();
  const order = (db.prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM categories").get() as { next: number }).next;
  db.prepare(
    `INSERT INTO categories (slug, name, short_name, description, icon, sort_order, parent_slug)
     VALUES (@slug, @name, @shortName, @description, @icon, @sortOrder, @parentSlug)`,
  ).run({ ...category, parentSlug: category.parentSlug ?? null, sortOrder: order });
}

export function updateCategory(slug: string, category: Category) {
  getDb()
    .prepare(
      `UPDATE categories SET name = @name, short_name = @shortName, description = @description, icon = @icon, parent_slug = @parentSlug WHERE slug = @oldSlug`,
    )
    .run({ ...category, parentSlug: category.parentSlug ?? null, oldSlug: slug });
}

export function deleteCategory(slug: string) {
  const db = getDb();
  const hasChildren = db.prepare("SELECT 1 FROM categories WHERE parent_slug = ? LIMIT 1").get(slug);
  if (hasChildren) throw new Error("CATEGORY_HAS_CHILDREN");
  const hasProducts = db.prepare("SELECT 1 FROM products WHERE category_slug = ? LIMIT 1").get(slug);
  if (hasProducts) throw new Error("CATEGORY_HAS_PRODUCTS");
  db.prepare("DELETE FROM categories WHERE slug = ?").run(slug);
}

export function renameCategorySlug(oldSlug: string, newSlug: string) {
  const db = getDb();
  db.transaction(() => {
    db.pragma("defer_foreign_keys = ON");
    db.prepare("UPDATE categories SET slug = ? WHERE slug = ?").run(newSlug, oldSlug);
    db.prepare("UPDATE categories SET parent_slug = ? WHERE parent_slug = ?").run(newSlug, oldSlug);
    db.prepare("UPDATE products SET category_slug = ? WHERE category_slug = ?").run(newSlug, oldSlug);
  })();
}

export function upsertPromo(promo: Promo, active = true) {
  getDb()
    .prepare(
      `INSERT INTO promos (code, label, kind, percent, amount, min_subtotal, active)
       VALUES (@code, @label, @kind, @percent, @amount, @minSubtotal, @active)
       ON CONFLICT(code) DO UPDATE SET
         label = excluded.label, kind = excluded.kind, percent = excluded.percent,
         amount = excluded.amount, min_subtotal = excluded.min_subtotal, active = excluded.active`,
    )
    .run({
      code: promo.code,
      label: promo.label,
      kind: promo.kind,
      percent: promo.kind === "percent" ? promo.percent : null,
      amount: promo.kind === "fixed" ? promo.amount : null,
      minSubtotal: promo.minSubtotal ?? null,
      active: active ? 1 : 0,
    });
}

export function deletePromo(code: string) {
  getDb().prepare("DELETE FROM promos WHERE code = ?").run(code);
}

export function upsertCampaign(campaign: Campaign, sortOrder: number, active = true) {
  getDb()
    .prepare(
      `INSERT INTO campaigns (id, product_id, photo, title, line, videos, sort_order, active)
       VALUES (@id, @productId, @photo, @title, @line, @videos, @sortOrder, @active)
       ON CONFLICT(id) DO UPDATE SET
         product_id = excluded.product_id, photo = excluded.photo, title = excluded.title,
         line = excluded.line, videos = excluded.videos, sort_order = excluded.sort_order, active = excluded.active`,
    )
    .run({
      id: campaign.id,
      productId: campaign.productId,
      photo: campaign.photo,
      title: campaign.title,
      line: campaign.line,
      videos: JSON.stringify(campaign.videos ?? []),
      sortOrder,
      active: active ? 1 : 0,
    });
}

export function deleteCampaign(id: string) {
  getDb().prepare("DELETE FROM campaigns WHERE id = ?").run(id);
}

export function upsertReel(reel: Reel) {
  getDb()
    .prepare(
      `INSERT INTO reels (id, product_id, src, poster, duration_sec, active)
       VALUES (@id, @productId, @src, @poster, @durationSec, @active)
       ON CONFLICT(id) DO UPDATE SET
         product_id = excluded.product_id, src = excluded.src, poster = excluded.poster,
         duration_sec = excluded.duration_sec, active = excluded.active`,
    )
    .run({ ...reel, active: reel.active ? 1 : 0 });
}

export function deleteReel(id: string) {
  getDb().prepare("DELETE FROM reels WHERE id = ?").run(id);
}

export function countProducts(): number {
  return (getDb().prepare("SELECT COUNT(*) AS n FROM products").get() as { n: number }).n;
}

/* ---------- Acesso ---------- */

type AdminUserRow = {
  id: string;
  username: string;
  name: string;
  password_hash: string;
  created_at: string;
};

function toAdminUser(row: AdminUserRow): AdminUser {
  return { id: row.id, username: row.username, name: row.name, createdAt: row.created_at };
}

export function countAdminUsers(): number {
  return (getDb().prepare("SELECT COUNT(*) AS n FROM admin_users").get() as { n: number }).n;
}

export function findAdminUser(username: string): (AdminUser & { passwordHash: string }) | null {
  const row = getDb()
    .prepare("SELECT * FROM admin_users WHERE username = ? COLLATE NOCASE")
    .get(username) as AdminUserRow | undefined;
  return row ? { ...toAdminUser(row), passwordHash: row.password_hash } : null;
}

export function findAdminUserById(id: string): AdminUser | null {
  const row = getDb().prepare("SELECT * FROM admin_users WHERE id = ?").get(id) as AdminUserRow | undefined;
  return row ? toAdminUser(row) : null;
}

export function insertAdminUser(user: AdminUser & { passwordHash: string }) {
  getDb()
    .prepare(
      "INSERT INTO admin_users (id, username, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(user.id, user.username, user.name, user.passwordHash, user.createdAt);
}

export function updateAdminUserPassword(id: string, passwordHash: string) {
  getDb().prepare("UPDATE admin_users SET password_hash = ? WHERE id = ?").run(passwordHash, id);
}

/* ---------- Pedidos ---------- */

type OrderRow = {
  id: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  city: string;
  address: string;
  fulfillment: FulfillmentKind;
  payment: string;
  notes: string;
  coupon_code: string | null;
  discount: number;
  subtotal: number;
  total: number;
  status: OrderStatus;
  payment_flow: string | null;
  payment_status: string | null;
  payment_method: string | null;
  payment_detail: string | null;
  mp_payment_id: string | null;
  mp_preference_id: string | null;
  mp_init_point: string | null;
  public_token: string | null;
  paid_at: string | null;
};

type OrderItemRow = {
  order_id: string;
  product_id: string;
  product_name: string;
  variant: string;
  quantity: number;
  unit_price: number;
};

function toOrderItem(row: OrderItemRow): OrderItem {
  return {
    productId: row.product_id,
    name: row.product_name,
    variant: row.variant,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    lineTotal: Math.round(row.unit_price * row.quantity * 100) / 100,
  };
}

function toOrder(row: OrderRow, items: OrderItem[]): Order {
  return {
    id: row.id,
    createdAt: row.created_at,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    ...(row.customer_email ? { customerEmail: row.customer_email } : {}),
    city: row.city,
    address: row.address,
    fulfillment: row.fulfillment,
    payment: row.payment,
    notes: row.notes,
    ...(row.coupon_code ? { couponCode: row.coupon_code } : {}),
    discount: row.discount,
    subtotal: row.subtotal,
    total: row.total,
    status: row.status,
    items,
    ...(row.payment_flow ? { paymentFlow: row.payment_flow as PaymentFlow } : {}),
    ...(row.payment_status ? { paymentStatus: row.payment_status as PaymentStatus } : {}),
    ...(row.payment_method ? { paymentMethod: row.payment_method } : {}),
    ...(row.payment_detail ? { paymentDetail: row.payment_detail } : {}),
    ...(row.mp_payment_id ? { mpPaymentId: row.mp_payment_id } : {}),
    ...(row.mp_preference_id ? { mpPreferenceId: row.mp_preference_id } : {}),
    ...(row.mp_init_point ? { mpInitPoint: row.mp_init_point } : {}),
    ...(row.public_token ? { publicToken: row.public_token } : {}),
    ...(row.paid_at ? { paidAt: row.paid_at } : {}),
  };
}

export function listOrders(limit = 200): Order[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT ?").all(limit) as OrderRow[];
  if (!rows.length) return [];

  const placeholders = rows.map(() => "?").join(",");
  const itemRows = db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`)
    .all(...rows.map((row) => row.id)) as OrderItemRow[];

  const byOrder = new Map<string, OrderItem[]>();
  for (const item of itemRows) {
    const list = byOrder.get(item.order_id) ?? [];
    list.push(toOrderItem(item));
    byOrder.set(item.order_id, list);
  }

  return rows.map((row) => toOrder(row, byOrder.get(row.id) ?? []));
}

/** Pedidos de um telefone a partir de uma data, para reconhecer o mesmo pedido enviado de novo. */
export function findRecentOrders(phone: string, since: string): Order[] {
  const rows = getDb()
    .prepare("SELECT id FROM orders WHERE created_at >= ? AND customer_phone = ?")
    .all(since, phone) as Array<{ id: string }>;
  return rows.flatMap(({ id }) => findOrderById(id) ?? []);
}

export function findOrderById(id: string): Order | undefined {
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(id) as OrderRow | undefined;
  if (!row) return undefined;
  const itemRows = db
    .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY rowid")
    .all(id) as OrderItemRow[];
  return toOrder(row, itemRows.map(toOrderItem));
}

export function insertOrder(order: Order, customerId: string | null = null) {
  const db = getDb();
  db.transaction(() => {
    db.prepare(
      `INSERT INTO orders
        (id, created_at, customer_name, customer_phone, customer_email, city, address, fulfillment, payment, notes, coupon_code, discount, subtotal, total, status,
         payment_flow, payment_status, payment_method, payment_detail, mp_payment_id, mp_preference_id, mp_init_point, public_token, paid_at, customer_id)
       VALUES
        (@id, @createdAt, @customerName, @customerPhone, @customerEmail, @city, @address, @fulfillment, @payment, @notes, @couponCode, @discount, @subtotal, @total, @status,
         @paymentFlow, @paymentStatus, @paymentMethod, @paymentDetail, @mpPaymentId, @mpPreferenceId, @mpInitPoint, @publicToken, @paidAt, @customerId)`,
    ).run({
      id: order.id,
      createdAt: order.createdAt,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.customerEmail ?? "",
      city: order.city,
      address: order.address,
      fulfillment: order.fulfillment,
      payment: order.payment,
      notes: order.notes,
      couponCode: order.couponCode ?? null,
      discount: order.discount,
      subtotal: order.subtotal,
      total: order.total,
      status: order.status,
      customerId,
      paymentFlow: order.paymentFlow ?? null,
      paymentStatus: order.paymentStatus ?? null,
      paymentMethod: order.paymentMethod ?? null,
      paymentDetail: order.paymentDetail ?? null,
      mpPaymentId: order.mpPaymentId ?? null,
      mpPreferenceId: order.mpPreferenceId ?? null,
      mpInitPoint: order.mpInitPoint ?? null,
      publicToken: order.publicToken ?? null,
      paidAt: order.paidAt ?? null,
    });

    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name, variant, quantity, unit_price)
       VALUES (@orderId, @productId, @name, @variant, @quantity, @unitPrice)`,
    );
    for (const item of order.items) {
      insertItem.run({
        orderId: order.id,
        productId: item.productId,
        name: item.name,
        variant: item.variant,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      });
    }
  })();
}

export function updateOrderStatus(id: string, status: OrderStatus) {
  getDb().prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, id);
}

export function updateOrderPreference(id: string, mpPreferenceId: string, mpInitPoint: string) {
  getDb()
    .prepare("UPDATE orders SET mp_preference_id = ?, mp_init_point = ? WHERE id = ?")
    .run(mpPreferenceId, mpInitPoint, id);
}

export function updateOrderPayment(
  id: string,
  patch: {
    paymentStatus?: PaymentStatus;
    paymentMethod?: string;
    paymentDetail?: string;
    mpPaymentId?: string;
    paidAt?: string;
  },
) {
  getDb()
    .prepare(
      `UPDATE orders SET
         payment_status = COALESCE(?, payment_status),
         payment_method = COALESCE(?, payment_method),
         payment_detail = COALESCE(?, payment_detail),
         mp_payment_id = COALESCE(?, mp_payment_id),
         paid_at = COALESCE(?, paid_at)
       WHERE id = ?`,
    )
    .run(
      patch.paymentStatus ?? null,
      patch.paymentMethod ?? null,
      patch.paymentDetail ?? null,
      patch.mpPaymentId ?? null,
      patch.paidAt ?? null,
      id,
    );
}

export function deleteOrder(id: string) {
  getDb().prepare("DELETE FROM orders WHERE id = ?").run(id);
}

type PaymentEventRow = {
  id: number;
  order_id: string;
  mp_payment_id: string;
  event_type: string;
  mp_status: string;
  mp_status_detail: string;
  amount: number | null;
  outcome: string;
  message: string;
  received_at: string;
};

export function recordPaymentEvent(event: {
  orderId?: string;
  mpPaymentId?: string;
  eventType?: string;
  mpStatus?: string;
  mpStatusDetail?: string;
  amount?: number | null;
  outcome: string;
  message?: string;
}) {
  getDb()
    .prepare(
      `INSERT INTO payment_events (order_id, mp_payment_id, event_type, mp_status, mp_status_detail, amount, outcome, message, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      event.orderId ?? "",
      event.mpPaymentId ?? "",
      event.eventType ?? "",
      event.mpStatus ?? "",
      event.mpStatusDetail ?? "",
      event.amount ?? null,
      event.outcome,
      (event.message ?? "").slice(0, 500),
      new Date().toISOString(),
    );
  // Mantém o histórico de notificações enxuto sem apagar os eventos mais recentes.
  try {
    getDb()
      .prepare("DELETE FROM payment_events WHERE id <= (SELECT COALESCE(MAX(id), 0) - 1000 FROM payment_events)")
      .run();
  } catch {
    // Se a limpeza falhar, o evento já foi gravado.
  }
}

export function listPaymentEvents(limit = 10): PaymentEvent[] {
  const rows = getDb()
    .prepare("SELECT * FROM payment_events ORDER BY id DESC LIMIT ?")
    .all(limit) as PaymentEventRow[];
  return rows.map((row) => ({
    id: row.id,
    orderId: row.order_id,
    mpPaymentId: row.mp_payment_id,
    eventType: row.event_type,
    mpStatus: row.mp_status,
    mpStatusDetail: row.mp_status_detail,
    amount: row.amount,
    outcome: row.outcome,
    message: row.message,
    receivedAt: row.received_at,
  }));
}

const SAO_PAULO_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Dia no calendário de São Paulo (UTC-3, sem horário de verão) como YYYY-MM-DD. */
function dayKey(date: Date): string {
  return new Date(date.getTime() - SAO_PAULO_OFFSET_MS).toISOString().slice(0, 10);
}

function dayKeys(count: number): string[] {
  const now = Date.now();
  return Array.from({ length: count }, (_, index) => dayKey(new Date(now - (count - 1 - index) * 86_400_000)));
}

const money = (value: number) => Math.round(value * 100) / 100;

export function salesReport(periodDays = 14): SalesReport {
  const all = listOrders(1000);
  const valid = all.filter(countsAsRevenue);
  const period = Math.min(90, Math.max(7, Math.round(periodDays)));

  const lastPeriod = dayKeys(period);
  const byDay = new Map(
    lastPeriod.map((date) => [date, { date, label: `${date.slice(8, 10)}/${date.slice(5, 7)}`, orders: 0, revenue: 0 }]),
  );
  const week = new Set(dayKeys(7));
  const previousWeek = new Set(dayKeys(14).slice(0, 7));
  const month = new Set(dayKeys(30));

  let weekOrders = 0;
  let weekRevenue = 0;
  let previousOrders = 0;
  let previousRevenue = 0;
  let monthOrders = 0;
  let monthRevenue = 0;
  let pieces = 0;
  const customers = new Set<string>();

  for (const order of valid) {
    const key = dayKey(new Date(order.createdAt));
    const day = byDay.get(key);
    if (day) {
      day.orders += 1;
      day.revenue = money(day.revenue + order.total);
    }
    if (week.has(key)) {
      weekOrders += 1;
      weekRevenue += order.total;
    }
    if (previousWeek.has(key)) {
      previousOrders += 1;
      previousRevenue += order.total;
    }
    if (month.has(key)) {
      monthOrders += 1;
      monthRevenue += order.total;
      pieces += order.items.reduce((sum, item) => sum + item.quantity, 0);
      customers.add(order.customerPhone.replace(/\D/g, ""));
    }
  }

  const topProducts = new Map<string, { name: string; quantity: number; revenue: number }>();
  for (const order of valid) {
    if (!month.has(dayKey(new Date(order.createdAt)))) continue;
    for (const item of order.items) {
      const current = topProducts.get(item.productId) ?? { name: item.name, quantity: 0, revenue: 0 };
      current.quantity += item.quantity;
      current.revenue = money(current.revenue + item.lineTotal);
      topProducts.set(item.productId, current);
    }
  }

  const today = byDay.get(dayKey(new Date()));
  const counts = { novo: 0, concluido: 0, cancelado: 0 } as Record<OrderStatus, number>;
  for (const order of all) counts[order.status] += 1;

  return {
    today: { orders: today?.orders ?? 0, revenue: today?.revenue ?? 0 },
    week: { orders: weekOrders, revenue: money(weekRevenue) },
    previousWeek: { orders: previousOrders, revenue: money(previousRevenue) },
    month: { orders: monthOrders, revenue: money(monthRevenue) },
    avgTicket: monthOrders ? money(monthRevenue / monthOrders) : 0,
    pieces,
    customers: customers.size,
    days: [...byDay.values()],
    topProducts: [...topProducts.entries()]
      .map(([productId, value]) => ({ productId, ...value }))
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 6),
    recent: all.slice(0, 6),
    counts,
  };
}
