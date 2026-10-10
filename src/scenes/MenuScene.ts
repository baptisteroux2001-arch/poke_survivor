import Phaser from 'phaser';
import { GAME } from '../config/game.config';
import { creatureKey, fitToSize } from '../gfx/textures';
import { Button } from '../ui/Button';
import { label } from '../ui/text';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0).setAlpha(0.35);
    this.add.rectangle(0, 0, width, height, 0x0d0f14, 0.55).setOrigin(0);

    label(this, width / 2, 120, 'POKÉ SURVIVOR', 56, '#ffd84a').setOrigin(0.5);
    label(this, width / 2, 172, 'Survis aux hordes sauvages', 18, '#c9d3ea').setOrigin(0.5);

    const hero = this.add.image(width / 2, 260, creatureKey(GAME.starterId));
    fitToSize(hero, 96);
    this.tweens.add({ targets: hero, y: 250, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const play = () => this.scene.start('Game');
    new Button(this, width / 2, 360, 'Jouer (Infini)', play);
    label(this, width / 2, 410, 'Carrière, Collection, Gacha, Boutique : bientôt !', 14, '#7f8aa8').setOrigin(0.5);
    label(this, width / 2, height - 30, 'ZQSD / flèches : se déplacer  •  Échap : pause  •  Entrée : jouer', 14, '#9aa6c4').setOrigin(0.5);

    this.input.keyboard!.once('keydown-ENTER', play);
    this.input.keyboard!.once('keydown-SPACE', play);
  }
}
