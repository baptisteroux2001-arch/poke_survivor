import Phaser from 'phaser';
import { TYPES, type TypeId } from '../config/types.config';
import { toCss } from '../gfx/color';
import { describeOption, type UpgradeOption } from '../game/upgrades';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';

interface LevelUpData {
  level: number;
  choices: UpgradeOption[];
}

/** Choix d'une augmentation parmi 3 (clic ou touches 1, 2, 3). */
export class LevelUpScene extends Phaser.Scene {
  private chosen = false;

  constructor() {
    super('LevelUp');
  }

  create(data: LevelUpData): void {
    this.chosen = false;
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.62).setOrigin(0);
    const flash = this.add.rectangle(0, 0, width, height, 0xfff3b0, 0.55).setOrigin(0);
    this.tweens.add({ targets: flash, alpha: 0, duration: 350 });

    const title = label(this, width / 2, 70, `NIVEAU ${data.level} !`, 40, '#ffe066').setOrigin(0.5).setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 300, ease: 'Back.easeOut' });
    label(this, width / 2, 112, 'Choisis une augmentation', 16, '#c9d3ea').setOrigin(0.5);

    const cardW = 250;
    const gap = 26;
    const n = data.choices.length;
    const x0 = width / 2 - ((n - 1) * (cardW + gap)) / 2;
    data.choices.forEach((choice, i) => this.card(x0 + i * (cardW + gap), height / 2 + 40, cardW, choice, i));

    const K = Phaser.Input.Keyboard.KeyCodes;
    [K.ONE, K.TWO, K.THREE].slice(0, n).forEach((code, i) => {
      this.input.keyboard!.addKey(code).once('down', () => this.choose(data.choices[i]));
    });
    [K.NUMPAD_ONE, K.NUMPAD_TWO, K.NUMPAD_THREE].slice(0, n).forEach((code, i) => {
      this.input.keyboard!.addKey(code).once('down', () => this.choose(data.choices[i]));
    });
  }

  private card(x: number, y: number, w: number, choice: UpgradeOption, index: number): void {
    const v = describeOption(choice, (t) => TYPES[t as TypeId]?.color ?? 0xffffff);
    const h = 270;
    const c = this.add.container(x, y + 40).setAlpha(0);
    const bg = this.add.rectangle(0, 0, w, h, 0x1a2030, 0.96).setStrokeStyle(3, v.color);
    const iconBg = this.add.rectangle(0, -h / 2 + 62, 72, 72, 0x0d1018).setStrokeStyle(2, v.color);
    c.add([bg, iconBg]);
    if (v.texture) c.add(this.add.image(0, -h / 2 + 62, v.texture).setScale(6));
    if (v.glyph) c.add(label(this, 0, -h / 2 + 62, v.glyph, 40, toCss(v.color)).setOrigin(0.5));
    c.add(label(this, 0, -h / 2 + 118, v.tag, 12, toCss(v.color)).setOrigin(0.5));
    c.add(label(this, 0, -h / 2 + 144, v.title, 22).setOrigin(0.5));
    c.add(
      label(this, 0, -h / 2 + 176, v.desc, 15, '#d7def0', { align: 'center', wordWrap: { width: w - 30 } }).setOrigin(0.5, 0),
    );
    c.add(label(this, 0, h / 2 - 20, `[${index + 1}]`, 14, '#7f8aa8').setOrigin(0.5));

    this.tweens.add({ targets: c, y, alpha: 1, duration: 260, delay: 80 + index * 70, ease: 'Back.easeOut' });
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
  }

  private choose(choice: UpgradeOption): void {
    if (this.chosen) return;
    this.chosen = true;
    const game = this.scene.get('Game') as GameScene;
    this.scene.stop();
    game.chooseUpgrade(choice);
  }
}
