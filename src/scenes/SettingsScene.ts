import Phaser from 'phaser';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import { Slider } from '../ui/Slider';
import { setVolumes } from '../audio/mixer';
import { sfx } from '../gfx/sfx';
import { music } from '../audio/music';

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  create(): void {
    music.play('menu');
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x10131c).setOrigin(0);
    label(this, width / 2, 50, 'PARAMÈTRES', 34, '#ffd84a').setOrigin(0.5);

    // Son
    label(this, width / 2, 100, 'Son', 16, '#9aa6c4').setOrigin(0.5);
    const st = save.data.settings;
    let lastTest = 0;
    new Slider(this, width / 2 + 60, 140, 'Musique', st.musicVolume, (v) => {
      st.musicVolume = v;
      setVolumes(st.musicVolume, st.sfxVolume);
      save.write();
    });
    new Slider(this, width / 2 + 60, 185, 'Effets sonores', st.sfxVolume, (v) => {
      st.sfxVolume = v;
      setVolumes(st.musicVolume, st.sfxVolume);
      save.write();
      if (this.time.now - lastTest > 150) {
        lastTest = this.time.now;
        sfx.test();
      }
    });

    // Debug
    label(this, width / 2, 250, 'Debug', 16, '#9aa6c4').setOrigin(0.5);
    const unlock = () => (st.debugUnlockAll ? 'Tout débloquer : OUI' : 'Tout débloquer : NON');
    new Button(this, width / 2 - 170, 295, unlock(), () => {
      st.debugUnlockAll = !st.debugUnlockAll;
      save.write();
      this.scene.restart();
    }, 300);
    new Button(this, width / 2 + 170, 295, '+1000 pièces', () => {
      save.addCoins(1000);
      this.scene.restart();
    }, 300);
    label(this, width / 2, 332, `Tout débloquer affiche tous les Pokémon comme obtenus (la vraie collection n'est pas modifiée).\nPièces : ${save.data.coins}`, 12, '#7f8aa8', { align: 'center' }).setOrigin(0.5, 0);

    new Button(this, width / 2, height - 60, '← Menu', () => this.scene.start('Menu'));
    this.input.keyboard!.once('keydown-ESC', () => this.scene.start('Menu'));
  }
}
