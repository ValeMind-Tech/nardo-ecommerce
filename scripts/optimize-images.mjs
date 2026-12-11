// Gera as fotos de produto que o site entrega, a partir dos originais em media-src/products/.
// O original fica fora de public/ (não vai para o deploy); o site recebe WebP de no máximo 800px,
// o dobro do maior tamanho em que a foto aparece (galeria de 400px), para telas 2x.
// Uso: node scripts/optimize-images.mjs   (precisa do ffmpeg no PATH)
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const SRC = "media-src/products";
const OUT = "public/products";
const MAX_SIDE = 800;
const QUALITY = 78;

mkdirSync(OUT, { recursive: true });

const originals = readdirSync(SRC).filter((f) => /\.(jpe?g|png)$/i.test(f));
if (originals.length === 0) throw new Error(`nenhum original em ${SRC}`);

for (const file of originals) {
  const out = join(OUT, `${basename(file).replace(/\.[^.]+$/, "")}.webp`);
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error", "-i", join(SRC, file),
    "-vf", `scale='min(${MAX_SIDE},iw)':-2`,
    "-c:v", "libwebp", "-quality", String(QUALITY), "-compression_level", "6",
    out,
  ]);
  const before = statSync(join(SRC, file)).size;
  console.log(`${out}  ${(before / 1024).toFixed(0)} KB -> ${(statSync(out).size / 1024).toFixed(0)} KB`);
}
