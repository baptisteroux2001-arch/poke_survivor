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

/** Caméra d'un écran fixe (menus, HUD…) : zoom ×RES, cadrée sur la zone 960×540. */
export function setupView(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(RES).centerOn(VIEW.width / 2, VIEW.height / 2);
}
