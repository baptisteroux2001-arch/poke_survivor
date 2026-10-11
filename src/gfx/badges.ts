import Phaser from 'phaser';
import type { BadgeShape } from '../config/adventure.config';
import { WORLDS } from '../config/adventure.config';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Badges des mondes (et trophée de la Ligue), en pixel art 16×16, générés au démarrage :
 * `badge_<forme>` et `badge_ligue`. Volume automatique : reflet en haut à gauche, ombre en bas à droite.
 */
const N = 16;

type Mask = (x: number, y: number) => boolean;

const SHAPES: Record<BadgeShape, Mask> = {
  // feuille en diagonale
  feuille: (x, y) => {
    const u = (x - 7.5 + (y - 7.5)) / Math.SQRT2;
    const v = (x - 7.5 - (y - 7.5)) / Math.SQRT2;
    return (u * u) / 52 + (v * v) / 14 <= 1;
  },
  // goutte d'eau
  goutte: (x, y) => {
    const cy = 9.5;
    if (y >= cy - 1) return (x - 7.5) ** 2 + (y - cy) ** 2 <= 30;
    return Math.abs(x - 7.5) <= ((y - 1) / (cy - 2)) * 5.4 && y >= 1;
  },
  // soleil : disque + rayons
  soleil: (x, y) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    const d = Math.hypot(dx, dy);
    if (d <= 4.6) return true;
    const a = Math.atan2(dy, dx);
    return d <= 7.6 && Math.cos(a * 8) > 0.55;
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
  // œil
  oeil: (x, y) => {
    const dx = (x - 7.5) / 7.5;
    const dy = (y - 7.5) / 4.6;
    return Math.abs(dy) <= 1 - dx * dx;
  },
  // croc / écaille de dragon
  croc: (x, y) => {
    if (y < 1 || y > 15) return false;
    const half = 6.5 * (1 - (y - 1) / 15) ** 0.7;
    const curve = ((y - 1) / 14) ** 2 * 3;
    return Math.abs(x - 7.5 + curve) <= half;
  },
};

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

export function generateBadges(scene: Phaser.Scene): void {
  for (const w of WORLDS) {
    const b = w.badge;
    draw(scene, `badge_${b.shape}`, SHAPES[b.shape], b.color, (put) => {
      // petits détails et éclat
      if (b.shape === 'feuille') for (let i = 3; i <= 12; i++) put(shade(b.color, 0.55), i, 15 - i);
      if (b.shape === 'oeil') {
        for (let y = 5; y <= 10; y++) for (let x = 5; x <= 10; x++) if ((x - 7.5) ** 2 + (y - 7.5) ** 2 <= 6) put(0x2a1a40, x, y);
        put(0xffffff, 6, 6);
      }
      if (b.shape === 'soleil') for (let y = 6; y <= 9; y++) for (let x = 6; x <= 9; x++) put(0xfff3b0, x, y);
      put(0xffffff, 4, 3);
    });
  }
  // trophée de la Ligue
  draw(
    scene,
    'badge_ligue',
    (x, y) => (y >= 1 && y <= 8 && Math.abs(x - 7.5) <= 6 - Math.max(0, y - 5)) || (y >= 9 && y <= 11 && Math.abs(x - 7.5) <= 1.5) || (y >= 12 && y <= 14 && Math.abs(x - 7.5) <= 4.5) || (y >= 2 && y <= 5 && (Math.abs(x - 0.5) <= 1 || Math.abs(x - 14.5) <= 1)),
    0xffcb05,
    (put) => {
      put(0xffffff, 5, 3);
      put(0xe53935, 7, 4);
      put(0xe53935, 8, 4);
    },
  );
}
