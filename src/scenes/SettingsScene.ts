import Phaser from 'phaser';
import { save } from '../meta/save';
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
import { DEBUG_TOOLS } from '../config/debug.config';
import { ACTIONS, keyName, keyOf, rebind, resetKeys, type ActionId } from '../meta/keybinds';
import { IS_TOUCH } from '../ui/touch';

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
    screenHeader(this, 'PARAMÈTRES', 0x5a6f99).setText(`${save.data.coins}`);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.stopCapture?.());

    const st = save.data.settings;
    const px = width / 2 - 440;

    // ---------------------------------------------------------------- Son
    panel(this, px, 58, 880, 116, 'light');
    label(this, px + 20, 68, '♪ SON', 16, UI.textDark, { strokeThickness: 0 });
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
    row(108, 'Musique', () => st.musicVolume, (v) => (st.musicVolume = v), () => st.musicMuted, () => (st.musicMuted = !st.musicMuted));
    row(148, 'Effets sonores', () => st.sfxVolume, (v) => (st.sfxVolume = v), () => st.sfxMuted, () => {
      st.sfxMuted = !st.sfxMuted;
      if (!st.sfxMuted) this.time.delayedCall(60, () => sfx.test());
    }, 0x48b050, true);

    // ---------------------------------------------------------------- Touches (au doigt : rappel des commandes)
    if (IS_TOUCH) {
      const ky = 182;
      panel(this, px, ky, 880, 222, 'light');
      label(this, px + 20, ky + 12, '☝ COMMANDES AU DOIGT', 16, UI.textDark, { strokeThickness: 0 });
      const rows: [string, string][] = [
        ['Se déplacer', 'Pose ton doigt n’importe où sur l’écran et glisse : plus tu glisses loin, plus tu vas vite.'],
        ['Pause', 'Bouton ❚❚ en haut de l’écran, pendant la partie.'],
        ['Améliorations', 'Touche une carte pour la choisir ; bouton « Relancer » pour d’autres choix.'],
        ['Listes', 'Glisse le doigt pour faire défiler le Pokédex et la tour de la Ligue.'],
      ];
      rows.forEach(([k, v], i) => {
        const y = ky + 62 + i * 40;
        label(this, px + 30, y, k, 15, '#b07800', { strokeThickness: 0 }).setOrigin(0, 0.5);
        label(this, px + 200, y, v, 14, UI.textDark, { strokeThickness: 0, wordWrap: { width: 650 } }).setOrigin(0, 0.5);
      });
    } else {
      const ky = 182;
      panel(this, px, ky, 880, 222, 'light');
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
        label(this, cx, ky + 44, titles[c].toUpperCase(), 12, '#b07800', { strokeThickness: 0 });
        list.forEach((a, i) => {
          const y = ky + 76 + i * 29;
          label(this, cx, y, a.label, 15, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
          const b = new Button(this, cx + 290, y, keyName(keyOf(a.id)), () => this.capture(a.id), 130, 28, 'dark');
          this.keyButtons.set(a.id, b);
          if (a.fallback !== undefined && a.fallback !== keyOf(a.id))
            label(this, cx + 362, y, `ou ${keyName(a.fallback)}`, 11, '#7f8aa8', { strokeThickness: 0 }).setOrigin(0, 0.5);
        });
      });
    }

    // ---------------------------------------------------------------- Tutoriel
    const ty = 412;
    panel(this, px, ty, 880, 48, 'light');
    label(this, px + 20, ty + 24, '? TUTORIEL', 16, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
    label(this, px + 150, ty + 24, "Revoir la visite guidée de l'écran titre : ce qu'on peut faire dans le jeu.", 12, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0, 0.5);
    new Button(this, px + 770, ty + 24, 'Revoir le tutoriel', () => this.scene.start('Menu', { tutorial: true }), 190, 32, 'gold');

    // ---------------------------------------------------------------- Debug (tests ; absent de la version publiée)
    if (DEBUG_TOOLS) {
      panel(this, px, 468, 880, 54, 'panel');
      label(this, px + 20, 474, '⚙ DEBUG', 14, UI.textDim);
      label(this, px + 20, 494, 'Débloque Pokémon, mondes, régions et Ligues,\nsans toucher à ta vraie progression.', 11, UI.textDim);
      new Button(this, px + 480, 495, st.debugUnlockAll ? 'Tout débloquer : OUI' : 'Tout débloquer : NON', () => {
        st.debugUnlockAll = !st.debugUnlockAll;
        save.write();
        this.scene.restart();
      }, 250, 36, st.debugUnlockAll ? 'gold' : 'blue');
      new Button(this, px + 750, 495, '+10 000 pièces', () => {
        // debug : ne compte pas dans les statistiques
        save.data.coins += 10000;
        save.write();
        this.scene.restart();
      }, 220, 36, 'blue');
    }
    label(this, width / 2, VIEW.height - 10, 'Poké Survivor · V1', 11, UI.textDim).setOrigin(0.5);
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
