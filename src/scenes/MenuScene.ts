import Phaser from 'phaser';
import { music } from '../audio/music';
import { RARITIES } from '../config/rarities.config';
import { getRosterEntry } from '../config/roster';
import { toCss } from '../gfx/color';
import { creatureKey, fitToSize } from '../gfx/textures';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { label } from '../ui/text';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    music.play('menu');
    const { width, height } = this.scale;
    this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0).setAlpha(0.35);
    this.add.rectangle(0, 0, width, height, 0x0d0f14, 0.55).setOrigin(0);

    label(this, width / 2, 80, 'POKÉ SURVIVOR', 52, '#ffd84a').setOrigin(0.5);
    label(this, width / 2, 126, 'Survis aux hordes sauvages', 17, '#c9d3ea').setOrigin(0.5);

    const p = getRosterEntry(save.data.selected ?? '');
    if (p) {
      const hero = this.add.image(width / 2, 210, creatureKey(p.id));
      fitToSize(hero, 96);
      this.tweens.add({ targets: hero, y: 202, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      label(this, width / 2, 268, p.name, 18).setOrigin(0.5);
      label(this, width / 2, 290, `${RARITIES[p.rarity].label}  •  Niveau ${save.owned(p.id)?.level ?? 1}`, 12, toCss(RARITIES[p.rarity].color)).setOrigin(0.5);
    }

    const play = () => this.scene.start('Game');
    new Button(this, width / 2, 330, 'Jouer (Infini)', play);
    new Button(this, width / 2 - 125, 384, 'Collection', () => this.scene.start('Collection'));
    new Button(this, width / 2 + 125, 384, 'Capture', () => this.scene.start('Gacha'));
    new Button(this, width / 2 - 125, 438, 'Entraînement', () => this.scene.start('Training'));
    new Button(this, width / 2 + 125, 438, 'Paramètres', () => this.scene.start('Settings'));
    label(this, width - 16, 16, `¤ ${save.data.coins}`, 16, '#ffd54f').setOrigin(1, 0);
    label(this, width / 2, height - 22, 'ZQSD / flèches : se déplacer  •  Échap : pause  •  Entrée : jouer', 13, '#9aa6c4').setOrigin(0.5);

    this.input.keyboard!.once('keydown-ENTER', play);
    this.input.keyboard!.once('keydown-SPACE', play);
  }
}
