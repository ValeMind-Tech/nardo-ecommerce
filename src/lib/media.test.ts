import { test } from "node:test";
import assert from "node:assert/strict";
import { parseByteRange, planMediaResponse } from "./media.ts";

test("sem Range devolve o arquivo inteiro com Accept-Ranges e tamanho", () => {
  const plan = planMediaResponse(1000, "video/mp4", null);
  assert.equal(plan.status, 200);
  assert.equal(plan.range, null);
  assert.equal(plan.headers["Content-Length"], "1000");
  assert.equal(plan.headers["Accept-Ranges"], "bytes");
  assert.equal(plan.headers["Content-Range"], undefined);
});

test("range inicial, aberto, sufixo e fim maior que o arquivo", () => {
  assert.deepEqual(parseByteRange("bytes=0-99", 1000), { kind: "partial", start: 0, end: 99 });
  assert.deepEqual(parseByteRange("bytes=900-", 1000), { kind: "partial", start: 900, end: 999 });
  assert.deepEqual(parseByteRange("bytes=-100", 1000), { kind: "partial", start: 900, end: 999 });
  assert.deepEqual(parseByteRange("bytes=-5000", 1000), { kind: "partial", start: 0, end: 999 });
  assert.deepEqual(parseByteRange("bytes=500-5000", 1000), { kind: "partial", start: 500, end: 999 });
});

test("plano 206 traz Content-Range e Content-Length do trecho", () => {
  const plan = planMediaResponse(1000, "video/mp4", "bytes=100-199");
  assert.equal(plan.status, 206);
  assert.deepEqual(plan.range, { start: 100, end: 199 });
  assert.equal(plan.headers["Content-Range"], "bytes 100-199/1000");
  assert.equal(plan.headers["Content-Length"], "100");
  assert.equal(plan.headers["Cache-Control"], "public, max-age=31536000, immutable");
});

test("range fora do arquivo responde 416 com bytes */tamanho", () => {
  for (const header of ["bytes=1000-", "bytes=1500-2000", "bytes=-0"]) {
    const plan = planMediaResponse(1000, "video/mp4", header);
    assert.equal(plan.status, 416, header);
    assert.equal(plan.headers["Content-Range"], "bytes */1000");
    assert.equal(plan.headers["Content-Length"], "0");
    assert.equal(plan.range, null);
  }
  assert.equal(planMediaResponse(0, "video/mp4", "bytes=0-").status, 416);
  assert.equal(planMediaResponse(0, "video/mp4", null).status, 200);
});

test("range inválido ou múltiplo é ignorado e devolve 200 completo", () => {
  for (const header of ["bytes=abc", "bytes=5-3", "bytes=0-1,3-4", "itens=0-10", "bytes=-", "bytes= 0-10"]) {
    const plan = planMediaResponse(1000, "video/mp4", header);
    assert.equal(plan.status, 200, header);
    assert.equal(plan.range, null);
  }
});

test("números gigantes não quebram o parser", () => {
  assert.deepEqual(parseByteRange("bytes=999999999999999999999-", 1000), { kind: "unsatisfiable" });
  assert.deepEqual(parseByteRange("bytes=0-999999999999999999999", 1000), { kind: "partial", start: 0, end: 999 });
  assert.deepEqual(parseByteRange("bytes=-999999999999999999999", 1000), { kind: "partial", start: 0, end: 999 });
});
