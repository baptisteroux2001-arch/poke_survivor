import Phaser from 'phaser';
import { GAME } from '../config/game.config';

/**
 * Résolution interne : le jeu est mis en page en 960×540 (VIEW), mais dessiné en ×RES
 * (1920×1080) pour que le texte et le pixel art restent nets une fois l'image
 * mise à la taille de la fenêtre. Chaque scène zoome sa caméra de ×RES.
 */
export const RES = 2;

/** Taille de mise en page de tous les écrans (coordonnées utilisées partout). */
export const VIEW = { width: GAME.width, height: GAME.height } as const;

/**
 * Écran réel, en coordonnées de mise en page. Sur ordinateur : 960×540, comme VIEW.
 * Dans la version téléphone, l'écran est plus large (format 19,5:9…) : les menus restent dans la zone
 * centrale 960×540 (VIEW) et leurs fonds débordent sur les côtés (de `left` à `left + width`), le jeu
 * montre plus de terrain et le HUD se cale sur les vrais bords de l'écran.
 */
export const SCREEN = { width: VIEW.width as number, left: 0 };

/** Largeur réelle de l'écran (au lancement du jeu, version téléphone). */
export function setScreenWidth(width: number): void {
  SCREEN.width = width;
  SCREEN.left = -(width - VIEW.width) / 2;
}

/** Caméra d'un écran fixe (menus, HUD…) : zoom ×RES, cadrée sur la zone 960×540. */
export function setupView(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(RES).centerOn(VIEW.width / 2, VIEW.height / 2);
}

/** Voile ou fond plein écran (côtés compris dans la version téléphone). */
export function fullScreenRect(scene: Phaser.Scene, color: number, alpha = 1): Phaser.GameObjects.Rectangle {
  return scene.add.rectangle(SCREEN.left, 0, SCREEN.width, VIEW.height, color, alpha).setOrigin(0);
}
