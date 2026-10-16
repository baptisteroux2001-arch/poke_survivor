// Version Node de gfx/pixelGrid.ts, utilisée seulement pour la page Artifact :
// les captures d'éditeur (un pixel du dessin = un bloc de N×N sur la grille) sont
// converties à l'avance en petits PNG transparents, recadrés au plus près du dessin.
// Le jeu reçoit exactement le même sprite qu'avec la conversion au chargement,
// mais la page pèse une fraction du poids des captures.
import { deflateSync, inflateSync } from 'node:zlib';

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Décode un PNG RGBA 8 bits non entrelacé (le format de toutes les captures). */
function decode(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) return null;
  let off = 8;
  let w = 0, h = 0, depth = 0, color = 0, interlace = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      depth = data[8];
      color = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (depth !== 8 || color !== 6 || interlace !== 0) return null;
  const raw = inflateSync(Buffer.concat(idat));
  const bpp = 4;
  const stride = w * bpp;
  const px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y > 0 ? px[(y - 1) * stride + x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * stride + x] = v & 255;
    }
  }
  return { w, h, px };
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encode(w, h, px) {
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) px.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/**
 * Même règle que extractFromEditorGrid : bloc uni → un pixel, bloc de grille → transparent.
 * Renvoie le PNG converti, ou null si l'image n'est pas une capture d'éditeur (on garde alors l'original).
 */
export function convertEditorGrid(buf, { block: B, gridColors }) {
  const img = decode(buf);
  if (!img) return null;
  const { w, h, px } = img;
  for (let i = 3; i < px.length; i += 4) if (px[i] < 255) return null; // déjà transparente
  if (w % B !== 0 || h % B !== 0) return null;
  const grid = new Set(gridColors);
  const nw = w / B, nh = h / B;
  const out = Buffer.alloc(nw * nh * 4);
  let minX = nw, minY = nh, maxX = -1, maxY = -1;
  for (let by = 0; by < nh; by++) {
    for (let bx = 0; bx < nw; bx++) {
      const first = (by * B * w + bx * B) * 4;
      const r = px[first], g = px[first + 1], b = px[first + 2];
      let uniform = true, onlyGrid = true;
      for (let y = by * B; y < by * B + B; y++) {
        for (let x = bx * B; x < bx * B + B; x++) {
          const i = (y * w + x) * 4;
          if (px[i] !== r || px[i + 1] !== g || px[i + 2] !== b) uniform = false;
          if (!grid.has((px[i] << 16) | (px[i + 1] << 8) | px[i + 2])) onlyGrid = false;
        }
      }
      if (uniform) {
        const o = (by * nw + bx) * 4;
        out[o] = r;
        out[o + 1] = g;
        out[o + 2] = b;
        out[o + 3] = 255;
        if (bx < minX) minX = bx;
        if (by < minY) minY = by;
        if (bx > maxX) maxX = bx;
        if (by > maxY) maxY = by;
      } else if (!onlyGrid) return null;
    }
  }
  if (maxX < 0) return null;
  const cw = maxX - minX + 1, ch = maxY - minY + 1;
  const crop = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++) out.copy(crop, y * cw * 4, ((y + minY) * nw + minX) * 4, ((y + minY) * nw + maxX + 1) * 4);
  return encode(cw, ch, crop);
}
