import { test } from "node:test";
import assert from "node:assert/strict";
import { PRODUCTS } from "../data/products.ts";
import { VIDEOS } from "../data/videos.ts";
import { formatDuration, getFeedVideos, getProductMedia, getVideoById, getVideosForProduct, previewVideoFor } from "./videos.ts";
import { buildVideos } from "./db.ts";

const isBestSeller = (productId: string) => PRODUCTS.find((p) => p.id === productId)?.badge === "Mais Vendido";

test("feed shows each distinct clip once, best sellers first, catalog order kept inside each group", () => {
  const feed = getFeedVideos(VIDEOS, PRODUCTS);
  assert.equal(new Set(feed.map((v) => v.src)).size, feed.length, "no clip repeats");
  assert.deepEqual(new Set(feed.map((v) => v.src)), new Set(VIDEOS.map((v) => v.src)), "every clip appears");
  const firstOther = feed.findIndex((v) => !isBestSeller(v.productId));
  assert.ok(firstOther > 0, "there is at least one best seller at the top");
  assert.ok(feed.slice(firstOther).every((v) => !isBestSeller(v.productId)), "no best seller after the others start");
  const order = (ids: string[]) => ids.map((id) => VIDEOS.findIndex((v) => v.id === id));
  const top = order(feed.slice(0, firstOther).map((v) => v.id));
  assert.deepEqual(top, [...top].sort((a, b) => a - b));
});

test("product media puts the video before the photo", () => {
  const product = PRODUCTS[0];
  const media = getProductMedia(product, VIDEOS);
  assert.equal(media[0].kind, "video");
  assert.deepEqual(media.at(-1), { kind: "image", src: product.image, alt: product.name });
  assert.equal(media.length, getVideosForProduct(VIDEOS, product.id).length + 1);
});

test("prévia automática só existe para fotos do catálogo original", () => {
  const product = PRODUCTS[0];
  assert.match(product.image, /^\/products\/prod-/);
  const name = product.image.replace(/^\/products\/prod-/, "").replace(/\.[a-z]+$/, "");
  assert.deepEqual(previewVideoFor(product), {
    id: `prev-${product.id}`,
    productId: product.id,
    src: `/videos/${name}.mp4`,
    poster: `/videos/${name}.webp`,
    source: "preview",
    durationSec: 6,
  });
  assert.equal(previewVideoFor({ ...product, image: "/media/products/98edcaa3-a710-40df-a475-bdd0d58fdb87.webp" }), null);
  assert.equal(previewVideoFor({ ...product, image: "/products/outro.webp" }), null);
  assert.equal(previewVideoFor({ ...product, image: "/media/products/prod-capa.webp" }), null);
});

test("produto com foto enviada pelo painel fica sem prévia e o vídeo próprio substitui a prévia", () => {
  const seeded = PRODUCTS[0];
  const uploaded = { ...PRODUCTS[1], id: "nv-teste", image: "/media/products/98edcaa3-a710-40df-a475-bdd0d58fdb87.webp" };
  const semReels = buildVideos([seeded, uploaded], []);
  assert.equal(semReels.filter((v) => v.productId === seeded.id && v.source === "preview").length, 1);
  assert.equal(semReels.filter((v) => v.productId === uploaded.id).length, 0, "foto enviada não gera prévia quebrada");
  const reel = { id: "reel-teste", productId: uploaded.id, src: "/media/videos/abc.mp4", poster: "/media/videos/abc.webp", durationSec: 6, active: true };
  const comReel = buildVideos([uploaded], [reel]);
  assert.deepEqual(comReel, [{ id: reel.id, productId: uploaded.id, src: reel.src, poster: reel.poster, source: "reel", durationSec: 6 }]);
});

test("lookup by id and duration label", () => {
  assert.equal(getVideoById(VIDEOS, VIDEOS[0].id), VIDEOS[0]);
  assert.equal(getVideoById(VIDEOS, "nope"), undefined);
  assert.equal(formatDuration(8), "0:08");
  assert.equal(formatDuration(75.4), "1:15");
});
