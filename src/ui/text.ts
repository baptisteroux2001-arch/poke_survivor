import Phaser from 'phaser';
import { PHONE } from './touch';
import { RES } from './view';

/**
 * Police pixel art (Google Fonts), avec une police système de secours.
 * Les chiffres viennent de « Chiffres » (Jersey 10) et le C majuscule de « LettreC » (VT323), chargées
 * dans main.ts : ceux de Pixelify Sans se confondent (5 et S, 2 et 8, C et O). Le reste est en Pixelify Sans.
 */
export const FONT = '"Chiffres", "LettreC", "Pixelify Sans", "Trebuchet MS", "Segoe UI", Verdana, sans-serif';

/** Texte avec contour, lisible sur n'importe quel fond. */
export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size = 16,
  color = '#ffffff',
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  // version téléphone : les plus petits textes sont un peu agrandis pour rester lisibles sur un petit écran
  if (PHONE && size < 12) size = size + 1;
  return scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    fontStyle: 'bold',
    color,
    stroke: '#10121a',
    strokeThickness: Math.max(2, Math.round(size / 5)),
    // texte dessiné à la résolution interne : net malgré le zoom des caméras
    resolution: RES,
    ...extra,
  });
}
