import Phaser from 'phaser';
import { drawBarFill, UI } from '../gfx/uiKit';
import { keep, label } from './text';

/** Curseur pixel art de 0 à 100 % (clic, glisser, ou boutons − / +). */
export class Slider extends Phaser.GameObjects.Container {
  private bar: Phaser.GameObjects.Graphics;
  private knob: Phaser.GameObjects.Graphics;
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
    private readonly color = UI.blue,
  ) {
    super(scene, x, y);
    this.value = initial;
    const cap = label(scene, -trackW / 2 - 170, 0, caption, keep(16), UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
    this.bar = scene.add.graphics();
    this.knob = scene.add.graphics();
    this.valueText = label(scene, trackW / 2 + 82, 0, '', 15, UI.textDark, { strokeThickness: 0 }).setOrigin(0.5);
    const step = (txt: string, dx: number, dv: number) => {
      const b = scene.add.nineslice(dx, 0, 'ui_btn_blue', undefined, 26, 26, 8, 8, 8, 10).setInteractive({ useHandCursor: true });
      const t = label(scene, dx, -1, txt, 18).setOrigin(0.5);
      b.on('pointerover', () => b.setTexture('ui_btn_blue_hover'));
      b.on('pointerout', () => b.setTexture('ui_btn_blue'));
      b.on('pointerup', () => this.set(Math.round((this.value + dv) * 10) / 10, true));
      return [b, t];
    };
    const hit = scene.add.rectangle(0, 0, trackW + 20, 30, 0xffffff, 0.001).setInteractive({ useHandCursor: true, draggable: true });
    const fromPointer = (p: Phaser.Input.Pointer) => this.set((p.worldX - (this.x - trackW / 2)) / trackW, true);
    hit.on('pointerdown', fromPointer);
    hit.on('drag', fromPointer);
    this.add([cap, this.bar, this.knob, this.valueText, ...step('−', -trackW / 2 - 28, -0.1), ...step('+', trackW / 2 + 28, 0.1), hit]);
    scene.add.existing(this);
    this.set(initial, false);
  }

  set(v: number, notify: boolean): void {
    this.value = Phaser.Math.Clamp(v, 0, 1);
    const w = this.trackW;
    const g = this.bar.clear();
    g.fillStyle(UI.ink).fillRect(-w / 2 - 4, -8, w + 8, 16);
    g.fillStyle(0x5c6a8c).fillRect(-w / 2 - 2, -6, w + 4, 12);
    g.fillStyle(0x242b3f).fillRect(-w / 2, -4, w, 8);
    drawBarFill(g, -w / 2, -4, w, 8, this.value, this.color);
    // repères tous les 10 %
    for (let k = 1; k < 10; k++) g.fillStyle(0x000000, 0.25).fillRect(-w / 2 + (w * k) / 10 - 1, -4, 2, 8);
    const x = Math.round(-w / 2 + w * this.value);
    const kn = this.knob.clear();
    kn.fillStyle(UI.ink).fillRect(x - 7, -13, 14, 26);
    kn.fillStyle(0xffffff).fillRect(x - 5, -11, 10, 22);
    kn.fillStyle(0xc9d3ea).fillRect(x - 5, 3, 10, 8);
    kn.fillStyle(this.color).fillRect(x - 1, -7, 2, 14);
    this.valueText.setText(this.value === 0 ? 'Muet' : `${Math.round(this.value * 100)} %`);
    if (notify) this.onChange(this.value);
  }
}
