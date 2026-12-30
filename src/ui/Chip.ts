import Phaser from 'phaser';
import { SLICE } from '../gfx/uiKit';
import { label } from './text';

/** Petite puce pixel art à bascule (filtres), teintée de sa couleur. */
export class Chip extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.NineSlice;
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
    /** Petit dessin à gauche du texte. */
    icon?: { key: string; scale: number },
  ) {
    super(scene, x, y);
    this.text = label(scene, 0, -1, caption, 12, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5);
    const img = icon ? scene.add.image(0, 0, icon.key).setScale(icon.scale) : null;
    const iw = img ? img.displayWidth + 3 : 0;
    const w = width ?? this.text.width + iw + 20;
    const c = SLICE.chip;
    this.bg = scene.add.nineslice(0, 0, 'ui_chip', undefined, w, 24, c, c, c, c).setTint(color);
    this.add([this.bg, this.text]);
    if (img) {
      this.text.setX(iw / 2);
      this.add(img.setX(-(this.text.width + 3) / 2));
    }
    this.setSize(w, 24);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerup', onClick);
    this.on('pointerover', () => this.setScale(1.05));
    this.on('pointerout', () => this.setScale(1));
    scene.add.existing(this);
  }

  get chipWidth(): number {
    return this.bg.width;
  }

  setOn(on: boolean): this {
    this.toggled = on;
    this.bg.setTexture(on ? 'ui_chip_on' : 'ui_chip').setTint(this.color);
    this.text.setColor(on ? '#10121a' : '#ffffff').setStroke(on ? '#ffffff' : '#10121a', on ? 0 : 3);
    return this;
  }

  get isOn(): boolean {
    return this.toggled;
  }
}
