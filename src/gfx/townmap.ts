import Phaser from 'phaser';
import type { MapId } from '../config/maps.config';
import { seededRng, type Rng } from '../utils/random';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Cartes du mode Aventure, façon « Carte de la Ville » des jeux Pokémon :
 * un fond de terrain propre à chaque monde (herbe, mer et îles, dunes, métal, montagnes, lave,
 * tombes, cristaux…), avec de petites icônes pixel art posées autour de la route.
 */
export type TownMapStyle = MapId | 'ligue';

type Put = (c: number, x: number, y: number, w?: number, h?: number) => void;

function icon(scene: Phaser.Scene, key: string, w: number, h: number, draw: (put: Put) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * P, h * P);
  if (!tex) return;
  const ctx = tex.getContext();
  draw((c, x, y, ww = 1, hh = 1) => {
    ctx.fillStyle = toCss(c);
    ctx.fillRect(x * P, y * P, ww * P, hh * P);
  });
  tex.refresh();
}

function disc(put: Put, cx: number, cy: number, r: number, color: (x: number, y: number) => number): void {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) put(color(x, y), x, y);
}

/** Icônes de décor des cartes (générées une fois). */
export function generateTownMapIcons(scene: Phaser.Scene): void {
  icon(scene, 'tm_tree', 11, 13, (put) => {
    disc(put, 5.5, 5.5, 5.5, () => 0x1e3a1e);
    disc(put, 5.5, 5.5, 4.5, (x, y) => (x + y < 8 ? 0x7ccf5e : x + y > 12 ? 0x2a6a2a : 0x3e8a3a));
    put(0x1e3a1e, 4, 10, 3, 3);
    put(0x6d4c2a, 5, 10, 1, 2);
  });
  icon(scene, 'tm_cactus', 9, 12, (put) => {
    put(0x1e3a1e, 3, 0, 3, 12);
    put(0x4f9b54, 4, 1, 1, 10);
    put(0x7ccf6e, 4, 1, 1, 4);
    put(0x1e3a1e, 0, 3, 3, 4);
    put(0x4f9b54, 1, 4, 1, 2);
    put(0x1e3a1e, 6, 5, 3, 4);
    put(0x4f9b54, 7, 6, 1, 2);
  });
  icon(scene, 'tm_rock', 10, 7, (put) => {
    disc(put, 5, 4, 4.2, () => 0x2e2a28);
    disc(put, 5, 4, 3.4, (x, y) => (y < 3 ? 0xc8beb2 : x > 6 ? 0x6e6458 : 0x9c9082));
  });
  icon(scene, 'tm_mountain', 18, 13, (put) => {
    for (let y = 0; y < 13; y++) {
      const half = Math.round((y / 12) * 8.5);
      for (let x = 9 - half; x <= 8 + half; x++) {
        const edge = x === 9 - half || x === 8 + half || y === 12;
        put(edge ? 0x2e2a28 : y < 4 ? 0xf4f6fb : x > 9 ? 0x6e6458 : 0x9c9082, x, y);
      }
    }
  });
  icon(scene, 'tm_volcano', 22, 15, (put) => {
    for (let y = 2; y < 15; y++) {
      const half = 3 + Math.round(((y - 2) / 12) * 8);
      for (let x = 11 - half; x <= 10 + half; x++) {
        const edge = x === 11 - half || x === 10 + half || y === 14;
        put(edge ? 0x1a1010 : x > 12 ? 0x4a2e22 : 0x6e4430, x, y);
      }
    }
    put(0xff7a1a, 8, 2, 6, 2);
    put(0xffc04a, 9, 2, 4, 1);
    put(0xff7a1a, 9, 4, 1, 4);
    put(0xff7a1a, 13, 4, 1, 6);
    put(0x8a8a8a, 9, 0, 2, 1);
    put(0xb0b0b0, 11, 0, 2, 1);
  });
  icon(scene, 'tm_pylon', 9, 15, (put) => {
    put(0x1a1e25, 1, 14, 7, 1);
    for (let y = 2; y < 14; y++) {
      const half = Math.round(1 + (y / 13) * 2.5);
      put(0x5a6273, 4 - half, y);
      put(0x5a6273, 4 + half, y);
      if (y % 3 === 0) put(0x7a8496, 4 - half, y, half * 2 + 1, 1);
    }
    put(0x5a6273, 0, 3, 9, 1);
    put(0xffd54f, 4, 0, 1, 2);
    put(0xfff59d, 0, 2);
    put(0xfff59d, 8, 2);
  });
  icon(scene, 'tm_grave', 8, 10, (put) => {
    put(0x1a1420, 0, 2, 8, 8);
    put(0x1a1420, 1, 1, 6, 1);
    put(0x9aa0b0, 1, 2, 6, 7);
    put(0x7d8394, 4, 4, 3, 5);
    put(0x4a4f5e, 3, 3, 2, 5);
    put(0x4a4f5e, 2, 4, 4, 1);
  });
  icon(scene, 'tm_crystal', 10, 12, (put) => {
    for (const [x0, h, c, l] of [
      [1, 7, 0x7e57c2, 0xd1c4e9],
      [4, 11, 0x26c6da, 0xe0f7fa],
      [7, 8, 0x26c6da, 0xb2ebf2],
    ]) {
      for (let i = 0; i < h; i++) {
        put(0x101018, x0 - 1, 11 - i, 4, 1);
      }
      for (let i = 0; i < h - 1; i++) {
        put(c, x0, 11 - i, 2, 1);
        put(l, x0, 11 - i, 1, 1);
      }
    }
  });
  icon(scene, 'tm_tower', 14, 24, (put) => {
    put(0x1a1420, 1, 6, 12, 18);
    put(0x6a6480, 2, 7, 10, 16);
    put(0x857e9c, 2, 7, 3, 16);
    for (let y = 9; y < 22; y += 4) {
      put(0xfff3b0, 4, y, 2, 2);
      put(0xfff3b0, 8, y, 2, 2);
    }
    for (let y = 0; y < 7; y++) {
      const half = Math.round((y / 6) * 6);
      put(0x1a1420, 7 - half - 1, y, half * 2 + 2, 1);
      put(0x9575cd, 7 - half, y, half * 2, 1);
    }
  });
  icon(scene, 'tm_pillar', 7, 15, (put) => {
    put(0x1a1420, 0, 0, 7, 15);
    put(0xffcb05, 1, 1, 5, 2);
    put(0xf4f6fb, 1, 3, 5, 10);
    put(0xc9d3e6, 4, 3, 2, 10);
    put(0xffcb05, 1, 13, 5, 1);
  });
  icon(scene, 'tm_wave', 7, 3, (put) => {
    put(0xeaffff, 0, 2);
    put(0xeaffff, 1, 1, 2, 1);
    put(0xeaffff, 3, 0, 1, 1);
    put(0xeaffff, 4, 1, 2, 1);
    put(0xeaffff, 6, 2);
  });
  icon(scene, 'tm_flower', 3, 3, (put) => {
    put(0xf28bb0, 1, 0);
    put(0xf28bb0, 0, 1);
    put(0xf28bb0, 2, 1);
    put(0xf28bb0, 1, 2);
    put(0xffd54f, 1, 1);
  });
}

interface Look {
  base: number;
  light: number;
  dark: number;
  /** Taches de couleur (champs, sable, roches…). */
  blobs: number[];
  /** Icônes posées autour de la route, avec leur fréquence. */
  icons: [string, number][];
  density: number;
}

const LOOKS: Record<TownMapStyle, Look> = {
  prairie: { base: 0x7ccf6a, light: 0x96dc84, dark: 0x62b456, blobs: [0x5aa94e, 0x9ee08a], icons: [['tm_tree', 6], ['tm_flower', 3], ['tm_rock', 1]], density: 1 },
  ocean: { base: 0x3f8fd8, light: 0x5aa8ea, dark: 0x2f78c0, blobs: [0x4c9ce2, 0x2a6cb0], icons: [['tm_wave', 1]], density: 1.2 },
  desert: { base: 0xe8c87a, light: 0xf2dca0, dark: 0xd6b064, blobs: [0xdcb468, 0xf4e2b0], icons: [['tm_cactus', 4], ['tm_rock', 2]], density: 0.8 },
  centrale: { base: 0x4a5262, light: 0x5a6273, dark: 0x3a404c, blobs: [0x434a57, 0x525a6b], icons: [['tm_pylon', 4], ['tm_rock', 1]], density: 0.7 },
  roche: { base: 0xa0927e, light: 0xb4a690, dark: 0x8a7c6a, blobs: [0x958772, 0xb8ab96], icons: [['tm_mountain', 5], ['tm_rock', 3]], density: 0.9 },
  volcan: { base: 0x5a3a32, light: 0x6e4a3e, dark: 0x45302a, blobs: [0x4e322c, 0x6a4236], icons: [['tm_rock', 3], ['tm_volcano', 1]], density: 0.6 },
  tour: { base: 0x6a6480, light: 0x7a7494, dark: 0x58526c, blobs: [0x625c78, 0x75708c], icons: [['tm_grave', 6], ['tm_rock', 1]], density: 0.9 },
  antre: { base: 0x34304a, light: 0x423d5c, dark: 0x28253a, blobs: [0x2e2a42, 0x3c3756], icons: [['tm_crystal', 3], ['tm_rock', 2]], density: 0.5 },
  ligue: { base: 0x2c3a6c, light: 0x36467e, dark: 0x22305a, blobs: [0x30407a], icons: [['tm_pillar', 1]], density: 0 },
};

export function lookColor(style: TownMapStyle): number {
  return LOOKS[style].base;
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy || 1;
  const t = Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Peint le terrain d'un monde dans le rectangle (x, y, w, h) et y pose les icônes de décor,
 * en évitant la route `path` (liste de points). Tout est ajouté au conteneur `c`.
 */
export function paintTownMap(scene: Phaser.Scene, c: Phaser.GameObjects.Container, style: TownMapStyle, x: number, y: number, w: number, h: number, path: { x: number; y: number }[], seed: number): void {
  const L = LOOKS[style];
  const rng: Rng = seededRng(seed);
  const g = scene.add.graphics();
  c.add(g);
  g.fillStyle(L.base).fillRect(x, y, w, h);
  // grain en gros pixels
  const cell = 4;
  for (let k = 0; k < (w * h) / 90; k++) {
    g.fillStyle(rng() < 0.5 ? L.light : L.dark, 0.7).fillRect(x + Math.floor((rng() * w) / cell) * cell, y + Math.floor((rng() * h) / cell) * cell, cell, cell);
  }
  // taches organiques
  for (let k = 0; k < 9; k++) {
    const bx = x + rng() * w;
    const by = y + rng() * h;
    const col = L.blobs[k % L.blobs.length];
    for (let j = 0; j < 5; j++) g.fillStyle(col, 0.85).fillCircle(bx + (rng() - 0.5) * 50, by + (rng() - 0.5) * 34, 14 + rng() * 22);
  }

  // éléments propres à chaque monde
  const near = (px: number, py: number, d: number) => {
    for (let i = 1; i < path.length; i++) if (segDist(px, py, path[i - 1].x, path[i - 1].y, path[i].x, path[i].y) < d) return true;
    return false;
  };
  if (style === 'prairie' || style === 'desert') {
    // étang / oasis
    const px = x + w * (0.25 + rng() * 0.5);
    const py = y + h * (0.25 + rng() * 0.5);
    if (!near(px, py, 50)) {
      g.fillStyle(0x2a6cb0).fillEllipse(px, py, 74, 40);
      g.fillStyle(0x4c9ce2).fillEllipse(px, py, 66, 32);
      g.fillStyle(0xeaffff, 0.6).fillRect(px - 14, py - 6, 10, 2);
    }
  }
  if (style === 'desert') {
    // ondulations des dunes
    for (let k = 0; k < 14; k++) {
      const dx = x + rng() * w;
      const dy = y + rng() * h;
      for (let i = 0; i < 18; i++) g.fillStyle(0xc9a35a, 0.8).fillRect(dx + i * 2, dy + Math.round(Math.sin(i / 3) * 3), 2, 2);
    }
  }
  if (style === 'ocean') {
    // îles sous chaque étape + quelques îlots
    const isle = (ix: number, iy: number, r: number) => {
      g.fillStyle(0xeaffff, 0.5).fillEllipse(ix, iy, r * 2.5, r * 1.7);
      g.fillStyle(0xe8d898).fillEllipse(ix, iy, r * 2.2, r * 1.4);
      g.fillStyle(0x7ccf6a).fillEllipse(ix, iy - r * 0.15, r * 1.4, r * 0.8);
    };
    for (const p of path) isle(p.x, p.y, 16);
    for (let k = 0; k < 5; k++) {
      const ix = x + 30 + rng() * (w - 60);
      const iy = y + 30 + rng() * (h - 60);
      if (!near(ix, iy, 40)) isle(ix, iy, 10 + rng() * 10);
    }
  }
  if (style === 'centrale') {
    // dalles de métal et câbles jaunes
    g.lineStyle(1, 0x2e333d, 0.8);
    for (let gx = x; gx < x + w; gx += 32) g.lineBetween(gx, y, gx, y + h);
    for (let gy = y; gy < y + h; gy += 32) g.lineBetween(x, gy, x + w, gy);
    for (let k = 0; k < 3; k++) {
      const cy = y + h * (0.2 + k * 0.3);
      g.lineStyle(3, 0x1a1e25).beginPath();
      g.lineStyle(2, 0xffcb05, 0.8).beginPath();
      for (let i = 0; i <= 40; i++) {
        const px = x + (w * i) / 40;
        const py = cy + Math.sin(i / 3 + k) * 8;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.strokePath();
    }
  }
  if (style === 'volcan') {
    // rivières de lave
    for (let k = 0; k < 3; k++) {
      let px = x + rng() * w;
      let py = y;
      const pts: [number, number][] = [];
      while (py < y + h) {
        pts.push([px, py]);
        px += (rng() - 0.5) * 50;
        py += 24 + rng() * 20;
      }
      for (const [lw, col] of [
        [9, 0x3a1a10],
        [6, 0xd8601c],
        [2, 0xffc04a],
      ] as const) {
        g.lineStyle(lw, col).beginPath();
        pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
        g.strokePath();
      }
    }
  }
  if (style === 'antre') {
    // bassins lumineux
    for (let k = 0; k < 3; k++) {
      const px = x + 40 + rng() * (w - 80);
      const py = y + 40 + rng() * (h - 80);
      if (near(px, py, 40)) continue;
      g.fillStyle(0x15131c).fillEllipse(px, py, 60, 30);
      g.fillStyle(0x0e5a6a).fillEllipse(px, py, 52, 24);
      g.fillStyle(0x26c6da, 0.7).fillEllipse(px - 6, py - 3, 20, 6);
    }
  }
  if (style === 'tour') {
    // nappes de brume
    for (let k = 0; k < 8; k++) g.fillStyle(0xd1c4e9, 0.12).fillEllipse(x + rng() * w, y + rng() * h, 90 + rng() * 60, 26 + rng() * 20);
  }
  if (style === 'ligue') {
    // dallage doré, colonnes de part et d'autre de chaque arène
    g.lineStyle(1, 0xffcb05, 0.18);
    for (let gx = x; gx < x + w; gx += 24) g.lineBetween(gx, y, gx, y + h);
    for (let gy = y; gy < y + h; gy += 24) g.lineBetween(x, gy, x + w, gy);
    for (const p of path) {
      g.fillStyle(0xb71c1c, 0.9).fillRect(p.x - 30, p.y + 14, 60, 10);
      for (const dx of [-44, 44]) c.add(scene.add.image(p.x + dx, p.y + 18, 'tm_pillar').setOrigin(0.5, 1));
    }
  }

  // grille discrète de la « Carte de la Ville »
  g.lineStyle(1, 0x000000, 0.06);
  for (let gx = x; gx < x + w; gx += 8) g.lineBetween(gx, y, gx, y + h);
  for (let gy = y; gy < y + h; gy += 8) g.lineBetween(x, gy, x + w, gy);

  // icônes de décor, loin de la route
  const total = L.icons.reduce((s, [, n]) => s + n, 0);
  const count = Math.round(((w * h) / 2600) * L.density);
  const placed: [number, number][] = [];
  for (let tries = 0; placed.length < count && tries < count * 20; tries++) {
    const px = x + 14 + rng() * (w - 28);
    const py = y + 16 + rng() * (h - 28);
    if (near(px, py, 26) || placed.some(([a, b]) => Math.hypot(a - px, b - py) < 20)) continue;
    let r = rng() * total;
    let key = L.icons[0][0];
    for (const [k, n] of L.icons) {
      r -= n;
      if (r < 0) {
        key = k;
        break;
      }
    }
    placed.push([px, py]);
    c.add(scene.add.image(px, py, key).setOrigin(0.5, 1));
  }
}
