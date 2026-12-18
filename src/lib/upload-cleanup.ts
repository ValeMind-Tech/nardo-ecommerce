import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { listReels } from "./db.ts";

const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;
const PART_AGE_MS = 60 * 60 * 1000;
const GENERATED_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:-480w)?\.(mp4|webm|mov|webp)$/;
const PART_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|webm|mov)\.part$/;

function reelKey(fileName: string): string {
  if (PART_FILE.test(fileName)) return fileName;
  return fileName.replace(/-480w\.webp$/, ".webp");
}

/**
 * Remove arquivos de vídeo/capa em uploads/videos que nenhum reel usa (formulário abandonado,
 * troca de arquivo sem salvar) e restos de envio interrompido. Só toca em nomes gerados pelo sistema.
 */
export async function pruneOrphanUploads(now = Date.now()): Promise<number> {
  const root = path.join(process.env.DATA_DIR ?? path.join(process.cwd(), "data"), "uploads");
  const dir = path.join(root, "videos");
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  const used = new Set<string>();
  for (const reel of listReels()) {
    if (reel.src.startsWith("/media/videos/")) used.add(reelKey(path.basename(reel.src)));
    if (reel.poster.startsWith("/media/videos/")) used.add(reelKey(path.basename(reel.poster)));
  }
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const part = PART_FILE.test(entry.name);
    const generated = part || GENERATED_FILE.test(entry.name);
    if (!generated) continue;
    const key = reelKey(entry.name);
    if (!part && used.has(key)) continue;
    const file = path.join(dir, entry.name);
    try {
      const info = await stat(file);
      const limit = part ? PART_AGE_MS : ORPHAN_AGE_MS;
      if (now - info.mtimeMs < limit) continue;
      await unlink(file);
      removed += 1;
    } catch {
      // Arquivo removido por outra limpeza ao mesmo tempo: seguir.
    }
  }
  return removed;
}
