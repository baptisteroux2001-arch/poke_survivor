import Phaser from 'phaser';
import { music } from '../audio/music';
import { prestigeCostMult, prestigeRerolls, TRAINING, TRAINING_PRESTIGE, type TrainingDef, type TrainingId } from '../config/training.config';
import { menuBackdrop } from '../gfx/backdrops';
import { toCss } from '../gfx/color';
import { PRESTIGE_TIERS } from '../gfx/emblems';
import { CaptureFx } from '../gfx/captureFx';
import { sfx } from '../gfx/sfx';
import { drawBarFill, panel, SLICE, UI } from '../gfx/uiKit';
import { addModifiers, emptyModifiers } from '../game/stats';
import { describeModifiers } from '../game/upgrades';
import { save } from '../meta/save';
import { applyFreeTraining, buyTraining, canPrestigeTraining, freeTraining, maxedTrainings, nextTrainingCost, prestigeTraining, trainingModifiers, trainingPrestige, trainingRank } from '../meta/training';
import { Button } from '../ui/Button';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';

const COLS = 4;
const CARD_W = 228;
const CARD_H = 148;
const GAP = 8;

type Tab = 'ameliorations' | 'prestige';

const mult = (m: number) => `×${String(Math.round(m * 100) / 100).replace('.', ',')}`;

/** Bonus permanent d'une amélioration au prestige `p` (texte). */
function prestigeBonusText(id: TrainingId, p: number): string {
  if (p <= 0) return '—';
  if (id === 'relance') {
    const n = prestigeRerolls(p);
    return n ? `+${n} relance${n > 1 ? 's' : ''}` : '—';
  }
  const m = addModifiers(emptyModifiers(), TRAINING_PRESTIGE.perPrestige[id], p);
  return describeModifiers(m).join(', ') || '—';
}

/** Entraînement : améliorations permanentes de stats, achetées avec les pièces, et leurs prestiges. */
export class TrainingScene extends Phaser.Scene {
  private grid!: Phaser.GameObjects.Container;
  private coinsText!: Phaser.GameObjects.Text;
  private tab: Tab = 'ameliorations';
  private tabButtons: { tab: Tab; b: Button }[] = [];
  /** Niveaux gratuits : activés, le prochain « Améliorer » en utilise un au lieu des pièces. */
  private useFree = false;
  private freeButton: Button | null = null;
  /** Premier clic sur « Passer le prestige » : il faut confirmer. */
  private confirming = false;

  constructor() {
    super('Training');
  }

  create(data?: { tab?: Tab }): void {
    setupView(this);
    music.play('menu');
    menuBackdrop(this, 0x3a1f12, 0x120a10);
    this.coinsText = screenHeader(this, 'ENTRAÎNEMENT', 0xe0702a, undefined, undefined, '◀ Menu', true);
    this.tab = data?.tab ?? 'ameliorations';
    this.confirming = false;
    this.useFree = false;
    this.freeButton = null;
    this.grid = this.add.container(0, 0);
    const p = trainingPrestige();
    this.tabButtons = (['ameliorations', 'prestige'] as Tab[]).map((tab, i) => ({
      tab,
      b: new Button(this, 330 + i * 168, 27, tab === 'ameliorations' ? 'AMÉLIORATIONS' : `★ PRESTIGE ${p}/${TRAINING_PRESTIGE.max}`, () => this.openTab(tab), 160, 34, 'blue'),
    }));
    // prestige disponible : l'onglet clignote
    if (canPrestigeTraining()) {
      const b = this.tabButtons[1].b;
      this.tweens.add({ targets: b, scale: 1.07, duration: 420, yoyo: true, repeat: -1 });
    }
    this.refresh();
  }

  private openTab(tab: Tab): void {
    if (tab === this.tab) return;
    sfx.pick();
    this.tab = tab;
    this.confirming = false;
    this.refresh();
  }

  private refresh(): void {
    this.coinsText.setText(`${save.data.coins}`);
    this.grid.removeAll(true);
    this.drawFree();
    for (const { tab, b } of this.tabButtons) b.setVariant(tab === this.tab ? 'gold' : 'blue');
    if (this.tab === 'prestige') return this.buildPrestige();
    const ids = Object.keys(TRAINING) as TrainingId[];
    const x0 = (VIEW.width - (COLS * CARD_W + (COLS - 1) * GAP)) / 2;
    ids.forEach((id, i) => this.card(id, x0 + (i % COLS) * (CARD_W + GAP), 60 + Math.floor(i / COLS) * (CARD_H + GAP)));
  }

  /** Bouton des niveaux gratuits (missions, 7e jour) : on l'active, puis on choisit l'amélioration à monter. */
  private drawFree(): void {
    this.freeButton?.destroy();
    this.freeButton = null;
    const n = freeTraining();
    if (!n) this.useFree = false;
    if (!n || this.tab !== 'ameliorations') return;
    const left = 330 + 168 + 86;
    const right = VIEW.width - 128 - 132 - 6;
    const b = new Button(this, (left + right) / 2, 27, this.useFree ? 'Annuler' : `${n} gratuit${n > 1 ? 's' : ''}`, () => {
      this.useFree = !this.useFree;
      sfx.pick();
      this.refresh();
    }, Math.min(150, right - left), 34, this.useFree ? 'dark' : 'gold');
    if (!this.useFree) this.tweens.add({ targets: b, scale: 1.05, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.freeButton = b;
  }

  private card(id: TrainingId, x: number, y: number): void {
    const t: TrainingDef = TRAINING[id];
    const rank = trainingRank(id);
    const cost = nextTrainingCost(id);
    const maxed = cost === null;
    const free = this.useFree && !maxed;
    const affordable = free || cost !== null && save.data.coins >= cost;
    const c = this.add.container(x, y);
    c.add(panel(this, 0, 0, CARD_W, CARD_H, 'panel', maxed ? 0xffe9a0 : undefined));
    // icône dans une case teintée de la couleur de l'amélioration
    const s = SLICE.slot;
    c.add(this.add.nineslice(30, 32, 'ui_slot', undefined, 42, 42, s, s, s, s).setTint(t.color));
    if (t.icon && this.textures.exists(`item_${t.icon}`)) c.add(this.add.image(30, 32, `item_${t.icon}`).setScale(1.5));
    else c.add(label(this, 30, 32, t.glyph ?? '+', 22, toCss(t.color)).setOrigin(0.5));
    c.add(label(this, 58, 12, t.name.toUpperCase(), 14, maxed ? '#ffe27a' : UI.text));
    c.add(label(this, 58, 32, t.desc, 12, '#c9d3ea', { wordWrap: { width: CARD_W - 68 }, strokeThickness: 2 }));
    // rangs : petites cases pixel
    const n = t.costs.length;
    const pip = Math.min(16, Math.floor((CARD_W - 24 - (n - 1) * 3) / n));
    const g = this.add.graphics();
    for (let k = 0; k < n; k++) {
      const px = 12 + k * (pip + 3);
      g.fillStyle(UI.ink).fillRect(px - 1, 67, pip + 2, 10);
      g.fillStyle(k < rank ? (maxed ? UI.gold : t.color) : 0x2a3148).fillRect(px, 68, pip, 8);
      if (k < rank) g.fillStyle(0xffffff, 0.4).fillRect(px, 68, pip, 2);
    }
    c.add(g);
    const total = describeModifiers(trainingModifiers({ [id]: rank }).mods).join(', ') || (t.rerollsPerRank ? `+${rank * t.rerollsPerRank} relance(s)` : '—');
    // rang et bonus total : réduits si besoin pour rester dans la carte
    const rankText = label(this, 12, 84, `Rang ${rank}/${n}${rank ? `  •  ${total}` : ''}`, 12, UI.textDim, { strokeThickness: 2 });
    rankText.setScale(Math.min(1, (CARD_W - 24) / rankText.width));
    c.add(rankText);
    const btn = new Button(
      this,
      CARD_W / 2,
      CARD_H - 24,
      maxed ? '★ MAX ★' : free ? 'Améliorer · GRATUIT' : `Améliorer · ${cost}`,
      () => {
        if (maxed || !(free ? applyFreeTraining(id) : buyTraining(id))) {
          this.cameras.main.shake(120, 0.004);
          return;
        }
        sfx.pick();
        // tout est au max : l'onglet Prestige s'allume
        if (canPrestigeTraining()) this.scene.restart({ tab: 'ameliorations' });
        else this.refresh();
      },
      CARD_W - 20,
      34,
      maxed || free ? 'gold' : affordable ? 'red' : 'dark',
    );
    if (!maxed && !free) btn.withIcon('coin', 2);
    if (!maxed && !affordable) btn.setAlpha(0.7);
    c.add(btn);
    this.grid.add(c);
  }

  // ------------------------------------------------------------------ prestige

  private buildPrestige(): void {
    const G = this.grid;
    const p = trainingPrestige();
    const max = TRAINING_PRESTIGE.max;
    const T = PRESTIGE_TIERS[p];
    const ids = Object.keys(TRAINING) as TrainingId[];
    const done = maxedTrainings();

    // --- à gauche : médaille, progression, bouton
    const lx = 24;
    const ly = 60;
    const lw = 300;
    G.add(panel(this, lx, ly, lw, 466, 'panel'));
    const halo = this.add.circle(lx + lw / 2, ly + 92, 62, p ? T.color : 0x5a6478, 0.25);
    G.add(halo);
    this.tweens.add({ targets: halo, scale: 1.12, alpha: 0.4, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    G.add(this.add.image(lx + lw / 2, ly + 92, `medal_${p}`).setScale(2.2));
    G.add(label(this, lx + lw / 2, ly + 172, p ? `PRESTIGE ${p}` : 'AUCUN PRESTIGE', 22, p ? toCss(T.light) : UI.text, { stroke: '#10121a', strokeThickness: 5 }).setOrigin(0.5));
    G.add(label(this, lx + lw / 2, ly + 198, p ? `Médaille ${T.name} · ${p} / ${max}` : `0 / ${max}`, 13, UI.textDim).setOrigin(0.5));

    // améliorations au max
    const by = ly + 232;
    G.add(label(this, lx + 20, by, 'Améliorations au max', 13, UI.text));
    G.add(label(this, lx + lw - 20, by, `${done} / ${ids.length}`, 13, done === ids.length ? '#ffcb05' : UI.text).setOrigin(1, 0));
    const bar = this.add.graphics();
    bar.fillStyle(UI.ink).fillRect(lx + 18, by + 22, lw - 36, 14);
    bar.fillStyle(0x242b3f).fillRect(lx + 20, by + 24, lw - 40, 10);
    drawBarFill(bar, lx + 20, by + 24, lw - 40, 10, done / ids.length, done === ids.length ? UI.gold : 0xe0702a);
    G.add(bar);

    const info =
      p >= max
        ? 'Dernier prestige atteint ! Le bonus permanent est au maximum ; tu peux encore racheter l’entraînement.'
        : `Quand les ${ids.length} améliorations sont au rang max, passe le prestige ${p + 1} : elles repartent au rang 0, tu gagnes pour toujours le bonus du prestige, et les prix passent à ${mult(prestigeCostMult(p + 1))}.`;
    G.add(label(this, lx + lw / 2, by + 52, info, 12, '#c9d3ea', { wordWrap: { width: lw - 36 }, align: 'center', strokeThickness: 2 }).setOrigin(0.5, 0));

    if (p < max) {
      const ok = canPrestigeTraining();
      const text = !ok ? `🔒 Prestige ${p + 1}` : this.confirming ? 'Confirmer : tout remettre à 0 ?' : `★ PASSER LE PRESTIGE ${p + 1}`;
      const b = new Button(this, lx + lw / 2, ly + 430, text, () => this.tryPrestige(), lw - 36, 46, ok ? (this.confirming ? 'red' : 'gold') : 'dark');
      if (!ok) b.setAlpha(0.7);
      G.add(b);
    }

    // --- à droite : bonus permanents par amélioration
    const rx = lx + lw + 14;
    const rw = VIEW.width - 24 - rx;
    G.add(panel(this, rx, ly, rw, 334, 'light'));
    G.add(label(this, rx + 18, ly + 14, 'BONUS PERMANENTS (TOUS LES POKÉMON)', 14, UI.textDark, { strokeThickness: 0 }));
    const c1 = rx + 280;
    const c2 = rx + rw - 18;
    G.add(label(this, c1, ly + 38, 'Maintenant', 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0.5, 0));
    G.add(label(this, c2, ly + 38, p < max ? `Au prestige ${p + 1}` : 'Maximum', 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(1, 0));
    ids.forEach((id, i) => {
      const y = ly + 58 + i * 22;
      const t: TrainingDef = TRAINING[id];
      if (i % 2) G.add(this.add.rectangle(rx + 10, y - 2, rw - 20, 22, 0x000000, 0.05).setOrigin(0));
      G.add(this.add.rectangle(rx + 22, y + 9, 10, 10, t.color).setStrokeStyle(1, UI.ink));
      G.add(label(this, rx + 34, y + 2, t.name, 13, UI.textDark, { strokeThickness: 0 }));
      G.add(label(this, c1, y + 2, prestigeBonusText(id, p), 12, p ? '#2e7d32' : '#8a94a8', { strokeThickness: 0 }).setOrigin(0.5, 0));
      G.add(label(this, c2, y + 2, prestigeBonusText(id, Math.min(max, p + 1)), 12, '#b07800', { strokeThickness: 0 }).setOrigin(1, 0));
    });

    // --- en bas à droite : les 10 médailles et le prix de l'entraînement
    const my = ly + 346;
    G.add(panel(this, rx, my, rw, 120, 'panel'));
    G.add(label(this, rx + 18, my + 12, `Prix de l'entraînement : ${mult(prestigeCostMult(p))}`, 13, UI.text));
    if (p < max) G.add(label(this, rx + rw - 18, my + 12, `après le prestige ${p + 1} : ${mult(prestigeCostMult(p + 1))}`, 12, UI.textDim).setOrigin(1, 0));
    const step = (rw - 40) / max;
    for (let k = 1; k <= max; k++) {
      const x = rx + 20 + step * (k - 0.5);
      const got = k <= p;
      const m = this.add.image(x, my + 70, `medal_${got ? k : 0}`).setScale(0.9).setAlpha(got ? 1 : 0.45);
      G.add(m);
      if (k === p + 1 && p < max) this.tweens.add({ targets: m, alpha: 0.85, duration: 600, yoyo: true, repeat: -1 });
      G.add(label(this, x, my + 104, `${k}`, 11, got ? toCss(PRESTIGE_TIERS[k].light) : UI.textDim).setOrigin(0.5));
    }
  }

  private tryPrestige(): void {
    if (!canPrestigeTraining()) {
      this.cameras.main.shake(120, 0.004);
      return;
    }
    if (!this.confirming) {
      this.confirming = true;
      sfx.pick();
      this.refresh();
      return;
    }
    prestigeTraining();
    sfx.fanfare(true);
    const p = trainingPrestige();
    const fx = new CaptureFx(this);
    const T = PRESTIGE_TIERS[p];
    fx.confetti([T.color, T.light, 0xffffff, 0xffcb05], 2200, 1.2, 5);
    this.time.delayedCall(1400, () => this.scene.restart({ tab: 'prestige' }));
  }
}
