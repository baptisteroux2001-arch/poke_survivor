import Phaser from 'phaser';
import type { Look } from '../config/prestige.config';
import { save } from '../meta/save';
import { shinyKey, shinySparkle } from './shiny';
import { creatureKey } from './textures';

/**
 * Apparences des Pokémon. L'Obsidienne et la Prismatique (prestiges) sont recolorées à partir du sprite normal,
 * en plusieurs images : un reflet qui balaie la pierre noire, un arc-en-ciel qui défile.
 */
const FRAMES: Record<'obsidienne' | 'prismatique', number> = { obsidienne: 12, prismatique: 14 };
/** Durée d'une image, et pause entre deux reflets de l'Obsidienne (ms). */
const STEP = { obsidienne: 55, prismatique: 90 };
const PAUSE = 1500;

/** Pierre noire : couleur selon la clarté du dessin d'origine (0 à 1). */
const STONE: [number, number[]][] = [
  [0, [6, 6, 11]],
  [0.35, [22, 21, 34]],
  [0.65, [50, 47, 74]],
  [0.86, [98, 94, 140]],
  [1, [196, 200, 240]],
];

function ramp(t: number): number[] {
  for (let i = 1; i < STONE.length; i++) {
    const [b, cb] = STONE[i];
    const [a, ca] = STONE[i - 1];
    if (t <= b) return ca.map((v, k) => v + ((cb[k] - v) * (t - a)) / (b - a));
  }
  return STONE[STONE.length - 1][1];
}

/** Texture d'une apparence ; `frame` : image de l'animation (0 : au repos). */
export function lookKey(scene: Phaser.Scene, id: string, look: Look, frame = 0): string {
  const base = creatureKey(id);
  if (look === 'normal') return base;
  if (look === 'shiny') return shinyKey(scene, id);
  const key = `${base}_${look}_${frame}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get(base).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const c = document.createElement('canvas');
  const w = (c.width = src.width);
  const h = (c.height = src.height);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 100;
  const lum = (i: number) => (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
  // clarté ramenée de 0 à 1 pour ce Pokémon : un Pokémon sombre brille autant qu'un clair
  let min = 1;
  let max = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100) (min = Math.min(min, lum(i))), (max = Math.max(max, lum(i)));
  const n = FRAMES[look];
  const out = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!d[i + 3]) continue;
      const t = (lum(i) - min) / Math.max(0.05, max - min);
      const u = (x + y) / (w + h);
      let rgb: number[];
      if (look === 'obsidienne') {
        // bord éclairé : la silhouette noire reste lisible sur les cartes sombres
        const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
        rgb = edge ? [104, 98, 156] : ramp(t);
        if (frame) {
          const band = Math.max(0, 1 - Math.abs(u - (frame / n) * 1.3 + 0.12) / 0.085);
          rgb = rgb.map((v, k) => v + ([222, 226, 255][k] - v) * band * 0.75);
        }
      } else {
        const hue = (u * 1.15 + (x - y) / (w + h) / 5 - frame / n + 2) % 1;
        const o = Phaser.Display.Color.HSVToRGB(hue, 0.78 - 0.48 * t * t, 0.3 + 0.7 * Math.pow(t, 0.7)) as Phaser.Types.Display.ColorObject;
        rgb = [o.r, o.g, o.b];
      }
      for (let k = 0; k < 3; k++) out[i + k] = rgb[k];
    }
  d.set(out);
  ctx.putImageData(img, 0, 0);
  scene.textures.addCanvas(key, c);
  return key;
}

/** Toutes les images d'une apparence (pour la planche de la partie). */
export function lookFrames(scene: Phaser.Scene, id: string, look: Look): string[] {
  if (look === 'normal' || look === 'shiny') return [lookKey(scene, id, look)];
  return Array.from({ length: FRAMES[look] }, (_, f) => lookKey(scene, id, look, f));
}

/** Texture d'un Pokémon du joueur, avec l'apparence qu'il a choisie. */
export function ownedKey(scene: Phaser.Scene, id: string): string {
  return lookKey(scene, id, save.look(id));
}

/** Anime l'apparence d'un Pokémon : étoiles du shiny, reflet de l'Obsidienne, arc-en-ciel. S'arrête quand l'image est détruite. */
export function animateLook(scene: Phaser.Scene, target: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, id: string, look: Look, sparkle: { every?: number; burst?: number } = {}): void {
  if (look === 'normal') return;
  if (look === 'shiny' || look === 'prismatique') shinySparkle(scene, target, sparkle);
  if (look === 'shiny') return;
  const n = FRAMES[look];
  const rest = look === 'obsidienne' ? Math.round(PAUSE / STEP.obsidienne) : 0;
  let f = 0;
  const ev = scene.time.addEvent({
    delay: STEP[look],
    loop: true,
    callback: () => {
      if (!target.scene) {
        ev.remove();
        return;
      }
      f = (f + 1) % (n + rest);
      target.setTexture(lookKey(scene, id, look, f < n ? f : 0));
    },
  });
}
