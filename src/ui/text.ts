import Phaser from 'phaser';

/** Police pixel art (Google Fonts), avec une police système de secours. */
export const FONT = '"Pixelify Sans", "Trebuchet MS", "Segoe UI", Verdana, sans-serif';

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
  return scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    fontStyle: 'bold',
    color,
    stroke: '#10121a',
    strokeThickness: Math.max(2, Math.round(size / 5)),
    ...extra,
  });
}
