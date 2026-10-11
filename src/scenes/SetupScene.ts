import Phaser from 'phaser';
import { music } from '../audio/music';
import { DIFFICULTIES, DIFFICULTY_IDS, type DifficultyId } from '../config/difficulty.config';
import { MAPS, MAP_IDS } from '../config/maps.config';
import { BOSSES } from '../config/waves.config';
import { menuBackdrop } from '../gfx/backdrops';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { panel, UI } from '../gfx/uiKit';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';

const CARD_W = 270;
const CARD_H = 196;

/** Préparation du mode Infini : choix de la difficulté, aperçu des cartes possibles (tirées au hasard). */
export class SetupScene extends Phaser.Scene {
  private choice: DifficultyId = 'moyen';
  private cards: { id: DifficultyId; box: Phaser.GameObjects.Container; cursor: Phaser.GameObjects.Graphics }[] = [];

  constructor() {
    super('Setup');
  }

  create(): void {
    music.play('menu');
    const { width, height } = this.scale;
    this.choice = save.data.settings.difficulty;
    menuBackdrop(this, 0x163a2a, 0x08140e);
    screenHeader(this, 'MODE INFINI', 0x2e9a4e, 'Survis le plus longtemps possible').setText(`${save.data.coins}`);

    // Difficultés
    label(this, width / 2, 66, 'DIFFICULTÉ', 15, '#ffcb05').setOrigin(0.5);
    const pct = (m: number) => (m === 1 ? 'normal' : `×${String(m).replace('.', ',')}`);
    this.cards = DIFFICULTY_IDS.map((id, i) => {
      const d = DIFFICULTIES[id];
      const x = width / 2 + (i - 1) * (CARD_W + 18);
      const box = this.add.container(x, 192);
      box.add(panel(this, -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 'panel'));
      const band = this.add.graphics();
      band.fillStyle(d.color).fillRect(-CARD_W / 2 + 8, -CARD_H / 2 + 8, CARD_W - 16, 28);
      band.fillStyle(0xffffff, 0.3).fillRect(-CARD_W / 2 + 8, -CARD_H / 2 + 8, CARD_W - 16, 4);
      band.fillStyle(0x000000, 0.25).fillRect(-CARD_W / 2 + 8, -CARD_H / 2 + 33, CARD_W - 16, 3);
      box.add(band);
      box.add(label(this, 0, -CARD_H / 2 + 22, d.label.toUpperCase(), 18, '#ffffff', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5));
      const rows: [string, string][] = [
        ['PV des ennemis', pct(d.hpMult)],
        ['Dégâts des ennemis', pct(d.damageMult)],
        ['PV des boss', pct(d.bossHpMult)],
        ['Dégâts des boss', pct(d.bossDamageMult)],
        ['Pièces gagnées', pct(d.coinMult)],
      ];
      rows.forEach(([k, v], r) => {
        const y = -CARD_H / 2 + 54 + r * 24;
        box.add(label(this, -CARD_W / 2 + 18, y, k, 13, UI.textDim).setOrigin(0, 0.5));
        const good = r === 4 ? v !== 'normal' && Number(v.slice(1).replace(',', '.')) > 1 : v !== 'normal' && Number(v.slice(1).replace(',', '.')) < 1;
        box.add(label(this, CARD_W / 2 - 18, y, v, 13, v === 'normal' ? UI.text : good ? '#69f08a' : '#ff8a80').setOrigin(1, 0.5));
      });
      const cursor = this.add.graphics();
      cursor.lineStyle(3, UI.ink).strokeRect(-CARD_W / 2 - 5, -CARD_H / 2 - 5, CARD_W + 10, CARD_H + 10);
      cursor.lineStyle(3, UI.gold).strokeRect(-CARD_W / 2 - 3, -CARD_H / 2 - 3, CARD_W + 6, CARD_H + 6);
      box.add(cursor);
      this.tweens.add({ targets: cursor, alpha: 0.35, duration: 420, yoyo: true, repeat: -1 });
      const hit = this.add.zone(0, 0, CARD_W, CARD_H).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.select(id));
      box.add(hit);
      return { id, box, cursor };
    });

    // Cartes possibles
    const my = 330;
    label(this, width / 2, my, `CARTE TIRÉE AU HASARD  —  ${Math.round(100 / MAP_IDS.length)} % chacune`, 15, '#ffcb05').setOrigin(0.5);
    const pw = 190;
    const ph = 88;
    MAP_IDS.forEach((id, i) => {
      const m = MAPS[id];
      const x = width / 2 + (i - (MAP_IDS.length - 1) / 2) * (pw + 16);
      const y = my + 22 + ph / 2;
      panel(this, x - pw / 2 - 6, y - ph / 2 - 6, pw + 12, ph + 12, 'panel');
      // aperçu à mi-échelle pour voir plusieurs éléments du décor
      this.add.tileSprite(x - pw / 2, y - ph / 2, pw, ph, `ground_${id}`).setOrigin(0).setTileScale(0.5);
      this.add.tileSprite(x - pw / 2, y - ph / 2, pw, ph, `decor_${id}`).setOrigin(0).setTileScale(0.5).setTilePosition(60, 120);
      this.add.rectangle(x - pw / 2, y + ph / 2 - 22, pw, 22, 0x000000, 0.55).setOrigin(0);
      label(this, x, y + ph / 2 - 11, m.name.toUpperCase(), 14, toCss(m.color)).setOrigin(0.5);
    });
    label(this, width / 2, my + ph + 42, `Mini-boss toutes les ${BOSSES.mini.everyMinutes} min  •  Boss toutes les ${BOSSES.boss.everyMinutes} min  •  Coffres à ramasser`, 12, UI.textDim).setOrigin(0.5);

    new Button(this, width / 2, height - 36, '▶  C\'EST PARTI !', () => this.start(), 280, 48, 'red');
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.step(-1));
    kb.on('keydown-Q', () => this.step(-1));
    kb.on('keydown-RIGHT', () => this.step(1));
    kb.on('keydown-D', () => this.step(1));
    kb.on('keydown-ENTER', () => this.start());
    kb.on('keydown-SPACE', () => this.start());
    this.select(this.choice, false);
  }

  private step(d: number): void {
    const i = (DIFFICULTY_IDS.indexOf(this.choice) + d + DIFFICULTY_IDS.length) % DIFFICULTY_IDS.length;
    this.select(DIFFICULTY_IDS[i]);
  }

  private select(id: DifficultyId, sound = true): void {
    this.choice = id;
    for (const c of this.cards) {
      const on = c.id === id;
      c.cursor.setVisible(on);
      c.box.setScale(on ? 1.04 : 0.96).setAlpha(on ? 1 : 0.75);
    }
    if (sound) sfx.pick();
  }

  private start(): void {
    save.data.settings.difficulty = this.choice;
    save.write();
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { difficulty: this.choice }));
  }
}
