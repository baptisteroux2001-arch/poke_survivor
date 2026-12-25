import Phaser from 'phaser';
import { sfx } from '../gfx/sfx';
import { panel, UI } from '../gfx/uiKit';
import { takeNewlyReached, tierTitle } from '../meta/achievements';
import { fit } from './modal';
import { label } from './text';

/**
 * Annonce les paliers de succès atteints depuis la dernière fois : petit panneau qui glisse en haut à gauche,
 * puis repart. Les pièces se récupèrent dans l'écran Succès.
 */
export function achievementToast(scene: Phaser.Scene, delay = 600): void {
  const list = takeNewlyReached();
  if (!list.length) return;
  const first = list[0];
  const w = 300;
  const box = scene.add.container(-w - 20, 56).setDepth(1000);
  box.add(panel(scene, 0, 0, w, 66, 'light'));
  const g = scene.add.graphics();
  g.fillStyle(UI.ink).fillCircle(30, 33, 18);
  g.fillStyle(0xf0a020).fillCircle(30, 33, 16);
  box.add(g);
  box.add(label(scene, 30, 32, '★', 20, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5));
  box.add(label(scene, 56, 9, 'SUCCÈS DÉBLOQUÉ !', 13, '#b07800', { strokeThickness: 0 }));
  const more = list.length > 1 ? `  (+${list.length - 1})` : '';
  box.add(label(scene, 56, 27, `${tierTitle(first.family, first.tier)}${more}`, 15, UI.textDark, { strokeThickness: 0 }));
  box.add(fit(label(scene, 56, 46, 'Récupère tes pièces dans « Succès »', 11, '#5b6fa6', { strokeThickness: 0 }), w - 66));
  scene.tweens.chain({
    targets: box,
    tweens: [
      { x: 10, duration: 420, delay, ease: 'Back.easeOut', onStart: () => sfx.fanfare(false) },
      { x: -w - 20, duration: 380, delay: 3200, ease: 'Quad.easeIn' },
    ],
    onComplete: () => box.destroy(),
  });
}
