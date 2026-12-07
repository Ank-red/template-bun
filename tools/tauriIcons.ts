/**
 * Tauri v2 既定アプリアイコン一式の純粋バイナリ生成（外部依存ゼロ）
 *
 * `node:zlib` の `deflateSync` と IEEE 802.3 CRC32 のみで有効な RGBA PNG、
 * PNG 内包 Windows `icon.ico`、および `ic07` チャンク内包 macOS `icon.icns` を生成する。
 */

import { deflateSync } from "node:zlib";
import type { GeneratedFile } from "./types.ts";

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    const idx = (crc ^ (bytes[i] ?? 0)) & 0xff;
    crc = (CRC32_TABLE[idx] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  if (typeBuf.length !== 4) {
    throw new Error(`不正な PNG チャンク種別です: ${type}`);
  }
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function isInsideRoundedRect(
  x: number,
  y: number,
  left: number,
  top: number,
  right: number,
  bottom: number,
  radius: number,
): boolean {
  if (x < left || x > right || y < top || y > bottom) {
    return false;
  }
  const innerLeft = left + radius;
  const innerRight = right - radius;
  const innerTop = top + radius;
  const innerBottom = bottom - radius;

  if (x >= innerLeft && x <= innerRight) return true;
  if (y >= innerTop && y <= innerBottom) return true;

  const cx = x < innerLeft ? innerLeft : innerRight;
  const cy = y < innerTop ? innerTop : innerBottom;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function renderDefaultIconRgba(size: number): Uint8Array {
  const rgba = new Uint8Array(size * size * 4);
  const margin = size * 0.0625;
  const radius = size * 0.22;
  const border = Math.max(1.5, size * 0.0625);
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const offset = (y * size + x) * 4;

      const inOuter = isInsideRoundedRect(
        px,
        py,
        margin,
        margin,
        size - margin,
        size - margin,
        radius,
      );
      if (!inOuter) {
        continue;
      }

      const inInner = isInsideRoundedRect(
        px,
        py,
        margin + border,
        margin + border,
        size - margin - border,
        size - margin - border,
        Math.max(1, radius - border),
      );

      // 中央ダイヤモンドモチーフ（ANKRED アクセント）
      const nx = Math.abs(px - half) / (size * 0.28);
      const ny = Math.abs(py - half) / (size * 0.28);
      const manhattan = nx + ny;

      let r = 17;
      let g = 19;
      let b = 24;
      const a = 255;

      if (!inInner) {
        // 外枠: クリムゾン (#991b1b)
        r = 153;
        g = 27;
        b = 27;
      } else if (manhattan <= 0.55) {
        // 中心コア: ブライトクリムゾン (#f87171)
        r = 248;
        g = 113;
        b = 113;
      } else if (manhattan <= 1.0) {
        // 中間リング: ディープクリムゾン (#991b1b)
        r = 153;
        g = 27;
        b = 27;
      }

      rgba[offset] = r;
      rgba[offset + 1] = g;
      rgba[offset + 2] = b;
      rgba[offset + 3] = a;
    }
  }

  return rgba;
}

/**
 * RGBA ピクセル配列から有効な PNG バイナリをエンコードする
 */
export function encodeRgbaPng(
  width: number,
  height: number,
  rgba: Uint8Array,
): Buffer {
  if (rgba.length !== width * height * 4) {
    throw new Error(
      `RGBA バッファ長が寸法 (${width}x${height}) と一致しません: ${rgba.length}`,
    );
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth: 8
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression: deflate
  ihdr[11] = 0; // filter: adaptive
  ihdr[12] = 0; // interlace: none

  const stride = 1 + width * 4;
  const raw = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type 0 (None)
    const srcStart = y * width * 4;
    raw.set(rgba.subarray(srcStart, srcStart + width * 4), rowStart + 1);
  }

  const compressed = deflateSync(raw);

  return Buffer.concat([
    PNG_SIGNATURE,
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", compressed),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * PNG バイナリを内包した Windows `icon.ico`（ICONDIR + ICONDIRENTRY + PNG）を構築する
 */
export function encodeIcoFromPng(
  png: Buffer,
  width: number,
  height: number,
): Buffer {
  const header = Buffer.alloc(22);
  // ICONDIR (6 bytes)
  header.writeUInt16LE(0, 0); // idReserved
  header.writeUInt16LE(1, 2); // idType = 1 (ICO)
  header.writeUInt16LE(1, 4); // idCount = 1
  // ICONDIRENTRY (16 bytes)
  header[6] = width >= 256 ? 0 : width;
  header[7] = height >= 256 ? 0 : height;
  header[8] = 0; // bColorCount
  header[9] = 0; // bReserved
  header.writeUInt16LE(1, 10); // wPlanes
  header.writeUInt16LE(32, 12); // wBitCount
  header.writeUInt32LE(png.length, 14); // dwBytesInRes
  header.writeUInt32LE(22, 18); // dwImageOffset
  return Buffer.concat([header, png]);
}

/**
 * 128×128 PNG を `ic07` チャンクへ内包した macOS `icon.icns` を構築する
 */
export function encodeIcnsFromPng128(png128: Buffer): Buffer {
  const entrySize = 8 + png128.length;
  const totalSize = 8 + entrySize;
  const header = Buffer.alloc(16);
  header.write("icns", 0, "ascii");
  header.writeUInt32BE(totalSize, 4);
  header.write("ic07", 8, "ascii");
  header.writeUInt32BE(entrySize, 12);
  return Buffer.concat([header, png128]);
}

function toBase64Content(buf: Buffer): string {
  return `base64:${buf.toString("base64")}`;
}

/**
 * Tauri v2 プロジェクトの初期ビルドに必要な 6 種のアイコンファイルを生成する
 */
export function generateDefaultTauriIcons(): GeneratedFile[] {
  const png32 = encodeRgbaPng(32, 32, renderDefaultIconRgba(32));
  const png128 = encodeRgbaPng(128, 128, renderDefaultIconRgba(128));
  const png256 = encodeRgbaPng(256, 256, renderDefaultIconRgba(256));
  const ico = encodeIcoFromPng(png32, 32, 32);
  const icns = encodeIcnsFromPng128(png128);

  return [
    { path: "src-tauri/icons/32x32.png", content: toBase64Content(png32) },
    { path: "src-tauri/icons/128x128.png", content: toBase64Content(png128) },
    {
      path: "src-tauri/icons/128x128@2x.png",
      content: toBase64Content(png256),
    },
    { path: "src-tauri/icons/icon.png", content: toBase64Content(png256) },
    { path: "src-tauri/icons/icon.ico", content: toBase64Content(ico) },
    { path: "src-tauri/icons/icon.icns", content: toBase64Content(icns) },
  ];
}
