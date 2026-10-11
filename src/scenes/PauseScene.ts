import Phaser from 'phaser';
import { ATTACKS, ITEMS, ITEM_STARS, attackMaxLevel, type AttackId, type ItemId } from '../config/augments.config';
import { attackIcon, describeModifiers, isEvolvedAttack, itemIcon, itemTotal } from '../game/upgrades';
import { panel } from '../gfx/uiKit';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';

/** Pause : reprise, abandon, et récapitulatif des objets et attaques. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(): void {
    const { width, height } = this.scale;
    const game = this.scene.get('Game') as GameScene;
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.72).setOrigin(0);
    label(this, width / 2, 40, 'PAUSE', 40, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 8 }).setOrigin(0.5);
    label(this, width / 2, 64, `${game.map.name}  •  ${game.difficulty.label}`, 13, '#c9d3ea').setOrigin(0.5);
    panel(this, 20, 74, 450, height - 154, 'panel');
    panel(this, 490, 74, 450, height - 154, 'panel');

    // Objets (gauche)
    label(this, 40, 90, 'OBJETS', 15, '#ffcb05');
    const items = Object.keys(game.loadout.items) as ItemId[];
    if (!items.length) label(this, 40, 120, 'Aucun objet', 13, '#7f8aa8');
    items.forEach((id, i) => {
      const n = game.loadout.items[id] ?? 0;
      const evolved = n > ITEM_STARS;
      const it = ITEMS[id];
      const y = 118 + i * 48;
      this.add.image(52, y + 14, itemIcon(id, evolved).image!);
      const name = evolved ? `${it.evolution.name} ♛` : `${it.name}  ${'★'.repeat(n)}${'☆'.repeat(ITEM_STARS - n)}`;
      label(this, 72, y, name, 14, evolved ? '#ffd54f' : '#ffffff');
      label(this, 72, y + 19, describeModifiers(itemTotal(id, n)).join(' • '), 11, '#c9d3ea', { wordWrap: { width: 380 }, strokeThickness: 2 });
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

    new Button(this, width / 2 - 130, height - 40, '▶ Reprendre', () => this.resumeGame(), 240, 46, 'blue');
    new Button(this, width / 2 + 130, height - 40, 'Abandonner', () => game.abandon(), 240, 46, 'red');
    this.input.keyboard!.once('keydown-ESC', () => this.resumeGame());
  }

  private resumeGame(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}
