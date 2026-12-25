import Phaser from 'phaser';
import { XMAS_GIFT } from '../config/gift.config';
import { rewardText } from '../config/missions.config';
import { menuIconKey } from '../gfx/menuIcons';
import { sfx } from '../gfx/sfx';
import { UI } from '../gfx/uiKit';
import { claimGift } from '../meta/gift';
import { Button } from './Button';
import { DARK, fit, openModal, SOFT } from './modal';
import { rewardIcon, showGranted } from './rewards';
import { label } from './text';

/** Fenêtre du cadeau de Noël : ce qu'il contient, et le bouton pour l'ouvrir (une seule fois). */
export function openGiftPanel(scene: Phaser.Scene, onChange: () => void, onClose: () => void): void {
  const W = 560;
  const list = XMAS_GIFT.rewards;
  const H = 128 + list.length * 38 + 58;
  const m = openModal(scene, 'JOYEUX NOËL !', W, H, onClose);
  const { body: c, x, y } = m;
  c.add(label(scene, x + W / 2, y + 56, 'Merci de jouer à Poké Survivor ! Voici ton cadeau.', 14, SOFT, DARK).setOrigin(0.5));
  const box = scene.add.image(x + 108, y + 80 + (list.length * 38) / 2, menuIconKey('gift')).setScale(3);
  c.add(box);
  scene.tweens.add({ targets: box, angle: { from: -5, to: 5 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const extra: Partial<Record<string, string>> = { booster: ' (carte Secrète garantie)', candy: ' (Pokémon choisi)' };
  list.forEach((r, i) => {
    const ry = y + 80 + i * 38;
    const g = scene.add.graphics();
    g.fillStyle(i % 2 ? 0xffffff : 0xe9e3cc, 0.85).fillRoundedRect(x + 200, ry, W - 220, 34, 6);
    c.add(g);
    c.add(rewardIcon(scene, x + 224, ry + 17, r, r.kind === 'booster' ? 28 : 22));
    c.add(fit(label(scene, x + 248, ry + 17, rewardText(r) + (extra[r.kind] ?? ''), 15, UI.textDark, DARK).setOrigin(0, 0.5), W - 278));
  });
  const open = new Button(scene, x + W / 2, y + H - 60, 'Ouvrir mon cadeau', () => {
    const got = claimGift();
    m.close();
    if (!got.length) return;
    sfx.fanfare(true);
    scene.cameras.main.flash(300, 255, 240, 200);
    onChange();
    showGranted(scene, got);
  }, 260, 44, 'red');
  c.add(open);
  scene.tweens.add({ targets: open, scale: 1.05, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  c.add(label(scene, x + W / 2, y + H - 22, "Un seul cadeau par joueur, jusqu'au 10 janvier.", 11, SOFT, DARK).setOrigin(0.5));
}
