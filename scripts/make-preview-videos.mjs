// Gera vídeos verticais de prévia (9:16, 8s, sem áudio) a partir das fotos de produto,
// até a loja enviar os vídeos reais. Uso: node scripts/make-preview-videos.mjs
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const SRC = "media-src/products";
const OUT = "public/videos";
const FPS = 30;
const SECONDS = 8;
const FRAMES = FPS * SECONDS;

mkdirSync(OUT, { recursive: true });

const photos = readdirSync(SRC).filter((f) => f.startsWith("prod-") && f.endsWith(".jpg"));
if (photos.length === 0) throw new Error(`nenhuma foto prod-*.jpg em ${SRC}`);

// Fundo: a própria foto ampliada e desfocada; frente: a foto inteira, centralizada, com zoom lento.
const filter = [
  `[0]scale=2560:2560,crop=1440:2560,boxblur=40:3,eq=brightness=-0.06[bg]`,
  `[0]scale=1440:1440[fg]`,
  `[bg][fg]overlay=0:(H-h)/2,` +
    `zoompan=z='1+0.12*in/${FRAMES}':x='iw/2-(iw/zoom/2)+sin(in/45)*18':y='ih/2-(ih/zoom/2)':d=1:s=720x1280:fps=${FPS},` +
    `format=yuv420p`,
].join(";");

for (const photo of photos) {
  const name = basename(photo, ".jpg").replace(/^prod-/, "");
  const video = join(OUT, `${name}.mp4`);
  const poster = join(OUT, `${name}.webp`);
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-loop", "1", "-framerate", String(FPS), "-i", join(SRC, photo),
    "-filter_complex", filter,
    "-t", String(SECONDS), "-c:v", "libx264", "-preset", "slow", "-crf", "30",
    "-movflags", "+faststart", "-an", video,
  ]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "0", "-i", video, "-frames:v", "1", "-c:v", "libwebp", "-quality", "72", poster]);
  if (!existsSync(video) || statSync(video).size < 20_000) throw new Error(`vídeo inválido: ${video}`);
  console.log(`${video}  ${(statSync(video).size / 1024).toFixed(0)} KB`);
}
