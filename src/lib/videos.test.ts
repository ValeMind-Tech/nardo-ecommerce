import { test } from "node:test";
import assert from "node:assert/strict";
import { PRODUCTS } from "../data/products.ts";
import { VIDEOS } from "../data/videos.ts";
import { formatDuration, getFeedVideos, getProductMedia, getVideoById, getVideosForProduct } from "./videos.ts";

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

test("lookup by id and duration label", () => {
  assert.equal(getVideoById(VIDEOS, VIDEOS[0].id), VIDEOS[0]);
  assert.equal(getVideoById(VIDEOS, "nope"), undefined);
  assert.equal(formatDuration(8), "0:08");
  assert.equal(formatDuration(75.4), "1:15");
});
