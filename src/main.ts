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
import { GachaScene } from './scenes/GachaScene';
import { TrainingScene } from './scenes/TrainingScene';
import { save } from './meta/save';
import { setVolumes, unlockAudioOnGesture } from './audio/mixer';
import { PauseScene } from './scenes/PauseScene';

save.load();
setVolumes(save.data.settings.musicVolume, save.data.settings.sfxVolume);
unlockAudioOnGesture();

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
  scene: [BootScene, MenuScene, CollectionScene, GachaScene, TrainingScene, SettingsScene, GameScene, HudScene, LevelUpScene, PauseScene, GameOverScene],
});

// Accès depuis la console du navigateur pour déboguer (`__game.scene.getScene('Game')`).
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
if (import.meta.env.DEV) {
  void import('./config/augments.config').then((m) => ((window as unknown as { __augments: unknown }).__augments = m));
}
