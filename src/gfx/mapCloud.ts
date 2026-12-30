import Phaser from 'phaser';
import { toCss } from './color';
import { P } from './uiKit';

/** Petit nuage de brume (`rg_cloud`) : îles et étages pas encore découverts, ambiance de la Ligue. */
export function generateMapCloud(scene: Phaser.Scene): void {
  if (!scene.textures.exists('rg_cloud')) {
    const t = scene.textures.createCanvas('rg_cloud', 30 * P, 13 * P);
    if (t) {
      const ctx = t.getContext();
      const blobs: [number, number, number][] = [[7, 8, 5], [14, 6, 6.5], [22, 8, 5.5]];
      for (let y = 0; y < 13; y++)
        for (let x = 0; x < 30; x++) {
          const inside = blobs.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r) && y < 12;
          if (!inside) continue;
          ctx.fillStyle = toCss(y < 6 ? 0xffffff : y < 9 ? 0xe4ecf8 : 0xc4d0e4);
          ctx.fillRect(x * P, y * P, P, P);
        }
      t.refresh();
    }
  }
}
