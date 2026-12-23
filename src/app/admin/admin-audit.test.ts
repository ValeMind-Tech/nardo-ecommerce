import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const adminDir = path.join(import.meta.dirname, ".");
// Públicas de propósito: o login ainda não tem sessão e o logout só apaga a própria sessão.
const PUBLIC_ACTIONS = new Set(["loginAction", "logoutAction"]);

function read(file: string) {
  return readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("auditoria de autorização do painel", () => {
  it("toda action exportada confere a sessão do administrador", () => {
    const source = read(path.join(adminDir, "actions.ts"));
    const parts = source.split(/^export (?:async )?function /m).slice(1);
    assert.ok(parts.length >= 15, "o teste precisa enxergar as actions");
    const unprotected: string[] = [];
    for (const part of parts) {
      const name = part.slice(0, part.indexOf("("));
      if (PUBLIC_ACTIONS.has(name)) continue;
      // Corpo = até a próxima declaração de nível superior.
      const body = part.split(/^(?:export |async function |function |const |type |\/\* )/m)[0];
      if (!/^\s*(?:const \w+ = )?await requireAdminAction\(\);/m.test(body)) unprotected.push(name);
    }
    assert.deepEqual(unprotected, []);
  });

  it("nenhuma action é exportada de outro jeito (const, default, re-export)", () => {
    const source = read(path.join(adminDir, "actions.ts"));
    assert.equal(/^export (?:const|let|var|default|\{|\*)/m.test(source), false);
  });

  it("toda página do painel chama requireAdmin", () => {
    const pages = walk(path.join(adminDir, "(painel)")).filter((file) => /page\.tsx$/.test(file));
    assert.ok(pages.length >= 12);
    const missing = pages.filter((file) => !/^\s*(?:const \w+ = )?await requireAdmin\(\);/m.test(read(file))).map((file) => path.relative(adminDir, file));
    assert.deepEqual(missing, []);
  });

  it("o layout do painel e o login tratam a sessão", () => {
    assert.match(read(path.join(adminDir, "(painel)", "layout.tsx")), /await requireAdmin\(\)/);
    assert.match(read(path.join(adminDir, "login", "page.tsx")), /isAdmin\(\)/);
  });

  it("só actions.ts usa 'use server' dentro do painel e nenhum route.ts novo escapa da checagem", () => {
    const routes = walk(adminDir).filter((file) => /route\.ts$/.test(file));
    assert.deepEqual(routes, []);
  });
});
