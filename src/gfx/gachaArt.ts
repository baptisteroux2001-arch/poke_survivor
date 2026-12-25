import Phaser from 'phaser';
import { RARITY_ORDER } from '../config/gacha.config';
import type { RarityId } from '../config/rarities.config';
import { seededRng } from '../utils/random';
import { P } from './uiKit';

/**
 * Pixel art du Booster Shop (gros pixels de P×P), dessiné au besoin :
 * - la Poké Ball en relief (`gball_bottom`, `gball_lid`), le cercle magique (`gacha_circle`),
 *   le socle et ses runes (`gacha_pedestal`, `gacha_runes`), la colonne de lumière (`gacha_beam`) ;
 * - les cartes : une face par rareté et par taille (`gcard_<rareté>_<largeur>`), de plus en plus travaillée
 *   (Commune sobre → Légendaire dorée → Secret holographique), le dos (`gcard_back_<largeur>`),
 *   et les calques animés (`gcard_holo`, `gcard_glitter`).
 */

type Put = (c: number, x: number, y: number, a?: number) => void;

const OUT = 0x10121a;
export const BALL_PX = 35; // rayon de la Poké Ball en gros pixels (70 px à l'écran)
const BALL_RIM = 2;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (x: number, y: number) => (BAYER[y & 3][x & 3] + 0.5) / 16;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (put: Put, ctx: CanvasRenderingContext2D) => void): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w * P, h * P)!;
  const ctx = tex.getContext();
  const put: Put = (c, x, y, a = 1) => {
    ctx.fillStyle = a >= 1 ? `#${c.toString(16).padStart(6, '0')}` : `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
    ctx.fillRect(x * P, y * P, P, P);
  };
  draw(put, ctx);
  tex.refresh();
  return key;
}

function mix(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const r = ((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = (a & 255) + (((b & 255) - (a & 255)) * k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

/** Couleur d'une rampe (du sombre au clair) à la position t, tramée. */
function ramp(colors: number[], t: number, x: number, y: number): number {
  const v = Math.max(0, Math.min(0.999, t)) * (colors.length - 1);
  const i = Math.floor(v);
  return v - i > dither(x, y) ? colors[Math.min(i + 1, colors.length - 1)] : colors[i];
}

/** Comme `ramp`, mais tramé seulement près des transitions : dégradé plus lisse (Poké Ball). */
function smoothRamp(colors: number[], t: number, x: number, y: number): number {
  const v = Math.max(0, Math.min(0.999, t)) * (colors.length - 1);
  const i = Math.floor(v);
  const f = v - i;
  const next = colors[Math.min(i + 1, colors.length - 1)];
  if (f < 0.35) return colors[i];
  if (f > 0.65) return next;
  return (f - 0.35) / 0.3 > dither(x, y) ? next : colors[i];
}

function hsv(h: number, s: number, v: number): number {
  const c = Phaser.Display.Color.HSVToRGB(((h % 1) + 1) % 1, s, v) as Phaser.Types.Display.ColorObject;
  return (c.r << 16) | (c.g << 8) | c.b;
}

/** Trait d'un pixel (Bresenham). */
function line(put: Put, c: number, x0: number, y0: number, x1: number, y1: number, a = 1): void {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    put(c, x0, y0, a);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

// ================================================================ Poké Ball

const WHITE = [0x5e5e78, 0x8e8eaa, 0xbfc0d4, 0xe2e4ef, 0xf7f8fc, 0xffffff];
const RED = [0x4a0610, 0x86101c, 0xc0202a, 0xe53935, 0xf65a50, 0xff8f80];

/** Éclairage d'une sphère (lumière en haut à gauche), 0 → 1. */
function sphereLight(dx: number, dy: number): number {
  const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
  const lx = -0.48;
  const ly = -0.62;
  const lz = 0.62;
  return Math.max(0, (dx * lx + dy * ly + nz * lz) / Math.hypot(lx, ly, lz));
}

function drawBallHalf(put: Put, top: boolean): void {
  const R = BALL_PX;
  const S = R + BALL_RIM;
  const c = S; // centre (en gros pixels)
  for (let y = top ? 0 : c; y < (top ? c : 2 * S); y++) {
    for (let x = 0; x < 2 * S; x++) {
      const fx = x + 0.5 - c;
      const fy = y + 0.5 - c;
      const d = Math.hypot(fx, fy);
      if (d > S) continue;
      if (d > R) {
        put(OUT, x, y);
        continue;
      }
      // bande noire au milieu (3 gros pixels de chaque côté)
      const band = top ? y >= c - 3 : y < c + 3;
      if (band) {
        const hi = (top && y === c - 3) || (!top && y === c + 2);
        put(hi ? 0x3a3448 : 0x1a1420, x, y);
        continue;
      }
      const dx = fx / R;
      const dy = fy / R;
      let l = sphereLight(dx, dy);
      // reflet du socle violet en bas à droite
      const rim = d > R - 3 && dx + dy > 0.55;
      if (top) {
        let col = smoothRamp(RED, 0.12 + l * 0.95, x, y);
        // grand reflet spéculaire
        const hx = (fx + R * 0.42) / (R * 0.3);
        const hy = (fy + R * 0.52) / (R * 0.16);
        const h = hx * hx + hy * hy;
        if (h < 1) col = h < 0.3 ? 0xffffff : 0xffc4b8;
        // petit reflet secondaire
        const s2 = ((fx - R * 0.1) / (R * 0.07)) ** 2 + ((fy + R * 0.7) / (R * 0.05)) ** 2;
        if (s2 < 1) col = 0xffe6e0;
        if (rim) col = mix(col, 0xff9ad0, 0.35);
        put(col, x, y);
      } else {
        l = Math.min(1, l * 1.05 + 0.08);
        let col = smoothRamp(WHITE, 0.1 + l * 0.92, x, y);
        if (rim) col = mix(col, 0xc4b0ff, 0.55);
        put(col, x, y);
      }
    }
  }
}

// ================================================================ cercle magique, socle, lumière

function drawCircle(put: Put, N: number): void {
  const c = N / 2;
  const ring = (r: number, w = 1, a = 1) => {
    for (let k = 0; k < 720; k++) {
      const t = (k / 720) * Math.PI * 2;
      for (let j = 0; j < w; j++) put(0xffffff, Math.floor(c + Math.cos(t) * (r - j)), Math.floor(c + Math.sin(t) * (r - j)), a);
    }
  };
  ring(c - 1, 2);
  ring(c - 7, 1, 0.8);
  // graduations entre les deux anneaux
  for (let k = 0; k < 72; k++) {
    const t = (k / 72) * Math.PI * 2;
    const long = k % 6 === 0;
    line(put, 0xffffff, c + Math.cos(t) * (c - 7), c + Math.sin(t) * (c - 7), c + Math.cos(t) * (c - (long ? 3 : 5)), c + Math.sin(t) * (c - (long ? 3 : 5)), long ? 1 : 0.6);
  }
  // losanges sur l'anneau
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.round(c + Math.cos(t) * (c - 4));
    const y = Math.round(c + Math.sin(t) * (c - 4));
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 2) put(0xffffff, x + dx, y + dy);
  }
  // étoile à six branches dans un anneau intérieur
  const r2 = c * 0.66;
  ring(r2, 1, 0.9);
  ring(r2 - 4, 1, 0.5);
  for (let tri = 0; tri < 2; tri++) {
    const pts = [0, 1, 2].map((k) => {
      const t = -Math.PI / 2 + tri * Math.PI + (k / 3) * Math.PI * 2;
      return [c + Math.cos(t) * r2, c + Math.sin(t) * r2];
    });
    for (let k = 0; k < 3; k++) line(put, 0xffffff, pts[k][0], pts[k][1], pts[(k + 1) % 3][0], pts[(k + 1) % 3][1], 0.85);
  }
  // petites runes (points) entre les deux anneaux intérieurs
  for (let k = 0; k < 24; k++) {
    const t = (k / 24) * Math.PI * 2;
    const x = Math.round(c + Math.cos(t) * (r2 - 2));
    const y = Math.round(c + Math.sin(t) * (r2 - 2));
    put(0xffffff, x, y, k % 2 ? 0.6 : 1);
  }
}

const PED_W = 132;
const PED_H = 31;

/** Socle de pierre à deux étages, vu de trois quarts. */
function drawPedestal(put: Put, runesOnly: boolean): void {
  const tiers = [
    { cy: 19, rx: 64, ry: 7, side: 4, top: [0x3b2f72, 0x56479f, 0x6c5cbc], wall: [0x1c1638, 0x2c2258, 0x3e3178] },
    { cy: 10, rx: 50, ry: 5, side: 4, top: [0x56479f, 0x7464c4, 0x9a8ae0], wall: [0x2a2152, 0x3b2f72, 0x56479f] },
  ];
  for (const T of tiers) {
    for (let y = 0; y < PED_H; y++) {
      for (let x = 0; x < PED_W; x++) {
        const fx = (x + 0.5 - PED_W / 2) / T.rx;
        const onTop = fx * fx + ((y + 0.5 - T.cy) / T.ry) ** 2 <= 1;
        const inWall = Math.abs(fx) <= 1 && y >= T.cy && y < T.cy + T.side + Math.sqrt(Math.max(0, 1 - fx * fx)) * T.ry;
        if (!onTop && !inWall) continue;
        if (onTop) {
          const edge = fx * fx + ((y + 0.5 - T.cy) / T.ry) ** 2 > 0.82;
          if (runesOnly) {
            // liseré lumineux sur le bord avant du plateau
            if (edge && y >= T.cy) put(0xffffff, x, y, 0.9);
            continue;
          }
          const t = 1 - Math.hypot(fx, (y + 0.5 - T.cy) / T.ry);
          put(edge && y < T.cy ? T.top[2] : ramp(T.top, 0.25 + t * 0.9, x, y), x, y);
        } else {
          // flanc : hauteur sous le bord avant du plateau
          const wy = Math.floor(y - (T.cy + Math.sqrt(Math.max(0, 1 - fx * fx)) * T.ry));
          if (runesOnly) {
            // runes : petits signes réguliers au milieu du flanc
            const mid = Math.floor(T.side / 2);
            const local = (x + 3) % 7;
            const k = Math.floor((x + 3) / 7);
            const rune = Math.abs(fx) < 0.88 && ((wy === mid && local >= 2 && local <= 4) || (local === 3 && k % 2 === 0 && Math.abs(wy - mid) === 1));
            if (rune) put(0xffffff, x, y, 0.95);
            continue;
          }
          let col = ramp(T.wall, 1 - Math.abs(fx) * 0.8, x, y);
          if ((x + Math.floor((wy + 9) / 3) * 4) % 10 === 0) col = T.wall[0]; // joints des pierres
          put(col, x, y);
        }
      }
    }
  }
}

function drawBeam(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const W = w * P;
  const H = h * P;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0.9)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // bords doux
  ctx.globalCompositeOperation = 'destination-in';
  const e = ctx.createLinearGradient(0, 0, W, 0);
  e.addColorStop(0, 'rgba(0,0,0,0)');
  e.addColorStop(0.5, 'rgba(0,0,0,1)');
  e.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = e;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
}

export function generateGachaArt(scene: Phaser.Scene): void {
  const S = BALL_PX + BALL_RIM;
  canvas(scene, 'gball_bottom', 2 * S, 2 * S, (put) => drawBallHalf(put, false));
  canvas(scene, 'gball_lid', 2 * S, S, (put) => drawBallHalf(put, true));
  canvas(scene, 'gacha_circle', 150, 150, (put) => drawCircle(put, 150));
  canvas(scene, 'gacha_pedestal', PED_W, PED_H, (put) => drawPedestal(put, false));
  canvas(scene, 'gacha_runes', PED_W, PED_H, (put) => drawPedestal(put, true));
  canvas(scene, 'gacha_beam', 40, 120, (_put, ctx) => drawBeam(ctx, 40, 120));
  canvas(scene, 'gacha_mote', 2, 2, (put) => {
    put(0xffffff, 0, 0);
    put(0xffffff, 1, 0);
    put(0xffffff, 0, 1);
    put(0xffffff, 1, 1);
  });
  // calque holographique (Secret) : bandes arc-en-ciel en diagonale, raccordables
  canvas(scene, 'gcard_holo', 48, 48, (put) => {
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) put(hsv((x + y) / 48, 0.75, 1), x, y, 0.55 + 0.45 * Math.sin(((x - y) / 48) * Math.PI * 4) ** 2);
  });
  // paillettes (Légendaire) : points clairs épars, raccordables
  canvas(scene, 'gcard_glitter', 40, 40, (put) => {
    const rng = seededRng(77);
    for (let k = 0; k < 26; k++) {
      const x = Math.floor(rng() * 40);
      const y = Math.floor(rng() * 40);
      put(0xffffff, x, y, 0.5 + rng() * 0.5);
      if (rng() < 0.3) {
        put(0xffffff, (x + 1) % 40, y, 0.4);
        put(0xffffff, x, (y + 1) % 40, 0.4);
      }
    }
  });
}

// ================================================================ cartes

interface CardStyle {
  /** Cadre, du clair au sombre. */
  frame: [number, number, number, number];
  /** Fond de l'image : centre, bord. */
  bg: [number, number];
  plate: number;
  border: number;
}

const STYLES: Record<RarityId, CardStyle> = {
  commune: { frame: [0xf2f2f2, 0xbdbdc4, 0x8a8a94, 0x55555e], bg: [0x50505a, 0x26262c], plate: 0x23232a, border: 3 },
  peu_commune: { frame: [0xd2f7c8, 0x5cd65c, 0x2f9a3a, 0x1a5c22], bg: [0x3a6e40, 0x15281a], plate: 0x132418, border: 3 },
  rare: { frame: [0xd6eaff, 0x3d9bff, 0x2464c8, 0x143a80], bg: [0x3460a8, 0x0f1a3c], plate: 0x0d1734, border: 4 },
  epique: { frame: [0xf2dcff, 0xb44dff, 0x7a28c0, 0x44147a], bg: [0x6a34a6, 0x1a0a32], plate: 0x16082a, border: 4 },
  legendaire: { frame: [0xfff8d0, 0xffd84a, 0xd9a000, 0x7a4e00], bg: [0xa86c14, 0x2a1606], plate: 0x221004, border: 5 },
  secret: { frame: [0xffffff, 0xd8d8f0, 0x9a9ac0, 0x50507a], bg: [0x48204a, 0x0e0614], plate: 0x100818, border: 5 },
};

/** Coin arrondi « en escalier ». */
const insideCard = (x: number, y: number, W: number, H: number, cut = 3) => {
  const dx = Math.min(x, W - 1 - x);
  const dy = Math.min(y, H - 1 - y);
  return dx >= 0 && dy >= 0 && dx + dy >= cut;
};
const edgeDist = (x: number, y: number, W: number, H: number) => Math.min(x, y, W - 1 - x, H - 1 - y, x + y - 3, W - 1 - x + y - 3, x + H - 1 - y - 3, W - 1 - x + H - 1 - y - 3);

/** Pierre précieuse en losange (rayon r), claire en haut à gauche. */
function gem(put: Put, cx: number, cy: number, r: number, base: number): void {
  for (let dy = -r - 1; dy <= r + 1; dy++)
    for (let dx = -r - 1; dx <= r + 1; dx++) {
      const m = Math.abs(dx) + Math.abs(dy);
      if (m > r + 1) continue;
      if (m === r + 1) put(OUT, cx + dx, cy + dy);
      else put(dx + dy < 0 ? mix(base, 0xffffff, 0.45) : dx + dy > 0 ? mix(base, 0x000000, 0.35) : base, cx + dx, cy + dy);
    }
  put(0xffffff, cx - Math.max(1, r - 1), cy - 0);
  if (r >= 2) put(0xffffff, cx - 1, cy - 1);
}

/** Étoile à 4 branches. */
function star(put: Put, cx: number, cy: number, r: number, c: number, a = 1): void {
  for (let k = -r; k <= r; k++) {
    put(c, cx + k, cy, a * (1 - Math.abs(k) / (r + 1)));
    if (k) put(c, cx, cy + k, a * (1 - Math.abs(k) / (r + 1)));
  }
}

function drawCardFront(put: Put, rarity: RarityId, W: number, H: number): void {
  const tier = RARITY_ORDER.indexOf(rarity);
  const st = STYLES[rarity];
  const b = st.border;
  const secret = rarity === 'secret';
  const rng = seededRng(1000 + tier * 31 + W);
  const artTop = b + 2;
  const artBot = Math.round(H * 0.64) - 1;
  const artL = b + 2;
  const artR = W - b - 3;
  const acx = W / 2;
  const acy = (artTop + artBot) / 2;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!insideCard(x, y, W, H)) continue;
      const e = edgeDist(x, y, W, H);
      if (e <= 0) {
        put(OUT, x, y);
        continue;
      }
      if (e <= b) {
        // cadre : biseau (clair en haut à gauche), reflets métalliques pour les grandes raretés
        const fr = secret ? ([0, 1, 2, 3].map((k) => hsv((x + y) / (W + H) * 1.6 + 0.05, 0.55 - k * 0.05, 1 - k * 0.17)) as number[]) : st.frame;
        let idx: number;
        if (e === 1) idx = x < W / 2 && y < H / 2 ? 0 : 1;
        else if (e === b) idx = 3;
        else if (tier >= 3) {
          const v = 0.5 + 0.5 * Math.sin(y * 0.32 + x * 0.16);
          idx = v > 0.72 ? 0 : v > dither(x, y) ? 1 : 2;
        } else idx = x > y * (W / H) ? 2 : 1;
        put(fr[idx], x, y);
        continue;
      }
      if (e === b + 1) {
        put(OUT, x, y);
        continue;
      }
      // fond (bandeau du nom)
      let col = mix(st.plate, st.frame[3], 0.25 + 0.25 * (1 - (y - artBot) / (H - artBot)));
      if (y === artBot + 3 && tier >= 2) col = mix(st.plate, st.frame[1], 0.5);
      put(col, x, y);
    }
  }

  // fenêtre de l'image
  for (let y = artTop; y <= artBot; y++) {
    for (let x = artL; x <= artR; x++) {
      const onEdge = x === artL || x === artR || y === artTop || y === artBot;
      if (onEdge) {
        put(tier >= 2 ? st.frame[0] : OUT, x, y, tier >= 2 ? 0.9 : 1);
        continue;
      }
      const dx = (x - acx) / (artR - artL);
      const dy = (y - acy) / (artBot - artTop);
      const r = Math.hypot(dx, dy * 0.9) * 1.7;
      let col = ramp([st.bg[1], mix(st.bg[1], st.bg[0], 0.5), st.bg[0]], 1 - r, x, y);
      const ang = Math.atan2(dy, dx);
      // rayons de soleil (Épique et +)
      if (tier >= 3) {
        const rays = tier >= 4 ? 18 : 14;
        const wedge = (((ang / (Math.PI * 2)) * rays) % 1 + 1) % 1;
        if (wedge < 0.45) col = mix(col, tier >= 4 ? 0xffe9a0 : st.frame[0], (tier >= 4 ? 0.2 : 0.12) * (1 - r * 0.6));
      }
      // rayures en diagonale (Peu commune, Rare)
      if (tier === 1 && (x + y) % 6 === 0) col = mix(col, st.frame[1], 0.18);
      if (tier === 2 && (x - y + 400) % 8 === 0) col = mix(col, st.frame[0], 0.14);
      // reflets prismatiques (Secret)
      if (secret) col = mix(col, hsv((x * 0.6 + y) / 70, 0.8, 1), 0.16 + 0.12 * Math.sin((x - y) * 0.25) ** 2);
      put(col, x, y);
    }
  }
  // étoiles dans le fond (Rare et +)
  if (tier >= 2) {
    const n = [0, 0, 7, 10, 14, 16][tier];
    for (let k = 0; k < n; k++) {
      const x = Math.round(artL + 3 + rng() * (artR - artL - 6));
      const y = Math.round(artTop + 3 + rng() * (artBot - artTop - 6));
      const big = rng() < 0.35 && tier >= 3;
      star(put, x, y, big ? 2 : 1, secret ? hsv(rng(), 0.4, 1) : 0xffffff, big ? 0.9 : 0.6);
    }
  }

  // ornements des coins
  const corners: [number, number][] = [
    [b, b],
    [W - 1 - b, b],
    [b, H - 1 - b],
    [W - 1 - b, H - 1 - b],
  ];
  if (tier === 1) for (const [x, y] of corners) for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) put(st.frame[0], x - 1 + k, y - 1 + j);
  if (tier === 2) for (const [x, y] of corners) gem(put, x, y, 1, st.frame[1]);
  if (tier === 3) for (const [x, y] of corners) gem(put, x, y, 2, 0xff6ad5);
  if (tier >= 4) {
    corners.forEach(([x, y], i) => gem(put, x, y, 2, secret ? hsv(i / 4, 0.7, 1) : 0xe8f4ff));
    // écusson en haut au centre
    const cx = Math.floor(W / 2);
    gem(put, cx, 2, 3, secret ? 0xffffff : 0xff4a5a);
    for (const s of [-1, 1]) {
      for (let k = 2; k <= 8; k++) put(secret ? hsv(k / 9, 0.6, 1) : st.frame[k % 2 ? 0 : 1], cx + s * (3 + k), 2 + (k > 5 ? 1 : 0));
      put(OUT, cx + s * 12, 2);
    }
  }
  // pierres de rareté sur le bas de la fenêtre de l'image
  if (tier >= 1) {
    const n = tier + 1;
    for (let k = 0; k < n; k++) {
      const x = Math.round(W / 2 + (k - (n - 1) / 2) * 5);
      gem(put, x, artBot, 1, secret ? hsv(k / n, 0.75, 1) : st.frame[1]);
    }
  }
}

function drawCardBack(put: Put, W: number, H: number): void {
  const b = 4;
  const frame = [0xe4ecff, 0x92a6dc, 0x50639e, 0x26315e];
  const cx = W / 2;
  const cy = H / 2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!insideCard(x, y, W, H)) continue;
      const e = edgeDist(x, y, W, H);
      if (e <= 0) {
        put(OUT, x, y);
        continue;
      }
      if (e <= b) {
        put(frame[e === 1 ? (x < cx && y < cy ? 0 : 1) : e === b ? 3 : x > y * (W / H) ? 2 : 1], x, y);
        continue;
      }
      if (e === b + 1) {
        put(OUT, x, y);
        continue;
      }
      if (e === b + 3) {
        put(0xffcb05, x, y);
        continue;
      }
      if (e === b + 4) {
        put(0x8a6200, x, y);
        continue;
      }
      const dx = (x + 0.5 - cx) / W;
      const dy = (y + 0.5 - cy) / H;
      const r = Math.hypot(dx * 1.2, dy);
      let col = ramp([0x0c1640, 0x15246a, 0x1f3488, 0x2a46a8], 1 - r * 1.6, x, y);
      // treillis en losanges
      if ((x + y) % 8 === 0 || (x - y + 800) % 8 === 0) col = mix(col, 0x5a7ae0, 0.35);
      // rayons autour de l'emblème
      const ang = Math.atan2(dy, dx);
      const wedge = (((ang / (Math.PI * 2)) * 12) % 1 + 1) % 1;
      if (wedge < 0.4 && r < 0.42) col = mix(col, 0x9ab4ff, 0.22 * (1 - r / 0.42));
      put(col, x, y);
    }
  }
  // étoiles dorées dans les coins
  for (const [x, y] of [
    [b + 8, b + 8],
    [W - b - 9, b + 8],
    [b + 8, H - b - 9],
    [W - b - 9, H - b - 9],
  ] as [number, number][])
    star(put, x, y, 3, 0xffcb05);
  // emblème Poké Ball
  const R = Math.round(W * 0.2);
  for (let y = -R - 2; y <= R + 2; y++) {
    for (let x = -R - 2; x <= R + 2; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      const px = Math.floor(cx) + x;
      const py = Math.floor(cy) + y;
      if (d > R + 2) continue;
      if (d > R + 1) {
        put(0xffcb05, px, py);
        continue;
      }
      if (d > R) {
        put(OUT, px, py);
        continue;
      }
      if (Math.abs(y + 0.5) < 1.6) {
        put(OUT, px, py);
        continue;
      }
      const l = sphereLight((x + 0.5) / R, (y + 0.5) / R);
      put(y < 0 ? ramp(RED, 0.15 + l * 0.9, px, py) : ramp(WHITE, 0.15 + l * 0.9, px, py), px, py);
    }
  }
  const br = Math.max(3, Math.round(R * 0.32));
  for (let y = -br - 1; y <= br + 1; y++)
    for (let x = -br - 1; x <= br + 1; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > br + 1) continue;
      put(d > br ? OUT : d > br - 1.2 ? 0xbfc0d4 : 0xffffff, Math.floor(cx) + x, Math.floor(cy) + y);
    }
  // reflet sur la boule
  put(0xffffff, Math.floor(cx - R * 0.5), Math.floor(cy - R * 0.55));
  put(0xffffff, Math.floor(cx - R * 0.5) + 1, Math.floor(cy - R * 0.55));
}

/** Face d'une carte (largeur et hauteur en pixels écran). */
export function cardFrontTexture(scene: Phaser.Scene, rarity: RarityId, w: number, h: number): string {
  return canvas(scene, `gcard_${rarity}_${w}`, Math.round(w / P), Math.round(h / P), (put) => drawCardFront(put, rarity, Math.round(w / P), Math.round(h / P)));
}

export function cardBackTexture(scene: Phaser.Scene, w: number, h: number): string {
  return canvas(scene, `gcard_back_${w}`, Math.round(w / P), Math.round(h / P), (put) => drawCardBack(put, Math.round(w / P), Math.round(h / P)));
}

/** Fenêtre de l'image sur la carte (pixels écran, par rapport au centre de la carte). */
export function cardArtRect(rarity: RarityId, w: number, h: number): Phaser.Geom.Rectangle {
  const W = Math.round(w / P);
  const H = Math.round(h / P);
  const b = STYLES[rarity].border;
  const top = b + 3;
  const bot = Math.round(H * 0.64) - 2;
  const l = b + 3;
  const r = W - b - 4;
  return new Phaser.Geom.Rectangle(l * P - w / 2, top * P - h / 2, (r - l + 1) * P, (bot - top + 1) * P);
}

// ================================================================ boosters

/** Taille d'un booster en gros pixels (136 × 208 px à l'écran) ; la bande du haut (jusqu'à PACK_TEAR) se déchire. */
export const PACK_W = 68;
export const PACK_H = 104;
export const PACK_TEAR = 11;
const CRIMP = 6;

interface PackStyle {
  /** Aluminium, du sombre au clair (tourbillon). */
  foil: number[];
  /** Soudures dentelées en haut et en bas. */
  crimp: number[];
  /** Bandeau du logo et ruban du titre. */
  band: number;
  trim: number;
}

/** Emballages : 1 à 5 = générations ; 6 Épique, 7 Légendaire, 8 Secret (boosters des niveaux de joueur) ; 9 Noël (dessin à part). */
export type PackId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

const PACK_STYLES: Record<Exclude<PackId, 9>, PackStyle> = {
  // Kanto : tourbillon de flammes rouge et orange (Dracaufeu)
  1: { foil: [0x3a0508, 0x6e0c10, 0xa8161a, 0xd8341e, 0xf2662a, 0xffa040, 0xffd870], crimp: [0x2a0406, 0x5c0c0e, 0x9a2018, 0xd85a38, 0xf8a070], band: 0x1c0a10, trim: 0xffc94a },
  // Johto : tourbillon argent et bleu nuit (Lugia)
  2: { foil: [0x08102a, 0x14265a, 0x24448e, 0x3c6cc0, 0x6c9ae0, 0xa8c8f4, 0xe6f0ff], crimp: [0x1c2232, 0x4a5670, 0x8492b0, 0xc0cbe0, 0xf2f5fb], band: 0x0a1028, trim: 0xd8e4f8 },
  // Hoenn : tourbillon émeraude et jade, liserés dorés (Rayquaza)
  3: { foil: [0x03201a, 0x07402e, 0x0e6a44, 0x1c9a5a, 0x3cc878, 0x8ae8a4, 0xe0ffd8], crimp: [0x10241c, 0x2a5a40, 0x4e8c62, 0x8cc49a, 0xe0f6e4], band: 0x061a14, trim: 0xf2d060 },
  // Sinnoh : tourbillon diamant, bleu acier et violet, liserés argentés (Dialga)
  4: { foil: [0x0a0a24, 0x1a1a52, 0x2e3488, 0x4a5ab8, 0x7a8ad8, 0xb8c4f0, 0xf0f4ff], crimp: [0x181830, 0x3e4468, 0x7a80a8, 0xb8bcd8, 0xf4f4fc], band: 0x0a0a20, trim: 0xd8e0ff },
  // Unys : tourbillon noir et blanc, liserés bleu électrique (Reshiram et Zekrom)
  5: { foil: [0x050508, 0x14161e, 0x2a2c36, 0x4a4e5e, 0x8a90a8, 0xc8d0e4, 0xffffff], crimp: [0x101218, 0x3a3e4e, 0x7a8098, 0xb8c0d4, 0xf4f6fa], band: 0x08090e, trim: 0x8ae0ff },
  // Booster Épique : tourbillon violet et magenta, liserés roses
  6: { foil: [0x14041e, 0x34084e, 0x5e1488, 0x8a2ec0, 0xb860e8, 0xdca8ff, 0xfff0ff], crimp: [0x200a2c, 0x4a1a6a, 0x8a4ab8, 0xc89ae8, 0xf8eaff], band: 0x12061a, trim: 0xffb8f0 },
  // Booster Légendaire : or massif, reflets blancs
  7: { foil: [0x2a1602, 0x5a3606, 0x8e5e0a, 0xc89016, 0xf0c040, 0xffe68a, 0xfffbe6], crimp: [0x3a2408, 0x7a5418, 0xb88a2a, 0xe8c060, 0xfff4c8], band: 0x1e1004, trim: 0xfff3b0 },
  // Booster Secret : nuit pourpre traversée d'arc-en-ciel
  8: { foil: [0x10061a, 0x3a0a3a, 0x8a1a4a, 0xe8504a, 0xf0b040, 0x60d8a0, 0x9ad8ff], crimp: [0x1a0a22, 0x4a1a4a, 0x9a3a6a, 0xe88aa0, 0xfff0f8], band: 0x0a0410, trim: 0x8affe0 },
};

/** Couleur du pixel (x, y) du booster, ou null en dehors (dents des soudures). */
function packPixel(gen: Exclude<PackId, 9>, x: number, y: number): number | null {
  const st = PACK_STYLES[gen];
  const W = PACK_W;
  const H = PACK_H;
  // dents des soudures : bord haut et bas en dents de scie
  if ((y === 0 || y === H - 1) && x % 4 >= 2) return null;
  const edgeX = x === 0 || x === W - 1;
  if (y < CRIMP || y >= H - CRIMP) {
    // soudure : stries verticales métalliques, plus claires au centre
    if (edgeX || y === 0 || y === H - 1) return OUT;
    const yy = y < CRIMP ? y : H - 1 - y;
    const t = 0.25 + 0.5 * Math.sin((yy / CRIMP) * Math.PI) + (x % 3 === 0 ? -0.2 : x % 3 === 1 ? 0.15 : 0);
    return ramp(st.crimp, t, x, y);
  }
  if (edgeX) return OUT;
  // pointillés de la déchirure
  if (y === PACK_TEAR - 1 && x % 3 !== 0 && x > 2 && x < W - 3) return mix(st.foil[1], st.trim, 0.25);
  // tourbillon de l'aluminium autour du Pokémon
  const cx = W / 2;
  const cy = H * 0.5;
  const dx = (x - cx) / W;
  const dy = (y - cy) / H;
  const r = Math.hypot(dx * 1.4, dy);
  const a = Math.atan2(dy, dx);
  const swirl = 0.5 + 0.5 * Math.sin(a * 2 + r * 13);
  let t = 0.12 + swirl * 0.42 + Math.max(0, 0.6 - r * 1.25) * 0.7;
  // reflets du métal sur les côtés (relief)
  if (x === 1) t += 0.35;
  if (x === W - 2) t -= 0.3;
  // bandeau sombre du logo, ruban du titre (avec liserés)
  const logo = y >= 13 && y <= 25;
  const ribbon = y >= H - 22 && y <= H - 12;
  if (logo || ribbon) {
    const top = logo ? 13 : H - 22;
    const bottom = logo ? 25 : H - 12;
    if (y === top || y === bottom) return st.trim;
    if (y === top + 1 || y === bottom - 1) return mix(st.band, st.trim, 0.35);
    return mix(st.band, smoothRamp(st.foil, t, x, y), 0.18);
  }
  return smoothRamp(st.foil, t, x, y);
}

function drawPack(put: Put, gen: PackId, from: number, to: number): void {
  if (gen === 9) return drawXmasPack(put, from, to);
  for (let y = from; y < to; y++) {
    for (let x = 0; x < PACK_W; x++) {
      const c = packPixel(gen, x, y);
      if (c !== null) put(c, x, y - from);
    }
  }
}

/** Textures d'un booster : `booster<gen>_top` (bande à déchirer) et `booster<gen>_body`. */
export function boosterTextures(scene: Phaser.Scene, gen: PackId): { top: string; body: string } {
  return {
    top: canvas(scene, `booster${gen}_top`, PACK_W, PACK_TEAR, (put) => drawPack(put, gen, 0, PACK_TEAR)),
    body: canvas(scene, `booster${gen}_body`, PACK_W, PACK_H - PACK_TEAR, (put) => drawPack(put, gen, PACK_TEAR, PACK_H)),
  };
}

/** Couleur d'accent d'un booster (rayons, cercles). */
export function boosterAccent(gen: PackId): number {
  return [0, 0xff8a3a, 0x8ec0ff, 0x6ee89a, 0xa8b0ff, 0x8ae0ff, 0xd070ff, 0xffd040, 0xff5a8a, 0xffe27a][gen];
}

// ================================================================ boosters gagnés (niveaux de joueur)

/** Petit booster en pixel art (22 × 32 gros pixels) pour les listes : Rare, Épique, Légendaire, Secret. */
export const RPACK_W = 22;
export const RPACK_H = 32;
type RewardPack = 'classique' | 'epique' | 'legendaire' | 'secret';
type AnyRewardPack = RewardPack | 'noel';

const RPACK_STYLE: Record<RewardPack, { foil: number[]; crimp: number[]; trim: number; gem: number[] }> = {
  // Rare : aluminium bleu ciel, Poké Ball au centre
  classique: { foil: [0x0a1a3a, 0x123a7a, 0x1e5ac0, 0x3a8ae8, 0x7ab8ff, 0xc8e4ff], crimp: [0x2a3448, 0x6a7890, 0xb8c4d8, 0xf0f4fa], trim: 0xffcb05, gem: [0xe53935, 0xff8a80, 0xf4f4f4] },
  // Épique : violet profond, gemme taillée
  epique: { foil: PACK_STYLES[6].foil.slice(0, 6), crimp: [0x2a1438, 0x6a3a8a, 0xc89ae8, 0xf8eaff], trim: 0xffb8f0, gem: [0x7a2ab8, 0xd08aff, 0xffffff] },
  // Légendaire : or, étoile rayonnante
  legendaire: { foil: PACK_STYLES[7].foil.slice(0, 6), crimp: [0x4a2c08, 0x9a6a1a, 0xe8c060, 0xfff4c8], trim: 0xffffff, gem: [0xc87a08, 0xffe066, 0xffffff] },
  // Secret : nuit pourpre, étoile arc-en-ciel
  secret: { foil: [0x10061a, 0x2a0a3a, 0x4a1260, 0x7a1a7a, 0xb83a8a, 0xf07ab0], crimp: [0x2a1030, 0x6a2a6a, 0xd88ab8, 0xfff0f8], trim: 0x8affe0, gem: [0xff4a6a, 0xffe04a, 0xffffff] },
};

const RAINBOW_PACK = [0xff4a4a, 0xff9a3a, 0xffe04a, 0x4ad86a, 0x4aa8ff, 0xa86aff];

function rpackPixel(id: RewardPack, x: number, y: number): number | null {
  const st = RPACK_STYLE[id];
  const W = RPACK_W;
  const H = RPACK_H;
  // dents des soudures
  if ((y === 0 || y === H - 1) && x % 3 === 2) return null;
  if (x === 0 || x === W - 1 || y === 0 || y === H - 1) return OUT;
  // soudures : stries métalliques
  if (y <= 3 || y >= H - 4) {
    if (y === 4 || y === H - 5) return OUT;
    return st.crimp[x % 3 === 0 ? 0 : y === 1 || y === H - 2 ? 3 : x % 3 === 1 ? 2 : 1];
  }
  if (y === 4 || y === H - 5) return OUT;
  // liseré intérieur
  if (x === 1 || x === W - 2) return mix(st.foil[1], st.trim, 0.35);
  // reflet en biais
  // reflets en biais : une large bande claire et une fine
  const u = x - (y - 5) * 0.55;
  if (u > 11 && u < 13.5) return mix(st.foil[4], 0xffffff, 0.45);
  if (u > 15 && u < 16) return mix(st.foil[4], 0xffffff, 0.3);
  // bandeau du bas (étiquette)
  if (y >= H - 10 && y <= H - 7) {
    if (y === H - 10 || y === H - 7) return st.trim;
    return id === 'secret' ? RAINBOW_PACK[Math.floor((x - 2) / 3) % 6] : mix(OUT, st.foil[2], 0.4);
  }
  // aluminium : dégradé vertical et halo au centre
  const d = Math.hypot((x - W / 2 + 0.5) / W, (y - 13) / H);
  const t = 0.15 + (1 - y / H) * 0.35 + Math.max(0, 0.32 - d) * 1.8;
  return smoothRamp(st.foil, Math.min(0.99, t), x, y);
}

/** Emblème au centre du petit booster. */
function rpackEmblem(put: Put, id: RewardPack): void {
  const st = RPACK_STYLE[id];
  const cx = RPACK_W / 2 - 0.5;
  const cy = 13;
  const inside = (f: (x: number, y: number) => boolean, color: (x: number, y: number) => number) => {
    for (let y = 0; y < RPACK_H; y++)
      for (let x = 0; x < RPACK_W; x++) {
        if (!f(x, y)) continue;
        const edge = !f(x - 1, y) || !f(x + 1, y) || !f(x, y - 1) || !f(x, y + 1);
        put(edge ? OUT : color(x, y), x, y);
      }
  };
  if (id === 'classique') {
    // Poké Ball
    const ball = (x: number, y: number) => (x - cx) ** 2 + (y - cy) ** 2 <= 30;
    inside(ball, (x, y) => (Math.abs(y - cy) < 0.6 ? OUT : y < cy ? (x < cx - 1 && y < cy - 2 ? st.gem[1] : st.gem[0]) : st.gem[2]));
    inside((x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= 4, () => 0xffffff);
    return;
  }
  if (id === 'epique') {
    // gemme taillée : losange à facettes
    const gem = (x: number, y: number) => Math.abs(x - cx) / 5.5 + Math.abs(y - cy) / 7 <= 1;
    inside(gem, (x, y) => (y < cy - 2 ? st.gem[2] : x < cx ? st.gem[1] : st.gem[0]));
    return;
  }
  // étoile à cinq branches (Légendaire : or ; Secret : arc-en-ciel)
  const star = (x: number, y: number) => {
    const dx = x - cx;
    const dy = y - cy - 0.5;
    const a = Math.atan2(dy, dx) + Math.PI / 2;
    return Math.hypot(dx, dy) <= 7.2 * (0.48 + 0.52 * Math.abs(Math.cos(a * 2.5)) ** 2.2);
  };
  if (id === 'legendaire') inside(star, (x, y) => (Math.hypot(x - cx, y - cy) < 2.2 ? st.gem[2] : x < cx ? st.gem[1] : st.gem[0]));
  else inside(star, (x, y) => (Math.hypot(x - cx, y - cy) < 2 ? 0xffffff : RAINBOW_PACK[Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / (Math.PI * 2)) * 6) % 6]));
  // petites étincelles
  for (const [sx, sy] of [[4, 7], [17, 9], [16, 18]]) {
    put(0xffffff, sx, sy);
    put(mix(0xffffff, st.trim, 0.5), sx - 1, sy);
    put(mix(0xffffff, st.trim, 0.5), sx + 1, sy);
  }
}

/** Texture du petit booster gagné `id` (clé `rpack_<id>`). */
export function rewardPackTexture(scene: Phaser.Scene, id: AnyRewardPack): string {
  return canvas(scene, `rpack_${id}`, RPACK_W, RPACK_H, (put) => {
    if (id === 'noel') return drawXmasMini(put);
    for (let y = 0; y < RPACK_H; y++)
      for (let x = 0; x < RPACK_W; x++) {
        const c = rpackPixel(id, x, y);
        if (c !== null) put(c, x, y);
      }
    rpackEmblem(put, id);
  });
}

// ================================================================ booster de Noël (événement)

const XGREEN = [0x04180f, 0x083322, 0x0d5636, 0x16804c, 0x36ac68, 0x8ce0a0, 0xeefff0];
const XRED = [0x3a040c, 0x740a18, 0xb01424, 0xdc2a34, 0xf6605a, 0xffb0a4];
const XGOLD = 0xffd45a;
const XSNOW = [0xb4cdf0, 0xdcebff, 0xffffff];

/** Sucre d'orge : rayures rouges et blanches en diagonale. */
function candyCane(x: number, y: number): number {
  const k = (x + y) % 10;
  if (k < 5) return k === 0 ? 0xffffff : k === 4 ? 0xd0d8ea : 0xf2f5fc;
  return k === 5 ? 0xf6605a : k === 9 ? 0x9a1020 : 0xd82632;
}

/** Longueur des coulures de neige à la colonne x. */
const snowDrip = (x: number, seed: number): number => Math.round(1.6 + 1.5 * Math.sin(x * 0.42 + seed) + 1.2 * Math.sin(x * 0.93 + seed * 2.1));

function snowflake(put: Put, cx: number, cy: number, r: number, c: number): void {
  for (let k = -r; k <= r; k++) {
    put(c, cx + k, cy);
    put(c, cx, cy + k);
    if (Math.abs(k) < r) {
      put(c, cx + k, cy + k);
      put(c, cx + k, cy - k);
    }
  }
  if (r < 3) return;
  for (const s of [-1, 1]) {
    put(c, cx + s * (r - 1), cy - 1);
    put(c, cx + s * (r - 1), cy + 1);
    put(c, cx - 1, cy + s * (r - 1));
    put(c, cx + 1, cy + s * (r - 1));
  }
}

/** Emballage de Noël : tourbillon vert, soudures en sucre d'orge, bandeaux rouges à liseré doré, neige et flocons. */
function drawXmasPack(out: Put, from: number, to: number): void {
  const W = PACK_W;
  const H = PACK_H;
  const put: Put = (c, x, y, a) => {
    if (x >= 0 && x < W && y >= from && y < to) out(c, x, y - from, a);
  };
  const bands = [
    [13, 25],
    [H - 22, H - 12],
  ];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if ((y === 0 || y === H - 1) && x % 4 >= 2) continue;
      if (x === 0 || x === W - 1 || y === 0 || y === H - 1) {
        put(OUT, x, y);
        continue;
      }
      if (y < CRIMP || y >= H - CRIMP) {
        const yy = y < CRIMP ? y : H - 1 - y;
        put(mix(candyCane(x, y), 0x000000, yy === 1 || yy === CRIMP - 1 ? 0.22 : 0), x, y);
        continue;
      }
      const dx = (x - W / 2) / W;
      const dy = (y - H * 0.5) / H;
      const r = Math.hypot(dx * 1.4, dy);
      const swirl = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 2 + r * 13);
      let t = 0.1 + swirl * 0.4 + Math.max(0, 0.6 - r * 1.25) * 0.75;
      if (x === 1) t += 0.3;
      if (x === W - 2) t -= 0.3;
      let c = smoothRamp(XGREEN, t, x, y);
      if (swirl > 0.965) c = mix(c, XGOLD, 0.6);
      const band = bands.find(([a, b]) => y >= a && y <= b);
      if (band) {
        const [a, b] = band;
        c = y === a || y === b ? XGOLD : y === a + 1 || y === b - 1 ? mix(XRED[1], XGOLD, 0.35) : smoothRamp(XRED, 0.3 + 0.18 * Math.sin(x * 0.2 + y * 0.5), x, y);
      }
      // pointillés de la déchirure
      if (y === PACK_TEAR - 1 && x % 3 && x > 2 && x < W - 3) c = mix(XGREEN[1], XGOLD, 0.4);
      put(c, x, y);
    }
  for (const [x, y, r, c] of [
    [10, 33, 3, 0xffffff],
    [58, 36, 2, XGOLD],
    [8, 58, 2, XGOLD],
    [60, 62, 3, 0xffffff],
    [13, 74, 3, 0xe4f6ff],
    [55, 76, 2, 0xffffff],
    [20, 29, 1, 0xffffff],
    [48, 30, 1, 0xffffff],
    [6, 45, 1, 0xffffff],
    [62, 49, 1, 0xffffff],
  ])
    snowflake(put, x, y, r, c);
  // neige posée sur les deux bandeaux, avec ses coulures
  for (const [top, seed, up, short] of [
    [13, 0.4, 2, 2],
    [H - 22, 2.3, 3, 1],
  ])
    for (let x = 1; x < W - 1; x++) {
      const d = snowDrip(x, seed);
      const h = up + (Math.sin(x * 0.3 + seed) > 0.2 ? 1 : 0);
      for (let y = top - h; y <= top + Math.max(-1, d - short); y++) put(y === top - h ? XSNOW[2] : y >= top + d - 1 ? XSNOW[0] : (x + y) % 5 ? XSNOW[2] : XSNOW[1], x, y);
    }
}

/** Nœud doré posé en haut du booster de Noël. */
export function xmasBowTexture(scene: Phaser.Scene): string {
  const inside = (x: number, y: number): boolean => {
    const dx = Math.abs(x - 16.5);
    const dy = y - 6.5;
    const loop = dx > 2 && dx < 15 && Math.abs(dy) <= 1.6 + (dx - 2) * 0.42 - Math.max(0, dx - 12) * 1.3;
    const u = Math.abs(dx - (y - 6) * 0.8);
    const tail = y > 8 && y < 17 && u < 2.4 && !(y > 14 && u < 0.8);
    return loop || tail || (dx <= 3 && Math.abs(dy) <= 3.5);
  };
  return canvas(scene, 'xmas_bow', 34, 18, (put) => {
    for (let y = 0; y < 18; y++)
      for (let x = 0; x < 34; x++) {
        if (!inside(x, y)) {
          if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) put(OUT, x, y);
          continue;
        }
        const dx = Math.abs(x - 16.5);
        const dy = y - 6.5;
        if (dx <= 3 && Math.abs(dy) <= 3.5) put(dy < -1 ? 0xfff6c8 : dy > 1.5 ? 0xd8920c : 0xffce3c, x, y);
        else if (y < 12 && dx < 10 && Math.abs(dy - 0.3) < 0.9) put(0xa86808, x, y);
        else put(!inside(x, y - 1) ? 0xfff6c8 : !inside(x, y + 1) ? 0xb8780c : dy > 2 && y < 12 ? 0xe8a81c : 0xffd040, x, y);
      }
  });
}

/** Petit flocon (neige de la fenêtre de l'événement). */
export const snowflakeTexture = (scene: Phaser.Scene): string => canvas(scene, 'xmas_flake', 5, 5, (put) => snowflake(put, 2, 2, 2, 0xffffff));

/** Petit booster de Noël : paquet vert, ruban rouge et nœud doré sous la neige. */
function drawXmasMini(put: Put): void {
  const W = RPACK_W;
  const H = RPACK_H;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if ((y === 0 || y === H - 1) && x % 3 === 2) continue;
      if (x === 0 || x === W - 1 || y === 0 || y === H - 1 || y === 4 || y === H - 5) put(OUT, x, y);
      else if (y < 4 || y > H - 5) put(candyCane(x, y), x, y);
      else if (x === 10 || x === 11 || y === 14 || y === 15) put(x === 10 || y === 14 ? 0xe83440 : 0xb01424, x, y);
      else {
        const d = Math.hypot((x - 10.5) / W, (y - 14) / H);
        put(smoothRamp(XGREEN.slice(0, 6), 0.2 + (1 - y / H) * 0.3 + Math.max(0, 0.34 - d) * 1.6, x, y), x, y);
      }
    }
  for (let x = 1; x < W - 1; x++) {
    const d = Math.max(0, snowDrip(x, 1.1) - 1);
    for (let y = 5; y <= 5 + d; y++) put(y === 5 + d ? XSNOW[1] : 0xffffff, x, y);
  }
  const bow = ['.x.....x.', 'xxx...xxx', 'xxxxxxxxx', '..xxxxx..', '..xxxxx..', '.x.....x.'];
  bow.forEach((row, y) => [...row].forEach((ch, x) => ch === 'x' && put(y < 2 ? 0xfff0a8 : 0xffcc3a, x + 6, y + 11)));
  for (const [x, y] of [[4, 11], [16, 20], [5, 23], [18, 10]]) snowflake(put, x, y, 1, 0xffffff);
}
