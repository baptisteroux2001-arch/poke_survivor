import Phaser from 'phaser';
import { NEWS, VERSION } from '../config/news.config';
import { menuIconKey } from '../gfx/menuIcons';
import { sfx } from '../gfx/sfx';
import { UI } from '../gfx/uiKit';
import { save } from '../meta/save';
import { Button } from './Button';
import { DARK, openModal, SOFT } from './modal';
import { label } from './text';

/** La note de mise à jour doit-elle s'ouvrir toute seule à la connexion ? */
export const newsDue = (): boolean => save.data.newsHidden !== VERSION;

/** Note de mise à jour, avec la case « Ne plus revoir de nouveau ». */
export function openNewsPanel(scene: Phaser.Scene, onClose: () => void): void {
  const W = 680;
  const row = 50;
  const H = 62 + NEWS.items.length * row + 60;
  const m = openModal(scene, NEWS.title, W, H, onClose);
  const { body: c, x, y } = m;
  NEWS.items.forEach((it, i) => {
    const ry = y + 50 + i * row;
    const bg = scene.add.graphics();
    bg.fillStyle(i % 2 ? 0xffffff : 0xe9e3cc, 0.8).fillRoundedRect(x + 18, ry, W - 36, row - 4, 6);
    c.add(bg);
    c.add(scene.add.image(x + 44, ry + 23, menuIconKey(it.icon)).setScale(0.67));
    c.add(label(scene, x + 70, ry + 4, it.title, 14, '#b03020', DARK));
    const t = label(scene, x + 70, ry + 24, it.text, 11, UI.textDark, DARK);
    c.add(t.setScale(Math.min(1, (W - 104) / t.width)));
  });

  // case à cocher
  const fy = y + H - 32;
  const bx = x + 32;
  const tick = scene.add.graphics();
  const draw = () => {
    tick.clear();
    tick.fillStyle(UI.ink).fillRect(bx - 11, fy - 11, 22, 22);
    tick.fillStyle(0xffffff).fillRect(bx - 8, fy - 8, 16, 16);
    if (!newsDue()) tick.lineStyle(4, 0x2e9e44).beginPath().moveTo(bx - 6, fy).lineTo(bx - 1, fy + 5).lineTo(bx + 7, fy - 6).strokePath();
  };
  draw();
  const text = label(scene, bx + 20, fy, 'Ne plus revoir de nouveau', 14, UI.textDark, DARK).setOrigin(0, 0.5);
  const zone = scene.add.zone(bx - 16, fy - 20, text.width + 46, 40).setOrigin(0).setInteractive({ useHandCursor: true });
  zone.on('pointerup', () => {
    save.data.newsHidden = newsDue() ? VERSION : undefined;
    save.write();
    sfx.pick();
    draw();
  });
  c.add([tick, text, zone]);
  // date de construction : pour vérifier qu'on a bien la dernière version
  const build = import.meta.env.VITE_BUILD as string | undefined;
  c.add(label(scene, x + W - 190, fy, `v${VERSION}${build ? ` du ${build}` : ''}`, 11, SOFT, DARK).setOrigin(1, 0.5));
  c.add(new Button(scene, x + W - 100, fy, "C'est noté !", m.close, 150, 36, 'gold'));
}
