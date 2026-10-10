import Phaser from 'phaser';
import { label } from './text';

/** Curseur de 0 à 100 % (clic, glisser, ou boutons − / +). */
export class Slider extends Phaser.GameObjects.Container {
  private fill: Phaser.GameObjects.Rectangle;
  private knob: Phaser.GameObjects.Arc;
  private valueText: Phaser.GameObjects.Text;
  private value: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    caption: string,
    initial: number,
    private readonly onChange: (v: number) => void,
    private readonly trackW = 260,
  ) {
    super(scene, x, y);
    this.value = initial;
    const cap = label(scene, -trackW / 2 - 150, 0, caption, 16).setOrigin(0, 0.5);
    const track = scene.add.rectangle(0, 0, trackW, 10, 0x0d1018).setStrokeStyle(2, 0x4a5064);
    this.fill = scene.add.rectangle(-trackW / 2, 0, 0, 10, 0x4fc3f7).setOrigin(0, 0.5);
    this.knob = scene.add.circle(0, 0, 10, 0xffffff).setStrokeStyle(3, 0x4fc3f7);
    this.valueText = label(scene, trackW / 2 + 70, 0, '', 15).setOrigin(0.5);
    const minus = label(scene, -trackW / 2 - 26, 0, '−', 22, '#9fb2d9').setOrigin(0.5).setInteractive({ useHandCursor: true });
    const plus = label(scene, trackW / 2 + 26, 0, '+', 22, '#9fb2d9').setOrigin(0.5).setInteractive({ useHandCursor: true });
    minus.on('pointerup', () => this.set(Math.round((this.value - 0.1) * 10) / 10, true));
    plus.on('pointerup', () => this.set(Math.round((this.value + 0.1) * 10) / 10, true));
    const hit = scene.add.rectangle(0, 0, trackW + 20, 30, 0xffffff, 0.001).setInteractive({ useHandCursor: true, draggable: true });
    const fromPointer = (p: Phaser.Input.Pointer) => this.set((p.x - (this.x - trackW / 2)) / trackW, true);
    hit.on('pointerdown', fromPointer);
    hit.on('drag', fromPointer);
    this.add([cap, track, this.fill, this.knob, this.valueText, minus, plus, hit]);
    scene.add.existing(this);
    this.set(initial, false);
  }

  set(v: number, notify: boolean): void {
    this.value = Phaser.Math.Clamp(v, 0, 1);
    const x = -this.trackW / 2 + this.trackW * this.value;
    this.fill.width = this.trackW * this.value;
    this.knob.x = x;
    this.valueText.setText(this.value === 0 ? 'Muet' : `${Math.round(this.value * 100)} %`);
    if (notify) this.onChange(this.value);
  }
}
