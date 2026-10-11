import Phaser from 'phaser';
import { GAME } from './config/game.config';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { LevelUpScene } from './scenes/LevelUpScene';
import { MenuScene } from './scenes/MenuScene';
import { CollectionScene } from './scenes/CollectionScene';
import { SettingsScene } from './scenes/SettingsScene';
import { SetupScene } from './scenes/SetupScene';
import { AdventureScene } from './scenes/AdventureScene';
import { StageClearScene } from './scenes/StageClearScene';
import { GachaScene } from './scenes/GachaScene';
import { TrainingScene } from './scenes/TrainingScene';
import { save } from './meta/save';
import { setVolumes, unlockAudioOnGesture } from './audio/mixer';
import { PauseScene } from './scenes/PauseScene';

save.load();
setVolumes(save.data.settings.musicVolume, save.data.settings.sfxVolume);
unlockAudioOnGesture();

/** Attend la police pixel art (au plus 2,5 s, sinon police de secours). */
async function fontsReady(): Promise<void> {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('16px "Pixelify Sans"'), document.fonts.load('bold 16px "Pixelify Sans"')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    // police indisponible : on continue avec la police de secours
  }
}

void fontsReady().then(() => {
  // L'ordre compte : les scènes plus bas dans la liste s'affichent par-dessus.
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'jeu',
    backgroundColor: '#0d0f14',
    pixelArt: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME.width,
      height: GAME.height,
    },
    scene: [BootScene, MenuScene, CollectionScene, GachaScene, TrainingScene, SettingsScene, SetupScene, AdventureScene, GameScene, HudScene, LevelUpScene, PauseScene, GameOverScene, StageClearScene],
  });

  // Accès depuis la console du navigateur pour déboguer (`__game.scene.getScene('Game')`).
  if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
  if (import.meta.env.DEV) {
    void import('./config/augments.config').then((m) => ((window as unknown as { __augments: unknown }).__augments = m));
  }
});
