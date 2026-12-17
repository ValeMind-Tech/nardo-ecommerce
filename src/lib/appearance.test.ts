import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

test("fundo do site: padrão sem configuração, salva cor válida e cai no padrão com valor inválido", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "nv-appearance-"));
  process.env.DATA_DIR = dir;
  const db = await import("./db.ts");
  try {
    assert.deepEqual(db.readAppearance(), {});
    db.writeAppearance({ background: "#F4F0FF" });
    assert.deepEqual(db.readAppearance(), { background: "#f4f0ff" });
    db.writeAppearance({ background: "vermelho" });
    assert.deepEqual(db.readAppearance(), {});
    // Valor inválido gravado direto no banco também cai no padrão.
    db.getDb()
      .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('appearance', ?)")
      .run(JSON.stringify({ background: "javascript:alert(1)" }));
    assert.deepEqual(db.readAppearance(), {});
    // Restaurar o padrão apaga a cor personalizada.
    db.writeAppearance({ background: "#fff7ed" });
    assert.deepEqual(db.readAppearance(), { background: "#fff7ed" });
    db.writeAppearance({});
    assert.deepEqual(db.readAppearance(), {});
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // O arquivo do SQLite ainda está aberto neste processo no Windows; o diretório temporário é descartável.
    }
  }
});
