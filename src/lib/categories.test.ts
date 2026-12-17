import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import type { Category, Product } from "./catalog-types.ts";
import { categoryNames, categoryScope, childCategories, filterProducts, inCategory, rootCategories } from "./catalog.ts";

const PARENT: Category = {
  slug: "perfumes",
  name: "Perfumes",
  shortName: "Perfumes",
  description: "Perfumes em geral",
  icon: "droplets",
};
const CHILD: Category = {
  slug: "perfumes-importados",
  name: "Importados",
  shortName: "Importados",
  description: "Perfumes importados",
  icon: "droplets",
  parentSlug: "perfumes",
};
const OTHER: Category = {
  slug: "make",
  name: "Make",
  shortName: "Make",
  description: "Maquiagem",
  icon: "palette",
};
const CATEGORIES = [PARENT, CHILD, OTHER];

function item(id: string, categorySlug: string): Product {
  return {
    id,
    slug: id,
    sku: id.toUpperCase(),
    name: `Produto ${id}`,
    categorySlug,
    price: 10,
    unitLabel: "unidade",
    image: "/products/x.webp",
    inStock: true,
    shortDescription: "curta",
    description: "longa",
    specs: [],
    variants: ["Padrão"],
  };
}

const PRODUCTS = [item("pai", "perfumes"), item("filho", "perfumes-importados"), item("outro", "make")];

test("categoria principal e subcategoria são reconhecidas na hierarquia", () => {
  assert.deepEqual(rootCategories(CATEGORIES).map((c) => c.slug), ["perfumes", "make"]);
  assert.deepEqual(childCategories(CATEGORIES, "perfumes").map((c) => c.slug), ["perfumes-importados"]);
  assert.deepEqual([...categoryScope(CATEGORIES, "perfumes")], ["perfumes", "perfumes-importados"]);
  assert.deepEqual([...categoryScope(CATEGORIES, "make")], ["make"]);
  assert.equal(inCategory(CATEGORIES, "perfumes-importados", "perfumes"), true);
  assert.equal(inCategory(CATEGORIES, "perfumes", "perfumes-importados"), false);
  assert.equal(inCategory(CATEGORIES, "make", "perfumes"), false);
  assert.equal(categoryNames(CATEGORIES)["perfumes-importados"], "Perfumes Importados");
});

test("filtro da categoria principal traz os produtos da subcategoria e o filtro da subcategoria só os dela", () => {
  assert.deepEqual(
    filterProducts(PRODUCTS, CATEGORIES, { categoria: "perfumes" }).map((p) => p.id).sort(),
    ["filho", "pai"],
  );
  assert.deepEqual(
    filterProducts(PRODUCTS, CATEGORIES, { categoria: "perfumes-importados" }).map((p) => p.id),
    ["filho"],
  );
  assert.deepEqual(
    filterProducts(PRODUCTS, CATEGORIES, { categoria: "make" }).map((p) => p.id),
    ["outro"],
  );
});

test("banco antigo ganha a coluna parent_slug, mantém categorias e valida exclusão e ordem", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "nv-categories-"));
  const dbFile = path.join(dir, "store.db");
  const raw = new Database(dbFile);
  raw.exec(`
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT INTO meta (key, value) VALUES ('seed_version', '1');
    CREATE TABLE categories (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO categories (slug, name, short_name, description, icon, sort_order) VALUES
      ('capas', 'Capas', 'Capas', 'Capas de celular', 'smartphone', 0),
      ('promo', 'Promoções', 'Promo', 'Ofertas da semana', 'sparkles', 1);
  `);
  raw.close();

  process.env.DATA_DIR = dir;
  const db = await import("./db.ts");

  try {
    // Migração preservou as categorias antigas e criou a hierarquia.
    assert.deepEqual(db.listCategories().map((c: Category) => c.slug), ["capas", "promo"]);
    db.insertCategory({
      slug: "magsafe",
      name: "MagSafe",
      shortName: "MagSafe",
      description: "Capas com ímã",
      icon: "smartphone",
      parentSlug: "capas",
    });
    assert.deepEqual(db.listCategories().map((c: Category) => c.slug), ["capas", "magsafe", "promo"]);
    const magsafe = db.findCategoryBySlug("magsafe") as Category;
    assert.equal(magsafe.parentSlug, "capas");

    // Trocar a categoria pai e voltar para principal.
    db.updateCategory("magsafe", { ...magsafe, name: "MagSafe & ímãs" });
    assert.equal(db.findCategoryBySlug("magsafe")?.name, "MagSafe & ímãs");
    assert.equal(db.findCategoryBySlug("magsafe")?.parentSlug, "capas");
    db.updateCategory("magsafe", { ...magsafe, parentSlug: undefined });
    assert.equal(db.findCategoryBySlug("magsafe")?.parentSlug, undefined);
    db.updateCategory("magsafe", magsafe);

    // Produtos: um na subcategoria e um na categoria principal.
    const productA: Product = { ...item("a", "magsafe"), name: "Capa MagSafe", sku: "SKU-A" };
    const productB: Product = { ...item("b", "capas"), name: "Capa simples", sku: "SKU-B" };
    db.insertProduct(productA);
    db.insertProduct(productB);
    db.insertCategory({
      slug: "vazia",
      name: "Vazia",
      shortName: "Vazia",
      description: "Sem produtos",
      icon: "cup",
    });

    // Categoria com subcategoria não pode ser excluída.
    assert.throws(() => db.deleteCategory("capas"), /CATEGORY_HAS_CHILDREN/);
    // Subcategoria com produto não pode ser excluída.
    assert.throws(() => db.deleteCategory("magsafe"), /CATEGORY_HAS_PRODUCTS/);
    // Categoria sem filhos nem produtos pode.
    db.deleteCategory("vazia");
    assert.equal(db.findCategoryBySlug("vazia"), undefined);

    // Reordenar produtos por lista, ignorando ids desconhecidos e mantendo os omitidos no fim.
    assert.deepEqual(db.listProducts().map((p: Product) => p.id), ["a", "b"]);
    db.reorderProducts(["b", "nao-existe", "a"]);
    assert.deepEqual(db.listProducts().map((p: Product) => p.id), ["b", "a"]);
    const productC: Product = { ...item("c", "promo"), name: "Produto novo", sku: "SKU-C" };
    db.insertProduct(productC);
    assert.deepEqual(db.listProducts().map((p: Product) => p.id), ["b", "a", "c"]);
    db.reorderProducts(["c"]);
    assert.deepEqual(db.listProducts().map((p: Product) => p.id), ["c", "b", "a"]);
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // O arquivo do SQLite ainda está aberto neste processo no Windows; o diretório temporário é descartável.
    }
  }
});
