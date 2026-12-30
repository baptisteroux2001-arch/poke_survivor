import Phaser from 'phaser';
import { NEWS, VERSION, type UpdateNote } from '../config/news.config';
import { menuIconKey } from '../gfx/menuIcons';
import { sfx } from '../gfx/sfx';
import { UI } from '../gfx/uiKit';
import { save } from '../meta/save';
import { Button } from './Button';
import { DARK, openModal, SOFT } from './modal';
import { label } from './text';

/** La note de mise à jour doit-elle s'ouvrir toute seule à la connexion ? */
export const newsDue = (): boolean => save.data.newsHidden !== VERSION;

/** Notes de mise à jour : un onglet par version (la dernière d'abord), et la case « Ne plus revoir de nouveau ». */
export function openNewsPanel(scene: Phaser.Scene, onClose: () => void): void {
  const W = 680;
  const row = 50;
  const H = 88 + Math.max(...NEWS.map((n) => n.items.length)) * row + 54;
  const m = openModal(scene, 'NOTES DE MISE À JOUR', W, H, onClose);
  const { body: c, x, y } = m;
  const note = scene.add.container(0, 0);
  c.add(note);
  // les onglets se partagent la place laissée par la date, à droite : ils rétrécissent quand les versions s'ajoutent
  const dated = (n: UpdateNote) => label(scene, x + W - 20, y + 62, `Mise à jour ${n.version} du ${n.date}`, 12, SOFT, DARK).setOrigin(1, 0.5);
  const widths = NEWS.map((n) => { const t = dated(n); const w = t.width; t.destroy(); return w; });
  const step = Math.min(102, (W - 18 - 20 - 14 - Math.max(...widths)) / NEWS.length);
  const tabs = NEWS.map((n, i) => {
    const b = new Button(scene, x + 18 + step * (i + 0.5), y + 62, `v${n.version}`, () => {
      sfx.pick();
      show(n);
    }, step - 6, 32, 'blue');
    c.add(b);
    return b;
  });
  const show = (n: UpdateNote) => {
    tabs.forEach((b, i) => b.setVariant(NEWS[i] === n ? 'gold' : 'blue'));
    note.removeAll(true);
    note.add(dated(n));
    n.items.forEach((it, i) => {
      const ry = y + 86 + i * row;
      const bg = scene.add.graphics();
      bg.fillStyle(i % 2 ? 0xffffff : 0xe9e3cc, 0.8).fillRoundedRect(x + 18, ry, W - 36, row - 4, 6);
      note.add(bg);
      note.add(scene.add.image(x + 44, ry + 23, menuIconKey(it.icon)).setScale(0.67));
      note.add(label(scene, x + 70, ry + 4, it.title, 14, '#b03020', DARK));
      const t = label(scene, x + 70, ry + 24, it.text, 11, UI.textDark, DARK);
      note.add(t.setScale(Math.min(1, (W - 104) / t.width)));
    });
  };
  show(NEWS[0]);

  // case à cocher
  const fy = y + H - 28;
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
