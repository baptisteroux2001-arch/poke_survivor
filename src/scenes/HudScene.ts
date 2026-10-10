import Phaser from 'phaser';
import { ATTACKS, attackMaxLevel, type AttackId } from '../config/attacks.config';
import { PASSIVES, type PassiveId } from '../config/passives.config';
import { TYPES } from '../config/types.config';
import { toCss } from '../gfx/color';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';

/** HUD affiché par-dessus la partie : barres, timer, niveau, attaques et passifs. */
export class HudScene extends Phaser.Scene {
  private gameScene!: GameScene;
  private bars!: Phaser.GameObjects.Graphics;
  private timer!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private killsText!: Phaser.GameObjects.Text;
  private icons!: Phaser.GameObjects.Container;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.gameScene = this.scene.get('Game') as GameScene;
    const { width } = this.scale;
    this.bars = this.add.graphics();
    this.levelText = label(this, width - 10, 3, '', 14).setOrigin(1, 0);
    this.timer = label(this, width / 2, 22, '00:00', 26).setOrigin(0.5, 0);
    this.hpText = label(this, 16, 30, '', 13);
    this.killsText = label(this, width - 12, 26, '', 15, '#ffd0d0').setOrigin(1, 0);
    this.icons = this.add.container(12, 56);
    this.refreshIcons();
    this.gameScene.events.on('loadout-changed', this.refreshIcons, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.gameScene.events.off('loadout-changed', this.refreshIcons, this));
  }

  update(): void {
    const g = this.gameScene;
    if (!g.player) return;
    const { width } = this.scale;
    const p = g.player;

    this.bars.clear();
    // Barre d'XP (haut de l'écran)
    const xpRatio = Phaser.Math.Clamp(g.xp / g.xpNeeded, 0, 1);
    this.bars.fillStyle(0x10121a, 0.9).fillRect(0, 0, width, 20);
    this.bars.fillStyle(0x3d9bff).fillRect(2, 2, (width - 4) * xpRatio, 16);
    this.bars.fillStyle(0xffffff, 0.25).fillRect(2, 2, (width - 4) * xpRatio, 5);
    this.levelText.setText(`Niv. ${g.level}`);

    // Barre de PV
    const hpRatio = Phaser.Math.Clamp(p.hp / p.stats.maxHp, 0, 1);
    this.bars.fillStyle(0x10121a, 0.9).fillRect(10, 28, 204, 20);
    this.bars.fillStyle(0x5a1d24).fillRect(12, 30, 200, 16);
    this.bars.fillStyle(hpRatio > 0.25 ? 0x4cd964 : 0xff4f4f).fillRect(12, 30, 200 * hpRatio, 16);
    this.hpText.setText(`${Math.ceil(Math.max(0, p.hp))} / ${p.stats.maxHp}`);

    const s = Math.floor(g.elapsedMs / 1000);
    this.timer.setText(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
    this.killsText.setText(`☠ ${g.kills}`);
  }

  private refreshIcons(): void {
    this.icons.removeAll(true);
    const lo = this.gameScene.loadout;
    let x = 0;
    for (const id of Object.keys(lo.attacks) as AttackId[]) {
      const a = ATTACKS[id];
      this.addIcon(x, 0, TYPES[a.type].color, lo.attacks[id] ?? 1, attackMaxLevel(id), `proj_${a.type}`);
      x += 38;
    }
    x = 0;
    for (const id of Object.keys(lo.passives) as PassiveId[]) {
      const p = PASSIVES[id];
      this.addIcon(x, 40, p.color, lo.passives[id] ?? 1, p.maxLevel, undefined, p.icon);
      x += 38;
    }
  }

  private addIcon(x: number, y: number, color: number, level: number, max: number, texture?: string, glyph?: string): void {
    const box = this.add.rectangle(x, y, 32, 32, 0x10121a, 0.85).setOrigin(0).setStrokeStyle(2, color);
    this.icons.add(box);
    if (texture) this.icons.add(this.add.image(x + 16, y + 14, texture).setScale(2.4));
    if (glyph) this.icons.add(label(this, x + 16, y + 14, glyph, 17, toCss(color)).setOrigin(0.5));
    // Pastilles de niveau
    const pip = Math.min(4, 28 / max);
    for (let i = 0; i < max; i++) {
      this.icons.add(this.add.rectangle(x + 3 + i * pip, y + 27, Math.max(1, pip - 1), 3, i < level ? 0xffe066 : 0x3a3f52).setOrigin(0));
    }
  }
}
