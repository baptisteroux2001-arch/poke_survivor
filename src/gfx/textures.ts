import Phaser from 'phaser';

/** Créatures qui ont une image dans public/sprites/. */
const customSprites = new Set<string>();

export function registerCustomSprite(id: string): void {
  customSprites.add(id);
}

export function hasCustomSprite(id: string): boolean {
  return customSprites.has(id);
}

/** Clé de texture d'une créature : l'image personnalisée si elle existe, sinon le placeholder. */
export function creatureKey(id: string): string {
  return customSprites.has(id) ? `sprite_${id}` : `ph_${id}`;
}

/** Met une créature à la taille voulue, quelle que soit la résolution de son image. */
export function fitToSize(obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, sizePx: number): void {
  const frame = obj.frame;
  obj.setScale(sizePx / Math.max(frame.width, frame.height));
}
