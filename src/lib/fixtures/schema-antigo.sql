-- Esquema do banco ANTES da área do cliente (gerado do commit 8f35593). Só estrutura, sem dados.
CREATE TABLE meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
CREATE TABLE categories (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      parent_slug TEXT REFERENCES categories(slug) ON DELETE RESTRICT
    );
CREATE TABLE products (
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
CREATE TABLE promos (
      code TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('percent', 'fixed')),
      percent REAL,
      amount REAL,
      min_subtotal REAL,
      active INTEGER NOT NULL DEFAULT 1
    );
CREATE TABLE campaigns (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      photo TEXT NOT NULL,
      title TEXT NOT NULL,
      line TEXT NOT NULL,
      videos TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );
CREATE TABLE reels (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      src TEXT NOT NULL,
      poster TEXT NOT NULL,
      duration_sec INTEGER NOT NULL DEFAULT 6,
      active INTEGER NOT NULL DEFAULT 1
    );
CREATE TABLE settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
CREATE TABLE admin_users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
CREATE TABLE admin_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      last_used_at INTEGER NOT NULL
    );
CREATE TABLE rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0,
      window_start INTEGER NOT NULL,
      blocked_until INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );
CREATE TABLE orders (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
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
CREATE TABLE order_items (
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      variant TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      PRIMARY KEY (order_id, product_id, variant)
    );
CREATE INDEX idx_products_category ON products(category_slug);
CREATE UNIQUE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_admin_sessions_user ON admin_sessions(user_id);
CREATE INDEX idx_orders_created ON orders(created_at);
