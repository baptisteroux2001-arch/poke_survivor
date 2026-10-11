import Phaser from 'phaser';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import { Slider } from '../ui/Slider';
import { setVolumes } from '../audio/mixer';
import { menuBackdrop } from '../gfx/backdrops';
import { sfx } from '../gfx/sfx';
import { panel, UI } from '../gfx/uiKit';
import { music } from '../audio/music';
import { screenHeader } from '../ui/screen';
import { setupView, VIEW } from '../ui/view';

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    const { width } = VIEW;
    menuBackdrop(this, 0x1c2a44, 0x0b1020);
    screenHeader(this, 'PARAMÈTRES', 0x5a6f99).setText(`${save.data.coins}`);

    // Son
    const st = save.data.settings;
    const px = width / 2 - 330;
    panel(this, px, 80, 660, 150, 'light');
    label(this, px + 20, 92, '♪ SON', 16, UI.textDark, { strokeThickness: 0 });
    let lastTest = 0;
    new Slider(this, width / 2 + 70, 145, 'Musique', st.musicVolume, (v) => {
      st.musicVolume = v;
      setVolumes(st.musicVolume, st.sfxVolume);
      save.write();
    });
    new Slider(this, width / 2 + 70, 195, 'Effets sonores', st.sfxVolume, (v) => {
      st.sfxVolume = v;
      setVolumes(st.musicVolume, st.sfxVolume);
      save.write();
      if (this.time.now - lastTest > 150) {
        lastTest = this.time.now;
        sfx.test();
      }
    }, 260, 0x48b050);

    // Debug
    panel(this, px, 250, 660, 160, 'panel');
    label(this, px + 20, 262, '⚙ DEBUG', 16, UI.textDim);
    const unlock = () => (st.debugUnlockAll ? 'Tout débloquer : OUI' : 'Tout débloquer : NON');
    new Button(this, width / 2 - 160, 318, unlock(), () => {
      st.debugUnlockAll = !st.debugUnlockAll;
      save.write();
      this.scene.restart();
    }, 290, 44, st.debugUnlockAll ? 'gold' : 'blue');
    new Button(this, width / 2 + 160, 318, '+1000 pièces', () => {
      save.addCoins(1000);
      this.scene.restart();
    }, 290, 44, 'blue');
    label(this, width / 2, 352, "Tout débloquer : tous les Pokémon comme obtenus et toutes les étapes de l'Aventure ouvertes (ta vraie progression n'est pas modifiée).", 12, UI.textDim, { align: 'center', wordWrap: { width: 620 } }).setOrigin(0.5, 0);
  }
}
