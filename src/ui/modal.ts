import Phaser from 'phaser';
import { panel, UI } from '../gfx/uiKit';
import { Button } from './Button';
import { label } from './text';
import { fullScreenRect, VIEW } from './view';

/** Texte sombre des fenêtres claires. */
export const DARK = { strokeThickness: 0 };
export const SOFT = '#5b6fa6';

/** Réduit un texte trop large pour sa place. */
export function fit<T extends Phaser.GameObjects.Text>(t: T, width: number): T {
  return t.setScale(Math.min(1, width / Math.max(1, t.width)));
}

/** Pastille rouge avec un nombre (récompenses à récupérer). */
export function badge(scene: Phaser.Scene, x: number, y: number, n: number, r = 10): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(UI.ink).fillCircle(0, 0, r);
  g.fillStyle(0xe53935).fillCircle(0, 0, r - 2);
  const t = label(scene, 0, -1, n > 99 ? '99+' : `${n}`, 11, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
  scene.tweens.add({ targets: g, alpha: 0.6, duration: 500, yoyo: true, repeat: -1 });
  return scene.add.container(x, y, [g, t]);
}

export interface Modal {
  /** Contenu à redessiner (sous le titre). */
  body: Phaser.GameObjects.Container;
  x: number;
  y: number;
  close: () => void;
}

/**
 * Fenêtre claire au centre de l'écran, au-dessus du menu : titre, croix, clic à côté ou Échap pour fermer.
 * `backdrop` : décor plein écran derrière la fenêtre, à la place du voile sombre (il disparaît avec elle) ; un clic à
 * côté ne ferme alors pas la fenêtre.
 */
export function openModal(scene: Phaser.Scene, title: string, w: number, h: number, onClose?: () => void, backdrop?: Phaser.GameObjects.Container): Modal {
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  const root = scene.add.container(0, 0).setDepth(300);
  const shield = fullScreenRect(scene, 0x080a14, backdrop ? 0.001 : 0.6).setInteractive();
  if (backdrop) root.add(backdrop);
  root.add([shield, panel(scene, x, y, w, h, 'light').setInteractive()]);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    scene.input.keyboard?.off('keydown-ESC', close);
    root.destroy();
    onClose?.();
  };
  // seulement un vrai clic à côté : un doigt parti de la fenêtre (défilement) et relevé dehors ne ferme rien
  let armed = false;
  scene.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => (armed = over[0] === shield), root);
  root.once('destroy', () => scene.input?.off('pointerdown', undefined, root));
  if (!backdrop) shield.on('pointerup', () => armed && close());
  scene.input.keyboard?.on('keydown-ESC', close);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.keyboard?.off('keydown-ESC', close));
  root.add(label(scene, x + w / 2, y + 24, title, 20, '#c62828', DARK).setOrigin(0.5));
  root.add(new Button(scene, x + w - 30, y + 24, '✕', close, 38, 32, 'dark'));
  const body = scene.add.container(0, 0);
  root.add(body);
  return { body, x, y, close };
}
