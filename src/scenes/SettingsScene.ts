import Phaser from 'phaser';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { label } from '../ui/text';

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x10131c).setOrigin(0);
    label(this, width / 2, 70, 'PARAMÈTRES', 34, '#ffd84a').setOrigin(0.5);

    label(this, width / 2, 150, 'Debug', 16, '#9aa6c4').setOrigin(0.5);
    const unlock = () => (save.data.settings.debugUnlockAll ? 'Tout débloquer : OUI' : 'Tout débloquer : NON');
    const btn = new Button(this, width / 2, 195, unlock(), () => {
      save.data.settings.debugUnlockAll = !save.data.settings.debugUnlockAll;
      save.write();
      this.scene.restart();
    }, 320);
    void btn;
    label(this, width / 2, 232, 'Affiche tous les Pokémon comme obtenus, pour tester.\nLa vraie collection n\'est pas modifiée.', 13, '#7f8aa8', { align: 'center' }).setOrigin(0.5, 0);

    new Button(this, width / 2, 310, '+1000 pièces (debug)', () => {
      save.addCoins(1000);
      this.scene.restart();
    }, 320);
    label(this, width / 2, 340, `Pièces : ${save.data.coins}`, 13, '#ffd54f').setOrigin(0.5, 0);

    new Button(this, width / 2, height - 60, '← Menu', () => this.scene.start('Menu'));
    this.input.keyboard!.once('keydown-ESC', () => this.scene.start('Menu'));
  }
}
