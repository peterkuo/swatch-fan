// Original geometric Pantone-style fanned swatch icon rendered via pure Node zlib.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function hex(c) {
  const v = parseInt(c.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function roundedBoxSdf(px, py, hw, hh, r) {
  const dx = Math.abs(px) - (hw - r);
  const dy = Math.abs(py) - (hh - r);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

const BG = hex('#EEECE6');
const CARD_WHITE = hex('#FAF9F4');
const INK = hex('#2C3530');
const BRASS = hex('#C4A974');
const BRASS_HI = hex('#E7D8B0');
const SHADOW = [35, 38, 35];

// Three fanned matte cards anchored at pivot near bottom center.
const cards = [
  { angle: -0.46, color: hex('#3B556B') }, // Indigo
  { angle: -0.02, color: hex('#7B9481') }, // Tea Leaf
  { angle: 0.42, color: hex('#C97A63') }   // Terracotta
];

function sample(x, y, n) {
  const nx = x / n;
  const ny = y / n;
  const pivotX = 0.46;
  const pivotY = 0.78;
  const cardW = 0.22;
  const cardH = 0.56;
  const rad = 0.028;
  const pxScale = 1.35 / n;

  // Gentle paper backdrop glow
  const grad = Math.min(1, Math.hypot(nx - 0.5, ny - 0.42) * 0.9);
  let col = mix(hex('#F5F3ED'), BG, grad);

  // Draw cards from back to front
  for (const card of cards) {
    const dx = nx - pivotX;
    const dy = ny - pivotY;
    const c = Math.cos(-card.angle);
    const s = Math.sin(-card.angle);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c + 0.24; // Card extends upward from pivot

    // Soft drop shadow
    const sdShadow = roundedBoxSdf(lx - 0.008, ly - 0.012, cardW / 2, cardH / 2, rad);
    if (sdShadow < 0.03) {
      const a = Math.max(0, 1 - Math.max(0, sdShadow) / 0.03) * 0.16;
      col = mix(col, SHADOW, a);
    }

    const sd = roundedBoxSdf(lx, ly, cardW / 2, cardH / 2, rad);
    if (sd < pxScale) {
      const coverage = Math.max(0, Math.min(1, 0.5 - sd / pxScale));
      // Upper 72% is matte pigment block, lower 28% is warm cotton label paper.
      let face = ly < 0.10 ? card.color : CARD_WHITE;
      // Subtle matte sheen
      const sheen = Math.max(0, 1 - Math.hypot(lx + 0.04, ly + 0.16) * 2.2) * 0.08;
      if (ly < 0.10) face = mix(face, [255, 255, 255], sheen);
      // Hairline label rule & tiny ink swatch ticks
      if (ly >= 0.145 && ly <= 0.162 && lx > -0.075 && lx < 0.035) face = INK;
      if (ly >= 0.185 && ly <= 0.197 && lx > -0.075 && lx < 0.005) face = mix(INK, CARD_WHITE, 0.45);
      // Crisp subtle edge
      if (sd > -pxScale * 1.4) face = mix(face, SHADOW, 0.16);
      col = mix(col, face, coverage);
    }
  }

  // Brass binding rivet at pivot
  const rDist = Math.hypot(nx - pivotX, ny - pivotY);
  if (rDist < 0.056) {
    col = mix(col, SHADOW, Math.max(0, 1 - rDist / 0.056) * 0.25);
  }
  const rivet = rDist - 0.038;
  if (rivet < pxScale) {
    const cov = Math.max(0, Math.min(1, 0.5 - rivet / pxScale));
    const hi = Math.max(0, 1 - Math.hypot(nx - (pivotX - 0.012), ny - (pivotY - 0.012)) / 0.036);
    let rc = mix(BRASS, BRASS_HI, hi * 0.75);
    if (rDist < 0.013) rc = mix(rc, INK, 0.45);
    col = mix(col, rc, cov);
  }

  return col;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const row = y * (n * 3 + 1);
    data[row] = 0;
    for (let x = 0; x < n; x++) {
      // 2×2 supersampling for crisp edges
      let r = 0, g = 0, b = 0;
      for (const oy of [0.25, 0.75]) {
        for (const ox of [0.25, 0.75]) {
          const c = sample(x + ox, y + oy, n);
          r += c[0]; g += c[1]; b += c[2];
        }
      }
      const off = row + 1 + x * 3;
      data[off] = Math.round(r / 4);
      data[off + 1] = Math.round(g / 4);
      data[off + 2] = Math.round(b / 4);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('ICONS_OK');
