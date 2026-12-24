import Phaser from 'phaser';
import { PHONE } from './touch';
import { RES, VIEW } from './view';

/**
 * Police pixel art (Google Fonts), avec une police système de secours.
 * Les chiffres viennent de « Chiffres » (Jersey 10) et le C majuscule de « LettreC » (VT323), chargées
 * dans main.ts : ceux de Pixelify Sans se confondent (5 et S, 2 et 8, C et O). Le reste est en Pixelify Sans.
 */
export const FONT = '"Chiffres", "LettreC", "Pixelify Sans", "Trebuchet MS", "Segoe UI", Verdana, sans-serif';

/**
 * Taille d'un texte dans la version téléphone. Écran large (19,5:9, la plupart des téléphones récents) :
 * +2 sous 14 px, +1 jusqu'à 17 px, les titres ne changent pas. Écran 16:9 (iPhone 8, SE…) : moins de
 * place, seuls les plus petits textes prennent +1.
 */
export function phoneSize(size: number): number {
  if (!wide()) return size < 12 ? size + 1 : size;
  return size < 14 ? size + 2 : size < 18 ? size + 1 : size;
}

/** Écran de téléphone assez large pour des textes plus gros. */
const wide = (): boolean => VIEW.width >= 1080;

/** Taille à passer à `label` pour garder exactement `size` aussi dans la version téléphone (textes déjà serrés). */
export function keep(size: number): number {
  if (!PHONE) return size;
  if (!wide()) return size <= 11 ? size - 1 : size;
  return size <= 15 ? size - 2 : size <= 18 ? size - 1 : size;
}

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
  // version téléphone : les petits textes sont agrandis pour rester lisibles sur un petit écran
  if (PHONE) size = phoneSize(size);
  // symboles absents de la police (▶ ◀ ★ ✓…) : le téléphone les prend dans une autre police, plus haute ;
  // on les mesure aussi pour que le texte ne soit pas coupé en haut ou en bas (chaîne de mesure de Phaser + symboles)
  const sym = symbols(text);
  text = unligate(text);
  // et un peu de marge sur les côtés : ces symboles peuvent déborder de leur case (bord gauche coupé)
  if (sym && !extra.testString) extra = { padding: { x: 2 }, ...extra, testString: `|M\u00c3\u2030qgy${sym}` };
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

/** La police colle « fi » et « fl » en un seul signe qui ressemble à un A (« finir » → « Anir ») : un séparateur invisible les garde lisibles. */
const unligate = (text: string): string => text.replace(/f(?=[fil])/g, 'f\u200c');

/** Caractères hors de la police pixel art (flèches, étoiles, coches…) présents dans `text`. */
function symbols(text: string): string {
  return [...new Set(text.match(/[^\u0000-\u024f\u2000-\u206f\u20ac]/gu) ?? [])].join('');
}
