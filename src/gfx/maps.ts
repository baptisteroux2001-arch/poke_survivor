import Phaser from 'phaser';
import { toCss } from './color';
import { P } from './uiKit';

/** Petits dessins de combat générés au démarrage : coffre, aimant, brume, bulle, projectile de boss. (Sols et décors : gfx/neo.ts) */
type Put = (c: number, x: number, y: number, w?: number, h?: number) => void;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (put: Put, ctx: CanvasRenderingContext2D) => void, px = P): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * px, h * px);
  if (!tex) return;
  const ctx = tex.getContext();
  const put: Put = (c, x, y, ww = 1, hh = 1) => {
    ctx.fillStyle = toCss(c);
    ctx.fillRect(Math.round(x) * px, Math.round(y) * px, ww * px, hh * px);
  };
  draw(put, ctx);
  tex.refresh();
}

/** Dessine une forme à partir de lignes de caractères (palette : caractère → couleur). */
function sprite(put: Put, rows: string[], pal: Record<string, number>, ox = 0, oy = 0): void {
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const c = pal[ch];
      if (c !== undefined) put(c, ox + x, oy + y);
    }),
  );
}

export function generateMapTextures(scene: Phaser.Scene): void {
  // dessinés en vrais pixels puis affichés ×2, comme les gemmes et les pièces
  const pal = { k: 0x3a2008, b: 0x9a5a22, B: 0x6e3c14, H: 0xc8823c, g: 0xffcb05, G: 0xc79100, l: 0xfff3b0, Y: 0xfff3b0, y: 0xffd54f };
  canvas(
    scene,
    'chest',
    12,
    10,
    (put) => sprite(put, ['.kkkkkkkkkk.', 'kbHbbggbbHbk', 'kbbbbggbbbbk', 'kBBBBggBBBBk', 'kgggggllgggk', 'kbbbbgllbbbk', 'kbbbbggbbbbk', 'kbbbbggbbbbk', 'kBBBBGGBBBBk', '.kkkkkkkkkk.'], pal),
    1,
  );
  canvas(
    scene,
    'chest_open',
    12,
    11,
    (put) => sprite(put, ['.kkkkkkkkkk.', 'kbHbbggbbHbk', 'kBBBBggBBBBk', '.kkkkkkkkkk.', 'kYYYYYYYYYYk', 'kyYyyYyyYyyk', 'kggggggggggk', 'kbbbbbbbbbbk', 'kbbbbbbbbbbk', 'kBBBBBBBBBBk', '.kkkkkkkkkk.'], pal),
    1,
  );
  canvas(
    scene,
    'magnet',
    10,
    9,
    (put) =>
      sprite(
        put,
        ['kkkk..kkkk', 'kswk..kswk', 'kssk..kssk', 'krhk..krhk', 'krrk..krrk', 'krrk..krrk', 'krrrkkrrrk', '.krrrrrrk.', '..kkkkkk..'],
        { k: 0x2a1010, s: 0xc9d3e6, w: 0xffffff, r: 0xe53935, h: 0xff8a80 },
      ),
    1,
  );
  // nappe de brume douce (ambiance Tour Hantée)
  if (!scene.textures.exists('fog')) {
    const t = scene.textures.createCanvas('fog', 64, 64)!;
    const c = t.getContext();
    const grad = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 64, 64);
    t.refresh();
  }
  // bulle (ambiance Océan)
  canvas(scene, 'bubble', 5, 5, (put) => sprite(put, ['.www.', 'wH..w', 'w...w', 'w...w', '.www.'], { w: 0xffffff, H: 0xffffff }), 1);
  // projectile de boss (blanc, teinté selon le type du boss)
  canvas(
    scene,
    'enemy_orb',
    8,
    8,
    (put) => sprite(put, ['..gggg..', '.gwwwwg.', 'gwwWWwwg', 'gwWWWWwg', 'gwWWWWwg', 'gwwWWwwg', '.gwwwwg.', '..gggg..'], { g: 0x8a8a8a, w: 0xd8d8d8, W: 0xffffff }),
    1,
  );
}
