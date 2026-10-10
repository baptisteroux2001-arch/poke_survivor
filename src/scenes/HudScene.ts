import Phaser from 'phaser';
import { ATTACKS, ITEMS, ITEM_STARS, attackMaxLevel, type AttackId, type ItemId } from '../config/augments.config';
import { GAME } from '../config/game.config';
import { toCss } from '../gfx/color';
import { attackIcon, describeModifiers, isEvolvedAttack, itemIcon, itemTotal, type Icon } from '../game/upgrades';
import { addGlint } from '../ui/glint';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';

const SLOT = 34;
/** Cases d'attaque juste sous la barre de PV, objets en dessous. */
const ATTACKS_Y = 56;
const ITEMS_Y = 104;

/** HUD affiché par-dessus la partie : barres, timer, objets (avec étoiles) et attaques. */
export class HudScene extends Phaser.Scene {
  private gameScene!: GameScene;
  private bars!: Phaser.GameObjects.Graphics;
  private timer!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private killsText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private icons!: Phaser.GameObjects.Container;
  private tooltip!: Phaser.GameObjects.Container;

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
    this.icons = this.add.container(0, 0);
    this.tooltip = this.add.container(0, 0).setDepth(10).setVisible(false);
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

    // Attaques : GAME.maxAttacks cases, vides (avec un +) tant qu'elles ne sont pas prises
    const attacks = Object.keys(lo.attacks) as AttackId[];
    for (let i = 0; i < GAME.maxAttacks; i++) {
      const x = 12 + i * (SLOT + 4);
      const id = attacks[i];
      if (!id) {
        this.icons.add(this.add.rectangle(x, ATTACKS_Y, SLOT, SLOT, 0x10121a, 0.55).setOrigin(0).setStrokeStyle(2, 0x4a5064));
        this.icons.add(label(this, x + SLOT / 2, ATTACKS_Y + SLOT / 2, '+', 20, '#6c7690', { strokeThickness: 0 }).setOrigin(0.5));
        this.hover(x, ATTACKS_Y, 'Case d\'attaque libre', [`${GAME.maxAttacks} attaques au maximum par partie.`]);
        continue;
      }
      const a = ATTACKS[id];
      const evolved = isEvolvedAttack(id);
      const lvl = lo.attacks[id] ?? 1;
      this.slot(x, ATTACKS_Y, attackIcon(id, (k) => this.textures.exists(k)), evolved);
      const text = evolved ? 'MAX' : `Niv.${lvl}`;
      this.icons.add(label(this, x + SLOT / 2, ATTACKS_Y + SLOT + 4, text, 9, evolved ? '#ffd54f' : '#c9d3ea', { strokeThickness: 2 }).setOrigin(0.5));
      this.hover(x, ATTACKS_Y, evolved ? `${a.name} ♛` : `${a.name} (niv. ${lvl} / ${attackMaxLevel(id)})`, [a.description]);
    }

    // Objets, dans l'ordre d'obtention
    (Object.keys(lo.items) as ItemId[]).forEach((id, i) => {
      const n = lo.items[id] ?? 0;
      const evolved = n > ITEM_STARS;
      const it = ITEMS[id];
      const x = 12 + i * (SLOT + 4);
      this.slot(x, ITEMS_Y, itemIcon(id, evolved), evolved);
      if (evolved) {
        this.icons.add(label(this, x + SLOT / 2, ITEMS_Y + SLOT + 4, '♛', 13, '#ffd54f').setOrigin(0.5));
      } else {
        for (let k = 0; k < ITEM_STARS; k++) {
          this.icons.add(label(this, x + 4 + k * 6.5, ITEMS_Y + SLOT + 4, '★', 8, k < n ? '#ffd54f' : '#3a3f52', { strokeThickness: 2 }).setOrigin(0.5));
        }
      }
      const name = evolved ? `${it.evolution.name} ♛` : `${it.name} ${'★'.repeat(n)}${'☆'.repeat(ITEM_STARS - n)}`;
      this.hover(x, ITEMS_Y, name, describeModifiers(itemTotal(id, n)));
    });
  }

  private slot(x: number, y: number, icon: Icon, evolved: boolean): void {
    const box = this.add.rectangle(x, y, SLOT, SLOT, evolved ? 0x3a2c08 : 0x10121a, 0.88).setOrigin(0).setStrokeStyle(2, evolved ? 0xffd54f : icon.color);
    this.icons.add(box);
    if (icon.image) this.icons.add(this.add.image(x + SLOT / 2, y + SLOT / 2, icon.image));
    else if (icon.texture) this.icons.add(this.add.image(x + SLOT / 2, y + SLOT / 2, icon.texture).setScale(2.6).setTint(icon.color));
    else if (icon.glyph) this.icons.add(label(this, x + SLOT / 2, y + SLOT / 2, icon.glyph, 18, toCss(icon.color)).setOrigin(0.5));
    if (evolved) {
      // petit reflet qui balaie l'icône
      addGlint(this, this.icons, x + 4, x + SLOT - 4, y + SLOT / 2, SLOT - 8);
    }
  }

  /** Infobulle au survol : nom et bonus total. */
  private hover(x: number, y: number, title: string, lines: string[]): void {
    const zone = this.add.zone(x, y, SLOT, SLOT).setOrigin(0).setInteractive();
    this.icons.add(zone);
    zone.on('pointerover', () => {
      this.tooltip.removeAll(true);
      const t = label(this, 8, 6, title, 13, '#ffe066');
      const body = label(this, 8, 26, lines.join('\n') || '—', 12, '#d7def0', { wordWrap: { width: 260 } });
      const w = Math.max(t.width, body.width) + 16;
      const h = 34 + body.height;
      this.tooltip.add([this.add.rectangle(0, 0, w, h, 0x10131c, 0.95).setOrigin(0).setStrokeStyle(2, 0x8fa6d6), t, body]);
      this.tooltip.setPosition(Math.min(x, this.scale.width - w - 8), y + SLOT + 16).setVisible(true);
    });
    zone.on('pointerout', () => this.tooltip.setVisible(false));
  }
}
