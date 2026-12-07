import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = path.join(__dirname, 'src');
const distRoot = path.join(__dirname, 'dist');

// Minimal CRC32 + PNG generator so the extension has valid icons with zero dependencies
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createSolidPng(size) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowStride = 1 + size * 4;
  const raw = Buffer.alloc(rowStride * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * rowStride;
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const t = (x + y) / (2 * size);
      // Gradient from #5b8def to #a78bfa
      raw[idx] = Math.round(91 + (167 - 91) * t);
      raw[idx + 1] = Math.round(141 + (139 - 141) * t);
      raw[idx + 2] = Math.round(239 + (250 - 239) * t);
      raw[idx + 3] = 255;
    }
  }

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function baseManifest() {
  return {
    manifest_version: 3,
    name: 'Semester OS — Brightspace Sync',
    version: '1.0.0',
    description:
      'One-click sync of WMU Elearning (Brightspace) assignments, quizzes, and due dates into Semester OS.',
    permissions: ['storage', 'activeTab', 'scripting'],
    host_permissions: ['http://localhost/*', 'http://127.0.0.1/*', 'http://*/*', 'https://*/*'],
    icons: {
      16: 'icons/icon-16.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
    action: {
      default_title: 'Semester OS Sync',
      default_popup: 'popup.html',
      default_icon: {
        16: 'icons/icon-16.png',
        48: 'icons/icon-48.png',
      },
    },
  };
}

function buildTarget(targetName, manifestObj) {
  const outDir = path.join(distRoot, targetName);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'icons'), { recursive: true });

  for (const file of fs.readdirSync(srcDir)) {
    if (file.endsWith('.d.ts')) continue;
    fs.copyFileSync(path.join(srcDir, file), path.join(outDir, file));
  }

  for (const size of [16, 48, 128]) {
    fs.writeFileSync(path.join(outDir, 'icons', `icon-${size}.png`), createSolidPng(size));
  }

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(manifestObj, null, 2) + '\n',
    'utf8'
  );
  console.log(`Built extension target: ${outDir}`);
}

const chromeManifest = baseManifest();
buildTarget('chrome', chromeManifest);

const firefoxManifest = {
  ...baseManifest(),
  browser_specific_settings: {
    gecko: {
      id: 'semester-os-sync@local.invalid',
      strict_min_version: '121.0',
    },
  },
};
buildTarget('firefox', firefoxManifest);
