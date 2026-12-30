import Phaser from 'phaser';
import { seededRng } from '../utils/random';
import { SCREEN, VIEW } from '../ui/view';
import { ensureGlowTexture } from './attackFx';

/**
 * Pose le décor animé de l'écran titre (profondeurs −100 à −88 : tout le reste passe devant).
 * Renvoie la ligne d'horizon (haut de la prairie) ; la horde de silhouettes se place à −91.
 */
export function titleBackdrop(scene: Phaser.Scene): { horizon: number } {
  ensureGlowTexture(scene);
  const { height } = VIEW;
  const L = SCREEN.left;
  const width = SCREEN.width;
  const R = L + width;
  const cx = L + width / 2;
  const x0 = cx - 640; // décors de 1280 px, centrés
  const k = Math.max(1, width / 1280);
  const pose = (key: string, depth: number, y = 0) => scene.add.image(cx, y, key).setOrigin(0.5, 0).setScale(k, 1).setDepth(depth);
  pose('neo_accueil_ciel', -100);

  // halo du soleil qui respire
  const glow = scene.add.image(x0 + 606, 292, 'vfx_glow').setTint(0xffb060).setBlendMode(Phaser.BlendModes.ADD).setScale(4.4).setAlpha(0.22).setDepth(-99);
  scene.tweens.add({ targets: glow, alpha: 0.38, scale: 4.8, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  const rng = seededRng(9);
  for (let i = 0; i < 18; i++) {
    const st = scene.add.image(L + rng() * width, rng() * 130, 'px').setScale(1 + (i % 3) * 0.5).setTint(i % 4 ? 0xd8d8ff : 0xfff3c0).setDepth(-99);
    scene.tweens.add({ targets: st, alpha: 0.15, duration: 600 + rng() * 1400, yoyo: true, repeat: -1, delay: rng() * 2000 });
  }
  const clouds = [
    { key: 'neo_accueil_nuage3', x: 190, y: 116, v: 0.003 },
    { key: 'neo_accueil_nuage2', x: 760, y: 96, v: 0.004 },
    { key: 'neo_accueil_nuage1', x: 560, y: 196, v: 0.006 },
    { key: 'neo_accueil_nuage4', x: 390, y: 218, v: 0.007 },
    { key: 'neo_accueil_nuage4', x: 930, y: 150, v: 0.005 },
  ].map((c) => ({ ...c, img: scene.add.image(c.x, c.y, c.key).setDepth(-97) }));

  pose('neo_accueil_loin', -96);
  // reflets du soleil sur la mer
  for (let i = 0; i < 26; i++) {
    const y = 328 + rng() * 46;
    const s = scene.add.rectangle(x0 + 606 + (rng() - 0.5) * (80 + (y - 322) * 2.4), y, 4 + rng() * 10, 1, 0xfff6cc).setAlpha(0).setDepth(-95);
    scene.tweens.add({ targets: s, alpha: { from: 0, to: 0.95 }, x: s.x + (rng() - 0.5) * 8, duration: 500 + rng() * 800, yoyo: true, repeat: -1, delay: rng() * 1600 });
  }
  // oiseaux au-dessus de la baie
  const birds = [0, 1, 2, 3, 4].map((i) => {
    const g = scene.add.graphics();
    g.fillStyle(0x2a1c50);
    g.fillRect(-4, 0, 3, 1).fillRect(-6, -1, 2, 1).fillRect(1, 0, 3, 1).fillRect(4, -1, 2, 1).fillRect(-1, 1, 2, 1);
    g.setPosition(430 + i * 34, 226 + (i % 2) * 14 + i * 4).setScale(i % 2 ? 1 : 1.5).setDepth(-94);
    scene.tweens.add({ targets: g, scaleY: 0.5, duration: 220 + i * 30, yoyo: true, repeat: -1 });
    return g;
  });
  pose('neo_accueil_pre', -90);

  for (let i = 0; i < 22; i++) {
    const f = scene.add.image(L + rng() * width, height - 140 + rng() * 130, 'vfx_glow').setTint(0xfff0a0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.12 + rng() * 0.08);
    f.setAlpha(0).setDepth(-89);
    scene.tweens.add({ targets: f, alpha: { from: 0, to: 0.9 }, duration: 900 + rng() * 900, yoyo: true, repeat: -1, delay: rng() * 3000 });
    scene.tweens.add({ targets: f, x: f.x + (rng() - 0.5) * 80, y: f.y - 10 - rng() * 30, duration: 3000 + rng() * 3000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  const shoot = () => {
    const x = 80 + Math.random() * 600;
    const y = 20 + Math.random() * 80;
    const s = scene.add.rectangle(x, y, 26, 2, 0xffffff).setRotation(0.35).setAlpha(0).setDepth(-98);
    scene.tweens.add({ targets: s, x: x + 180, y: y + 66, alpha: { from: 1, to: 0 }, duration: 700, ease: 'Quad.easeIn', onComplete: () => s.destroy() });
  };
  scene.time.addEvent({ delay: 5200, loop: true, callback: shoot });
  pose('neo_accueil_herbe', -88, height - 92);

  scene.events.on(Phaser.Scenes.Events.UPDATE, (_t: number, dt: number) => {
    for (const c of clouds) {
      c.img.x -= dt * c.v;
      if (c.img.x < L - c.img.width) c.img.x = R + c.img.width;
    }
    birds.forEach((b, i) => {
      b.x -= dt * (0.012 + i * 0.001);
      if (b.x < L - 20) b.x = R + 20 + i * 30;
    });
  });
  return { horizon: height - 150 };
}
