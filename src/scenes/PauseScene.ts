import Phaser from 'phaser';
import { ATTACKS, BONUSES, ITEMS, ITEM_STARS, attackMaxLevel, type AttackId, type BonusId, type ItemId } from '../config/augments.config';
import { attackIcon, describeModifiers, isEvolvedAttack, itemIcon, itemTotal } from '../game/upgrades';
import { panel } from '../gfx/uiKit';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';
import { setupView, VIEW } from '../ui/view';
import { onAction } from '../meta/keybinds';

/** Pause : reprise, abandon, et récapitulatif des objets et attaques. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(): void {
    setupView(this);
    const { width, height } = VIEW;
    const game = this.scene.get('Game') as GameScene;
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.72).setOrigin(0);
    label(this, width / 2, 40, 'PAUSE', 40, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 8 }).setOrigin(0.5);
    label(this, width / 2, 64, `${game.map.name}  •  ${game.adventure ? game.adventure.title : game.difficulty.label}`, 13, '#c9d3ea').setOrigin(0.5);
    panel(this, 20, 74, 450, height - 154, 'panel');
    panel(this, 490, 74, 450, height - 154, 'panel');

    // Objets (gauche)
    label(this, 40, 90, 'OBJETS', 15, '#ffcb05');
    const items = Object.keys(game.loadout.items) as ItemId[];
    if (!items.length) label(this, 40, 120, 'Aucun objet', 13, '#7f8aa8');
    // Jusqu'à 7 objets : une colonne détaillée ; au-delà, deux colonnes compactes qui restent dans le cadre.
    const compact = items.length > 7;
    const rows = compact ? Math.ceil(items.length / 2) : items.length;
    const rowH = compact ? Math.min(44, Math.floor((height - 154 - 50) / Math.max(1, rows))) : 48;
    items.forEach((id, i) => {
      const n = game.loadout.items[id] ?? 0;
      const evolved = n > ITEM_STARS;
      const it = ITEMS[id];
      const col = compact ? Math.floor(i / rows) : 0;
      const x = 40 + col * 216;
      const y = 118 + (compact ? i % rows : i) * rowH;
      const k = compact ? Math.min(1, rowH / 40) : 1;
      this.add.image(x + 12, y + 14 * k, itemIcon(id, evolved).image!).setScale(k);
      const stars = evolved ? '♛' : `${'★'.repeat(n)}${'☆'.repeat(ITEM_STARS - n)}`;
      const name = evolved ? it.evolution.name : it.name;
      const desc = describeModifiers(itemTotal(id, n)).join(' • ');
      if (compact) {
        label(this, x + 30, y, `${name} ${stars}`, 12, evolved ? '#ffd54f' : '#ffffff').setScale(Math.min(1, 180 / Math.max(1, name.length * 7 + 40)));
        if (rowH >= 34) label(this, x + 30, y + 16, desc, 10, '#c9d3ea', { strokeThickness: 2, wordWrap: { width: 176 }, maxLines: 1 });
      } else {
        label(this, x + 32, y, `${name}  ${stars}`, 14, evolved ? '#ffd54f' : '#ffffff');
        label(this, x + 32, y + 19, desc, 11, '#c9d3ea', { wordWrap: { width: 380 }, strokeThickness: 2 });
      }
    });

    // Attaques (droite)
    label(this, 510, 90, 'ATTAQUES', 15, '#ffcb05');
    (Object.keys(game.loadout.attacks) as AttackId[]).forEach((id, i) => {
      const a = ATTACKS[id];
      const lvl = game.loadout.attacks[id] ?? 1;
      const y = 118 + i * 48;
      const evolved = isEvolvedAttack(id);
      const icon = attackIcon(id, (k) => this.textures.exists(k));
      if (icon.image) this.add.image(522, y + 14, icon.image);
      label(this, 542, y, evolved ? `${a.name} ♛ (évolution max)` : `${a.name}  niv. ${lvl} / ${attackMaxLevel(id)}`, 14, evolved ? '#ffd54f' : '#ffffff');
      label(this, 542, y + 19, a.description, 11, '#c9d3ea', { wordWrap: { width: 380 }, strokeThickness: 2 });
    });

    // Bonus de stat passifs pris au level-up
    const bonuses = Object.entries(game.runBonuses) as [BonusId, number][];
    if (bonuses.length) {
      label(this, 510, height - 132, 'BONUS PASSIFS', 13, '#ffcb05');
      const txt = bonuses.map(([id, n]) => `${BONUSES[id].name}${n > 1 ? ` ×${n}` : ''}`).join('  •  ');
      label(this, 510, height - 112, txt, 12, '#c9d3ea', { wordWrap: { width: 410 }, strokeThickness: 2 });
    }

    new Button(this, width / 2 - 130, height - 40, '▶ Reprendre', () => this.resumeGame(), 240, 46, 'blue');
    new Button(this, width / 2 + 130, height - 40, 'Abandonner', () => game.abandon(), 240, 46, 'red');
    onAction(this, 'pause', () => this.resumeGame());
  }

  private resumeGame(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}
