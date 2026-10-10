import Phaser from 'phaser';

/**
 * Petit reflet qui balaie une icône à intervalles réguliers (objets et attaques évolués).
 * Invisible entre deux passages.
 */
export function addGlint(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, x0: number, x1: number, y: number, h: number, every = 1800): void {
  const glint = scene.add.rectangle(x0, y, Math.max(3, h / 10), h, 0xffffff, 0).setAngle(20);
  parent.add(glint);
  const sweep = () => {
    if (!glint.active) return;
    glint.setPosition(x0, y).setAlpha(0.6);
    scene.tweens.add({ targets: glint, x: x1, alpha: 0, duration: 600, ease: 'Sine.easeIn' });
  };
  sweep();
  const timer = scene.time.addEvent({ delay: every, loop: true, callback: sweep });
  glint.once(Phaser.GameObjects.Events.DESTROY, () => timer.remove());
}
