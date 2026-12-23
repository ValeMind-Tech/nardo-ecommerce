import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PRODUCTS } from "../data/products.ts";
import {
  deleteCampaign,
  deleteProduct,
  insertProduct,
  isCampaignPhotoInUse,
  isProductImageInUse,
  listCampaignsWithMeta,
  upsertCampaign,
} from "./db.ts";

const dir = mkdtempSync(path.join(os.tmpdir(), "nv-db-media-"));
process.env.DATA_DIR = dir;
process.on("exit", () => {
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Banco temporário no Windows pode continuar aberto até o processo encerrar; a pasta é descartável.
  }
});

test("foto enviada só deixa de estar em uso quando nenhum produto a referencia", () => {
  const image = "/media/products/11111111-1111-4111-8111-111111111111.webp";
  const a = { ...PRODUCTS[0], id: "nv-teste-a", slug: "teste-a", sku: "TESTE-A", image };
  const b = { ...PRODUCTS[0], id: "nv-teste-b", slug: "teste-b", sku: "TESTE-B", image };
  assert.equal(isProductImageInUse(image), false);
  assert.equal(isProductImageInUse(PRODUCTS[0].image), true, "foto do catálogo original está em uso");
  insertProduct(a);
  insertProduct(b);
  assert.equal(isProductImageInUse(image), true, "cópia compartilha a mesma foto");
  deleteProduct(a.id);
  assert.equal(isProductImageInUse(image), true, "enquanto a cópia existir, a foto fica");
  deleteProduct(b.id);
  assert.equal(isProductImageInUse(image), false, "sem nenhum produto usando, a foto pode sair");
});

test("foto de campanha enviada só deixa de estar em uso quando nenhuma campanha a referencia", () => {
  const photo = "/media/campaigns/22222222-2222-4222-8222-222222222222.webp";
  const base = { productId: PRODUCTS[0].id, photo, title: "Campanha teste", line: "Linha de teste" };
  assert.equal(isCampaignPhotoInUse(photo), false);
  upsertCampaign({ ...base, id: "camp-teste-1" }, 99, true);
  upsertCampaign({ ...base, id: "camp-teste-2" }, 100, true);
  assert.equal(isCampaignPhotoInUse(photo), true);
  assert.equal(listCampaignsWithMeta().filter((item) => item.campaign.photo === photo).length, 2);
  deleteCampaign("camp-teste-1");
  assert.equal(isCampaignPhotoInUse(photo), true, "a outra campanha ainda usa a foto");
  deleteCampaign("camp-teste-2");
  assert.equal(isCampaignPhotoInUse(photo), false);
});
