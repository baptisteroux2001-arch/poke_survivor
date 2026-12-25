import Phaser from 'phaser';
import { GAME } from '../config/game.config';

/** Créatures dont l'image vient de public/sprites/pokemon/ (déjà convertie, à l'échelle du pixel art). */
const pokemonSprites = new Set<string>();
/** Créatures qui ont une image personnalisée dans public/sprites/<id>.png. */
const customSprites = new Set<string>();

export function registerPokemonSprite(id: string): void {
  pokemonSprites.add(id);
}

export function registerCustomSprite(id: string): void {
  customSprites.add(id);
}

export function hasPokemonSprite(id: string): boolean {
  return pokemonSprites.has(id);
}

/** Clé de texture d'une créature : sprite Pokémon, image personnalisée, sinon placeholder. */
export function creatureKey(id: string): string {
  if (pokemonSprites.has(id)) return `pk_${id}`;
  return customSprites.has(id) ? `sprite_${id}` : `ph_${id}`;
}

/**
 * Dessin d'origine d'une texture, à recopier ou recolorer. Ne pas utiliser `getSourceImage()` pour ça : après une partie,
 * les textures affichées en jeu pointent vers la planche commune (voir gfx/atlas.ts), et elle renverrait toute la planche.
 */
export function originalImage(scene: Phaser.Scene, key: string): HTMLImageElement | HTMLCanvasElement {
  return scene.textures.get(key).source[0].image as HTMLImageElement | HTMLCanvasElement;
}

/** Met une image à la taille voulue (plus grand côté = sizePx), quelle que soit sa résolution. */
export function fitToSize(obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, sizePx: number): void {
  const frame = obj.frame;
  obj.setScale(sizePx / Math.max(frame.width, frame.height));
}

/**
 * Taille d'une créature en jeu. Les sprites Pokémon utilisent tous la même échelle
 * (les tailles relatives sont respectées) ; les placeholders sont ramenés à `placeholderSize`.
 */
export function sizeCreature(
  obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
  id: string,
  opts: { enemy?: boolean; scale?: number; placeholderSize: number },
): void {
  if (pokemonSprites.has(id)) {
    const s = opts.enemy ? GAME.sprites.enemyScale : GAME.sprites.pokemonScale;
    obj.setScale(s * (opts.scale ?? 1));
  } else {
    fitToSize(obj, opts.placeholderSize * (opts.scale ?? 1));
  }
}

/** true si l'image regarde vers la gauche (les placeholders sont symétriques : on les traite comme « droite »). */
export function facesLeft(id: string, facing?: 'left' | 'right'): boolean {
  if (!pokemonSprites.has(id)) return false;
  return (facing ?? GAME.sprites.defaultFacing) === 'left';
}
