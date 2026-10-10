import Phaser from 'phaser';
import { label } from './text';

/** Bouton simple : rectangle + texte, survol et clic. */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, onClick: () => void, width = 240, height = 46) {
    super(scene, x, y);
    this.bg = scene.add.rectangle(0, 0, width, height, 0x263046).setStrokeStyle(3, 0x8fa6d6);
    this.text = label(scene, 0, 0, text, height < 40 ? 16 : 20).setOrigin(0.5);
    this.add([this.bg, this.text]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerover', () => this.bg.setFillStyle(0x3a4766));
    this.on('pointerout', () => this.bg.setFillStyle(0x263046));
    this.on('pointerdown', () => this.setScale(0.96));
    this.on('pointerup', () => {
      this.setScale(1);
      onClick();
    });
    scene.add.existing(this);
  }

  setLabel(text: string): this {
    this.text.setText(text);
    return this;
  }
}
