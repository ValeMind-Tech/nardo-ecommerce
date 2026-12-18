import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { inspectMp4File } from "./video-inspect.ts";

function box(type: string, size: number, large = false): Buffer {
  const header = large ? Buffer.alloc(16) : Buffer.alloc(8);
  if (large) {
    header.writeUInt32BE(1, 0);
    header.write(type, 4, "latin1");
    header.writeUInt32BE(Math.floor(size / 2 ** 32), 8);
    header.writeUInt32BE(size % 2 ** 32, 12);
  } else {
    header.writeUInt32BE(size, 0);
    header.write(type, 4, "latin1");
  }
  return Buffer.concat([header, Buffer.alloc(Math.max(0, size - header.length))]);
}

async function withFile(name: string, content: Buffer, run: (file: string) => Promise<void>) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "nv-video-inspect-"));
  try {
    const file = path.join(dir, name);
    writeFileSync(file, content);
    await run(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("moov antes de mdat é faststart e válido", async () => {
  await withFile("ok.mp4", Buffer.concat([box("ftyp", 16), box("moov", 24), box("mdat", 64)]), async (file) => {
    assert.deepEqual(await inspectMp4File(file), { ok: true, fastStart: true });
  });
});

test("moov depois de mdat é válido mas sem faststart", async () => {
  await withFile("slow.mp4", Buffer.concat([box("ftyp", 16), box("mdat", 64), box("moov", 24)]), async (file) => {
    assert.deepEqual(await inspectMp4File(file), { ok: true, fastStart: false });
  });
});

test("box com tamanho estendido (64 bits) e boxes livres antes do moov", async () => {
  await withFile(
    "large.mp4",
    Buffer.concat([box("ftyp", 16), box("free", 12), box("mdat", 64, true), box("moov", 24)]),
    async (file) => {
      assert.deepEqual(await inspectMp4File(file), { ok: true, fastStart: false });
    },
  );
});

test("arquivo sem moov, sem mdat ou truncado é rejeitado", async () => {
  await withFile("no-moov.mp4", Buffer.concat([box("ftyp", 16), box("mdat", 64)]), async (file) => {
    assert.equal((await inspectMp4File(file)).ok, false);
  });
  await withFile("no-mdat.mp4", Buffer.concat([box("ftyp", 16), box("moov", 24)]), async (file) => {
    assert.equal((await inspectMp4File(file)).ok, false);
  });
  await withFile("cut.mp4", Buffer.concat([box("ftyp", 16), box("moov", 24), Buffer.from([0, 0, 0, 100, 0x6d, 0x64])]), async (file) => {
    assert.equal((await inspectMp4File(file)).ok, false);
  });
});
