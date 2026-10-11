import Phaser from 'phaser';
import { seededRng } from '../utils/random';
import { toCss } from './color';
import { P } from './uiKit';
import { VIEW } from '../ui/view';

/**
 * Décors pixel art générés au démarrage (en « gros pixels » de P×P) :
 * ciel au crépuscule, montagnes, nuages, hautes herbes, motifs de fond des menus.
 */
type Ctx = CanvasRenderingContext2D;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx, put: (c: number, x: number, y: number, ww?: number, hh?: number) => void) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * P, h * P);
  if (!tex) return;
  const ctx = tex.getContext();
  const put = (c: number, x: number, y: number, ww = 1, hh = 1) => {
    ctx.fillStyle = toCss(c);
    ctx.fillRect(x * P, y * P, ww * P, hh * P);
  };
  draw(ctx, put);
  tex.refresh();
}

/** Bandes de couleur du ciel, du haut vers le bas (crépuscule). */
const SKY = [0x16133a, 0x1e1a4a, 0x2a2160, 0x3c2a74, 0x55327e, 0x79397f, 0xa3447a, 0xcf5a6c, 0xec7c5c, 0xf6a25a];

export function generateBackdrops(scene: Phaser.Scene): void {
  const W = 480;
  // Ciel en bandes, avec étoiles en haut
  canvas(scene, 'bg_sky', W, 270, (_ctx, put) => {
    const band = 18;
    SKY.forEach((c, i) => put(c, 0, i * band, W, band + 1));
    // transition tramée entre les bandes
    for (let i = 1; i < SKY.length; i++) {
      for (let x = 0; x < W; x++) if (x % 2 === 0) put(SKY[i], x, i * band - 1);
    }
    put(SKY[SKY.length - 1], 0, SKY.length * band, W, 270);
    const rng = seededRng(42);
    for (let k = 0; k < 90; k++) {
      const x = Math.floor(rng() * W);
      const y = Math.floor(rng() * 80);
      put(rng() < 0.2 ? 0xfff3b0 : 0xd9d4ff, x, y);
    }
    // soleil couchant
    for (let y = -16; y <= 16; y++) {
      for (let x = -16; x <= 16; x++) {
        if (x * x + y * y <= 256 && (y % 3 !== 0 || y < -6)) put(y < -4 ? 0xffd27a : 0xffb35c, 360 + x, 168 + y);
      }
    }
  });

  // Montagnes (deux plans), se répètent horizontalement
  const ridge = (key: string, h: number, base: number, amp: number, col: number, top: number, seed: number) => {
    canvas(scene, key, W, h, (_ctx, put) => {
      const rng = seededRng(seed);
      let y = base;
      const heights: number[] = [];
      for (let x = 0; x < W; x++) {
        y += (rng() - 0.5) * amp;
        y = Phaser.Math.Clamp(y, 8, h - 10);
        heights.push(y);
      }
      // raccord des bords pour la répétition
      for (let x = 0; x < 40; x++) heights[W - 40 + x] = heights[W - 40 + x] + ((heights[0] - heights[W - 40 + x]) * x) / 40;
      heights.forEach((hy, x) => {
        put(col, x, Math.round(hy), 1, h);
        put(top, x, Math.round(hy), 1, 1);
      });
    });
  };
  ridge('bg_mount_far', 90, 40, 3.2, 0x3a2862, 0x5a3f86, 7);
  ridge('bg_mount_near', 80, 46, 2.4, 0x23193f, 0x3b2a63, 21);

  // Nuage
  canvas(scene, 'bg_cloud', 48, 14, (_ctx, put) => {
    const blobs: [number, number, number][] = [
      [10, 9, 6],
      [20, 6, 8],
      [32, 8, 7],
      [40, 10, 5],
    ];
    for (let y = 0; y < 14; y++) {
      for (let x = 0; x < 48; x++) {
        const inside = blobs.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r) && y < 13;
        if (inside) put(y < 6 ? 0xffd8d0 : y < 10 ? 0xf0b6c0 : 0xc78aa8, x, y);
      }
    }
  });

  // Prairie au premier plan : herbe et « hautes herbes » comme dans les jeux Pokémon
  canvas(scene, 'bg_meadow', 64, 48, (_ctx, put) => {
    put(0x2f6b3a, 0, 0, 64, 48);
    const rng = seededRng(5);
    for (let k = 0; k < 120; k++) put(rng() < 0.5 ? 0x3a7d45 : 0x285c33, Math.floor(rng() * 64), Math.floor(rng() * 48));
    // touffes de hautes herbes
    for (const [tx, ty] of [
      [4, 6],
      [24, 2],
      [44, 8],
      [14, 26],
      [36, 30],
      [56, 24],
    ]) {
      for (let i = 0; i < 4; i++) {
        const x = tx + i * 2;
        put(0x1e4a28, x, ty + 6, 2, 1);
        put(0x4f9b54, x, ty + 1 + (i % 2), 1, 5);
        put(0x77c46c, x, ty + (i % 2), 1, 2);
        put(0x2f6b3a, x + 1, ty + 3, 1, 3);
      }
    }
  });

  // Motif de fond des menus : petites Poké Balls en filigrane, sur une trame en diagonale
  canvas(scene, 'bg_pattern', 32, 32, (_ctx, put) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if ((x + y) % 8 === 0) put(0xffffff, x, y);
    const ball = (cx: number, cy: number) => {
      for (let y = -4; y <= 4; y++) {
        for (let x = -4; x <= 4; x++) {
          const d = x * x + y * y;
          if (d <= 16 && d >= 9) put(0xffffff, cx + x, cy + y);
          if (y === 0 && Math.abs(x) <= 4) put(0xffffff, cx + x, cy + y);
        }
      }
    };
    ball(8, 8);
    ball(24, 24);
  });
}

/**
 * Fond commun des écrans de menu : dégradé sombre teinté + motif Poké Ball qui défile.
 * Renvoie le motif (pour l'animer si besoin).
 */
export function menuBackdrop(scene: Phaser.Scene, top: number, bottom: number): Phaser.GameObjects.TileSprite {
  const { width, height } = VIEW;
  const g = scene.add.graphics();
  const bands = 12;
  for (let i = 0; i < bands; i++) {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.IntegerToColor(top),
      Phaser.Display.Color.IntegerToColor(bottom),
      bands - 1,
      i,
    );
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(0, (i * height) / bands, width, height / bands + 1);
  }
  const pattern = scene.add.tileSprite(0, 0, width, height, 'bg_pattern').setOrigin(0).setAlpha(0.05);
  scene.tweens.add({ targets: pattern, tilePositionX: 64, tilePositionY: 64, duration: 6000, repeat: -1 });
  return pattern;
}
