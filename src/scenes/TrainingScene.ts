import Phaser from 'phaser';
import { music } from '../audio/music';
import { TRAINING, trainingCost, type TrainingDef, type TrainingId } from '../config/training.config';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { describeModifiers } from '../game/upgrades';
import { save } from '../meta/save';
import { buyTraining, trainingModifiers, trainingRank } from '../meta/training';
import { Button } from '../ui/Button';
import { label } from '../ui/text';

const COLS = 4;
const CARD_W = 222;
const CARD_H = 140;

/** Entraînement : améliorations permanentes de stats, achetées avec les pièces. */
export class TrainingScene extends Phaser.Scene {
  private grid!: Phaser.GameObjects.Container;
  private coinsText!: Phaser.GameObjects.Text;
  private summary!: Phaser.GameObjects.Text;

  constructor() {
    super('Training');
  }

  create(): void {
    music.play('menu');
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x10161c).setOrigin(0);
    label(this, 16, 10, 'ENTRAÎNEMENT', 26, '#ffd84a');
    label(this, 230, 18, 'Améliorations permanentes pour tous tes Pokémon', 13, '#9aa6c4');
    this.coinsText = label(this, width - 150, 14, '', 18, '#ffd54f').setOrigin(1, 0);
    new Button(this, width - 70, 24, '← Menu', () => this.scene.start('Menu'), 120, 32);
    this.input.keyboard!.once('keydown-ESC', () => this.scene.start('Menu'));
    this.summary = label(this, width / 2, height - 20, '', 12, '#9fb2d9', { align: 'center', wordWrap: { width: width - 40 } }).setOrigin(0.5);
    this.grid = this.add.container(0, 0);
    this.refresh();
  }

  private refresh(): void {
    this.coinsText.setText(`¤ ${save.data.coins}`);
    this.grid.removeAll(true);
    const ids = Object.keys(TRAINING) as TrainingId[];
    const x0 = (this.scale.width - (COLS * CARD_W + (COLS - 1) * 10)) / 2;
    ids.forEach((id, i) => this.card(id, x0 + (i % COLS) * (CARD_W + 10), 58 + Math.floor(i / COLS) * (CARD_H + 10)));
    const { mods, rerolls } = trainingModifiers();
    const all = [...describeModifiers(mods), ...(rerolls ? [`+${rerolls} relance${rerolls > 1 ? 's' : ''}`] : [])];
    this.summary.setText(all.length ? `Bonus actuels : ${all.join(' • ')}` : 'Aucune amélioration pour le moment.');
  }

  private card(id: TrainingId, x: number, y: number): void {
    const t: TrainingDef = TRAINING[id];
    const rank = trainingRank(id);
    const cost = trainingCost(id, rank);
    const maxed = cost === null;
    const affordable = cost !== null && save.data.coins >= cost;
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x1a2230).fillRoundedRect(0, 0, CARD_W, CARD_H, 10);
    g.lineStyle(2, maxed ? 0xffd54f : t.color, maxed ? 1 : 0.8).strokeRoundedRect(0, 0, CARD_W, CARD_H, 10);
    c.add(g);
    // icône
    c.add(this.add.rectangle(30, 32, 40, 40, 0x0d1018).setStrokeStyle(2, t.color));
    if (t.icon && this.textures.exists(`item_${t.icon}`)) c.add(this.add.image(30, 32, `item_${t.icon}`).setScale(1.5));
    else c.add(label(this, 30, 32, t.glyph ?? '+', 22, toCss(t.color)).setOrigin(0.5));
    c.add(label(this, 58, 12, t.name, 15));
    c.add(label(this, 58, 32, t.desc, 11, '#c9d3ea', { wordWrap: { width: CARD_W - 66 }, strokeThickness: 2 }));
    // rangs
    const pip = Math.min(14, (CARD_W - 24) / t.costs.length - 3);
    for (let k = 0; k < t.costs.length; k++) {
      c.add(this.add.rectangle(12 + k * (pip + 3), 74, pip, 7, k < rank ? 0xffd54f : 0x2a3040).setOrigin(0, 0.5));
    }
    const total = describeModifiers(trainingModifiers({ [id]: rank }).mods).join(', ') || (t.rerollsPerRank ? `+${rank * t.rerollsPerRank} relance(s)` : '—');
    c.add(label(this, 12, 82, `Rang ${rank} / ${t.costs.length}${rank ? `  •  ${total}` : ''}`, 11, '#9fb2d9', { strokeThickness: 2 }));
    const btn = new Button(
      this,
      CARD_W / 2,
      CARD_H - 24,
      maxed ? 'MAX' : `Améliorer  (${cost} ¤)`,
      () => {
        if (!buyTraining(id)) {
          this.cameras.main.shake(120, 0.004);
          return;
        }
        sfx.pick();
        this.refresh();
      },
      CARD_W - 20,
      32,
    );
    btn.setAlpha(maxed ? 0.6 : affordable ? 1 : 0.45);
    c.add(btn);
    this.grid.add(c);
  }
}
