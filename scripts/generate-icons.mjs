import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'site', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// CRC32 table for valid PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function roundedBoxSDF(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  const ox = Math.max(dx, 0);
  const oy = Math.max(dy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;
}

function mix(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(bg[0] * (1 - a) + fg[0] * a),
    Math.round(bg[1] * (1 - a) + fg[1] * a),
    Math.round(bg[2] * (1 - a) + fg[2] * a),
  ];
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const paper = [245, 241, 232]; // #F5F1E8
  const paperEdge = [235, 229, 215]; // subtle vignette tint
  const seal = [163, 59, 44]; // #A33B2C vermilion seal
  const cream = [252, 251, 247]; // #FCFBF7 ink cutout

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;

      // Subtle paper warmth radial gradient
      const distCenter = Math.hypot(nx - 0.5, ny - 0.5);
      const t = Math.min(1, Math.max(0, (distCenter - 0.18) / 0.58));
      let color = mix(paper, paperEdge, t * 0.65);

      // Subtle inner hairline frame (very delicate scholarly stamp border)
      const frameOuter = roundedBoxSDF(nx, ny, 0.5, 0.5, 0.42, 0.42, 0.10);
      const frameInner = roundedBoxSDF(nx, ny, 0.5, 0.5, 0.412, 0.412, 0.094);
      const frameMask =
        (1 - Math.min(1, Math.max(0, frameOuter * size + 0.5))) *
        Math.min(1, Math.max(0, frameInner * size + 0.5));
      color = mix(color, seal, frameMask * 0.18);

      // Main vermilion seal block (centered rounded square)
      const sealSDF = roundedBoxSDF(nx, ny, 0.5, 0.5, 0.275, 0.275, 0.06);
      const sealAlpha = 1 - Math.min(1, Math.max(0, sealSDF * size + 0.5));
      color = mix(color, seal, sealAlpha);

      // Inside the seal: minimalist scholarly open-book / Chinese seal geometry (政/书 abstract glyph)
      if (sealAlpha > 0.01) {
        // Left vertical spine accent & two clean horizontal strokes on each page
        const spine = roundedBoxSDF(nx, ny, 0.5, 0.5, 0.014, 0.165, 0.008);
        const pageTopLeft = roundedBoxSDF(nx, ny, 0.39, 0.41, 0.065, 0.017, 0.009);
        const pageMidLeft = roundedBoxSDF(nx, ny, 0.39, 0.50, 0.065, 0.017, 0.009);
        const pageBotLeft = roundedBoxSDF(nx, ny, 0.39, 0.59, 0.065, 0.017, 0.009);

        const pageTopRight = roundedBoxSDF(nx, ny, 0.61, 0.41, 0.065, 0.017, 0.009);
        const pageMidRight = roundedBoxSDF(nx, ny, 0.61, 0.50, 0.065, 0.017, 0.009);
        const bookmark = roundedBoxSDF(nx, ny, 0.61, 0.59, 0.032, 0.032, 0.010);

        const glyphSDF = Math.min(
          spine,
          pageTopLeft,
          pageMidLeft,
          pageBotLeft,
          pageTopRight,
          pageMidRight,
          bookmark
        );
        const glyphAlpha = (1 - Math.min(1, Math.max(0, glyphSDF * size + 0.5))) * sealAlpha;
        color = mix(color, cream, glyphAlpha * 0.96);
      }

      const idx = (y * size + x) * 4;
      rgba[idx] = color[0];
      rgba[idx + 1] = color[1];
      rgba[idx + 2] = color[2];
      rgba[idx + 3] = 255;
    }
  }
  return encodePNG(size, size, rgba);
}

const targets = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
];

for (const { name, size } of targets) {
  const buf = renderIcon(size);
  const filePath = path.join(outDir, name);
  fs.writeFileSync(filePath, buf);
  console.log(`Generated ${name} (${size}x${size}, ${buf.length} bytes)`);
}
