import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { PRODUCTS } from "./products.ts";
import { VIDEOS } from "./videos.ts";
import { thumbOf } from "../lib/assets.ts";

test("every product has exactly one video and ids are unique", () => {
  for (const p of PRODUCTS) {
    assert.equal(VIDEOS.filter((v) => v.productId === p.id).length, 1, p.id);
  }
  assert.equal(new Set(VIDEOS.map((v) => v.id)).size, VIDEOS.length);
});

test("every video and poster file exists in public/", () => {
  for (const v of VIDEOS) {
    for (const path of [v.src, v.poster]) {
      const file = `public${path}`;
      assert.ok(existsSync(file) && statSync(file).size > 1000, `${v.id}: ${file}`);
    }
  }
});

test("every video points at a real product", () => {
  const ids = new Set(PRODUCTS.map((p) => p.id));
  assert.ok(VIDEOS.every((v) => ids.has(v.productId)));
});

/** O que o celular baixa: foto de produto e capa de vídeo em WebP, pequenas o bastante para a vitrine. */
const MAX_PHOTO = 120_000;
const MAX_POSTER = 60_000;

test("product photos are WebP files small enough for a phone", () => {
  for (const p of PRODUCTS) {
    const file = `public${p.image}`;
    assert.ok(p.image.endsWith(".webp"), `${p.id}: ${p.image}`);
    assert.ok(existsSync(file), `${p.id}: ${file}`);
    assert.ok(statSync(file).size < MAX_PHOTO, `${p.id}: ${file} tem ${statSync(file).size} bytes`);
  }
});

test("video posters are WebP files small enough for a phone", () => {
  for (const v of VIDEOS) {
    const file = `public${v.poster}`;
    assert.ok(v.poster.endsWith(".webp"), `${v.id}: ${v.poster}`);
    assert.ok(existsSync(file) && statSync(file).size < MAX_POSTER, `${v.id}: ${file}`);
  }
});

/** Cartões de 180 a 240px numa tela 1,75x pedem até ~420px: a miniatura de 480px serve sem baixar a cheia. */
const MAX_THUMB = 25_000;

test("every photo and poster has a small thumbnail for cards", () => {
  for (const path of [...PRODUCTS.map((p) => p.image), ...VIDEOS.map((v) => v.poster)]) {
    const file = `public${thumbOf(path)}`;
    assert.ok(existsSync(file), `${path}: falta ${file}`);
    assert.ok(statSync(file).size < MAX_THUMB, `${file} tem ${statSync(file).size} bytes`);
  }
});
