import Phaser from 'phaser';
import { music } from '../audio/music';
import { TRAINING, trainingCost, type TrainingDef, type TrainingId } from '../config/training.config';
import { menuBackdrop } from '../gfx/backdrops';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { panel, SLICE, UI } from '../gfx/uiKit';
import { describeModifiers } from '../game/upgrades';
import { save } from '../meta/save';
import { buyTraining, trainingModifiers, trainingRank } from '../meta/training';
import { Button } from '../ui/Button';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';

const COLS = 4;
const CARD_W = 228;
const CARD_H = 148;
const GAP = 8;

/** Entraînement : améliorations permanentes de stats, achetées avec les pièces. */
export class TrainingScene extends Phaser.Scene {
  private grid!: Phaser.GameObjects.Container;
  private coinsText!: Phaser.GameObjects.Text;

  constructor() {
    super('Training');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    menuBackdrop(this, 0x3a1f12, 0x120a10);
    this.coinsText = screenHeader(this, 'ENTRAÎNEMENT', 0xe0702a, 'Bonus permanents pour tous tes Pokémon');
    this.grid = this.add.container(0, 0);
    this.refresh();
  }

  private refresh(): void {
    this.coinsText.setText(`${save.data.coins}`);
    this.grid.removeAll(true);
    const ids = Object.keys(TRAINING) as TrainingId[];
    const x0 = (VIEW.width - (COLS * CARD_W + (COLS - 1) * GAP)) / 2;
    ids.forEach((id, i) => this.card(id, x0 + (i % COLS) * (CARD_W + GAP), 60 + Math.floor(i / COLS) * (CARD_H + GAP)));
  }

  private card(id: TrainingId, x: number, y: number): void {
    const t: TrainingDef = TRAINING[id];
    const rank = trainingRank(id);
    const cost = trainingCost(id, rank);
    const maxed = cost === null;
    const affordable = cost !== null && save.data.coins >= cost;
    const c = this.add.container(x, y);
    c.add(panel(this, 0, 0, CARD_W, CARD_H, 'panel', maxed ? 0xffe9a0 : undefined));
    // icône dans une case teintée de la couleur de l'amélioration
    const s = SLICE.slot;
    c.add(this.add.nineslice(30, 32, 'ui_slot', undefined, 42, 42, s, s, s, s).setTint(t.color));
    if (t.icon && this.textures.exists(`item_${t.icon}`)) c.add(this.add.image(30, 32, `item_${t.icon}`).setScale(1.5));
    else c.add(label(this, 30, 32, t.glyph ?? '+', 22, toCss(t.color)).setOrigin(0.5));
    c.add(label(this, 58, 12, t.name.toUpperCase(), 14, maxed ? '#ffe27a' : UI.text));
    c.add(label(this, 58, 32, t.desc, 12, '#c9d3ea', { wordWrap: { width: CARD_W - 68 }, strokeThickness: 2 }));
    // rangs : petites cases pixel
    const n = t.costs.length;
    const pip = Math.min(16, Math.floor((CARD_W - 24 - (n - 1) * 3) / n));
    const g = this.add.graphics();
    for (let k = 0; k < n; k++) {
      const px = 12 + k * (pip + 3);
      g.fillStyle(UI.ink).fillRect(px - 1, 67, pip + 2, 10);
      g.fillStyle(k < rank ? (maxed ? UI.gold : t.color) : 0x2a3148).fillRect(px, 68, pip, 8);
      if (k < rank) g.fillStyle(0xffffff, 0.4).fillRect(px, 68, pip, 2);
    }
    c.add(g);
    const total = describeModifiers(trainingModifiers({ [id]: rank }).mods).join(', ') || (t.rerollsPerRank ? `+${rank * t.rerollsPerRank} relance(s)` : '—');
    // rang et bonus total : réduits si besoin pour rester dans la carte
    const rankText = label(this, 12, 84, `Rang ${rank}/${n}${rank ? `  •  ${total}` : ''}`, 12, UI.textDim, { strokeThickness: 2 });
    rankText.setScale(Math.min(1, (CARD_W - 24) / rankText.width));
    c.add(rankText);
    const btn = new Button(
      this,
      CARD_W / 2,
      CARD_H - 24,
      maxed ? '★ MAX ★' : `Améliorer · ${cost}`,
      () => {
        if (maxed || !buyTraining(id)) {
          this.cameras.main.shake(120, 0.004);
          return;
        }
        sfx.pick();
        this.refresh();
      },
      CARD_W - 20,
      34,
      maxed ? 'gold' : affordable ? 'red' : 'dark',
    );
    if (!maxed) btn.withIcon('coin', 2);
    if (!maxed && !affordable) btn.setAlpha(0.7);
    c.add(btn);
    this.grid.add(c);
  }
}
