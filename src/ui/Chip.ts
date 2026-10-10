import Phaser from 'phaser';
import { toCss } from '../gfx/color';
import { label } from './text';

/** Petit bouton à bascule (filtres). */
export class Chip extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private text: Phaser.GameObjects.Text;
  private toggled = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    caption: string,
    private readonly color: number,
    onClick: () => void,
    width?: number,
  ) {
    super(scene, x, y);
    this.text = label(scene, 0, 0, caption, 12, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
    const w = width ?? this.text.width + 16;
    this.bg = scene.add.rectangle(0, 0, w, 22, 0x1a2030).setStrokeStyle(2, color);
    this.add([this.bg, this.text]);
    this.setSize(w, 22);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerup', onClick);
    scene.add.existing(this);
  }

  get chipWidth(): number {
    return this.bg.width;
  }

  setOn(on: boolean): this {
    this.toggled = on;
    this.bg.setFillStyle(on ? this.color : 0x1a2030);
    this.text.setColor(on ? '#10121a' : toCss(0xffffff)).setStroke(on ? toCss(this.color) : '#10121a', 2);
    return this;
  }

  get isOn(): boolean {
    return this.toggled;
  }
}
