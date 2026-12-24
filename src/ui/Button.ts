import Phaser from 'phaser';
import { SLICE } from '../gfx/uiKit';
import { label } from './text';

export type ButtonVariant = 'red' | 'blue' | 'gold' | 'dark';

/** Bouton pixel art façon Poké Ball : 3 états (normal, survol, appuyé). */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.NineSlice;
  private text: Phaser.GameObjects.Text;
  private variant: ButtonVariant;
  /** Fond + texte (+ icône) : légèrement réduits à l'appui, sans toucher à l'échelle du bouton lui-même. */
  private inner: Phaser.GameObjects.Container;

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
    this.inner = scene.add.container(0, 0, [this.bg, this.text]);
    this.add(this.inner);
    this.setSize(width, height);
    this.fitText();
    this.setInteractive({ useHandCursor: true });
    // on ne déclenche que si l'appui a commencé sur le bouton : un doigt levé au-dessus
    // (après avoir glissé sur le joystick, par exemple) ne clique pas tout seul
    let armed = false;
    this.on('pointerover', () => this.state_('hover'));
    this.on('pointerout', () => {
      armed = false;
      this.state_('');
    });
    this.on('pointerdown', () => {
      armed = true;
      this.state_('down');
    });
    this.on('pointerup', (p: Phaser.Input.Pointer) => {
      // au doigt, pas de survol : le bouton ne doit pas rester « allumé » après l'appui
      this.state_(p.wasTouch ? '' : 'hover');
      if (!armed) return;
      armed = false;
      onClick();
    });
    scene.add.existing(this);
  }

  private state_(s: '' | 'hover' | 'down'): void {
    this.bg.setTexture(`ui_btn_${this.variant}${s ? `_${s}` : ''}`);
    this.text.setY(s === 'down' ? 0 : -2);
    // léger enfoncement à l'appui (bien visible au doigt, sans être voyant)
    const scale = s === 'down' ? 0.95 : 1;
    if (this.inner.scale !== scale && this.scene) {
      this.scene.tweens.killTweensOf(this.inner);
      this.scene.tweens.add({ targets: this.inner, scale, duration: s === 'down' ? 60 : 110, ease: 'Quad.easeOut' });
    }
  }

  /** Ajoute une petite icône (ex. pièce) à droite du texte. */
  withIcon(texture: string, scale = 2): this {
    const icon = this.scene.add.image(0, -2, texture).setScale(scale);
    const gap = 6;
    const total = this.text.width + gap + icon.displayWidth;
    this.text.setX(-total / 2 + this.text.width / 2);
    icon.setX(total / 2 - icon.displayWidth / 2);
    this.inner.add(icon);
    return this;
  }

  /** Bouton sans texte : une icône au centre. */
  iconOnly(texture: string, scale = 1): this {
    this.inner.add(this.scene.add.image(0, -2, texture).setScale(scale));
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
