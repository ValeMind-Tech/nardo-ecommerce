// Gera vídeos verticais de prévia (9:16, ~6s, sem áudio) a partir das fotos de produto,
// até a loja enviar os vídeos reais. Uso: node scripts/make-preview-videos.mjs
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const SRC = "media-src/products";
const OUT = "public/videos";
const FPS = 30;
// Três tomadas com corte seco, como um Reel: aproxima, passeia pelo detalhe, afasta com um reflexo de luz.
const SHOTS = [66, 60, 60];
const [A, B] = SHOTS;
const FRAMES = SHOTS.reduce((a, b) => a + b, 0);

mkdirSync(OUT, { recursive: true });

const photos = readdirSync(SRC).filter((f) => f.startsWith("prod-") && f.endsWith(".jpg"));
if (photos.length === 0) throw new Error(`nenhuma foto prod-*.jpg em ${SRC}`);

const ease = (p) => `(${p})*(${p})*(3-2*(${p}))`;
const zoom = `if(lt(on,${A}),1+0.35*${ease(`on/${A}`)},if(lt(on,${A + B}),2.3,1.7-0.7*${ease(`(on-${A + B})/${SHOTS[2]}`)}))`;
const centerX = `if(lt(on,${A}),0.5,if(lt(on,${A + B}),0.32+0.36*${ease(`(on-${A})/${B}`)},0.5))`;
const centerY = `if(between(on,${A},${A + B - 1}),0.47,0.5)`;

// Fundo: a própria foto ampliada e desfocada; frente: a foto inteira, centralizada.
const filter = [
  `[0]split[s1][s2]`,
  `[s1]scale=2560:2560,crop=1440:2560,boxblur=40:3,eq=brightness=-0.06[bg]`,
  `[s2]scale=1440:1440[fg]`,
  `[bg][fg]overlay=0:(H-h)/2,` +
    `zoompan=z='${zoom}':x='iw*${centerX}-iw/zoom/2':y='ih*${centerY}-ih/zoom/2':d=1:s=720x1280:fps=${FPS},format=yuv420p[base]`,
  `color=black:s=720x1280:r=${FPS}:d=${FRAMES / FPS},format=yuv420p,` +
    `geq=lum='if(gte(N,${A + B}),200*exp(-pow((X+0.45*Y-(N-${A + B})*34+250)/60,2)),0)':cb=128:cr=128[shine]`,
  `[base][shine]blend=all_mode=normal:c0_mode=screen:shortest=1,format=yuv420p`,
].join(";");

for (const photo of photos) {
  const name = basename(photo, ".jpg").replace(/^prod-/, "");
  const video = join(OUT, `${name}.mp4`);
  const poster = join(OUT, `${name}.webp`);
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-loop", "1", "-framerate", String(FPS), "-i", join(SRC, photo),
    "-filter_complex", filter,
    "-frames:v", String(FRAMES), "-c:v", "libx264", "-preset", "slow", "-crf", "30",
    "-movflags", "+faststart", "-an", video,
  ]);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "0", "-i", video, "-frames:v", "1", "-c:v", "libwebp", "-quality", "72", poster]);
  if (!existsSync(video) || statSync(video).size < 20_000) throw new Error(`vídeo inválido: ${video}`);
  console.log(`${video}  ${(statSync(video).size / 1024).toFixed(0)} KB`);
}
