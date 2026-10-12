import Phaser from 'phaser';
import { save } from '../meta/save';
import { currentPlayer, setCurrentPlayer } from '../meta/profiles';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import { Slider } from '../ui/Slider';
import { applyAudioSettings } from '../audio/mixer';
import { menuBackdrop } from '../gfx/backdrops';
import { sfx } from '../gfx/sfx';
import { panel, UI } from '../gfx/uiKit';
import { music } from '../audio/music';
import { screenHeader } from '../ui/screen';
import { setupView, VIEW } from '../ui/view';
import { ACTIONS, keyName, keyOf, rebind, resetKeys, type ActionId } from '../meta/keybinds';

export class SettingsScene extends Phaser.Scene {
  private keyButtons = new Map<ActionId, Button>();
  private stopCapture: (() => void) | null = null;

  constructor() {
    super('Settings');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    const { width } = VIEW;
    this.keyButtons.clear();
    menuBackdrop(this, 0x1c2a44, 0x0b1020);
    screenHeader(this, 'PARAMÈTRES', 0x5a6f99, `Dresseur : ${currentPlayer() ?? '—'}`).setText(`${save.data.coins}`);
    // changer de dresseur : retour à l'écran de connexion (la partie est déjà sauvegardée)
    new Button(this, width - 128 - 132 - 104, 27, 'Changer de dresseur', () => {
      save.unload();
      setCurrentPlayer(null);
      this.scene.start('Login');
    }, 196, 36, 'blue');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.stopCapture?.());

    const st = save.data.settings;
    const px = width / 2 - 440;

    // ---------------------------------------------------------------- Son
    panel(this, px, 62, 880, 128, 'light');
    label(this, px + 20, 74, '♪ SON', 16, UI.textDark, { strokeThickness: 0 });
    let lastTest = 0;
    const apply = () => {
      applyAudioSettings(st);
      save.write();
    };
    const row = (y: number, caption: string, get: () => number, set: (v: number) => void, muted: () => boolean, toggle: () => void, color?: number, test = false) => {
      const slider = new Slider(this, px + 360, y, caption, get(), (v) => {
        set(v);
        apply();
        if (test && this.time.now - lastTest > 150) {
          lastTest = this.time.now;
          sfx.test();
        }
      }, 260, color);
      slider.setAlpha(muted() ? 0.45 : 1);
      new Button(this, px + 770, y, muted() ? '✕ Muet' : '♪ Activé', () => {
        toggle();
        apply();
        this.scene.restart();
      }, 150, 34, muted() ? 'red' : 'blue');
    };
    row(118, 'Musique', () => st.musicVolume, (v) => (st.musicVolume = v), () => st.musicMuted, () => (st.musicMuted = !st.musicMuted));
    row(162, 'Effets sonores', () => st.sfxVolume, (v) => (st.sfxVolume = v), () => st.sfxMuted, () => {
      st.sfxMuted = !st.sfxMuted;
      if (!st.sfxMuted) this.time.delayedCall(60, () => sfx.test());
    }, 0x48b050, true);

    // ---------------------------------------------------------------- Touches
    const ky = 200;
    panel(this, px, ky, 880, 236, 'light');
    label(this, px + 20, ky + 12, '⌨ TOUCHES', 16, UI.textDark, { strokeThickness: 0 });
    label(this, px + 150, ky + 15, 'Clique sur une touche puis appuie sur la nouvelle (Échap : annuler)', 12, '#5b6fa6', { strokeThickness: 0 });
    new Button(this, px + 790, ky + 22, 'Par défaut', () => {
      resetKeys();
      sfx.pick();
      this.scene.restart();
    }, 140, 30, 'dark');
    const cols = [ACTIONS.slice(0, 5), ACTIONS.slice(5)];
    const titles = ['En jeu', 'Choix des améliorations'];
    cols.forEach((list, c) => {
      const cx = px + 30 + c * 430;
      label(this, cx, ky + 48, titles[c].toUpperCase(), 12, '#b07800', { strokeThickness: 0 });
      list.forEach((a, i) => {
        const y = ky + 82 + i * 30;
        label(this, cx, y, a.label, 15, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
        const b = new Button(this, cx + 290, y, keyName(keyOf(a.id)), () => this.capture(a.id), 130, 28, 'dark');
        this.keyButtons.set(a.id, b);
        if (a.fallback !== undefined && a.fallback !== keyOf(a.id))
          label(this, cx + 362, y, `ou ${keyName(a.fallback)}`, 11, '#7f8aa8', { strokeThickness: 0 }).setOrigin(0, 0.5);
      });
    });

    // ---------------------------------------------------------------- Debug
    panel(this, px, 446, 880, 86, 'panel');
    label(this, px + 20, 458, '⚙ DEBUG', 16, UI.textDim);
    label(this, px + 20, 482, "Tout débloquer : tous les Pokémon et toutes les étapes, sans toucher à ta vraie progression.", 11, UI.textDim, { wordWrap: { width: 260 } });
    new Button(this, px + 460, 489, st.debugUnlockAll ? 'Tout débloquer : OUI' : 'Tout débloquer : NON', () => {
      st.debugUnlockAll = !st.debugUnlockAll;
      save.write();
      this.scene.restart();
    }, 270, 42, st.debugUnlockAll ? 'gold' : 'blue');
    new Button(this, px + 735, 489, '+1000 pièces', () => {
      save.addCoins(1000);
      this.scene.restart();
    }, 230, 42, 'blue');
  }

  /** Attend la prochaine touche pour l'action `id` (avant Phaser, pour que Échap n'ouvre rien d'autre). */
  private capture(id: ActionId): void {
    this.stopCapture?.();
    sfx.pick();
    const btn = this.keyButtons.get(id);
    if (btn) this.tweens.add({ targets: btn.setLabel('Appuie…'), alpha: 0.45, duration: 300, yoyo: true, repeat: -1 });
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.stopCapture?.();
      if (e.keyCode !== Phaser.Input.Keyboard.KeyCodes.ESC) {
        rebind(id, e.keyCode);
        sfx.pick();
      }
      this.scene.restart();
    };
    window.addEventListener('keydown', onKey, true);
    this.stopCapture = () => {
      window.removeEventListener('keydown', onKey, true);
      this.stopCapture = null;
    };
  }
}
