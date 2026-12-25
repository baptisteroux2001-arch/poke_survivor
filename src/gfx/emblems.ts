import Phaser from 'phaser';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Emblèmes des prestiges, en pixel art, générés au démarrage :
 * - `emblem_<p>` (p = 0 à 10) : prestige du niveau de joueur. Écusson qui gagne en métal précieux,
 *   puis des ailes (prestige 4), une étoile (6), une couronne (8), des flammes (9) et un cœur arc-en-ciel (10) ;
 * - `medal_<p>` (p = 0 à 10) : prestige de l'entraînement. Médaille sur son ruban, du même métal que le prestige ;
 * - `pokeprestige_<p>` (p = 1 à 5) : prestige d'un Pokémon. Poké Ball qui change de matière (bronze, argent, obsidienne,
 *   or, prismatique) et gagne des ailerons (2), un éclat violet (3), une couronne (4) et un halo arc-en-ciel (5).
 */
export const EMBLEM_N = 34;
export const MEDAL_W = 26;
export const MEDAL_H = 32;

/** Métal de chaque prestige : nom, couleur, clair, sombre. */
export const PRESTIGE_TIERS: { name: string; color: number; light: number; dark: number }[] = [
  { name: 'Dresseur', color: 0xe53935, light: 0xff8a80, dark: 0x8a1a18 },
  { name: 'Bronze', color: 0xc07838, light: 0xf0b070, dark: 0x6a3a14 },
  { name: 'Argent', color: 0xb8c4d0, light: 0xf4f8fc, dark: 0x5e6a78 },
  { name: 'Or', color: 0xf0c028, light: 0xfff0a0, dark: 0x8a6408 },
  { name: 'Émeraude', color: 0x2ec070, light: 0x9af0c0, dark: 0x0e6a3a },
  { name: 'Saphir', color: 0x3a7ae8, light: 0xa8ccff, dark: 0x163a8a },
  { name: 'Rubis', color: 0xe02a4a, light: 0xff9aaa, dark: 0x7a0a1e },
  { name: 'Améthyste', color: 0x9a4ae0, light: 0xd8b0ff, dark: 0x4a1a7a },
  { name: 'Diamant', color: 0x9ae8f8, light: 0xffffff, dark: 0x3a8aa8 },
  { name: 'Obsidienne', color: 0x3a2a4a, light: 0x8a6aa8, dark: 0x140a1a },
  { name: 'Maître', color: 0xffcb05, light: 0xfff8c0, dark: 0x9a6a00 },
];

const RAINBOW = [0xff4a4a, 0xff9a3a, 0xffe04a, 0x4ad86a, 0x4aa8ff, 0xa86aff];
const INK = 0x14101c;

type Mask = (x: number, y: number) => boolean;
type Put = (c: number, x: number, y: number) => void;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (put: Put) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * P, h * P);
  if (!tex) return;
  const ctx = tex.getContext();
  draw((c, x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    ctx.fillStyle = toCss(c);
    ctx.fillRect(x * P, y * P, P, P);
  });
  tex.refresh();
}

/** Forme pleine avec contour sombre et volume (clair en haut à gauche, sombre en bas à droite). */
function layer(put: Put, w: number, h: number, mask: Mask, color: (x: number, y: number) => number, light: number, dark: number): void {
  const m = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask(x, y);
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      if (m(x, y)) {
        let c = color(x, y);
        if (!m(x - 1, y) || !m(x, y - 1)) c = light;
        if (!m(x + 1, y) || !m(x, y + 1)) c = dark;
        put(c, x, y);
      } else if (m(x - 1, y) || m(x + 1, y) || m(x, y - 1) || m(x, y + 1)) put(INK, x, y);
    }
}

const C = EMBLEM_N / 2 - 0.5;

/** Écusson : haut droit à petites encoches, flancs qui se resserrent jusqu'à la pointe. */
const shield: Mask = (x, y) => {
  if (y < 7 || y > 30) return false;
  const half = y < 19 ? 9.6 : 9.6 * Math.max(0, 1 - ((y - 19) / 11.5) ** 1.5);
  if (y === 7 && Math.abs(x - C) < 2) return false; // encoche du haut
  return Math.abs(x - C) <= half;
};

/** Ailes à trois rangs de plumes, de part et d'autre de l'écusson. */
const wings: Mask = (x, y) => {
  const dx = Math.abs(x - C) - 7;
  if (dx <= 0 || dx > 9.5) return false;
  // l'aile remonte vers l'extérieur
  const top = 11 - dx * 0.75;
  const bottom = 24 - dx * 0.8;
  if (y < top || y > bottom) return false;
  // dents des plumes sur le bord inférieur
  return !(Math.floor(dx) % 3 === 2 && y > bottom - 2.5);
};

/** Couronne à trois pointes au-dessus de l'écusson. */
const crown: Mask = (x, y) => {
  const dx = Math.abs(x - C);
  if (y >= 4 && y <= 6) return dx <= 6;
  if (y >= 1 && y < 4) return dx <= 0.8 || (dx >= 4.2 && dx <= 5.8 && y >= 2);
  return false;
};

/** Flammes qui lèchent l'écusson par-derrière. */
const flames: Mask = (x, y) => {
  const dx = x - C;
  if (Math.abs(dx) > 15.5) return false;
  // langues de feu pointues, plus hautes au centre
  const tw = 1 - Math.abs((((dx + 32) / 3.4) % 2) - 1);
  const h = 5 + 19 * tw * (1 - Math.abs(dx) / 18);
  return y >= 30 - h && y <= 30;
};

const disc = (cx: number, cy: number, r: number): Mask => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

const star = (cx: number, cy: number, r: number): Mask => (x, y) => {
  const dx = x - cx;
  const dy = y - cy;
  const d = Math.hypot(dx, dy);
  const a = Math.atan2(dy, dx) + Math.PI / 2;
  return d <= r * (0.5 + 0.5 * Math.abs(Math.cos(a * 2.5)) ** 2);
};

function drawEmblem(put: Put, p: number): void {
  const T = PRESTIGE_TIERS[p];
  const N = EMBLEM_N;
  const base = (shade: number) => (_x: number, y: number) => (y < 17 ? shade : mixRows(shade, T.dark, (y - 17) / 26));
  if (p === 0) {
    // Dresseur : une Poké Ball
    layer(put, N, N, disc(C, C, 12), (_x, y) => (y < C ? 0xe53935 : 0xf4f4f4), 0xff8a80, 0x9a9aa8);
    for (let x = 0; x < N; x++) for (const y of [16, 17]) if ((x - C) ** 2 + (y - C) ** 2 <= 144) put(INK, x, y);
    layer(put, N, N, disc(C, C, 3.4), () => 0xf4f4f4, 0xffffff, 0x9a9aa8);
    put(0xffffff, 12, 9);
    put(0xffffff, 13, 9);
    return;
  }
  if (p >= 9) layer(put, N, N, flames, (_x, y) => (y < 14 ? 0xffe04a : y < 20 ? 0xff9a3a : 0xe8401a), 0xfff3b0, 0xa82a10);
  if (p >= 4) layer(put, N, N, wings, (x, y) => ((Math.floor(Math.abs(x - C)) + y) % 4 === 0 ? T.dark : p === 10 ? 0xffffff : T.light), 0xffffff, T.dark);
  layer(put, N, N, shield, base(T.color), T.light, T.dark);
  // liseré intérieur
  for (let y = 9; y < 29; y++)
    for (let x = 0; x < N; x++) if (x < C && shield(x, y) && shield(x - 1, y) && !shield(x - 2, y)) put(T.light, x, y);
  // cœur : Poké Ball (1-5), étoile (6-8), cœur arc-en-ciel (10)
  if (p === 10) {
    layer(put, N, N, disc(C, 17, 5), (x, y) => RAINBOW[Math.floor(((Math.atan2(y - 17, x - C) + Math.PI) / (Math.PI * 2)) * 6) % 6], 0xffffff, 0x9a6a00);
    put(0xffffff, 15, 14);
  } else if (p >= 6) {
    layer(put, N, N, star(C, 17, 6), () => (p === 9 ? 0xff9a3a : 0xffffff), 0xffffff, T.dark);
  } else {
    const ball = disc(C, 17, 4.6);
    layer(put, N, N, ball, (_x, y) => (y < 17 ? T.light : 0xf4f4f4), 0xffffff, T.dark);
    for (let x = 12; x <= 22; x++) if (ball(x, 17)) put(INK, x, 17);
    put(INK, 16, 17);
    put(0xffffff, 16, 17);
  }
  if (p >= 8) layer(put, N, N, crown, (_x, y) => (y >= 4 ? 0xf0c028 : 0xffe066), 0xfff3b0, 0x8a6408);
  if (p >= 8) for (const dx of [-4, 0, 4]) put(p === 8 ? 0x9ae8f8 : 0xe02a4a, Math.round(C + dx), 5);
}

function mixRows(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Médaille de l'entraînement : ruban en V, disque de métal, poids gravé, étoiles des prestiges. */
function drawMedal(put: Put, p: number): void {
  const T = PRESTIGE_TIERS[p];
  const W = MEDAL_W;
  const H = MEDAL_H;
  const cx = W / 2 - 0.5;
  const ribbon: Mask = (x, y) => y >= 0 && y <= 13 && (Math.abs(x - (cx - 6 + y * 0.42)) <= 2.2 || Math.abs(x - (cx + 6 - y * 0.42)) <= 2.2);
  layer(put, W, H, ribbon, (x) => (x < cx ? 0xe8402a : 0x2a6ad8), 0xffffff, 0x14204a);
  const medal = disc(cx, 20, 9);
  if (p === 0) {
    layer(put, W, H, medal, () => 0x5a6478, 0x8a94a8, 0x2a3040);
  } else {
    layer(put, W, H, medal, (_x, y) => mixRows(T.color, T.dark, (y - 14) / 16), T.light, T.dark);
    // anneau intérieur
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - cx, y - 20);
        if (d > 6.3 && d < 7.2) put(T.dark, x, y);
      }
  }
  // haltère gravé au centre
  const ink = p === 0 ? 0x2a3040 : T.dark;
  for (let x = Math.round(cx - 3); x <= Math.round(cx + 3); x++) put(ink, x, 20);
  for (const sx of [-4, 4]) for (let y = 18; y <= 22; y++) put(ink, Math.round(cx + sx), y);
  for (const sx of [-3, 3]) for (let y = 19; y <= 21; y++) put(ink, Math.round(cx + sx), y);
  if (p === 10) for (let k = 0; k < 6; k++) put(RAINBOW[k], Math.round(cx - 3 + k), 26);
}

/** Matière de la Poké Ball à chaque prestige d'un Pokémon. */
const BALLS = [
  { color: 0xc07838, light: 0xf0b070, dark: 0x6a3a14 },
  { color: 0xb8c4d0, light: 0xf4f8fc, dark: 0x5e6a78 },
  { color: 0x3a2f58, light: 0x9a86d8, dark: 0x120c22 },
  { color: 0xf0c028, light: 0xfff0a0, dark: 0x8a6408 },
  { color: 0xff6ad0, light: 0xffffff, dark: 0x6a2a9a },
];
export const BALL_W = 26;
export const BALL_H = 24;

/** Texture de l'emblème d'un Pokémon (prestige 1 à 5). */
export const pokePrestigeKey = (p: number): string => `pokeprestige_${p}`;

function drawPrestigeBall(put: Put, p: number): void {
  const T = BALLS[p - 1];
  const W = BALL_W;
  const H = BALL_H;
  const cx = W / 2 - 0.5;
  const cy = 14.5;
  const rainbow = (x: number, y: number) => RAINBOW[Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / (Math.PI * 2)) * 12) % 6];
  // ailerons de chaque côté (deux plumes, trois aux prestiges 4 et 5)
  if (p >= 2) {
    const n = p >= 4 ? 3 : 2;
    const wing: Mask = (x, y) => {
      const dx = Math.abs(x - cx) - 6.5;
      if (dx <= 0 || dx > 5) return false;
      const row = Math.floor((y - (cy - 5 - dx * 0.6)) / 3);
      return row >= 0 && row < n && dx <= 5 - row * 1.3;
    };
    layer(put, W, H, wing, (x, y) => (p === 5 ? rainbow(x, y) : p === 3 ? 0x6a5a9a : T.light), 0xffffff, T.dark);
  }
  const ball = disc(cx, cy, 7.6);
  layer(put, W, H, ball, (x, y) => (y < cy ? (p === 5 ? rainbow(x, y) : T.color) : p === 3 ? 0x8a82a8 : 0xf4f4f4), T.light, T.dark);
  for (let x = 0; x < W; x++) if (ball(x, 14)) for (const y of [14, 15]) put(INK, x, y);
  layer(put, W, H, disc(cx, cy, 2.2), () => 0xffffff, 0xffffff, p === 3 ? 0xb06bff : T.color);
  // reflet
  for (const [x, y] of [[9, 9], [10, 9], [9, 10]]) put(0xffffff, x, y);
  if (p === 3) for (const [x, y] of [[16, 10], [17, 11], [15, 9]]) put(0xb06bff, x, y);
  if (p >= 4) {
    const top: Mask = (x, y) => {
      const dx = Math.abs(x - cx);
      if (y >= 4 && y <= 5) return dx <= 4.6;
      return y >= 1 && y < 4 && (dx <= 0.6 || (dx >= 3.4 && dx <= 4.6 && y >= 2));
    };
    layer(put, W, H, top, () => 0xffd84a, 0xfff3b0, 0x9a6a00);
    put(p === 5 ? 0xff4ad0 : 0xe02a4a, 12, 5);
    put(p === 5 ? 0xff4ad0 : 0xe02a4a, 13, 5);
  }
}

export function generateEmblems(scene: Phaser.Scene): void {
  for (let p = 0; p <= 10; p++) {
    canvas(scene, `emblem_${p}`, EMBLEM_N, EMBLEM_N, (put) => drawEmblem(put, p));
    canvas(scene, `medal_${p}`, MEDAL_W, MEDAL_H, (put) => drawMedal(put, p));
  }
  for (let p = 1; p <= BALLS.length; p++) canvas(scene, pokePrestigeKey(p), BALL_W, BALL_H, (put) => drawPrestigeBall(put, p));
}
