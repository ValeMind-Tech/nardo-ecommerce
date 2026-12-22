import { open } from "node:fs/promises";

export interface Mp4Inspection {
  ok: boolean;
  fastStart: boolean;
}

/**
 * Percorre os boxes de topo de um MP4/MOV sem ler o conteúdo: valida que existem `moov` e `mdat`
 * e detecta se o índice (`moov`) está antes dos dados (`mdat`), o que permite tocar antes de baixar tudo.
 */
export async function inspectMp4File(filePath: string): Promise<Mp4Inspection> {
  const handle = await open(filePath, "r");
  try {
    const { size } = await handle.stat();
    const header = Buffer.alloc(16);
    let offset = 0;
    let moov = -1;
    let mdat = -1;
    let boxes = 0;
    while (offset + 8 <= size && boxes < 4096) {
      const { bytesRead } = await handle.read(header, 0, 16, offset);
      if (bytesRead < 8) break;
      let boxSize = header.readUInt32BE(0);
      const type = header.toString("latin1", 4, 8);
      let headerSize = 8;
      if (boxSize === 1) {
        if (bytesRead < 16) break;
        boxSize = header.readUInt32BE(8) * 2 ** 32 + header.readUInt32BE(12);
        headerSize = 16;
      } else if (boxSize === 0) {
        boxSize = size - offset;
      }
      if (!Number.isFinite(boxSize) || boxSize < headerSize) break;
      if (type === "moov" && moov < 0) moov = offset;
      if (type === "mdat" && mdat < 0) mdat = offset;
      if (moov >= 0 && mdat >= 0) break;
      const next = offset + boxSize;
      if (!Number.isSafeInteger(next) || next <= offset || next > size) break;
      offset = next;
      boxes += 1;
    }
    const ok = moov >= 0 && mdat >= 0;
    return { ok, fastStart: ok ? moov < mdat : false };
  } finally {
    await handle.close();
  }
}
