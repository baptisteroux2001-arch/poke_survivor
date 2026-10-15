import Phaser from 'phaser';
import { panel, UI } from '../gfx/uiKit';
import { Button } from './Button';
import { label } from './text';
import { VIEW } from './view';

/** Petite Poké Ball pixel art (Graphics), centrée en (x, y). */
export function pokeballIcon(scene: Phaser.Scene, x: number, y: number, r = 9): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(UI.ink).fillCircle(0, 0, r + 2);
  g.fillStyle(0xf5f5f5).fillCircle(0, 0, r);
  g.fillStyle(UI.red).slice(0, 0, r, Math.PI, 0, false).fillPath();
  g.fillStyle(UI.ink).fillRect(-r, -1.5, r * 2, 3);
  g.fillStyle(UI.ink).fillCircle(0, 0, r * 0.38);
  g.fillStyle(0xffffff).fillCircle(0, 0, r * 0.22);
  return g;
}

/** Bannière de titre d'écran (en haut à gauche), teintée de la couleur de l'écran. */
export function titleBar(scene: Phaser.Scene, title: string, color: number, subtitle?: string, compact = false): number {
  // compact : cadre resserré quand des onglets suivent le titre (carte de l'Aventure)
  const t = label(scene, 52, 26, title, compact ? 21 : 26, '#ffffff', { stroke: '#10121a', strokeThickness: 5 }).setOrigin(0, 0.5);
  const w = compact ? t.width + 64 : Math.max(220, t.width + 76);
  panel(scene, 6, 4, w, 46, 'card', color);
  scene.children.bringToTop(t);
  pokeballIcon(scene, 30, 26, 10);
  if (subtitle) label(scene, w + 18, 26, subtitle, 13, UI.textDim).setOrigin(0, 0.5);
  return w;
}

/** Badge de pièces (en haut à droite) ; renvoie le texte pour le mettre à jour. */
export function coinsBadge(scene: Phaser.Scene, rightX: number, y: number): Phaser.GameObjects.Text {
  const w = 132;
  panel(scene, rightX - w, y, w, 34, 'light');
  scene.add.image(rightX - w + 20, y + 17, 'coin').setScale(3);
  return label(scene, rightX - 14, y + 16, '', 17, UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0.5);
}

/** En-tête commun des écrans de menu : bannière de titre, pièces et bouton retour (Échap aussi). */
export function screenHeader(
  scene: Phaser.Scene,
  title: string,
  color: number,
  subtitle?: string,
  back: () => void = () => scene.scene.start('Menu'),
  backLabel = '◀ Menu',
  compact = false,
): Phaser.GameObjects.Text {
  const { width } = VIEW;
  titleBar(scene, title, color, subtitle, compact);
  const coins = coinsBadge(scene, width - 128, 10);
  new Button(scene, width - 62, 27, backLabel, back, 108, 36, 'dark');
  scene.input.keyboard!.on('keydown-ESC', back);
  return coins;
}
