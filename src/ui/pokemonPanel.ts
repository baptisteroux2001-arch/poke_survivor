import Phaser from 'phaser';
import { ATTACKS, attackMaxLevel } from '../config/augments.config';
import { LOOKS, LOOK_IDS, MAX_POKEMON_PRESTIGE, PRESTIGE_REWARDS, lookPrestige, startAttackLevel, type Look } from '../config/prestige.config';
import { POKEMON_LEVELS } from '../config/progression.config';
import { getRosterEntry } from '../config/roster';
import { attackIcon } from '../game/upgrades';
import { pokePrestigeKey } from '../gfx/emblems';
import { animateLook, lookKey } from '../gfx/looks';
import { sfx } from '../gfx/sfx';
import { hasShiny } from '../gfx/shiny';
import { fitToSize } from '../gfx/textures';
import { UI } from '../gfx/uiKit';
import { save } from '../meta/save';
import { Button } from './Button';
import { DARK, fit, openModal, SOFT } from './modal';
import { label } from './text';

const GOLD = 0xffc21a;

/** Étoiles de prestige (pleines : passés), à partir de `x`. */
export function prestigeStars(scene: Phaser.Scene, x: number, y: number, n: number, r = 7): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  for (let i = 0; i < MAX_POKEMON_PRESTIGE; i++) {
    const cx = x + r + i * (r * 2 + 3);
    const star = (size: number) => {
      const pts = Array.from({ length: 10 }, (_, k) => {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const d = k % 2 ? size * 0.48 : size;
        return new Phaser.Math.Vector2(cx + Math.cos(a) * d, y + Math.sin(a) * d);
      });
      g.fillPoints(pts, true);
    };
    g.fillStyle(UI.ink);
    star(r + 1.5);
    g.fillStyle(i < n ? GOLD : 0x8a93ad);
    star(r - 1);
  }
  return g;
}

/** Fenêtre d'un Pokémon obtenu : choix de son apparence, et ses prestiges. `onChange` : à chaque changement. */
export function openPokemonPanel(scene: Phaser.Scene, id: string, onChange: () => void, onClose: () => void): void {
  const p = getRosterEntry(id);
  if (!p) return onClose();
  const W = 820;
  const H = 466;
  const m = openModal(scene, p.name.toUpperCase(), W, H, onClose);
  const { body: c, x, y } = m;
  /** Confirmation du prestige affichée à la place des prestiges. */
  let confirm = false;
  /** Prestige qui vient d'être passé : on fête sa récompense. */
  let fresh = false;

  const draw = () => {
    c.removeAll(true);
    const o = save.data.owned[id];
    if (!o) return;
    const prestige = save.prestige(id);
    const current = save.look(id);
    const atk = ATTACKS[p.signature];

    // ---- à gauche : le Pokémon, comme il sera en jeu
    const lx = x + 122;
    const g = scene.add.graphics();
    g.fillStyle(0x10121a).fillRoundedRect(x + 18, y + 50, 208, 206, 10);
    g.fillStyle(0x2c3a5c).fillRoundedRect(x + 21, y + 53, 202, 200, 8);
    g.fillStyle(0x3c4e78).fillEllipse(lx, y + 214, 160, 36);
    c.add(g);
    const img = scene.add.image(lx, y + 142, lookKey(scene, id, current));
    fitToSize(img, 144);
    c.add(img);
    animateLook(scene, img, id, current, { every: 500 });
    if (prestige) c.add(scene.add.image(x + 52, y + 80, pokePrestigeKey(prestige)));
    c.add(prestigeStars(scene, lx - 54, y + 274, prestige, 9));
    c.add(label(scene, lx, y + 298, `Prestige ${prestige} / ${MAX_POKEMON_PRESTIGE}`, 15, '#8a5a00', DARK).setOrigin(0.5));
    c.add(label(scene, lx, y + 320, `Niveau ${o.level} / ${POKEMON_LEVELS.maxLevel}`, 14, UI.textDark, DARK).setOrigin(0.5));
    // attaque de base et son niveau de départ
    const ic = attackIcon(p.signature);
    const start = startAttackLevel(prestige);
    const ag = scene.add.graphics();
    ag.fillStyle(0xe9e3cc).fillRoundedRect(x + 18, y + 344, 208, 58, 8);
    c.add(ag);
    if (ic.image) c.add(scene.add.image(x + 42, y + 373, ic.image).setScale(1.2));
    c.add(fit(label(scene, x + 66, y + 351, atk.name, 14, UI.textDark, DARK), 152));
    c.add(fit(label(scene, x + 66, y + 374, `Départ : niv. ${start} / ${attackMaxLevel(p.signature)}`, 13, start > 1 ? '#2e7d32' : SOFT, DARK), 152));

    // ---- à droite, en haut : les apparences
    const rx = x + 244;
    const rw = W - 262;
    c.add(label(scene, rx, y + 48, 'APPARENCE', 14, SOFT, DARK));
    const cw = (rw - 3 * 10) / 4;
    LOOK_IDS.forEach((look, i) => {
      const bx = rx + i * (cw + 10);
      const by = y + 70;
      const h = 134;
      const has = save.hasLook(id, look);
      const on = look === current;
      const bg = scene.add.graphics();
      bg.fillStyle(on ? GOLD : has ? 0x9aa6c4 : 0xc9c2a6).fillRoundedRect(bx, by, cw, h, 8);
      bg.fillStyle(on ? 0xfff6d2 : has ? 0xffffff : 0xe3ddc8).fillRoundedRect(bx + 3, by + 3, cw - 6, h - 6, 6);
      c.add(bg);
      const im = scene.add.image(bx + cw / 2, by + 50, lookKey(scene, id, look));
      fitToSize(im, 68);
      // pas encore débloquée : on la devine, en plus pâle
      if (!has) im.setAlpha(look === 'shiny' ? 0.25 : 0.45);
      c.add(im);
      c.add(fit(label(scene, bx + cw / 2, by + 97, LOOKS[look].name, 14, UI.textDark, DARK).setOrigin(0.5), cw - 12));
      const how = on ? 'Choisie' : has ? 'Choisir' : look === 'shiny' ? (hasShiny(id) ? 'À trouver' : '—') : `Prestige ${lookPrestige(look)}`;
      c.add(label(scene, bx + cw / 2, by + 118, how, 12, on ? '#8a5a00' : has ? '#2b62c9' : '#8a7f60', DARK).setOrigin(0.5));
      if (!has || on) return;
      const zone = scene.add.zone(bx, by, cw, h).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => {
        save.setLook(id, look as Look);
        sfx.sparkle(look === 'normal' ? 0 : 2);
        draw();
        onChange();
      });
      c.add(zone);
    });

    // ---- à droite, en bas : les prestiges
    c.add(label(scene, rx, y + 216, 'PRESTIGES', 14, SOFT, DARK));
    const top = y + 238;
    if (confirm) {
      const cg = scene.add.graphics();
      cg.fillStyle(GOLD).fillRoundedRect(rx, top, rw, 164, 8);
      cg.fillStyle(0xfff6d2).fillRoundedRect(rx + 3, top + 3, rw - 6, 158, 6);
      c.add(cg);
      c.add(label(scene, rx + rw / 2, top + 24, `Passer le prestige ${prestige + 1} ?`, 18, '#8a5a00', DARK).setOrigin(0.5));
      c.add(
        label(scene, rx + rw / 2, top + 44, `${p.name} repart au niveau 1 : ses stats redescendent, à toi de le remonter. Il garde ses Super Bonbons, ses apparences et tous ses bonus de prestige.`, 13, UI.textDark, { ...DARK, align: 'center', wordWrap: { width: rw - 40 } }).setOrigin(0.5, 0),
      );
      const up = () => {
        confirm = false;
        if (!save.prestigeUp(id)) return draw();
        fresh = true;
        sfx.fanfare(true);
        scene.cameras.main.flash(350, 255, 230, 140);
        draw();
        onChange();
      };
      c.add(new Button(scene, rx + rw / 2 - 115, top + 134, 'Oui, prestige !', up, 210, 38, 'gold'));
      c.add(
        new Button(scene, rx + rw / 2 + 115, top + 134, 'Pas maintenant', () => {
          confirm = false;
          draw();
        }, 210, 38, 'blue'),
      );
      return;
    }
    const pw = (rw - 4 * 8) / MAX_POKEMON_PRESTIGE;
    PRESTIGE_REWARDS.forEach((r, i) => {
      const bx = rx + i * (pw + 8);
      const done = i < prestige;
      const next = i === prestige;
      const bg = scene.add.graphics();
      bg.fillStyle(done ? 0x4caf50 : next ? GOLD : 0xc9c2a6).fillRoundedRect(bx, top, pw, 112, 8);
      bg.fillStyle(done ? 0xe6f6e2 : next ? 0xfff6d2 : 0xefe9d6).fillRoundedRect(bx + 3, top + 3, pw - 6, 106, 6);
      c.add(bg);
      // emblème gagné avec ce prestige, à cheval sur le haut de la case (pâle tant qu'il n'est pas passé)
      c.add(scene.add.image(bx + 18, top + 16, pokePrestigeKey(i + 1)).setScale(0.6).setAlpha(done || next ? 1 : 0.55));
      c.add(label(scene, bx + pw / 2 + 12, top + 15, `Prest. ${i + 1}`, 12, done ? '#2e7d32' : next ? '#8a5a00' : '#8a7f60', DARK).setOrigin(0.5));
      let pic: Phaser.GameObjects.Image;
      if (r.kind === 'look') {
        pic = scene.add.image(bx + pw / 2, top + 52, lookKey(scene, id, r.look));
        fitToSize(pic, 44);
      } else pic = scene.add.image(bx + pw / 2, top + 52, ic.image ?? '').setScale(1.5);
      c.add(pic);
      const text = r.kind === 'look' ? LOOKS[r.look].name : `Attaque +${r.levels} niv.`;
      c.add(fit(label(scene, bx + pw / 2, top + 88, text, 12, UI.textDark, DARK).setOrigin(0.5), pw - 10));
      if (done) {
        const t = scene.add.graphics();
        t.fillStyle(0x2e9e44).fillCircle(bx + pw - 12, top + 34, 9);
        t.lineStyle(3, 0xffffff).beginPath().moveTo(bx + pw - 16, top + 34).lineTo(bx + pw - 13, top + 38).lineTo(bx + pw - 7, top + 30).strokePath();
        c.add(t);
      }
      if (fresh && i === prestige - 1) scene.tweens.add({ targets: pic, scale: { from: pic.scale * 1.8, to: pic.scale }, duration: 600, ease: 'Back.easeOut' });
    });
    fresh = false;
    const by = y + H - 86;
    if (save.canPrestige(id)) {
      const b = new Button(scene, rx + rw / 2, by + 18, `★ Passer le prestige ${prestige + 1}`, () => {
        confirm = true;
        sfx.pick();
        draw();
      }, 300, 40, 'gold');
      c.add(b);
      scene.tweens.add({ targets: b, scale: 1.04, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else {
      const text = prestige >= MAX_POKEMON_PRESTIGE ? 'Tous les prestiges sont passés, bravo !' : `Monte ${p.name} au niveau ${POKEMON_LEVELS.maxLevel} pour passer le prestige ${prestige + 1}.`;
      c.add(fit(label(scene, rx + rw / 2, by + 10, text, 15, prestige >= MAX_POKEMON_PRESTIGE ? '#8a5a00' : UI.textDark, DARK).setOrigin(0.5), rw));
    }
    c.add(fit(label(scene, x + W / 2, y + H - 28, `« Attaque » : ${atk.name} démarre chaque partie à un niveau plus haut, en Aventure comme en Survie.`, 12, SOFT, DARK).setOrigin(0.5), W - 40));
  };
  draw();
}
