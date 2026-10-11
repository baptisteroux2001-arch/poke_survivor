import Phaser from 'phaser';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Trophées de la Ligue, en pixel art 28×36, générés au démarrage : `trophy_1` … `trophy_5`
 * (Conseil 4 Glace, Foudre, Feu, Psy, puis la grande coupe du Maître de la Ligue).
 * Métal ombré de gauche (reflet) à droite (ombre), contour sombre, socle avec plaque dorée.
 */
export const TROPHY_W = 28;
export const TROPHY_H = 36;
const CX = 13.5;
const OUTLINE = 0x15101c;

/** Dégradé d'un métal, du reflet à l'ombre. */
type Metal = [hi: number, light: number, mid: number, dark: number, deep: number];

const METALS: Record<'glace' | 'or' | 'bronze' | 'psy', Metal> = {
  glace: [0xffffff, 0xd8f4ff, 0x9fd8f0, 0x5a9cc0, 0x2f6488],
  or: [0xfffbe0, 0xffe36a, 0xf2b81c, 0xb07800, 0x6e4a00],
  bronze: [0xffe6c8, 0xf5a868, 0xd2742e, 0x8e3c10, 0x55200a],
  psy: [0xffffff, 0xe8e0f6, 0xb8acd8, 0x7a6aa8, 0x463a6e],
};

class Sprite {
  px: (number | null)[][] = Array.from({ length: TROPHY_H }, () => Array<number | null>(TROPHY_W).fill(null));

  put(c: number, x: number, y: number): void {
    if (x >= 0 && y >= 0 && x < TROPHY_W && y < TROPHY_H) this.px[y][Math.round(x)] = c;
  }

  has(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < TROPHY_W && y < TROPHY_H && this.px[y][x] !== null;
  }

  /** Ligne horizontale de métal centrée, ombrée de gauche à droite. */
  metalRow(y: number, half: number, m: Metal, cx = CX): void {
    if (half <= 0) return;
    const x0 = Math.round(cx - half);
    const x1 = Math.round(cx + half);
    for (let x = x0; x <= x1; x++) {
      const t = x1 === x0 ? 0.5 : (x - x0) / (x1 - x0);
      this.put(t < 0.12 ? m[1] : t < 0.24 ? m[0] : t < 0.5 ? m[1] : t < 0.78 ? m[2] : t < 0.92 ? m[3] : m[4], x, y);
    }
  }

  /** Corps (coupe, pied…) défini par sa demi-largeur à chaque ligne. */
  body(y0: number, y1: number, half: (y: number) => number, m: Metal): void {
    for (let y = y0; y <= y1; y++) this.metalRow(y, half(y), m);
  }

  /** Anneau (anse) : cercle de rayon r, épaisseur 1 pixel, seulement côté extérieur. */
  ring(cx: number, cy: number, r: number, c: number, side: -1 | 1): void {
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(ang) * r);
      const y = Math.round(cy + Math.sin(ang) * r);
      if ((x - cx) * side >= -0.5) this.put(c, x, y);
    }
  }

  disc(cx: number, cy: number, r: number, c: number): void {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.put(c, x, y);
  }

  /** Socle : pied de coupe, puis plinthe (marbre ou bois) avec plaque dorée. */
  plinth(y0: number, half: number, stone: [number, number, number], plate = METALS.or): void {
    const [top, face, shadow] = stone;
    for (let x = Math.round(CX - half); x <= Math.round(CX + half); x++) this.put(top, x, y0);
    for (let y = y0 + 1; y < TROPHY_H - 1; y++)
      for (let x = Math.round(CX - half); x <= Math.round(CX + half); x++) this.put(x >= Math.round(CX + half) - 1 ? shadow : face, x, y);
    for (let x = Math.round(CX - half - 1); x <= Math.round(CX + half + 1); x++) this.put(shadow, x, TROPHY_H - 2);
    // plaque gravée
    const py = y0 + 2;
    for (let x = Math.round(CX - 3); x <= Math.round(CX + 3); x++) {
      this.put(plate[1], x, py);
      this.put(plate[2], x, py + 1);
    }
    this.put(plate[0], Math.round(CX - 3), py);
    this.put(plate[3], Math.round(CX - 1), py + 1);
    this.put(plate[3], Math.round(CX + 1), py + 1);
  }

  render(scene: Phaser.Scene, key: string): void {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, (TROPHY_W + 2) * P, (TROPHY_H + 2) * P);
    if (!tex) return;
    const ctx = tex.getContext();
    for (let y = -1; y <= TROPHY_H; y++)
      for (let x = -1; x <= TROPHY_W; x++) {
        let c = this.has(x, y) ? this.px[y][x] : null;
        if (c === null && (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1))) c = OUTLINE;
        if (c === null) continue;
        ctx.fillStyle = toCss(c);
        ctx.fillRect((x + 1) * P, (y + 1) * P, P, P);
      }
    tex.refresh();
  }
}

const MARBLE: [number, number, number] = [0x6a6488, 0x3c3654, 0x262238];
const EBONY: [number, number, number] = [0x6b4a32, 0x3e2a1c, 0x24180f];
const VELVET: [number, number, number] = [0xd04050, 0x8e1c2c, 0x5a0e1a];

/** Pied commun : tige avec nœud, puis pied évasé. */
function stem(s: Sprite, y0: number, y1: number, m: Metal, foot = 4): void {
  const mid = Math.round((y0 + y1) / 2);
  for (let y = y0; y <= y1; y++) s.metalRow(y, y === mid ? 2 : 1, m);
  s.metalRow(y1 + 1, foot - 1, m);
  s.metalRow(y1 + 2, foot, m);
}

/** Conseil Glace : calice de cristal surmonté d'un éclat de glace, ailettes givrées. */
function glace(): Sprite {
  const s = new Sprite();
  const m = METALS.glace;
  // éclat de glace (prisme)
  for (let y = 0; y <= 6; y++) s.metalRow(y, y < 3 ? y * 0.7 : (6 - y) * 0.9 + 0.6, m);
  s.put(0xffffff, 13, 2);
  // bol du calice
  s.metalRow(7, 7, m);
  s.body(8, 16, (y) => 7 * Math.sqrt(Math.max(0, 1 - ((y - 7) / 11) ** 2)), m);
  for (let x = Math.round(CX - 7); x <= Math.round(CX + 7); x++) s.put(m[3], x, 8);
  // ailettes givrées
  for (let k = 0; k < 4; k++) {
    s.put(m[1], Math.round(CX - 8 - k), 9 + k);
    s.put(m[1], Math.round(CX - 8 - k), 10 + k);
    s.put(m[3], Math.round(CX + 8 + k), 9 + k);
    s.put(m[3], Math.round(CX + 8 + k), 10 + k);
  }
  // flocon gravé
  const fx = 13;
  const fy = 11;
  for (let k = -2; k <= 2; k++) {
    s.put(0xffffff, fx + k, fy);
    s.put(0xffffff, fx, fy + k);
  }
  s.put(0xffffff, fx - 1, fy - 1);
  s.put(0xffffff, fx + 1, fy + 1);
  s.put(0xffffff, fx + 1, fy - 1);
  s.put(0xffffff, fx - 1, fy + 1);
  stem(s, 17, 22, m);
  s.plinth(25, 7, MARBLE);
  return s;
}

/** Conseil Foudre : urne dorée aux anses carrées, éclair gravé, pointe en éclair. */
function foudre(): Sprite {
  const s = new Sprite();
  const m = METALS.or;
  // pointe : éclair
  const bolt = [
    [15, 0], [14, 1], [15, 1], [13, 2], [14, 2], [12, 3], [13, 3], [14, 3], [15, 3], [14, 4], [13, 5], [12, 6],
  ];
  for (const [x, y] of bolt) s.put(y < 3 ? 0xfff3a0 : 0xffd84a, x, y);
  // couvercle
  s.metalRow(6, 3, m);
  s.metalRow(7, 6, m);
  // urne
  s.body(8, 18, (y) => (y < 11 ? 7 + (y - 8) * 0.34 : 8 - ((y - 11) / 7) ** 1.6 * 5), m);
  for (let x = Math.round(CX - 7); x <= Math.round(CX + 7); x++) s.put(m[4], x, 8);
  // anses carrées
  for (const side of [-1, 1] as const) {
    const ox = side < 0 ? Math.round(CX - 9) : Math.round(CX + 9);
    const c = side < 0 ? m[1] : m[3];
    for (let y = 9; y <= 15; y++) s.put(c, ox + side * 2, y);
    for (let k = 0; k <= 2; k++) {
      s.put(c, ox + side * k, 9);
      s.put(c, ox + side * k, 15);
    }
  }
  // éclair gravé sur la panse
  const z = [[14, 10], [13, 11], [12, 12], [13, 12], [14, 12], [13, 13], [12, 14]];
  for (const [x, y] of z) s.put(m[4], x, y);
  s.put(m[0], 10, 10);
  stem(s, 19, 23, m);
  s.plinth(26, 7, EBONY);
  return s;
}

/** Conseil Feu : coupe en bronze évasée d'où jaillit une flamme. */
function feu(): Sprite {
  const s = new Sprite();
  const m = METALS.bronze;
  // flamme
  const flame: [number, number, number][] = [];
  for (let y = 0; y <= 8; y++) {
    const half = y < 2 ? 0.6 : y < 5 ? (y - 1) * 0.9 : 3.8 - (y - 5) * 0.3;
    const wob = y < 4 ? Math.sin(y * 1.3) * 1 : 0;
    for (let x = Math.round(CX - half + wob); x <= Math.round(CX + half + wob); x++) {
      const inner = Math.abs(x - CX - wob) < half * 0.45 && y > 3;
      flame.push([x, y, inner ? 0xfff2a0 : y < 4 ? 0xff5a1e : 0xffa024]);
    }
  }
  for (const [x, y, c] of flame) s.put(c, x, y);
  s.put(0xff5a1e, 9, 4);
  s.put(0xff5a1e, 18, 5);
  // coupe évasée (trompette)
  s.metalRow(9, 9, m);
  s.body(10, 17, (y) => 9 - ((y - 9) / 8) ** 0.8 * 6, m);
  for (let x = Math.round(CX - 9); x <= Math.round(CX + 9); x++) s.put(m[4], x, 10);
  // anses en volute
  s.ring(Math.round(CX - 8), 13, 2, m[1], -1);
  s.ring(Math.round(CX + 9), 13, 2, m[3], 1);
  // braises gravées
  s.put(0xffd06a, 11, 13);
  s.put(0xffd06a, 14, 12);
  s.put(0xffd06a, 16, 14);
  stem(s, 18, 23, m);
  s.plinth(26, 7, EBONY);
  return s;
}

/** Conseil Psy : coupe d'argent élancée, orbe psychique en lévitation, anses en croissant. */
function psy(): Sprite {
  const s = new Sprite();
  const m = METALS.psy;
  // orbe
  s.disc(CX, 3, 3.2, 0x8e4ed8);
  s.disc(CX - 0.6, 2.4, 2, 0xb47cf0);
  s.put(0xf0e0ff, 12, 1);
  s.put(0xf0e0ff, 12, 2);
  // halo de lévitation
  for (const x of [8, 9, 18, 19]) s.put(0xd0a8ff, x, 5);
  // coupe élancée
  s.metalRow(8, 6, m);
  s.body(9, 19, (y) => 6 - ((y - 8) / 11) ** 2 * 4.5, m);
  for (let x = Math.round(CX - 6); x <= Math.round(CX + 6); x++) s.put(m[4], x, 9);
  // anses en croissant
  for (let k = 0; k < 6; k++) {
    const dx = Math.round(Math.sin((k / 5) * Math.PI) * 3);
    s.put(m[1], Math.round(CX - 6 - dx), 9 + k);
    s.put(m[3], Math.round(CX + 6 + dx), 9 + k);
  }
  // œil gravé
  for (let x = 11; x <= 16; x++) {
    s.put(m[4], x, x === 11 || x === 16 ? 13 : 12);
    s.put(m[4], x, x === 11 || x === 16 ? 13 : 14);
  }
  s.put(0x8e4ed8, 13, 13);
  s.put(0x8e4ed8, 14, 13);
  stem(s, 20, 23, m);
  s.plinth(26, 7, MARBLE);
  return s;
}

/** Maître de la Ligue : grande coupe d'or à deux anses, Poké Ball au sommet, rubis, socle de velours. */
function maitre(): Sprite {
  const s = new Sprite();
  const m = METALS.or;
  // Poké Ball au sommet
  s.disc(CX, 2.5, 2.6, 0xe53935);
  for (let x = 11; x <= 16; x++) for (let y = 3; y <= 5; y++) if ((x - CX) ** 2 + (y - 2.5) ** 2 <= 2.6 ** 2) s.put(0xf5f5f5, x, y);
  for (let x = 11; x <= 16; x++) s.put(0x1a1420, x, 3);
  s.put(0xffffff, 13, 3);
  s.put(0xff8a80, 12, 1);
  // couvercle à gradins
  s.metalRow(6, 2, m);
  s.metalRow(7, 5, m);
  s.metalRow(8, 10, m);
  // grande coupe
  s.body(9, 19, (y) => 10 - ((y - 8) / 11) ** 1.7 * 7, m);
  for (let x = Math.round(CX - 10); x <= Math.round(CX + 10); x++) s.put(m[0], x, 9);
  for (let x = Math.round(CX - 10); x <= Math.round(CX + 10); x++) s.put(m[3], x, 10);
  // grandes anses
  s.ring(Math.round(CX - 10), 13, 3, m[1], -1);
  s.ring(Math.round(CX - 10), 13, 2, m[2], -1);
  s.ring(Math.round(CX + 11), 13, 3, m[3], 1);
  s.ring(Math.round(CX + 11), 13, 2, m[2], 1);
  // rubis serti
  s.disc(CX, 14, 1.6, 0xd81b60);
  s.put(0xff80ab, 13, 13);
  for (const [x, y] of [[11, 14], [16, 14], [13, 12], [14, 16]]) s.put(m[4], x, y);
  // lauriers
  for (let k = 0; k < 4; k++) {
    s.put(0x4caf50, 7 + k, 17 - k);
    s.put(0x2e7d32, 8 + k, 17 - k);
    s.put(0x2e7d32, 20 - k, 17 - k);
    s.put(0x1b5e20, 19 - k, 17 - k);
  }
  stem(s, 20, 23, m, 5);
  // socle de velours bordé d'or
  s.plinth(26, 9, VELVET);
  for (let x = Math.round(CX - 9); x <= Math.round(CX + 9); x++) s.put(m[1], x, 26);
  return s;
}

export function generateTrophies(scene: Phaser.Scene): void {
  [glace, foudre, feu, psy, maitre].forEach((make, i) => make().render(scene, `trophy_${i + 1}`));
}
