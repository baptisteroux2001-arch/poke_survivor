import Phaser from 'phaser';
import { toCss } from '../gfx/color';
import { describeOption, type UpgradeOption } from '../game/upgrades';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';

interface LevelUpData {
  level: number;
  choices: UpgradeOption[];
}

/** Choix d'une augmentation (clic ou touches 1 à 4 ; R pour relancer). */
export class LevelUpScene extends Phaser.Scene {
  private chosen = false;
  private choices: UpgradeOption[] = [];
  private cards: Phaser.GameObjects.Container[] = [];
  private rerollText?: Phaser.GameObjects.Text;

  constructor() {
    super('LevelUp');
  }

  private get gameScene(): GameScene {
    return this.scene.get('Game') as GameScene;
  }

  create(data: LevelUpData): void {
    this.chosen = false;
    this.cards = [];
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.62).setOrigin(0);
    const flash = this.add.rectangle(0, 0, width, height, 0xfff3b0, 0.55).setOrigin(0);
    this.tweens.add({ targets: flash, alpha: 0, duration: 350 });

    const title = label(this, width / 2, 62, `NIVEAU ${data.level} !`, 40, '#ffe066').setOrigin(0.5).setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 300, ease: 'Back.easeOut' });
    label(this, width / 2, 102, 'Choisis une augmentation', 16, '#c9d3ea').setOrigin(0.5);

    this.rerollText = label(this, width / 2, height - 28, '', 15, '#4fc3f7').setOrigin(0.5).setInteractive({ useHandCursor: true });
    this.rerollText.on('pointerup', () => this.reroll());
    this.showChoices(data.choices);

    const K = Phaser.Input.Keyboard.KeyCodes;
    const keys = [
      [K.ONE, K.NUMPAD_ONE],
      [K.TWO, K.NUMPAD_TWO],
      [K.THREE, K.NUMPAD_THREE],
      [K.FOUR, K.NUMPAD_FOUR],
    ];
    keys.forEach((codes, i) => {
      for (const code of codes) this.input.keyboard!.addKey(code).on('down', () => this.choices[i] && this.choose(this.choices[i]));
    });
    this.input.keyboard!.addKey(K.R).on('down', () => this.reroll());
  }

  private showChoices(choices: UpgradeOption[]): void {
    for (const c of this.cards) c.destroy();
    this.choices = choices;
    const { width, height } = this.scale;
    const n = choices.length;
    const cardW = n >= 4 ? 210 : 250;
    const gap = n >= 4 ? 16 : 26;
    const x0 = width / 2 - ((n - 1) * (cardW + gap)) / 2;
    this.cards = choices.map((choice, i) => this.card(x0 + i * (cardW + gap), height / 2 + 30, cardW, choice, i));
    const r = this.gameScene.rerolls;
    this.rerollText?.setText(r > 0 ? `[R] Relancer les choix (${r})` : '').setVisible(r > 0);
  }

  private card(x: number, y: number, w: number, choice: UpgradeOption, index: number): Phaser.GameObjects.Container {
    const v = describeOption(choice, this.gameScene.loadout);
    const h = 300;
    const accent = v.hint?.strong ? 0xffe066 : (v.typeColor ?? v.icon.color);
    const c = this.add.container(x, y + 40).setAlpha(0);
    const bg = this.add.rectangle(0, 0, w, h, 0x1a2030, 0.96).setStrokeStyle(v.hint?.strong ? 4 : 3, accent);
    const iconY = -h / 2 + 56;
    const iconBg = this.add.rectangle(0, iconY, 68, 68, 0x0d1018).setStrokeStyle(2, v.icon.color);
    c.add([bg, iconBg]);
    if (v.icon.texture) c.add(this.add.image(0, iconY, v.icon.texture).setScale(6).setTint(v.icon.color));
    if (v.icon.glyph) c.add(label(this, 0, iconY, v.icon.glyph, 38, toCss(v.icon.color)).setOrigin(0.5));

    let ty = -h / 2 + 106;
    c.add(label(this, 0, ty, v.tag, 12, toCss(v.typeColor ?? v.icon.color)).setOrigin(0.5));
    ty += 26;
    c.add(label(this, 0, ty, v.title, 21).setOrigin(0.5));
    ty += 22;
    if (v.typeLabel && v.typeColor !== undefined) {
      const chip = this.add.rectangle(0, ty, 74, 18, v.typeColor).setStrokeStyle(1, 0x10121a);
      c.add([chip, label(this, 0, ty, v.typeLabel.toUpperCase(), 11, '#10121a', { strokeThickness: 0 }).setOrigin(0.5)]);
      ty += 18;
    }
    c.add(label(this, 0, ty + 6, v.desc, 14, '#d7def0', { align: 'center', wordWrap: { width: w - 28 } }).setOrigin(0.5, 0));
    if (v.hint) {
      c.add(
        label(this, 0, h / 2 - 46, v.hint.text, 12, v.hint.strong ? '#ffe066' : '#9fb2d9', { align: 'center', wordWrap: { width: w - 20 } }).setOrigin(0.5),
      );
      if (v.hint.strong) {
        this.tweens.add({ targets: bg, alpha: { from: 0.96, to: 0.8 }, duration: 500, yoyo: true, repeat: -1 });
      }
    }
    c.add(label(this, 0, h / 2 - 18, `[${index + 1}]`, 13, '#7f8aa8').setOrigin(0.5));

    this.tweens.add({ targets: c, y, alpha: 1, duration: 260, delay: 60 + index * 60, ease: 'Back.easeOut' });
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => {
      bg.setFillStyle(0x283250, 1);
      c.setScale(1.04);
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(0x1a2030, 0.96);
      c.setScale(1);
    });
    bg.on('pointerup', () => this.choose(choice));
    return c;
  }

  private reroll(): void {
    if (this.chosen) return;
    const next = this.gameScene.reroll();
    if (next) this.showChoices(next);
  }

  private choose(choice: UpgradeOption): void {
    if (this.chosen) return;
    this.chosen = true;
    const game = this.gameScene;
    this.scene.stop();
    game.chooseUpgrade(choice);
  }
}
