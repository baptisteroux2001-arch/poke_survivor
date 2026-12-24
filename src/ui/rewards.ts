import Phaser from 'phaser';
import { rewardShort, type Reward } from '../config/missions.config';
import { RARITIES } from '../config/rarities.config';
import { getRosterEntry } from '../config/roster';
import { rewardPackTexture } from '../gfx/gachaArt';
import { menuIconKey } from '../gfx/menuIcons';
import { sfx } from '../gfx/sfx';
import { shinyKey, shinySparkle } from '../gfx/shiny';
import { fitToSize } from '../gfx/textures';
import { panel, UI } from '../gfx/uiKit';
import type { Granted } from '../meta/missions';
import { Button } from './Button';
import { DARK } from './modal';
import { label } from './text';
import { fullScreenRect, VIEW } from './view';

/** Icône d'une récompense, de hauteur `h`. */
export function rewardIcon(scene: Phaser.Scene, x: number, y: number, r: Reward, h = 21): Phaser.GameObjects.Image {
  const key = r.kind === 'booster' ? rewardPackTexture(scene, r.id) : menuIconKey(r.kind === 'coins' ? 'coins' : r.kind);
  const img = scene.add.image(x, y, key);
  return img.setScale(h / img.height);
}

/** Récompenses côte à côte (icône et quantité), à partir de `x` ; réduites pour tenir dans `width`. */
export function rewardRow(scene: Phaser.Scene, x: number, y: number, list: Reward[], width: number, h = 21): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  let cx = 0;
  for (const r of list) {
    const ic = rewardIcon(scene, 0, 0, r, r.kind === 'booster' ? h * 1.3 : h);
    ic.setX(cx + ic.displayWidth / 2);
    cx += ic.displayWidth + 4;
    const t = label(scene, cx, 0, rewardShort(r), 13, '#7a5200', DARK).setOrigin(0, 0.5);
    cx += t.width + 9;
    c.add([ic, t]);
  }
  return c.setScale(Math.min(1, width / Math.max(1, cx - 9)));
}

/** Annonce ce qui vient d'être récupéré : un bandeau en haut de l'écran (il ne cache pas les autres boutons), ou une fenêtre pour un Pokémon shiny. */
export function showGranted(scene: Phaser.Scene, got: Granted[]): void {
  if (!got.length) return;
  const shiny = got.find((g) => g.shiny);
  if (shiny?.shiny) return showShiny(scene, shiny.shiny, got.filter((g) => g !== shiny));
  sfx.levelUp();
  const w = 380;
  const h = 40 + got.length * 24;
  const c = scene.add.container((VIEW.width - w) / 2, 8).setDepth(420);
  c.add(panel(scene, 0, 0, w, h, 'panel'));
  c.add(label(scene, w / 2, 18, 'RÉCOMPENSE OBTENUE !', 14, '#ffcb05').setOrigin(0.5));
  got.forEach((g, i) => {
    const y = 42 + i * 24;
    const t = label(scene, 0, y, g.text, 14, UI.text).setOrigin(0, 0.5);
    t.setScale(Math.min(1, (w - 70) / t.width));
    const x = (w - t.displayWidth - 28) / 2;
    c.add([rewardIcon(scene, x + 10, y, g.reward, g.reward.kind === 'booster' ? 24 : 20), t.setX(x + 28)]);
  });
  c.setScale(0.7).setX(VIEW.width / 2 - (w * 0.7) / 2);
  scene.tweens.add({ targets: c, scale: 1, x: (VIEW.width - w) / 2, duration: 200, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: c, alpha: 0, y: c.y - 12, delay: 1500 + got.length * 300, duration: 350, onComplete: () => c.destroy() });
}

function showShiny(scene: Phaser.Scene, id: string, others: Granted[]): void {
  const p = getRosterEntry(id);
  sfx.fanfare(true);
  const { width, height } = VIEW;
  const root = scene.add.container(0, 0).setDepth(420);
  const shield = fullScreenRect(scene, 0x05070d, 0.8).setInteractive();
  root.add(shield);
  const w = 400;
  const h = 300 + others.length * 22;
  const y = (height - h) / 2;
  const cx = width / 2;
  root.add(panel(scene, cx - w / 2, y, w, h, 'panel').setInteractive());
  root.add(label(scene, cx, y + 26, 'POKÉMON SHINY !', 22, '#ffcb05', { stroke: '#3a2600', strokeThickness: 5 }).setOrigin(0.5));
  const halo = scene.add.circle(cx, y + 118, 66, 0xffe27a, 0.25);
  root.add(halo);
  scene.tweens.add({ targets: halo, scale: 1.15, alpha: 0.45, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const img = scene.add.image(cx, y + 118, shinyKey(scene, id));
  fitToSize(img, 116);
  root.add(img);
  shinySparkle(scene, img, { every: 350, burst: 3 });
  root.add(label(scene, cx, y + 200, p?.name ?? id, 20, '#ffffff').setOrigin(0.5));
  if (p) root.add(label(scene, cx, y + 224, RARITIES[p.rarity].label, 13, '#ffe27a').setOrigin(0.5));
  others.forEach((g, i) => root.add(label(scene, cx, y + 250 + i * 22, `+ ${g.text}`, 13, UI.text).setOrigin(0.5)));
  const close = () => root.destroy();
  root.add(new Button(scene, cx, y + h - 28, 'Super !', close, 150, 34, 'gold'));
}
