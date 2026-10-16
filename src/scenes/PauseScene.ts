import Phaser from 'phaser';
import { ATTACKS, BONUSES, ITEMS, ITEM_STARS, attackMaxLevel, type AttackId, type BonusId, type ItemId } from '../config/augments.config';
import { attackIcon, describeModifiers, isEvolvedAttack, itemIcon, itemTotal } from '../game/upgrades';
import { emptyModifiers } from '../game/stats';
import { panel } from '../gfx/uiKit';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';
import { setupView, VIEW } from '../ui/view';
import { onAction } from '../meta/keybinds';
import { save } from '../meta/save';
import { applyAudioSettings } from '../audio/mixer';
import { sfx } from '../gfx/sfx';
import { Slider } from '../ui/Slider';
import { UI } from '../gfx/uiKit';

/** Pause : reprise, abandon, et récapitulatif des objets et attaques. */
export class PauseScene extends Phaser.Scene {
  /** Fenêtre des réglages du son ouverte par-dessus la pause. */
  private soundPanel: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('Pause');
  }

  create(): void {
    setupView(this);
    const { width, height } = VIEW;
    const game = this.scene.get('Game') as GameScene;
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.72).setOrigin(0);
    label(this, width / 2, 40, 'PAUSE', 40, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 8 }).setOrigin(0.5);
    label(this, width / 2, 64, `${game.map.name}  •  ${game.adventure ? game.adventure.title : game.difficulty.label}`, 13, '#c9d3ea').setOrigin(0.5);
    panel(this, 20, 74, 450, height - 154, 'panel');
    panel(this, 490, 74, 450, height - 154, 'panel');

    // Objets (gauche)
    label(this, 40, 90, 'OBJETS', 15, '#ffcb05');
    const items = Object.keys(game.loadout.items) as ItemId[];
    if (!items.length) label(this, 40, 120, 'Aucun objet', 13, '#7f8aa8');
    // Jusqu'à 7 objets : une colonne détaillée ; au-delà, deux colonnes compactes qui restent dans le cadre.
    const compact = items.length > 7;
    const rows = compact ? Math.ceil(items.length / 2) : items.length;
    const rowH = compact ? Math.min(44, Math.floor((height - 154 - 50) / Math.max(1, rows))) : 48;
    items.forEach((id, i) => {
      const n = game.loadout.items[id] ?? 0;
      const evolved = n > ITEM_STARS;
      const it = ITEMS[id];
      const col = compact ? Math.floor(i / rows) : 0;
      const x = 40 + col * 216;
      const y = 118 + (compact ? i % rows : i) * rowH;
      const k = compact ? Math.min(1, rowH / 40) : 1;
      this.add.image(x + 12, y + 14 * k, itemIcon(id, evolved).image!).setScale(k);
      const stars = evolved ? '♛' : `${'★'.repeat(n)}${'☆'.repeat(ITEM_STARS - n)}`;
      const name = evolved ? it.evolution.name : it.name;
      const desc = describeModifiers(itemTotal(id, n)).join(' • ');
      if (compact) {
        label(this, x + 30, y, `${name} ${stars}`, 12, evolved ? '#ffd54f' : '#ffffff').setScale(Math.min(1, 180 / Math.max(1, name.length * 7 + 40)));
        if (rowH >= 34) label(this, x + 30, y + 16, desc, 10, '#c9d3ea', { strokeThickness: 2, wordWrap: { width: 176 }, maxLines: 1 });
      } else {
        label(this, x + 32, y, `${name}  ${stars}`, 14, evolved ? '#ffd54f' : '#ffffff');
        label(this, x + 32, y + 19, desc, 11, '#c9d3ea', { wordWrap: { width: 380 }, strokeThickness: 2 });
      }
    });

    // Attaques (droite)
    label(this, 510, 90, 'ATTAQUES', 15, '#ffcb05');
    (Object.keys(game.loadout.attacks) as AttackId[]).forEach((id, i) => {
      const a = ATTACKS[id];
      const lvl = game.loadout.attacks[id] ?? 1;
      const y = 118 + i * 48;
      const evolved = isEvolvedAttack(id);
      const icon = attackIcon(id, (k) => this.textures.exists(k));
      if (icon.image) this.add.image(522, y + 14, icon.image);
      label(this, 542, y, evolved ? `${a.name} ♛ (évolution max)` : `${a.name}  niv. ${lvl} / ${attackMaxLevel(id)}`, 14, evolved ? '#ffd54f' : '#ffffff');
      label(this, 542, y + 19, a.description, 11, '#c9d3ea', { wordWrap: { width: 380 }, strokeThickness: 2 });
    });

    // Bonus de stat passifs pris au level-up : nom, nombre de fois et total, sur 3 colonnes sous les attaques
    const taken = Object.entries(game.runBonuses) as [BonusId, number][];
    const stats = taken.filter(([id]) => BONUSES[id].mods);
    const others = taken.filter(([id]) => !BONUSES[id].mods);
    if (taken.length) {
      const top = 118 + 4 * 48 + 6;
      label(this, 510, top, 'BONUS PASSIFS', 13, '#ffcb05');
      if (others.length)
        label(this, 920, top + 1, others.map(([id, n]) => `${BONUSES[id].name} ×${n}`).join('  •  '), 10, '#9aa6c2', { strokeThickness: 2 }).setOrigin(1, 0);
      const colW = 140;
      stats.forEach(([id, n], i) => {
        const x = 510 + (i % 3) * (colW + 4);
        const y = top + 22 + Math.floor(i / 3) * 30;
        const total = describeModifiers({ ...emptyModifiers(), ...Object.fromEntries(Object.entries(BONUSES[id].mods ?? {}).map(([k, v]) => [k, (v as number) * n])) }).join(', ');
        const t1 = label(this, x, y, `${BONUSES[id].name} ×${n}`, 12, '#ffffff', { strokeThickness: 2 });
        const t2 = label(this, x, y + 14, total, 10, '#c9d3ea', { strokeThickness: 2 });
        for (const t of [t1, t2]) t.setScale(Math.min(1, (colW - 4) / Math.max(1, t.width)));
      });
      if (!stats.length) label(this, 510, top + 22, 'Aucun bonus de stat pour l\'instant', 11, '#7f8aa8');
    }

    this.soundPanel = null;
    new Button(this, width / 2 - 250, height - 40, '▶ Reprendre', () => this.resumeGame(), 220, 46, 'blue');
    new Button(this, width / 2, height - 40, '♪ Son', () => this.openSound(), 220, 46, 'gold');
    new Button(this, width / 2 + 250, height - 40, 'Abandonner', () => game.abandon(), 220, 46, 'red');
    onAction(this, 'pause', () => (this.soundPanel ? this.closeSound() : this.resumeGame()));
  }

  /** Réglages du son sans quitter la partie : volume et coupure de la musique et des effets. */
  private openSound(): void {
    if (this.soundPanel) return;
    sfx.pick();
    const { width, height } = VIEW;
    const st = save.data.settings;
    const c = this.add.container(0, 0).setDepth(10);
    this.soundPanel = c;
    c.add(this.add.rectangle(0, 0, width, height, 0x05060a, 0.6).setOrigin(0).setInteractive());
    const pw = 760;
    const ph = 210;
    const px = (width - pw) / 2;
    const py = (height - ph) / 2 - 10;
    c.add(panel(this, px, py, pw, ph, 'light'));
    c.add(label(this, px + 22, py + 14, '♪ SON', 18, UI.textDark, { strokeThickness: 0 }));
    let lastTest = 0;
    const apply = () => {
      applyAudioSettings(st);
      save.write();
    };
    const row = (y: number, caption: string, get: () => number, set: (v: number) => void, muted: () => boolean, toggle: () => void, color?: number, test = false) => {
      const slider = new Slider(this, px + 330, y, caption, get(), (v) => {
        set(v);
        apply();
        if (test && this.time.now - lastTest > 150) {
          lastTest = this.time.now;
          sfx.test();
        }
      }, 220, color);
      slider.setAlpha(muted() ? 0.45 : 1);
      c.add(slider);
      const btn = new Button(this, px + pw - 90, y, muted() ? '✕ Muet' : '♪ Activé', () => {
        toggle();
        apply();
        slider.setAlpha(muted() ? 0.45 : 1);
        btn.setLabel(muted() ? '✕ Muet' : '♪ Activé');
        if (test && !muted()) this.time.delayedCall(60, () => sfx.test());
      }, 140, 34, 'blue');
      c.add(btn);
    };
    row(py + 72, 'Musique', () => st.musicVolume, (v) => (st.musicVolume = v), () => st.musicMuted, () => (st.musicMuted = !st.musicMuted));
    row(py + 120, 'Effets sonores', () => st.sfxVolume, (v) => (st.sfxVolume = v), () => st.sfxMuted, () => (st.sfxMuted = !st.sfxMuted), 0x48b050, true);
    c.add(new Button(this, width / 2, py + ph - 26, 'Fermer', () => this.closeSound(), 180, 36, 'dark'));
  }

  private closeSound(): void {
    sfx.pick();
    this.soundPanel?.destroy();
    this.soundPanel = null;
  }

  private resumeGame(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}
