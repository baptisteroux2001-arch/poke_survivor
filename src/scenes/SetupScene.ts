import Phaser from 'phaser';
import { music } from '../audio/music';
import { DIFFICULTIES, DIFFICULTY_IDS, STEP_MINUTES, type DifficultyId } from '../config/difficulty.config';
import { MAPS, MAP_IDS } from '../config/maps.config';
import { menuBackdrop } from '../gfx/backdrops';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { panel, UI } from '../gfx/uiKit';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';
import { onAction } from '../meta/keybinds';

const CARD_W = 270;
const CARD_H = 238;

/** Préparation du mode Survie : choix de la difficulté, aperçu des cartes possibles (tirées au hasard). */
export class SetupScene extends Phaser.Scene {
  private choice: DifficultyId = 'facile';
  private cards: { id: DifficultyId; box: Phaser.GameObjects.Container; cursor: Phaser.GameObjects.Graphics }[] = [];

  constructor() {
    super('Setup');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    const { width, height } = VIEW;
    this.choice = save.data.settings.difficulty;
    menuBackdrop(this, 0x163a2a, 0x08140e);
    screenHeader(this, 'SURVIE', 0x2e9a4e, 'Survis le plus longtemps possible').setText(`${save.data.coins}`);

    // Difficultés
    label(this, width / 2, 60, 'DIFFICULTÉ', 15, '#ffcb05').setOrigin(0.5);
    const pct = (m: number) => (m === 1 ? 'normal' : `×${String(m).replace('.', ',')}`);
    this.cards = DIFFICULTY_IDS.map((id, i) => {
      const d = DIFFICULTIES[id];
      const x = width / 2 + (i - 1) * (CARD_W + 18);
      const box = this.add.container(x, 200);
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
        // multiplicateur atteint au premier palier (×1,1 puis ×1,2… en Facile)
        [STEP_MINUTES === 1 ? 'Difficulté / min' : `Difficulté / ${STEP_MINUTES} min`, `×${String(Math.round((1 + d.stepBonus) * 100) / 100).replace('.', ',')}`],
        ['Boss à chaque retour', `×${String(d.bossGrowth).replace('.', ',')}`],
      ];
      rows.forEach(([k, v], r) => {
        const y = -CARD_H / 2 + 54 + r * 23;
        box.add(label(this, -CARD_W / 2 + 18, y, k, 13, UI.textDim).setOrigin(0, 0.5));
        const good = r >= 5 ? false : r === 4 ? v !== 'normal' && Number(v.slice(1).replace(',', '.')) > 1 : v !== 'normal' && Number(v.slice(1).replace(',', '.')) < 1;
        box.add(label(this, CARD_W / 2 - 18, y, v, 13, r >= 5 ? '#ffcb05' : v === 'normal' ? UI.text : good ? '#69f08a' : '#ff8a80').setOrigin(1, 0.5));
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
    label(this, width / 2, my, 'CARTES', 15, '#ffcb05').setOrigin(0.5);
    // les cartes, sur 2 lignes
    const cols = Math.ceil(MAP_IDS.length / 2);
    const pw = 196;
    const ph = 46;
    MAP_IDS.forEach((id, i) => {
      const m = MAPS[id];
      const x = width / 2 + ((i % cols) - (cols - 1) / 2) * (pw + 14);
      const y = my + 22 + ph / 2 + Math.floor(i / cols) * (ph + 14);
      panel(this, x - pw / 2 - 5, y - ph / 2 - 5, pw + 10, ph + 10, 'panel');
      // aperçu à mi-échelle pour voir plusieurs éléments du décor
      this.add.tileSprite(x - pw / 2, y - ph / 2, pw, ph, `ground_${id}`).setOrigin(0).setTileScale(0.5);
      this.add.tileSprite(x - pw / 2, y - ph / 2, pw, ph, `decor_${id}`).setOrigin(0).setTileScale(0.5).setTilePosition(60, 120);
      this.add.rectangle(x - pw / 2, y + ph / 2 - 18, pw, 18, 0x000000, 0.55).setOrigin(0);
      label(this, x, y + ph / 2 - 9, m.name.toUpperCase(), 12, toCss(m.color)).setOrigin(0.5);
    });

    new Button(this, width / 2, height - 36, '▶  JOUER', () => this.start(), 280, 48, 'red');
    const kb = this.input.keyboard!;
    onAction(this, 'left', () => this.step(-1));
    onAction(this, 'right', () => this.step(1));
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
