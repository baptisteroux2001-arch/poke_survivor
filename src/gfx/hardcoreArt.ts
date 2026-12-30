import Phaser from 'phaser';
import { originalImage } from './textures';

/**
 * Version Hardcore d'un trophée (les badges Hardcore ont leurs propres dessins, `hc_badge_…`) : le dessin est refondu dans la lave (noir volcanique,
 * rouge, orange, or en fusion) en gardant un peu de sa couleur d'origine, avec une lueur orangée tout autour.
 * Créée à la demande, une seule fois : `hc_<clé>`. Même taille d'affichage que l'original (la lueur déborde).
 */
const LAVA: [number, number][] = [
  [0, 0x14060a],
  [0.14, 0x3a0810],
  [0.32, 0x7a1016],
  [0.5, 0xc0301a],
  [0.68, 0xf07a28],
  [0.84, 0xffc050],
  [1, 0xfff2b0],
];

function lava(l: number): [number, number, number] {
  for (let i = 1; i < LAVA.length; i++) {
    const [t1, c1] = LAVA[i];
    if (l <= t1) {
      const [t0, c0] = LAVA[i - 1];
      const k = (l - t0) / (t1 - t0);
      const ch = (s: number) => Math.round(((c0 >> s) & 255) * (1 - k) + ((c1 >> s) & 255) * k);
      return [ch(16), ch(8), ch(0)];
    }
  }
  const c = LAVA[LAVA.length - 1][1];
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}

/** Clé de la version Hardcore d'une texture (créée si besoin). */
export function hardcoreTexture(scene: Phaser.Scene, key: string): string {
  const out = `hc_${key}`;
  if (scene.textures.exists(out) || !scene.textures.exists(key)) return scene.textures.exists(out) ? out : key;
  const src = originalImage(scene, key);
  const w = src.width;
  const h = src.height;
  // un peu de marge pour la lueur
  const pad = 4;
  const tex = scene.textures.createCanvas(out, w + pad * 2, h + pad * 2);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.drawImage(src, pad, pad);
  const W = w + pad * 2;
  const H = h + pad * 2;
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const alpha = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) alpha[i] = d[i * 4 + 3];
  for (let i = 0; i < W * H; i++) {
    const a = alpha[i];
    if (a > 20) {
      const r = d[i * 4];
      const g = d[i * 4 + 1];
      const b = d[i * 4 + 2];
      const l = (0.3 * r + 0.55 * g + 0.15 * b) / 255;
      const [lr, lg, lb] = lava(Math.min(1, l * 1.1));
      // 22 % de la couleur d'origine : chaque badge garde un peu de son identité
      d[i * 4] = Math.round(lr * 0.78 + r * 0.22);
      d[i * 4 + 1] = Math.round(lg * 0.78 + g * 0.22);
      d[i * 4 + 2] = Math.round(lb * 0.78 + b * 0.22);
      continue;
    }
    // lueur : pixels vides proches du dessin
    const x = i % W;
    const y = Math.floor(i / W);
    let near = 0;
    for (let dy = -3; dy <= 3 && !near; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        if (alpha[yy * W + xx] > 20) {
          near = Math.max(near, 4 - Math.max(Math.abs(dx), Math.abs(dy)));
        }
      }
    if (near) {
      d[i * 4] = 255;
      d[i * 4 + 1] = near >= 3 ? 120 : 70;
      d[i * 4 + 2] = 20;
      d[i * 4 + 3] = [0, 60, 110, 170][near];
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
  // même échelle que l'original malgré la marge : on garde l'origine au centre, la lueur déborde
  return out;
}
