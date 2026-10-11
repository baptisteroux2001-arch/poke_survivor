import Phaser from 'phaser';
import { GAME } from './config/game.config';
import { RES } from './ui/view';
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
/**
 * Chiffres de « Jersey 10 » (ceux de Pixelify Sans se confondent : 5 / S, 2 / 8), agrandis de 30 %
 * pour avoir la même hauteur que les lettres. Police « Chiffres », limitée à 0-9.
 */
async function loadDigits(): Promise<void> {
  const find = (css: string) => /url\("?(https:[^")]+)"?\)/.exec(css)?.[1];
  let url: string | undefined;
  // 1) depuis la feuille de style Google Fonts incluse dans la page (index.html)
  for (let k = 0; k < 20 && !url; k++) {
    for (const sheet of Array.from(document.styleSheets)) {
      if (!sheet.href?.includes('Jersey')) continue;
      try {
        for (const rule of Array.from(sheet.cssRules)) url ??= find(rule.cssText);
      } catch {
        // feuille pas encore chargée ou illisible
      }
    }
    if (!url) await new Promise((r) => setTimeout(r, 100));
  }
  // 2) sinon, on la télécharge
  url ??= find(await (await fetch('https://fonts.googleapis.com/css2?family=Jersey+10&text=0123456789')).text());
  if (!url) return;
  const face = new FontFace('Chiffres', `url(${url})`, { sizeAdjust: '130%' } as FontFaceDescriptors);
  document.fonts.add(await face.load());
}

async function fontsReady(): Promise<void> {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('16px "Pixelify Sans"'), document.fonts.load('bold 16px "Pixelify Sans"'), loadDigits().catch(() => undefined)]),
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
      // dessiné en ×RES (net à toutes les tailles de fenêtre), mis en page en 960×540 (voir ui/view.ts)
      width: GAME.width * RES,
      height: GAME.height * RES,
    },
    scene: [BootScene, MenuScene, CollectionScene, GachaScene, TrainingScene, SettingsScene, SetupScene, AdventureScene, GameScene, HudScene, LevelUpScene, PauseScene, GameOverScene, StageClearScene],
  });

  // l'image (déjà agrandie ×RES, pixel art net) est mise à la taille de la fenêtre en douceur :
  // une mise à l'échelle « pixelisée » non entière déformait le texte
  game.events.once(Phaser.Core.Events.READY, () => (game.canvas.style.imageRendering = 'auto'));

  // Accès depuis la console du navigateur pour déboguer (`__game.scene.getScene('Game')`).
  if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
  if (import.meta.env.DEV) {
    void import('./config/augments.config').then((m) => ((window as unknown as { __augments: unknown }).__augments = m));
  }
});
