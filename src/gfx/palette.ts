import type Phaser from 'phaser';
import { mix, shade } from './attackFx';

/** Tons des planches de scripts/dessiner-effets.py (W, L, M, D, K) → couleur : du blanc teinté à l'ombre profonde. */
function tones(color: number): [number, number][] {
  return [
    [255, mix(color, 0xffffff, 0.88)],
    [225, mix(color, 0xffffff, 0.45)],
    [180, color],
    [120, shade(color, 0.62)],
    [70, shade(color, 0.28)],
  ];
}

/**
 * Copie d'une planche d'effet coloriée avec une vraie palette (une simple teinte écraserait les blancs et les ombres).
 * Faite une fois par planche et par couleur ; renvoie le nom de la texture (images numérotées comme l'originale).
 */
export function paletteSheet(scene: Phaser.Scene, sheet: string, w: number, h: number, frames: number, color: number): string {
  const key = `${sheet}_${color.toString(16)}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get(sheet).source[0];
  const tex = scene.textures.createCanvas(key, src.width, src.height);
  if (!tex) return sheet;
  const ctx = tex.getContext();
  ctx.drawImage(src.image as CanvasImageSource, 0, 0);
  const img = ctx.getImageData(0, 0, src.width, src.height);
  const pal = tones(color);
  for (let i = 0; i < img.data.length; i += 4) {
    if (!img.data[i + 3]) continue;
    const v = img.data[i];
    const c = pal.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))[1];
    img.data[i] = (c >> 16) & 255;
    img.data[i + 1] = (c >> 8) & 255;
    img.data[i + 2] = c & 255;
  }
  ctx.putImageData(img, 0, 0);
  const cols = Math.floor(src.width / w);
  for (let f = 0; f < frames; f++) tex.add(f, 0, (f % cols) * w, Math.floor(f / cols) * h, w, h);
  tex.refresh();
  return key;
}
