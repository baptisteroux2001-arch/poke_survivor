import Phaser from 'phaser';
import { GAME } from './config/game.config';
import { RES, SCREEN, setScreenWidth } from './ui/view';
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
import { XmasOpeningScene } from './scenes/XmasOpeningScene';
import { TrainingScene } from './scenes/TrainingScene';
import { LevelsScene } from './scenes/LevelsScene';
import { save } from './meta/save';
import { music } from './audio/music';
import { lastAttackSound } from './audio/attackSfx';
import { applyAudioSettings, unlockAudioOnGesture } from './audio/mixer';
import { PauseScene } from './scenes/PauseScene';
import { LoginScene } from './scenes/LoginScene';
import { QuizScene } from './scenes/QuizScene';
import { AchievementsScene } from './scenes/AchievementsScene';
import { PHONE, phoneScreenWidth, setupTouchPage, whenLandscape } from './ui/touch';
import { setupTapFeedback } from './ui/tapFx';

setupTouchPage();
applyAudioSettings(save.data.settings);
unlockAudioOnGesture();

/**
 * Glyphes de remplacement pour les caractères ambigus de Pixelify Sans, ajoutés comme polices
 * limitées à quelques caractères (placées avant Pixelify Sans dans FONT, voir ui/text.ts) :
 *  - « Chiffres » : chiffres de « Jersey 10 » (5 / S, 2 / 8 se confondaient), agrandis de 30 % ;
 *  - « LettreC » : C majuscule de « VT323 » (le C ressemblait à un O), agrandi de 10 %.
 */
async function loadGlyphs(family: string, text: string, name: string, sizeAdjust: string): Promise<void> {
  const find = (css: string) => /url\("?(https:[^")]+)"?\)/.exec(css)?.[1];
  let url: string | undefined;
  // 1) depuis la feuille de style Google Fonts incluse dans la page (index.html)
  for (let k = 0; k < 20 && !url; k++) {
    for (const sheet of Array.from(document.styleSheets)) {
      if (!sheet.href?.includes(family.replace(/ /g, '+'))) continue;
      try {
        for (const rule of Array.from(sheet.cssRules)) url ??= find(rule.cssText);
      } catch {
        // feuille pas encore chargée ou illisible
      }
    }
    if (!url) await new Promise((r) => setTimeout(r, 100));
  }
  // 2) sinon, on la télécharge
  url ??= find(await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}&text=${text}`)).text());
  if (!url) return;
  const face = new FontFace(name, `url(${url})`, { sizeAdjust } as FontFaceDescriptors);
  document.fonts.add(await face.load());
}

/** Attend la police pixel art (au plus 2,5 s, sinon police de secours). */
async function fontsReady(): Promise<void> {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('16px "Pixelify Sans"'), document.fonts.load('bold 16px "Pixelify Sans"'), loadGlyphs('Jersey 10', '0123456789', 'Chiffres', '130%').catch(() => undefined),
        loadGlyphs('VT323', 'C', 'LettreC', '110%').catch(() => undefined)]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    // police indisponible : on continue avec la police de secours
  }
}

void Promise.all([fontsReady(), whenLandscape()]).then(() => {
  if (PHONE) setScreenWidth(phoneScreenWidth());
  // L'ordre compte : les scènes plus bas dans la liste s'affichent par-dessus.
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'jeu',
    backgroundColor: '#0d0f14',
    pixelArt: true,
    // joystick + un autre doigt (boutons) en même temps
    input: { activePointers: 3 },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      // dessiné en ×RES (net à toutes les tailles de fenêtre), mis en page en 960×540 (voir ui/view.ts)
      width: SCREEN.width * RES,
      height: GAME.height * RES,
    },
    scene: [BootScene, LoginScene, QuizScene, MenuScene, CollectionScene, GachaScene, TrainingScene, LevelsScene, SettingsScene, AchievementsScene, XmasOpeningScene, SetupScene, AdventureScene, GameScene, HudScene, LevelUpScene, PauseScene, GameOverScene, StageClearScene],
  });

  // l'image (déjà agrandie ×RES, pixel art net) est mise à la taille de la fenêtre en douceur :
  // une mise à l'échelle « pixelisée » non entière déformait le texte
  game.events.once(Phaser.Core.Events.READY, () => {
    game.canvas.style.imageRendering = 'auto';
    setupTapFeedback(game);
  });

  // Appli installée (GitHub Pages) : sur iPhone elle reprend là où on l'avait laissée sans recharger la page.
  // À chaque retour dans l'appli on cherche une nouvelle version ; une fois installée, on recharge dès qu'on n'est pas en partie.
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  if (sw?.controller) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void sw.getRegistration().then((r) => r?.update()).catch(() => {});
    });
    sw.addEventListener('controllerchange', () => {
      const reloadWhenFree = () => {
        if (game.scene.isActive('Game') || game.scene.isPaused('Game')) setTimeout(reloadWhenFree, 2000);
        else location.reload();
      };
      reloadWhenFree();
    });
  }

  // Accès depuis la console du navigateur pour déboguer (`__game.scene.getScene('Game')`).
  if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
  if (import.meta.env.DEV) (window as unknown as { __music: typeof music }).__music = music;
  if (import.meta.env.DEV) (window as unknown as { __attackSounds: typeof lastAttackSound }).__attackSounds = lastAttackSound;
  if (import.meta.env.DEV) {
    void import('./config/augments.config').then((m) => ((window as unknown as { __augments: unknown }).__augments = m));
  }
});
