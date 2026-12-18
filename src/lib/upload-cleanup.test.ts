import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { upsertReel } from "./db.ts";
import { pruneOrphanUploads } from "./upload-cleanup.ts";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const ID_C = "33333333-3333-4333-8333-333333333333";
const ID_D = "44444444-4444-4444-8444-444444444444";
const ID_E = "55555555-5555-4555-8555-555555555555";
const ID_F = "66666666-6666-4666-8666-666666666666";

test("limpeza remove vídeos/capas órfãos antigos e partes interrompidas, preservando os usados e recentes", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "nv-upload-cleanup-"));
  process.env.DATA_DIR = dir;
  process.on("exit", () => {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Banco temporário no Windows pode continuar aberto até o processo encerrar; a pasta é descartável.
    }
  });
  try {
    const videos = path.join(dir, "uploads", "videos");
    mkdirSync(videos, { recursive: true });
    const old = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const recent = new Date();
    const create = (name: string, date: Date) => {
      const file = path.join(videos, name);
      writeFileSync(file, "x");
      utimesSync(file, date, date);
    };

    upsertReel({
      id: "reel-1",
      productId: "nv-001",
      src: `/media/videos/${ID_A}.mp4`,
      poster: `/media/videos/${ID_B}.webp`,
      durationSec: 6,
      active: true,
    });

    create(`${ID_A}.mp4`, old); // usado
    create(`${ID_B}.webp`, old); // usado
    create(`${ID_B}-480w.webp`, old); // miniatura usada
    create(`${ID_C}.mp4`, old); // órfão antigo
    create(`${ID_D}.mp4`, recent); // órfão recente (pode estar em envio)
    create(`${ID_E}.webp`, old); // capa órfã antiga
    create(`${ID_E}-480w.webp`, old); // miniatura órfã antiga
    create(`${ID_F}.mp4.part`, new Date(Date.now() - 2 * 60 * 60 * 1000)); // envio interrompido há 2h
    create(`${ID_F}.mp4.part`.replace("6666", "7777"), recent); // envio em andamento
    create("manual.txt", old); // arquivo que não foi gerado pelo sistema

    const removed = await pruneOrphanUploads(Date.now());
    assert.equal(removed, 4, "removeu órfão, capa+miniatura órfãs e parte antiga");
    assert.equal(existsSync(path.join(videos, `${ID_A}.mp4`)), true, "vídeo usado fica");
    assert.equal(existsSync(path.join(videos, `${ID_B}.webp`)), true, "capa usada fica");
    assert.equal(existsSync(path.join(videos, `${ID_B}-480w.webp`)), true, "miniatura usada fica");
    assert.equal(existsSync(path.join(videos, `${ID_C}.mp4`)), false, "vídeo órfão antigo sai");
    assert.equal(existsSync(path.join(videos, `${ID_D}.mp4`)), true, "vídeo recente fica");
    assert.equal(existsSync(path.join(videos, `${ID_E}.webp`)), false, "capa órfã sai");
    assert.equal(existsSync(path.join(videos, `${ID_E}-480w.webp`)), false, "miniatura órfã sai");
    assert.equal(existsSync(path.join(videos, `${ID_F}.mp4.part`)), false, "parte antiga sai");
    assert.equal(existsSync(path.join(videos, `${ID_F}.mp4.part`.replace("6666", "7777"))), true, "parte recente fica");
    assert.equal(existsSync(path.join(videos, "manual.txt")), true, "arquivo não gerado fica");
  } finally {
    // A pasta é removida no exit do processo.
  }
});
