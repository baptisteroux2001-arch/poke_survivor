import Phaser from 'phaser';
import { GAME } from '../config/game.config';

/**
 * Résolution interne : le jeu est mis en page en 960×540 (VIEW), mais dessiné en ×RES
 * (1920×1080) pour que le texte et le pixel art restent nets une fois l'image
 * mise à la taille de la fenêtre. Chaque scène zoome sa caméra de ×RES.
 */
export const RES = 2;

/**
 * Taille de mise en page de tous les écrans (coordonnées utilisées partout) : 960×540 sur ordinateur.
 * Dans la version téléphone, la largeur suit le format de l'écran (voir `setScreenWidth`) : les menus
 * se mettent en page sur toute la largeur, sans bandes vides sur les côtés.
 */
export const VIEW: { width: number; readonly height: number } = { width: GAME.width, height: GAME.height };

/**
 * Écran réel, en coordonnées de mise en page : toujours égal à VIEW (`left` reste à 0).
 * Gardé pour les fonds et voiles plein écran, le terrain de jeu et le HUD.
 */
export const SCREEN = { width: VIEW.width as number, left: 0 };

/** Largeur réelle de l'écran (au lancement du jeu, version téléphone, avant la création des scènes). */
export function setScreenWidth(width: number): void {
  VIEW.width = width;
  SCREEN.width = width;
  SCREEN.left = 0;
}

/** Caméra d'un écran fixe (menus, HUD…) : zoom ×RES, cadrée sur la zone de mise en page. */
export function setupView(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(RES).centerOn(VIEW.width / 2, VIEW.height / 2);
}

/** Voile ou fond plein écran (côtés compris dans la version téléphone). */
export function fullScreenRect(scene: Phaser.Scene, color: number, alpha = 1): Phaser.GameObjects.Rectangle {
  return scene.add.rectangle(SCREEN.left, 0, SCREEN.width, VIEW.height, color, alpha).setOrigin(0);
}

/** Largeur d'origine des écrans dessinés au pixel près (960) : sur un téléphone large, ils restent centrés. */
export const DESIGN_W: number = GAME.width;

/** Bord gauche de l'écran dans les coordonnées d'un écran centré (`setupCenteredView`) : 0 sur ordinateur. */
export const designLeft = (): number => -(VIEW.width - DESIGN_W) / 2;

/**
 * Caméra d'un écran dessiné en 960 de large (cartes de l'Aventure…) : son contenu reste au centre,
 * l'écran va de `designLeft()` à `designLeft() + VIEW.width`.
 */
export function setupCenteredView(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(RES).centerOn(DESIGN_W / 2, VIEW.height / 2);
}

/** Décale de `dx` les objets ajoutés à la scène depuis `since` (taille de la liste d'affichage avant). */
export function shiftSince(scene: Phaser.Scene, since: number, dx: number): void {
  if (!dx) return;
  for (const o of scene.children.list.slice(since)) (o as unknown as { x: number }).x += dx;
}
