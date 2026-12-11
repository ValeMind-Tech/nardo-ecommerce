const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function withBasePath(path: string): string {
  if (!path.startsWith("/")) return path;
  if (!BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}

/** Largura da miniatura gerada ao lado de cada foto e capa (scripts/make-thumbs.mjs). */
export const THUMB_WIDTH = 480;

export function thumbOf(path: string): string {
  return path.replace(/\.webp$/, `-${THUMB_WIDTH}w.webp`);
}

/** src + srcSet para o navegador escolher entre a miniatura e a imagem cheia conforme o tamanho na tela. */
export function responsiveImage(path: string, fullWidth: number) {
  const full = withBasePath(path);
  return { src: full, srcSet: `${withBasePath(thumbOf(path))} ${THUMB_WIDTH}w, ${full} ${fullWidth}w` };
}
