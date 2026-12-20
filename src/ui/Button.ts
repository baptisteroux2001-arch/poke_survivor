import Phaser from 'phaser';
import { SLICE } from '../gfx/uiKit';
import { label } from './text';

export type ButtonVariant = 'red' | 'blue' | 'gold' | 'dark';

/** Bouton pixel art façon Poké Ball : 3 états (normal, survol, appuyé). */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.NineSlice;
  private text: Phaser.GameObjects.Text;
  private variant: ButtonVariant;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    text: string,
    onClick: () => void,
    width = 240,
    height = 46,
    variant: ButtonVariant = 'red',
  ) {
    super(scene, x, y);
    this.variant = variant;
    const c = SLICE.btn;
    this.bg = scene.add.nineslice(0, 0, `ui_btn_${variant}`, undefined, width, height, c, c, c, c + 2);
    this.text = label(scene, 0, -2, text, height < 40 ? 15 : 19, variant === 'gold' ? '#3a2600' : '#ffffff', {
      stroke: variant === 'gold' ? '#fff3b0' : '#1a0d10',
      strokeThickness: variant === 'gold' ? 0 : 3,
    }).setOrigin(0.5);
    this.add([this.bg, this.text]);
    this.setSize(width, height);
    this.fitText();
    this.setInteractive({ useHandCursor: true });
    this.on('pointerover', () => this.state_('hover'));
    this.on('pointerout', () => this.state_(''));
    this.on('pointerdown', () => this.state_('down'));
    this.on('pointerup', (p: Phaser.Input.Pointer) => {
      // au doigt, pas de survol : le bouton ne doit pas rester « allumé » après l'appui
      this.state_(p.wasTouch ? '' : 'hover');
      onClick();
    });
    scene.add.existing(this);
  }

  private state_(s: '' | 'hover' | 'down'): void {
    this.bg.setTexture(`ui_btn_${this.variant}${s ? `_${s}` : ''}`);
    this.text.setY(s === 'down' ? 0 : -2);
  }

  /** Ajoute une petite icône (ex. pièce) à droite du texte. */
  withIcon(texture: string, scale = 2): this {
    const icon = this.scene.add.image(0, -2, texture).setScale(scale);
    const gap = 6;
    const total = this.text.width + gap + icon.displayWidth;
    this.text.setX(-total / 2 + this.text.width / 2);
    icon.setX(total / 2 - icon.displayWidth / 2);
    this.add(icon);
    return this;
  }

  /** Change la couleur du bouton (onglets). */
  setVariant(variant: ButtonVariant): this {
    if (variant === this.variant) return this;
    this.variant = variant;
    this.state_('');
    this.text.setColor(variant === 'gold' ? '#3a2600' : '#ffffff');
    this.text.setStroke(variant === 'gold' ? '#fff3b0' : '#1a0d10', variant === 'gold' ? 0 : 3);
    return this;
  }

  setLabel(text: string): this {
    this.text.setText(text);
    this.fitText();
    return this;
  }

  /** Texte trop long pour le bouton : réduit pour rester dans le cadre. */
  private fitText(): void {
    this.text.setScale(1);
    const room = this.width - 16;
    if (this.text.width > room) this.text.setScale(room / this.text.width);
  }
}
