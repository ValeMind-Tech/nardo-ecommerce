// Confere o HTML que o export estático entrega, antes de qualquer JavaScript rodar:
// é o que o celular pinta primeiro e o que o Lighthouse mede como LCP e CLS.
// Uso: STATIC_EXPORT=true npx next build && node --test scripts/check-static-html.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const page = (path) => {
  const file = `out${path}index.html`;
  assert.ok(existsSync(file), `rode o build estático antes: falta ${file}`);
  return readFileSync(file, "utf8");
};
const count = (html, needle) => html.split(needle).length - 1;

test("/videos chega com a grade de vídeos no HTML, não com um espaço vazio", () => {
  const html = page("/videos/");
  assert.ok(count(html, "Assistir vídeo de") >= 10, "a grade Explorar não está no HTML estático");
});

/** URLs distintas pedidas com prioridade alta; o React repete a da <img> num <link rel="preload">. */
// A mesma imagem pode vir como src, href ou srcset com miniatura; conta a imagem, não o formato.
const highPriorityUrls = (html) =>
  new Set(
    [...html.matchAll(/<(?:img|link)[^>]*fetchpriority="high"[^>]*>/gi)].map((m) =>
      m[0].match(/(?:src|href|imagesrcset)="([^" ]+)/i)[1].replace(/-\d+w\.webp$/, ".webp"),
    ),
  );

test("a home pede uma única capa com prioridade alta", () => {
  assert.deepEqual([...highPriorityUrls(page("/"))], ["/videos/capa-aparecida.webp"]);
});

test("a página de produto pede a primeira mídia com prioridade alta e sem lazy", () => {
  const html = page("/produto/capa-magsafe-antichoque-premium/");
  const gallery = html.slice(html.indexOf("Fotos e vídeos de"));
  const firstImg = gallery.slice(gallery.indexOf("<img"), gallery.indexOf(">", gallery.indexOf("<img")));
  assert.match(firstImg, /fetchpriority="high"/i);
  assert.doesNotMatch(firstImg, /loading="lazy"/);
});
