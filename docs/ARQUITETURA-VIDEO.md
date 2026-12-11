# Arquitetura de vídeo da loja

Como a loja deve receber, guardar e entregar os vídeos dos produtos para tocar rápido no celular.
Medido em 11/12/2026; os números vêm dos comandos no fim deste arquivo.

## Situação hoje

- 11 vídeos de prévia gerados da foto do produto (`scripts/make-preview-videos.mjs`), 8 s, 720×1280, H.264, 140 a 350 KB cada, `moov` no início (toca antes de baixar tudo).
- Capas em WebP, 11 a 38 KB. Fotos de produto em WebP de 800 px (`scripts/optimize-images.mjs`), 13 a 51 KB.
- Arquivos em `public/videos/`, servidos pelo mesmo host do site (export estático).
- O player (`src/components/video/InlineVideo.tsx`) só pede o arquivo a 400 px da tela, só toca com 60% visível, pausa fora da tela, respeita "reduzir movimento" e, no feed, toca só o vídeo da vez e pré-carrega o próximo.

Com as prévias, a home pesa 0,9 MB no celular e o `/videos` 0,5 MB (Lighthouse, 4G lento simulado).

## O que muda com os Reels reais

Um Reel exportado do Instagram tem 1080×1920 a 4–6 Mbps: 30 s dão uns 17 MB. Entregar esse arquivo não funciona no celular:

| Arquivo (Reel de teste de 30 s) | Tamanho | Taxa | Baixa tudo no 4G lento (1,6 Mbps) |
|---|---|---|---|
| Original 1080p | 16,6 MB | 4,6 Mbps | 87 s (não toca sem travar) |
| 720p H.264 CRF 26 | 2,7 MB | 760 kbps | 14 s (toca sem travar: a taxa é metade da banda) |
| 720p AV1 CRF 38 | 2,4 MB | 660 kbps | 12 s |
| Trecho de 6 s, 480p, H.264 | 252 KB | 343 kbps | 1,3 s |

O Reel de teste é sintético (foto com movimento e granulação de câmera), então os tamanhos são uma estimativa; o primeiro Reel real confirma.

## Recomendação

### 1. Duas versões de cada vídeo, mais a capa

- **Trecho (`teaser`)**: 6 s, 480p, sem áudio, H.264, ~250 KB. É o que toca sozinho nos cards da home, das prateleiras e do catálogo, onde vários aparecem juntos.
- **Completo (`full`)**: 720p, H.264 CRF 26, `+faststart`, ~750 kbps, com áudio se a loja quiser. Só no feed em tela cheia e na galeria do produto, um por vez.
- **Capa**: WebP de 720×1280, ~20 KB, primeiro quadro do vídeo.

O modelo `ProductVideo` (`src/data/videos.ts`) ganha `teaser` ao lado de `src`. Uma ferramenta `scripts/ingest-reel.mjs <arquivo> <productId>` gera as três peças com ffmpeg e escreve a linha em `REELS`, para ninguém codificar vídeo à mão.

### 2. MP4 progressivo, não HLS, até 60 s

Com `moov` no início e o servidor respondendo `Range` (206), o MP4 começa a tocar com o primeiro pedaço e o navegador busca o resto conforme toca. HLS com várias resoluções só compensa para vídeos acima de ~60 s ou com muito tráfego em 3G. Reel de produto fica abaixo disso. Se um dia entrar HLS, gere com keyframe a cada 2 s (`-g 60`), senão os segmentos ficam desiguais.

AV1 pode entrar depois como primeira `<source>` (o navegador que não suporta cai no H.264); com o vídeo de teste o ganho foi de 13%, então só vale se os Reels reais mostrarem mais.

### 3. Vídeo fora do git e do host do site

Os vídeos não devem ficar em `public/` quando forem reais: cada Reel completo tem ~2,7 MB, 100 Reels são 270 MB no histórico do git, e o GitHub Pages tem limite de 1 GB por site e 100 GB de banda por mês.

- Guardar em um bucket **Cloudflare R2** com domínio próprio (ex.: `midia.<domínio-da-loja>`). O R2 não cobra a saída de dados e já é usado no anexo do Chatwoot do Real Mercado.
- Nome de arquivo com hash do conteúdo (`capa-magsafe.3f9a1c.mp4`) e `Cache-Control: public, max-age=31536000, immutable`. Trocar o vídeo muda o nome, então nunca há cache velho.
- O site lê a base da URL de `NEXT_PUBLIC_MEDIA_BASE` (vazio = `public/`, como hoje), num lugar só (`withBasePath` em `src/lib/assets.ts`).

Estimativa de banda, só para ordem de grandeza: 1.000 visitas/dia × ~10 MB (6 trechos na home e 3 vídeos completos no feed) ≈ 300 GB/mês. Isso passa do limite do GitHub Pages e cabe no R2 sem custo de saída.

### 4. No navegador

O que já está certo e deve ficar: carregar perto da tela, tocar só visível, pausar fora, um por vez no feed, capa com `fetchpriority="high"` só no primeiro vídeo da dobra.

O que acrescentar quando os Reels chegarem:
- Com `navigator.connection.saveData` ligado, não tocar sozinho: mostrar a capa e o botão de play.
- Quando o atributo `loading="lazy"` em `<video>` tiver suporte amplo (hoje só Chrome/Edge 150), usar ele e manter o IntersectionObserver como alternativa.

## Como medir de novo

```sh
STATIC_EXPORT=true npx next build && npx serve out -l 4173
node --test scripts/check-static-html.test.mjs          # o HTML estático já traz o conteúdo e uma só capa prioritária
npx lighthouse http://localhost:4173/ --only-categories=performance   # repetir em /videos/ e numa página de produto
```
