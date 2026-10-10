import Phaser from 'phaser';
import { ATTACKS, PASSIVES, attackMaxLevel, type AttackId, type PassiveId } from '../config/augments.config';
import { toCss } from '../gfx/color';
import { attackIcon } from '../game/upgrades';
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
  private coinsText!: Phaser.GameObjects.Text;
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
    this.coinsText = label(this, width - 12, 46, '', 15, '#ffd54f').setOrigin(1, 0);
    this.icons = this.add.container(12, 56);
    this.refreshIcons();
    // Bord rouge discret quand le joueur est touché
    const hurt = this.add.graphics().setAlpha(0);
    for (let i = 0; i < 6; i++) hurt.lineStyle(14, 0xff2a2a, 0.5 - i * 0.08).strokeRect(i * 10, i * 10, width - i * 20, this.scale.height - i * 20);
    const onHurt = () => {
      hurt.setAlpha(1);
      this.tweens.add({ targets: hurt, alpha: 0, duration: 260 });
    };
    this.gameScene.events.on('loadout-changed', this.refreshIcons, this);
    this.gameScene.events.on('player-hurt', onHurt);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameScene.events.off('loadout-changed', this.refreshIcons, this);
      this.gameScene.events.off('player-hurt', onHurt);
    });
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
    this.coinsText.setText(`¤ ${Math.floor(g.coins)}`);
  }

  private refreshIcons(): void {
    this.icons.removeAll(true);
    const lo = this.gameScene.loadout;
    let x = 0;
    for (const id of Object.keys(lo.attacks) as AttackId[]) {
      const icon = attackIcon(id);
      const evolved = !ATTACKS[id].learnable;
      this.addIcon(x, 0, icon.color, lo.attacks[id] ?? 1, attackMaxLevel(id), icon.texture, icon.glyph, evolved);
      x += 38;
    }
    x = 0;
    for (const id of Object.keys(lo.passives) as PassiveId[]) {
      const p = PASSIVES[id];
      this.addIcon(x, 40, p.color, lo.passives[id] ?? 1, p.maxLevel, undefined, p.icon);
      x += 38;
    }
  }

  private addIcon(x: number, y: number, color: number, level: number, max: number, texture?: string, glyph?: string, evolved = false): void {
    const box = this.add.rectangle(x, y, 32, 32, 0x10121a, 0.85).setOrigin(0).setStrokeStyle(2, evolved ? 0xffe066 : color);
    this.icons.add(box);
    if (texture) this.icons.add(this.add.image(x + 16, y + 14, texture).setScale(2.4).setTint(color));
    if (glyph) this.icons.add(label(this, x + 16, y + 14, glyph, 17, toCss(color)).setOrigin(0.5));
    if (evolved) {
      this.icons.add(label(this, x + 26, y - 4, '★', 12, '#ffe066').setOrigin(0.5));
      return;
    }
    // Pastilles de niveau
    const pip = Math.min(4, 28 / max);
    for (let i = 0; i < max; i++) {
      this.icons.add(this.add.rectangle(x + 3 + i * pip, y + 27, Math.max(1, pip - 1), 3, i < level ? 0xffe066 : 0x3a3f52).setOrigin(0));
    }
  }
}
