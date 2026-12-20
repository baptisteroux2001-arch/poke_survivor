import Phaser from 'phaser';
import { toCss } from './color';
import { P } from './uiKit';
import { SCREEN, VIEW } from '../ui/view';

/**
 * Motif de fond des menus (en « gros pixels » de P×P), généré au démarrage.
 * Le décor de l'écran titre est dans titleBackdrop.ts.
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

export function generateBackdrops(scene: Phaser.Scene): void {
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
  const { height } = VIEW;
  const g = scene.add.graphics();
  const bands = 12;
  for (let i = 0; i < bands; i++) {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.IntegerToColor(top),
      Phaser.Display.Color.IntegerToColor(bottom),
      bands - 1,
      i,
    );
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(SCREEN.left, (i * height) / bands, SCREEN.width, height / bands + 1);
  }
  // côtés compris (version téléphone, écran plus large que la zone 960×540)
  const pattern = scene.add.tileSprite(SCREEN.left, 0, SCREEN.width, height, 'bg_pattern').setOrigin(0).setAlpha(0.05);
  scene.tweens.add({ targets: pattern, tilePositionX: 64, tilePositionY: 64, duration: 6000, repeat: -1 });
  return pattern;
}
