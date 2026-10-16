import Phaser from 'phaser';
import type { BadgeShape } from '../config/adventure.config';
import { ALL_WORLDS } from '../config/adventure.config';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Badges des mondes des 5 régions, en pixel art 16×16, générés au démarrage : `badge_<forme>`. Volume automatique : reflet en haut à gauche, ombre en bas à droite.
 */
const N = 16;

type Mask = (x: number, y: number) => boolean;

const SHAPES: Record<BadgeShape, Mask> = {
  // Badge Prisme (Céladopole) : fleur à huit pétales aux couleurs de l'arc-en-ciel
  prisme: (x, y) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    const a = Math.atan2(dy, dx);
    return Math.hypot(dx, dy) <= 4.4 + 3.2 * Math.abs(Math.cos(a * 4)) ** 0.7;
  },
  // goutte d'eau
  goutte: (x, y) => {
    const cy = 9.5;
    if (y >= cy - 1) return (x - 7.5) ** 2 + (y - cy) ** 2 <= 30;
    return Math.abs(x - 7.5) <= ((y - 1) / (cy - 2)) * 5.4 && y >= 1;
  },
  // Badge Âme (Parmanie, le Parc Safari) : cœur
  ame: (x, y) => {
    const X = (x - 7.5) / 7.2;
    const Y = -(y - 7.6) / 6.6;
    return (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3 <= 0;
  },
  // éclair
  eclair: (x, y) => inside([[9, 0], [3, 9], [7, 9], [5, 15], [13, 5], [9, 5], [12, 0]], x + 0.5, y + 0.5),
  // octogone (roc)
  roc: (x, y) => {
    const dx = Math.abs(x - 7.5);
    const dy = Math.abs(y - 7.5);
    return dx <= 7 && dy <= 7 && dx + dy <= 10.5;
  },
  // flamme
  flamme: (x, y) => {
    const dy = y - 10;
    if (y >= 10) return (x - 7.5) ** 2 + dy * dy * 1.6 <= 30;
    const half = 5.5 * ((y - 0.5) / 9.5) ** 0.8;
    const sway = Math.sin(y * 0.6) * 1.2;
    return Math.abs(x - 7.5 - sway) <= half && y >= 1;
  },
  // Badge Marais (Safrania, gagné après la Tour Pokémon) : disque doré, anneau gravé, cœur rond
  marais: (x, y) => {
    const d = Math.hypot(x - 7.5, y - 7.5);
    return d <= 7.4 && !(d > 3.9 && d < 5.1);
  },
  // Badge Terre (Jadielle, le dernier avant la Route Victoire) : feuille stylisée, tige en bas
  terre: (x, y) => {
    if (y >= 13) return Math.abs(x - 7.5) <= 0.6 && y <= 15;
    const u = (y - 6.5) / 6.6;
    return Math.abs(x - 7.5) <= 6.6 * (1 - u * u) ** 0.9 * (u < 0 ? 1 - u * 0.15 : 1);
  },

  // ------------------------------------------------------------------ Johto
  // coccinelle : corps rond et petite tête
  essaim: (x, y) => (x - 7.5) ** 2 + (y - 9) ** 2 <= 38 || (x - 7.5) ** 2 + ((y - 2.6) * 1.3) ** 2 <= 9,
  // vague qui s'enroule vers la droite
  maree: rows([
    '................',
    '........#####...',
    '......########..',
    '.....####...###.',
    '....####.....##.',
    '....###.......#.',
    '...####.........',
    '..#####.........',
    '..######........',
    '.#######........',
    '.#########......',
    '############....',
    '################',
    '################',
    '.##############.',
    '................',
  ]),
  // tablette en losange
  runes: (x, y) => Math.abs(x - 7.5) + Math.abs(y - 7.5) * 0.92 <= 7.6,
  // fer à cheval, ouvert vers le bas
  plaine: (x, y) => {
    const d = Math.hypot(x - 7.5, (y - 7) * 1.05);
    if (y > 7) return Math.abs(Math.abs(x - 7.5) - 5.1) <= 1.9 && y <= 15;
    return d >= 3.2 && d <= 7;
  },
  // brasier : trois langues de feu sur une base ronde
  brasier: (x, y) => {
    if ((x - 7.5) ** 2 + ((y - 11) * 1.25) ** 2 <= 22) return true;
    for (const [cx, top, w] of [[3.6, 4.5, 2.4], [7.5, 0.5, 3.2], [11.6, 3, 2.4]]) {
      if (y < top || y > 11.5) continue;
      const t = (y - top) / (11.5 - top);
      if (Math.abs(x - cx - Math.sin(y * 0.8) * 0.6 * (1 - t)) <= w * Math.sqrt(t) + 0.2) return true;
    }
    return false;
  },
  // pierre taillée : couronne plate, pointe en bas
  mineral: (x, y) => {
    if (y < 2 || y > 15) return false;
    if (y <= 5) return Math.abs(x - 7.5) <= 4.5 + (y - 2) * 0.95;
    return Math.abs(x - 7.5) <= 7.4 * (1 - (y - 5) / 10.5);
  },
  // fantôme : tête ronde, bas ondulé
  brume: (x, y) => {
    if (y <= 7.5) return (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 42;
    if (Math.abs(x - 7.5) > 6.5) return false;
    return y <= 13 + Math.round(Math.cos((x - 1) * 1.6) * 1.2);
  },
  // flocon : six branches et petites ramures
  glacier: (x, y) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    const r = Math.hypot(dx, dy);
    if (r > 7.8) return false;
    if (r < 2.2) return true;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3 + Math.PI / 2;
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const across = -dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(across) <= 0.9) return true;
      // ramures en V vers l'extérieur
      const u = Math.abs(along);
      if (u > 3.2 && u < 6.2 && Math.abs(Math.abs(across) - (u - 3.2) * 0.9) <= 0.7 && Math.abs(across) < 2.6) return true;
    }
    return false;
  },

  // ------------------------------------------------------------------ Hoenn
  // trois feuilles en éventail sur une tige
  feuillage: (x, y) => {
    if (Math.abs(x - 7.5) <= 0.6 && y >= 11 && y <= 15) return true;
    for (const a of [-0.95, 0, 0.95]) {
      const ox = 7.5 + Math.sin(a) * 4.2;
      const oy = 11.5 - Math.cos(a) * 4.2 - (a === 0 ? 1.2 : 0);
      const u = (x - ox) * Math.sin(a) - (y - oy) * Math.cos(a);
      const v = (x - ox) * Math.cos(a) + (y - oy) * Math.sin(a);
      if ((u * u) / (a === 0 ? 30 : 20) + (v * v) / 6 <= 1) return true;
    }
    return false;
  },
  // nuage et gouttes de pluie
  pluie: rows([
    '................',
    '......####......',
    '....########....',
    '...##########...',
    '.##############.',
    '################',
    '################',
    '.##############.',
    '..############..',
    '................',
    '...#....#....#..',
    '..###..###..###.',
    '..###..###..###.',
    '...#....#....#..',
    '................',
    '................',
  ]),
  // croissant de dune (barkhane vue de haut)
  dune: (x, y) => (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 52 && (x - 10.6) ** 2 + (y - 5) ** 2 > 30,
  // engrenage
  dynamo: (x, y) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    const d = Math.hypot(dx, dy);
    if (d <= 5.4) return true;
    // dents carrées
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + Math.PI / 8;
      const along = dx * Math.cos(a) + dy * Math.sin(a);
      const across = -dx * Math.sin(a) + dy * Math.cos(a);
      if (along > 0 && along <= 7.6 && Math.abs(across) <= 1.3) return true;
    }
    return false;
  },
  // soleil brûlant au-dessus d'une onde de chaleur
  chaleur: (x, y) => {
    if ((x - 7.5) ** 2 + (y - 6) ** 2 <= 30) return true;
    return x >= 1 && x <= 14 && Math.abs(y - 13.2 - Math.sin(x * 1.1) * 0.9) <= 0.75;
  },
  // étoile filante : étoile en haut à droite, traînée vers le bas à gauche
  meteore: (x, y) => {
    const sx = 10.4;
    const sy = 5.2;
    const a = Math.atan2(y - sy, x - sx);
    const d = Math.hypot(x - sx, y - sy);
    const rr = 2.2 + 2.9 * Math.max(0, Math.cos((a + Math.PI / 2) * 5)) ** 1.6;
    if (d <= rr) return true;
    // traînée : bande qui s'affine
    const u = ((sx - x) + (y - sy)) / Math.SQRT2;
    const v = ((x - sx) + (y - sy)) / Math.SQRT2;
    return u > 0 && u < 12 && Math.abs(v) <= 2.6 * (1 - u / 13);
  },
  // esprit : flamme ronde à la queue recourbée
  esprit: (x, y) => {
    if ((x - 8.5) ** 2 + (y - 6) ** 2 <= 25) return true;
    for (let t = 0; t <= 1; t += 0.02) {
      const cx = 8.5 - 4.5 * t + Math.sin(t * Math.PI) * -1.5;
      const cy = 9 + 5.5 * t;
      const r = 3.6 * (1 - t) + 0.6;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) return true;
    }
    return false;
  },
  // plume en diagonale et son tuyau
  plume: (x, y) => {
    const u = (x - 7.5 - (y - 7.5)) / Math.SQRT2;
    const v = (x - 7.5 + (y - 7.5)) / Math.SQRT2;
    if (u > -9 && u < -5 && Math.abs(v) <= 0.6) return true;
    const w = 3.3 * Math.sqrt(Math.max(0, 1 - ((u - 1.5) / 7.4) ** 2));
    return u > -5.6 && Math.abs(v - Math.sin(u * 0.3) * 0.5) <= w;
  },

  // ------------------------------------------------------------------ Sinnoh
  // arbre : feuillage rond et tronc évasé
  foret: (x, y) => (x - 7.5) ** 2 + ((y - 6) * 1.1) ** 2 <= 40 || (y >= 10 && y <= 15 && Math.abs(x - 7.5) <= 1.4 + Math.max(0, y - 13) * 1.2),
  // goutte au-dessus d'un rond dans l'eau
  palustre: (x, y) => {
    const ring = ((x - 7.5) / 7.4) ** 2 + ((y - 12.4) / 2.9) ** 2;
    if (ring <= 1 && ring >= 0.42) return true;
    if (y >= 5.5 && y <= 10.5) return (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 10;
    return y >= 0.5 && y < 5.5 && Math.abs(x - 7.5) <= ((y - 0.5) / 5) * 3.1;
  },
  // bloc de charbon taillé
  charbon: (x, y) => inside([[3, 4], [7.5, 1], [12.5, 2.5], [15.5, 8], [12.5, 14.5], [5, 15.5], [0.5, 10]], x + 0.5, y + 0.5),
  // phare : lanterne, tour et deux faisceaux
  phare: (x, y) => {
    const ax = Math.abs(x - 7.5);
    if ((x - 7.5) ** 2 + (y - 3.6) ** 2 <= 6.5) return true;
    if (y >= 5 && y <= 15) return ax <= 2.1 + (y - 5) * 0.28;
    return ax >= 2 && ax <= 7.6 && Math.abs(y - 3.6) <= 0.6 + (ax - 2) * 0.32;
  },
  // vieille clé ouvragée
  relique: (x, y) => {
    const d = Math.hypot(x - 7.5, y - 4.2);
    if (d <= 4.2 && d >= 1.7) return true;
    if (y >= 7 && y <= 15 && Math.abs(x - 7.5) <= 1.1) return true;
    return x >= 8 && x <= 11 && (y === 11 || y === 13 || y === 14);
  },
  // feuille de nénuphar encochée (marais)
  fange: (x, y) => {
    const dx = x - 7.5;
    const dy = y - 8;
    if (dx * dx + dy * dy * 1.15 > 52) return false;
    return !(dx > 0 && dy < 0 && Math.abs(dy) > dx * 0.25 && Math.abs(dy) < dx * 1.6);
  },
  // glaçon : cube vu en perspective
  glacon: (x, y) => inside([[8, 0.5], [15.5, 4.2], [15.5, 11.8], [8, 15.5], [0.5, 11.8], [0.5, 4.2]], x + 0.5, y + 0.5),
  // pavé : pierre carrée aux coins arrondis
  pave: (x, y) => {
    const dx = Math.abs(x - 7.5);
    const dy = Math.abs(y - 7.5);
    return dx <= 7 && dy <= 6.6 && dx + dy <= 11.6;
  },

  // ------------------------------------------------------------------ Unys
  // trio : trois disques en triangle (les trois singes)
  trio: (x, y) => (x - 7.5) ** 2 + (y - 4.4) ** 2 <= 13 || (x - 3.9) ** 2 + (y - 10.6) ** 2 <= 13 || (x - 11.1) ** 2 + (y - 10.6) ** 2 <= 13,
  // jet : aile en flèche
  jet: (x, y) => inside([[8, 0.5], [15.5, 13], [10, 10.5], [8, 15.5], [6, 10.5], [0.5, 13]], x + 0.5, y + 0.5),
  // sismique : bloc de terre fendu en deux
  sismique: (x, y) => {
    if (!inside([[2, 2], [14, 2], [15.5, 9], [12, 15], [4, 15], [0.5, 9]], x + 0.5, y + 0.5)) return false;
    const crackX = 7.5 + Math.round(Math.sin(y * 1.3) * 1.2);
    return x !== crackX;
  },
  // volt : éclair dans un losange
  volt: (x, y) => {
    const d = Math.abs(x - 7.5) + Math.abs(y - 7.5);
    if (d > 8.2) return false;
    if (d < 6.3) return !inside([[9, 2], [5, 8.5], [7.5, 8.5], [6, 14], [11, 7], [8.5, 7], [10.5, 2]], x + 0.5, y + 0.5);
    return true;
  },
  // cloche de la Tour Céleste
  cloche: (x, y) => {
    if (y <= 1) return Math.abs(x - 7.5) <= 1.1;
    if (y >= 13) return Math.abs(x - 7.5) <= 1.6 && y <= 15;
    return y >= 2 && y <= 12 && Math.abs(x - 7.5) <= 2.2 + ((y - 2) / 10) ** 1.6 * 5.4;
  },
  // basique : pavé carré à coins coupés, encoche au centre
  basique: (x, y) => {
    const dx = Math.abs(x - 7.5);
    const dy = Math.abs(y - 7.5);
    if (dx > 7.2 || dy > 7.2 || dx + dy > 11.8) return false;
    return !(dx <= 1.6 && dy <= 1.6);
  },
  // stalactite : trois pics de glace tournés vers le bas
  stalactite: (x, y) => {
    if (y <= 3) return x >= 0 && x <= 15;
    for (const [cx, h, w] of [[3.5, 10, 3.2], [8, 15, 3.6], [12.5, 11, 3]] as const) if (y <= h && Math.abs(x - cx) <= w * (1 - (y - 3) / (h - 2))) return true;
    return false;
  },
  // légende : écaille de dragon (losange élancé et ailerons)
  legende: (x, y) => {
    const dx = Math.abs(x - 7.5);
    if (dx / 4.6 + Math.abs(y - 7.5) / 7.6 <= 1) return true;
    return y >= 4 && y <= 10 && dx <= 7.6 && dx >= 3 && y - 4 <= (dx - 3) * 1.4;
  },
};

/** Masque dessiné à la main : 16 lignes de 16 caractères (`#` = plein). */
function rows(lines: string[]): Mask {
  return (x, y) => lines[y]?.[x] === '#';
}

function inside(pts: number[][], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function shade(c: number, f: number): number {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  const b = Math.min(255, Math.round((c & 255) * f));
  return (r << 16) | (g << 8) | b;
}

function draw(scene: Phaser.Scene, key: string, mask: Mask, color: number, detail?: (put: (c: number, x: number, y: number) => void) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, (N + 2) * P, (N + 2) * P);
  if (!tex) return;
  const ctx = tex.getContext();
  const put = (c: number, x: number, y: number) => {
    ctx.fillStyle = toCss(c);
    ctx.fillRect((x + 1) * P, (y + 1) * P, P, P);
  };
  const m = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && mask(x, y);
  const light = shade(color, 1.45);
  const dark = shade(color, 0.6);
  for (let y = -1; y <= N; y++) {
    for (let x = -1; x <= N; x++) {
      if (m(x, y)) {
        // dégradé + volume
        let c = y < N / 2 ? color : shade(color, 0.85);
        if (!m(x - 1, y) || !m(x, y - 1)) c = light;
        if (!m(x + 1, y) || !m(x, y + 1)) c = dark;
        put(c, x, y);
      } else if (m(x - 1, y) || m(x + 1, y) || m(x, y - 1) || m(x, y + 1)) {
        put(0x1a1420, x, y); // contour
      }
    }
  }
  detail?.(put);
  tex.refresh();
}

const KANTO_SHAPES: BadgeShape[] = ['goutte', 'eclair', 'roc', 'flamme'];

export function generateBadges(scene: Phaser.Scene): void {
  for (const w of ALL_WORLDS) {
    const b = w.badge;
    draw(scene, `badge_${b.shape}`, SHAPES[b.shape], b.color, (put) => {
      // petits détails et éclat
      // Prisme : pétales arc-en-ciel autour d'un cœur doré
      if (b.shape === 'prisme') {
        const rainbow = [0xf05a5a, 0xf8a040, 0xf8e050, 0x6ad06a, 0x5ab0f0, 0xb07ae8];
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) {
            const dx = x - 7.5;
            const dy = y - 7.5;
            const d = Math.hypot(dx, dy);
            if (!SHAPES.prisme(x, y) || d < 2.6) continue;
            const ins = SHAPES.prisme(x - 1, y) && SHAPES.prisme(x + 1, y) && SHAPES.prisme(x, y - 1) && SHAPES.prisme(x, y + 1);
            if (!ins) continue;
            const k = Math.floor((((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 8);
            put(rainbow[k % 6], x, y);
          }
        for (let y = 6; y <= 9; y++) for (let x = 6; x <= 9; x++) if ((x - 7.5) ** 2 + (y - 7.5) ** 2 <= 3) put(0xffe066, x, y);
      }
      // Âme : reflet au creux du cœur
      if (b.shape === 'ame') put(shade(b.color, 1.35), 10, 5);
      // Marais : cœur rond plus clair
      if (b.shape === 'marais') for (let y = 6; y <= 9; y++) for (let x = 6; x <= 9; x++) if ((x - 7.5) ** 2 + (y - 7.5) ** 2 <= 3) put(0xfff3b0, x, y);
      // Terre : nervures de la feuille
      if (b.shape === 'terre') {
        for (let y = 2; y <= 12; y++) put(shade(b.color, 0.5), 7, y);
        for (let k = 0; k < 4; k++) {
          put(shade(b.color, 0.5), 6 - k, 9 - k);
          put(shade(b.color, 0.5), 8 + k, 9 - k);
        }
      }
      const dark = shade(b.color, 0.45);
      // coccinelle : tête sombre, ligne des élytres et points
      if (b.shape === 'essaim') {
        for (let y = 1; y <= 4; y++) for (let x = 5; x <= 10; x++) if ((x - 7.5) ** 2 + ((y - 2.6) * 1.3) ** 2 <= 7) put(0x2a2a1a, x, y);
        for (let y = 5; y <= 14; y++) {
          put(dark, 7, y);
          put(dark, 8, y);
        }
        for (const [x, y] of [[4, 8], [11, 8], [5, 12], [10, 12]]) put(0x2a2a1a, x, y);
      }
      // tablette : glyphe et son œil
      if (b.shape === 'runes') {
        for (const [x, y] of [[7, 4], [8, 4], [6, 5], [9, 5], [5, 6], [10, 6], [5, 7], [10, 7], [5, 8], [10, 8], [6, 9], [9, 9], [7, 10], [8, 10], [7, 11], [8, 11]]) put(dark, x, y);
        put(0x2a1a10, 7, 7);
        put(0x2a1a10, 8, 7);
        put(0xffffff, 7, 7);
      }
      // fer à cheval : trous des clous
      if (b.shape === 'plaine') for (const [x, y] of [[3, 9], [12, 9], [3, 12], [12, 12], [4, 4], [11, 4]]) put(dark, x, y);
      // flammes : cœur clair
      if (b.shape === 'brasier') for (let y = 9; y <= 12; y++) for (let x = 6; x <= 9; x++) if ((x - 7.5) ** 2 + (y - 11) ** 2 <= 4) put(0xffe9a0, x, y);
      // pierre taillée : arêtes des facettes
      if (b.shape === 'mineral') {
        for (let x = 4; x <= 11; x++) put(shade(b.color, 1.25), x, 5);
        for (let k = 0; k < 8; k++) {
          put(dark, Math.round(5 + k * 0.35), 6 + k);
          put(dark, Math.round(10 - k * 0.35), 6 + k);
        }
      }
      // fantôme : yeux et bouche
      if (b.shape === 'brume') {
        for (const x of [5, 6, 9, 10]) {
          put(0x2a1a40, x, 6);
          put(0x2a1a40, x, 7);
        }
        put(0xffffff, 5, 6);
        put(0xffffff, 9, 6);
        put(0x2a1a40, 7, 10);
        put(0x2a1a40, 8, 10);
      }
      if (b.shape === 'glacier') {
        put(0xffffff, 7, 7);
        put(0xffffff, 8, 8);
      }
      // feuillage : nervures
      if (b.shape === 'feuillage') for (let i = 0; i < 6; i++) {
        put(dark, 7, 5 + i);
        put(dark, 4 + Math.round(i * 0.5), 6 + Math.round(i * 0.6));
        put(dark, 11 - Math.round(i * 0.5), 6 + Math.round(i * 0.6));
      }
      // engrenage : moyeu et éclair
      if (b.shape === 'dynamo') {
        for (let y = 4; y <= 11; y++) for (let x = 4; x <= 11; x++) if ((x - 7.5) ** 2 + (y - 7.5) ** 2 <= 12) put(dark, x, y);
        for (const [x, y] of [[9, 4], [8, 5], [7, 6], [6, 7], [7, 7], [8, 7], [9, 7], [8, 8], [7, 9], [6, 10], [7, 8]]) put(0xffffff, x, y);
      }
      // soleil brûlant : cœur blanc-jaune
      if (b.shape === 'chaleur') {
        for (let y = 3; y <= 9; y++) for (let x = 4; x <= 11; x++) if ((x - 7.5) ** 2 + (y - 6) ** 2 <= 8) put(0xffe9a0, x, y);
        put(0xffffff, 6, 5);
      }
      // étoile filante : cœur clair
      if (b.shape === 'meteore') for (const [x, y] of [[10, 5], [11, 5], [10, 6], [11, 4]]) put(0xfff3ff, x, y);
      // esprit : un seul grand œil rouge
      if (b.shape === 'esprit') {
        for (let y = 4; y <= 7; y++) for (let x = 6; x <= 11; x++) if (((x - 8.5) / 2.6) ** 2 + ((y - 5.6) / 1.6) ** 2 <= 1) put(0x2a1a40, x, y);
        put(0xff4a4a, 8, 5);
        put(0xff4a4a, 9, 5);
        put(0xffb0b0, 8, 6);
      }
      // plume : tuyau
      if (b.shape === 'plume') for (let i = 2; i <= 12; i++) put(i < 5 ? shade(b.color, 0.5) : 0xffffff, i, 15 - i);
      // vague : écume sur la crête et creux de la vague
      if (b.shape === 'maree') {
        for (const [x, y] of [[9, 1], [10, 1], [11, 1], [13, 2], [14, 3], [14, 4]]) put(0xffffff, x, y);
        for (const [x, y] of [[6, 4], [5, 6], [4, 8], [4, 10], [6, 11], [8, 11]]) put(dark, x, y);
      }
      // nuage : gouttes plus claires
      if (b.shape === 'pluie') for (const x of [3, 8, 13]) put(0xd8f0ff, x, 11);
      // dune : rides de sable
      if (b.shape === 'dune') for (const [x, y] of [[2, 8], [3, 10], [4, 12], [6, 13], [3, 7]]) put(dark, x, y);
      // arbre : tronc brun et reflets du feuillage
      if (b.shape === 'foret') {
        for (let y = 10; y <= 15; y++) for (let x = 5; x <= 10; x++) if (SHAPES.foret(x, y) && y >= 11 && Math.abs(x - 7.5) <= 1.4 + Math.max(0, y - 13) * 1.2) put(y === 15 || x > 8 ? 0x4a2a14 : 0x7a4a2a, x, y);
        for (const [x, y] of [[5, 4], [9, 6], [6, 8], [10, 3]]) put(shade(b.color, 1.3), x, y);
      }
      // goutte : reflet ; rond dans l'eau plus clair au fond
      if (b.shape === 'palustre') {
        put(0xffffff, 6, 6);
        for (const x of [3, 4, 11, 12]) put(shade(b.color, 1.3), x, 14);
      }
      // charbon : arêtes et éclat de braise
      if (b.shape === 'charbon') {
        for (let k = 0; k < 6; k++) {
          put(dark, 4 + k, 5 + Math.round(k * 0.4));
          put(dark, 9 + Math.round(k * 0.3), 7 + k);
        }
        put(0xff8a3a, 6, 11);
        put(0xffd24a, 7, 11);
      }
      // phare : bandes rouges et lanterne allumée
      if (b.shape === 'phare') {
        for (let y = 7; y <= 14; y += 3) for (let x = 5; x <= 10; x++) if (SHAPES.phare(x, y) && Math.abs(x - 7.5) <= 2.1 + (y - 5) * 0.28) put(0xe8402a, x, y);
        for (const [x, y] of [[7, 3], [8, 3], [7, 4], [8, 4]]) put(0xfff8d0, x, y);
      }
      // clé : pierre précieuse au milieu de l'anneau
      if (b.shape === 'relique') {
        put(0x4ad0e8, 7, 4);
        put(0xffffff, 7, 4);
        for (let y = 8; y <= 14; y += 2) put(dark, 8, y);
      }
      // nénuphar : nervures
      if (b.shape === 'fange') for (let k = 1; k <= 5; k++) {
        put(dark, 7 - k, 8 + Math.round(k * 0.3));
        put(dark, 7, 8 + k);
        put(dark, 7 + Math.round(k * 0.7), 8 + Math.round(k * 0.7));
      }
      // glaçon : face du dessus claire, arêtes
      if (b.shape === 'glacon') {
        for (let y = 2; y <= 7; y++) for (let x = 2; x <= 13; x++) if (Math.abs(x - 7.5) / 7 + Math.abs(y - 4.2) / 3.6 <= 1) put(0xe8faff, x, y);
        for (let y = 8; y <= 15; y++) put(dark, 7, y);
      }
      // pavé : joints entre les pierres
      if (b.shape === 'pave') {
        for (let x = 1; x <= 14; x++) put(dark, x, 7);
        for (let y = 2; y <= 6; y++) put(dark, 6, y);
        for (let y = 8; y <= 13; y++) put(dark, 10, y);
        put(shade(b.color, 1.3), 3, 10);
        put(shade(b.color, 1.3), 12, 4);
      }
      // trio : un cœur par singe (feu, eau, plante)
      if (b.shape === 'trio')
        for (const [cx, cy, c] of [[7.5, 4.4, 0xe8503a], [3.9, 10.6, 0x3a8ae8], [11.1, 10.6, 0x3ab84a]] as const)
          for (let y = Math.floor(cy - 1); y <= Math.ceil(cy + 1); y++) for (let x = Math.floor(cx - 1); x <= Math.ceil(cx + 1); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= 1.6) put(c, x, y);
      // jet : nervure centrale claire
      if (b.shape === 'jet') for (let y = 3; y <= 13; y++) put(y < 7 ? 0xffffff : shade(b.color, 1.3), 7, y);
      // volt : éclair blanc au cœur du losange
      if (b.shape === 'volt') for (const [x, y] of [[9, 3], [8, 4], [7, 5], [6, 6], [6, 7], [7, 7], [8, 7], [9, 7], [8, 8], [7, 9], [7, 10], [6, 11]]) put(0xfff8c0, x, y);
      // cloche : battant et anneau
      if (b.shape === 'cloche') {
        for (let x = 3; x <= 12; x++) put(dark, x, 10);
        put(dark, 7, 13);
        put(dark, 8, 13);
      }
      // basique : joints
      if (b.shape === 'basique') {
        for (let x = 1; x <= 14; x++) if (Math.abs(x - 7.5) > 1.6) put(dark, x, 7);
        for (let y = 1; y <= 14; y++) if (Math.abs(y - 7.5) > 1.6) put(dark, 7, y);
      }
      // stalactite : reflets glacés
      if (b.shape === 'stalactite') for (const [x, y] of [[2, 5], [7, 6], [7, 9], [12, 5], [3, 1], [9, 1]]) put(0xffffff, x, y);
      // légende : nervure et œil du dragon
      if (b.shape === 'legende') {
        for (let y = 2; y <= 13; y++) put(dark, 7, y);
        put(0xffe066, 6, 6);
        put(0xffe066, 9, 6);
      }
      // éclat en haut à gauche (pour les nouvelles formes : le premier point bien à l'intérieur)
      const inShape = (x: number, y: number) => SHAPES[b.shape](x, y) && SHAPES[b.shape](x - 1, y) && SHAPES[b.shape](x, y - 1);
      const shine = KANTO_SHAPES.includes(b.shape) ? [4, 3] : [[4, 3], [5, 4], [4, 5], [6, 3], [5, 6], [6, 5], [7, 4], [6, 7], [8, 6]].find(([x, y]) => inShape(x, y));
      if (shine) put(0xffffff, shine[0], shine[1]);
    });
  }
}
