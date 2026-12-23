import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  hasVideoMagic,
  isVideoUploadPath,
  resolveVideoFormat,
  validateImageInput,
  validateVideoInput,
} from "./video-files.ts";

test("formato usa a extensão e cai no MIME quando o navegador não informa o tipo", () => {
  assert.deepEqual(resolveVideoFormat("reel.MP4", ""), { ext: "mp4", mime: "video/mp4" });
  assert.deepEqual(resolveVideoFormat("reel.mov", "application/octet-stream"), { ext: "mov", mime: "video/quicktime" });
  assert.deepEqual(resolveVideoFormat("captura", "video/webm; codecs=vp9"), { ext: "webm", mime: "video/webm" });
  assert.equal(resolveVideoFormat("foto.jpg", "image/jpeg"), null);
  assert.equal(resolveVideoFormat("texto.mp4.txt", "text/plain"), null);
});

test("validação de entrada bloqueia vazio, formato inválido e acima de 64 MB", () => {
  assert.equal(validateVideoInput(1024, "a.mp4", "video/mp4"), null);
  assert.match(validateVideoInput(0, "a.mp4", "video/mp4") ?? "", /vazio/);
  assert.match(validateVideoInput(1024, "a.avi", "video/x-msvideo") ?? "", /Formato/);
  assert.match(validateVideoInput(MAX_VIDEO_BYTES + 1, "a.mp4", "video/mp4") ?? "", /64 MB/);
  assert.equal(validateVideoInput(MAX_VIDEO_BYTES, "a.mp4", "video/mp4"), null);
});

test("validação de imagem bloqueia tipo inválido, vazio e acima de 15 MB", () => {
  assert.equal(validateImageInput(1024, "image/jpeg"), null);
  assert.equal(validateImageInput(1024, "image/png"), null);
  assert.equal(validateImageInput(1024, "image/webp"), null);
  assert.equal(validateImageInput(1024, "image/avif"), null);
  assert.equal(validateImageInput(1024, "IMAGE/WEBP; charset=binary"), null);
  assert.match(validateImageInput(1024, "image/gif") ?? "", /JPG, PNG, WebP ou AVIF/);
  assert.match(validateImageInput(1024, "video/mp4") ?? "", /JPG, PNG, WebP ou AVIF/);
  assert.match(validateImageInput(0, "image/jpeg") ?? "", /vazio/);
  assert.match(validateImageInput(MAX_IMAGE_BYTES + 1, "image/jpeg") ?? "", /15 MB/);
  assert.equal(validateImageInput(MAX_IMAGE_BYTES, "image/jpeg"), null);
});

test("assinatura do container precisa bater com a extensão", () => {
  const mp4 = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]);
  const mov = new Uint8Array([0, 0, 0, 8, 0x77, 0x69, 0x64, 0x65, 0, 0, 0, 0]);
  const text = new TextEncoder().encode("isto nao e um video");
  assert.equal(hasVideoMagic("mp4", mp4), true);
  assert.equal(hasVideoMagic("mp4", webm), false);
  assert.equal(hasVideoMagic("mp4", text), false);
  assert.equal(hasVideoMagic("webm", webm), true);
  assert.equal(hasVideoMagic("webm", mp4), false);
  assert.equal(hasVideoMagic("mov", mov), true);
  assert.equal(hasVideoMagic("mov", mp4), true);
  assert.equal(hasVideoMagic("mov", text), false);
});

test("caminho de vídeo enviado exige UUID e extensão permitida", () => {
  assert.equal(isVideoUploadPath("/media/videos/83bb5a64-8d32-41e2-890b-b1ea63024c2c.mp4"), true);
  assert.equal(isVideoUploadPath("/media/videos/83bb5a64-8d32-41e2-890b-b1ea63024c2c.mov"), true);
  assert.equal(isVideoUploadPath("/media/videos/../fora.mp4"), false);
  assert.equal(isVideoUploadPath("/media/videos/83bb5a64-8d32-41e2-890b-b1ea63024c2c.webp"), false);
  assert.equal(isVideoUploadPath("https://exemplo.com/video.mp4"), false);
});
