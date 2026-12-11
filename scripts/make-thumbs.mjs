// Gera a miniatura de cartão ao lado de cada foto de produto e capa de vídeo em public/.
// Rode depois de `npm run images` e de make-preview-videos. Uso: node scripts/make-thumbs.mjs
import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { THUMB_WIDTH, thumbOf } from "../src/lib/assets.ts";

for (const dir of ["public/products", "public/videos"]) {
  for (const file of readdirSync(dir)) {
    const path = `/${dir.replace(/^public\//, "")}/${file}`;
    if (!file.endsWith(".webp") || thumbOf(path) === path || file.endsWith(`-${THUMB_WIDTH}w.webp`)) continue;
    const out = join("public", thumbOf(path));
    execFileSync("ffmpeg", [
      "-y", "-loglevel", "error", "-i", join(dir, file),
      "-vf", `scale='min(${THUMB_WIDTH},iw)':-2`,
      "-c:v", "libwebp", "-quality", "74", "-compression_level", "6", out,
    ]);
    console.log(`${out}  ${(statSync(join(dir, file)).size / 1024).toFixed(0)} KB -> ${(statSync(out).size / 1024).toFixed(1)} KB`);
  }
}
