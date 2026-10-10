import Phaser from 'phaser';
import { ATTACKS, ITEMS, ITEM_STARS, attackMaxLevel, type AttackId, type ItemId } from '../config/augments.config';
import { GAME } from '../config/game.config';
import { toCss } from '../gfx/color';
import { attackIcon, describeModifiers, isEvolvedAttack, itemIcon, itemTotal, type Icon } from '../game/upgrades';
import { addGlint } from '../ui/glint';
import { label } from '../ui/text';
import { drawBarFill, hpColor, panel, SLICE, UI } from '../gfx/uiKit';
import type { GameScene } from './GameScene';

const SLOT = 36;
/** Boîte du Pokémon (nom, PV, EXP) en haut à gauche, attaques dessous, objets encore dessous. */
const BOX = { x: 8, y: 8, w: 258, h: 84 };
const ATTACKS_Y = 100;
const ITEMS_Y = 152;
/** Rainure intérieure de la barre de PV (dans la texture ui_hp). */
const HP = { x: BOX.x + 14, y: BOX.y + 30, w: 230, h: 18 };

/** HUD façon combat Pokémon : boîte du Pokémon avec PV et EXP, timer, compteurs, attaques et objets. */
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
  private shownHp = 1;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.gameScene = this.scene.get('Game') as GameScene;
    const { width } = this.scale;
    this.shownHp = 1;

    // Boîte du Pokémon
    panel(this, BOX.x, BOX.y, BOX.w, BOX.h, 'light');
    const name = this.gameScene.player?.def.name.toUpperCase() ?? '';
    label(this, BOX.x + 16, BOX.y + 17, name, 16, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
    this.levelText = label(this, BOX.x + BOX.w - 14, BOX.y + 17, '', 15, UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0.5);
    this.add.nineslice(HP.x, HP.y, 'ui_hp', undefined, HP.w, HP.h, SLICE.hp.left, SLICE.hp.right, 6, 6).setOrigin(0);
    label(this, HP.x + 13, HP.y + 8, 'PV', 11, '#5a3a00', { strokeThickness: 0 }).setOrigin(0.5);
    this.hpText = label(this, BOX.x + BOX.w - 14, BOX.y + 58, '', 13, UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0.5);
    label(this, BOX.x + 16, BOX.y + 72, 'EXP', 10, '#3b6fd8', { strokeThickness: 0 }).setOrigin(0, 0.5);
    this.bars = this.add.graphics();

    // Timer au centre, compteurs à droite
    panel(this, width / 2 - 64, 6, 128, 44, 'panel');
    this.timer = label(this, width / 2, 27, '00:00', 26).setOrigin(0.5);
    panel(this, width - 156, 6, 150, 44, 'panel');
    label(this, width - 140, 27, '☠', 16, '#ff9a9a').setOrigin(0.5);
    this.killsText = label(this, width - 128, 27, '', 15).setOrigin(0, 0.5);
    this.add.image(width - 64, 27, 'coin').setScale(2.5);
    this.coinsText = label(this, width - 52, 27, '', 15, '#ffd54f').setOrigin(0, 0.5);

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

  update(_t: number, dt: number): void {
    const g = this.gameScene;
    if (!g.player) return;
    const p = g.player;
    this.bars.clear();

    // PV : la barre descend en douceur, comme dans les combats Pokémon
    const hpRatio = Phaser.Math.Clamp(p.hp / p.stats.maxHp, 0, 1);
    this.shownHp += (hpRatio - this.shownHp) * Math.min(1, dt / 120);
    const gx = HP.x + SLICE.hp.left;
    const gw = HP.w - SLICE.hp.left - SLICE.hp.right;
    drawBarFill(this.bars, gx, HP.y + 4, gw, HP.h - 8, this.shownHp, hpColor(this.shownHp));
    this.hpText.setText(`${Math.ceil(Math.max(0, p.hp))} / ${p.stats.maxHp}`);
    this.levelText.setText(`Nv.${g.level}`);

    // EXP : fine barre bleue
    const ex = BOX.x + 44;
    const ew = BOX.w - 60;
    const ey = BOX.y + 69;
    this.bars.fillStyle(0x2b3550).fillRect(ex - 2, ey - 2, ew + 4, 10);
    this.bars.fillStyle(0x1a2133).fillRect(ex, ey, ew, 6);
    drawBarFill(this.bars, ex, ey, ew, 6, g.xp / g.xpNeeded, 0x48a8f8);

    const s = Math.floor(g.elapsedMs / 1000);
    this.timer.setText(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
    this.killsText.setText(String(g.kills));
    this.coinsText.setText(String(Math.floor(g.coins)));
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
        this.icons.add(this.add.nineslice(x, ATTACKS_Y, 'ui_slot', undefined, SLOT, SLOT, SLICE.slot, SLICE.slot, SLICE.slot, SLICE.slot).setOrigin(0).setTint(0x6c7690).setAlpha(0.7));
        this.icons.add(label(this, x + SLOT / 2, ATTACKS_Y + SLOT / 2 - 1, '+', 22, '#aab4cc').setOrigin(0.5));
        this.hover(x, ATTACKS_Y, 'Case d\'attaque libre', [`${GAME.maxAttacks} attaques au maximum par partie.`]);
        continue;
      }
      const a = ATTACKS[id];
      const evolved = isEvolvedAttack(id);
      const lvl = lo.attacks[id] ?? 1;
      this.slot(x, ATTACKS_Y, attackIcon(id, (k) => this.textures.exists(k)), evolved);
      const text = evolved ? 'MAX' : `Niv.${lvl}`;
      this.icons.add(label(this, x + SLOT / 2, ATTACKS_Y + SLOT + 6, text, 10, evolved ? '#ffd54f' : '#c9d3ea', { strokeThickness: 2 }).setOrigin(0.5));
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
        this.icons.add(label(this, x + SLOT / 2, ITEMS_Y + SLOT + 6, '♛', 13, '#ffd54f').setOrigin(0.5));
      } else {
        for (let k = 0; k < ITEM_STARS; k++) {
          this.icons.add(label(this, x + 5 + k * 6.5, ITEMS_Y + SLOT + 6, '★', 9, k < n ? '#ffd54f' : '#3a3f52', { strokeThickness: 2 }).setOrigin(0.5));
        }
      }
      const name = evolved ? `${it.evolution.name} ♛` : `${it.name} ${'★'.repeat(n)}${'☆'.repeat(ITEM_STARS - n)}`;
      this.hover(x, ITEMS_Y, name, describeModifiers(itemTotal(id, n)));
    });
  }

  private slot(x: number, y: number, icon: Icon, evolved: boolean): void {
    const box = this.add.nineslice(x, y, 'ui_slot', undefined, SLOT, SLOT, SLICE.slot, SLICE.slot, SLICE.slot, SLICE.slot).setOrigin(0);
    box.setTint(evolved ? 0xffd54f : icon.color);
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
      const t = label(this, 14, 10, title, 14, '#c62828', { strokeThickness: 0 });
      const body = label(this, 14, 32, lines.join('\n') || '—', 12, UI.textDark, { wordWrap: { width: 260 }, strokeThickness: 0 });
      const w = Math.max(t.width, body.width) + 28;
      const h = 44 + body.height;
      this.tooltip.add([panel(this, 0, 0, w, h, 'light'), t, body]);
      this.tooltip.setPosition(Math.min(x, this.scale.width - w - 8), y + SLOT + 16).setVisible(true);
    });
    zone.on('pointerout', () => this.tooltip.setVisible(false));
  }
}
