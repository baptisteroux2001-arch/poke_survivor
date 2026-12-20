import Phaser from 'phaser';
import { music } from '../audio/music';
import { PLAYER, REWARD_BOOSTERS, xpToNext, type RewardBoosterId } from '../config/player.config';
import { rewardPackTexture } from '../gfx/gachaArt';
import { menuBackdrop } from '../gfx/backdrops';
import { toCss } from '../gfx/color';
import { PRESTIGE_TIERS } from '../gfx/emblems';
import { sfx } from '../gfx/sfx';
import { drawBarFill, panel, UI } from '../gfx/uiKit';
import { fmtNum } from '../config/achievements.config';
import { claimAllSteps, claimStep, globalLevel, isStepClaimed, isStepUnlocked, pendingRewardCount, player, playerMaxed, rewardBoosters, stepOf, stepReward } from '../meta/player';
import { currentPlayer } from '../meta/profiles';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';

/** Petit booster gagné (pixel art, voir gachaArt), de hauteur `h` à l'écran. */
export function miniBooster(scene: Phaser.Scene, x: number, y: number, id: RewardBoosterId, h = 22): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, rewardPackTexture(scene, id));
  return img.setScale(h / img.height);
}

const LX = 24;
const LY = 60;
const LW = 280;
const RX = LX + LW + 14;
/** Largeur du panneau de droite (calculée à l'usage : la largeur d'écran est fixée au lancement). */
const rw = (): number => VIEW.width - 24 - RX;

/**
 * Niveau de joueur : emblème du prestige, XP, les 100 récompenses de chaque prestige et les 10 emblèmes.
 * Les récompenses ne sont pas données d'office : chaque case débloquée a son bouton « Récupérer »,
 * et « Tout récupérer » prend tout d'un coup.
 */
export class LevelsScene extends Phaser.Scene {
  private root!: Phaser.GameObjects.Container;
  private coinsText!: Phaser.GameObjects.Text;
  /** Prestige affiché dans la grille (on peut revoir les précédents). */
  private view = 0;

  constructor() {
    super('Levels');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    menuBackdrop(this, 0x1c2a52, 0x080c18);
    this.coinsText = screenHeader(this, 'NIVEAU DE JOUEUR', 0x3a6ad8, currentPlayer() ?? undefined).setText(`${save.data.coins}`);
    const p = player();
    // prestige affiché : le plus ancien qui a encore des récompenses à récupérer, sinon le prestige actuel
    const first = this.firstPendingPrestige();
    this.view = first ?? Math.min(p.prestige, PLAYER.prestiges - 1);
    this.root = this.add.container(0, 0);
    this.render();
  }

  private firstPendingPrestige(): number | null {
    for (let k = 0; k < PLAYER.prestiges; k++) for (let l = 2; l <= PLAYER.levels; l++) if (this.claimable(stepOf(k, l))) return k;
    return null;
  }

  private claimable(step: number): boolean {
    return isStepUnlocked(step) && !isStepClaimed(step);
  }

  private render(): void {
    this.root.removeAll(true);
    this.coinsText.setText(`${save.data.coins}`);
    this.leftPanel();
    this.grid();
    this.prestigeRow();
  }

  /** Message qui monte et s'efface (récompense récupérée). */
  private floatText(x: number, y: number, text: string, color = '#ffcb05'): void {
    const t = label(this, x, y, text, 14, color, { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, delay: 600, duration: 600, onComplete: () => t.destroy() });
  }

  private claim(step: number, x: number, y: number): void {
    const r = claimStep(step);
    if (!r) return;
    sfx.coin();
    this.floatText(x, y, [r.gold ? `+${fmtNum(r.gold)} pièces` : '', r.booster ? `+1 ${REWARD_BOOSTERS[r.booster].name}` : ''].filter(Boolean).join('  '));
    this.render();
  }

  private claimAll(x: number, y: number): void {
    const r = claimAllSteps();
    if (!r.count) return;
    sfx.levelUp();
    const packs = Object.values(r.boosters).reduce((a, b) => a + (b ?? 0), 0);
    this.floatText(x, y + 26, `+${fmtNum(r.gold)} pièces${packs ? ` · ${packs} booster${packs > 1 ? 's' : ''}` : ''}`);
    this.render();
  }

  // ---------------------------------------------------------------- à gauche : emblème, niveau, XP, boosters gagnés

  private leftPanel(): void {
    const c = this.root;
    const p = player();
    const maxed = playerMaxed(p);
    const T = PRESTIGE_TIERS[p.prestige];
    c.add(panel(this, LX, LY, LW, 466, 'panel'));
    const halo = this.add.circle(LX + LW / 2, LY + 84, 60, T.color, 0.25);
    c.add(halo);
    this.tweens.add({ targets: halo, scale: 1.12, alpha: 0.4, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    c.add(this.add.image(LX + LW / 2, LY + 84, `emblem_${p.prestige}`).setScale(1.7));
    c.add(label(this, LX + LW / 2, LY + 156, maxed ? 'NIVEAU MAX' : `NIVEAU ${p.level}`, 24, '#ffffff', { stroke: '#10121a', strokeThickness: 5 }).setOrigin(0.5));
    c.add(label(this, LX + LW / 2, LY + 182, p.prestige ? `Prestige ${p.prestige} · ${T.name}` : 'Sans prestige · Dresseur', 14, toCss(p.prestige ? T.light : 0xff8a80)).setOrigin(0.5));
    c.add(label(this, LX + LW / 2, LY + 202, `Niveau total ${globalLevel(p)} / ${PLAYER.levels * PLAYER.prestiges}`, 12, UI.textDim).setOrigin(0.5));
    const need = xpToNext(p.level);
    const g = this.add.graphics();
    const bx = LX + 20;
    const by = LY + 222;
    g.fillStyle(UI.ink).fillRect(bx - 2, by - 2, LW - 36, 18);
    g.fillStyle(0x242b3f).fillRect(bx, by, LW - 40, 14);
    drawBarFill(g, bx, by, LW - 40, 14, maxed ? 1 : p.xp / need, maxed ? UI.gold : 0x42a5f5);
    c.add(g);
    c.add(label(this, LX + LW / 2, by + 7, maxed ? 'Tous les niveaux sont terminés !' : `${fmtNum(p.xp)} / ${fmtNum(need)} XP`, 11, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5));
    c.add(label(this, LX + LW / 2, by + 34, `XP gagnée en tout : ${fmtNum(p.totalXp)}`, 12, UI.textDim).setOrigin(0.5));
    const pending = pendingRewardCount();
    c.add(
      label(this, LX + LW / 2, by + 56, pending ? `🎁 ${pending} récompense${pending > 1 ? 's' : ''} à récupérer` : 'Tout est récupéré !', 13, pending ? '#ffcb05' : '#9fe89a').setOrigin(0.5),
    );
    c.add(label(this, LX + 20, by + 76, "L'XP se gagne à la fin de chaque partie. Chaque niveau débloque une récompense : clique sur « Récupérer » pour l'obtenir.", 11, '#c9d3ea', { wordWrap: { width: LW - 40 }, strokeThickness: 2 }));
    // boosters gagnés pas encore ouverts
    c.add(label(this, LX + 20, LY + 372, 'BOOSTERS À OUVRIR (Booster Shop)', 12, '#ffcb05'));
    const rb = rewardBoosters();
    Object.keys(REWARD_BOOSTERS).forEach((id, i) => {
      const x = LX + 44 + i * 64;
      c.add(miniBooster(this, x, LY + 408, id as RewardBoosterId, 40));
      c.add(label(this, x, LY + 440, `×${rb[id as RewardBoosterId]}`, 14, rb[id as RewardBoosterId] ? '#ffffff' : UI.textDim).setOrigin(0.5));
    });
  }

  // ---------------------------------------------------------------- à droite : les 100 niveaux du prestige affiché

  private grid(): void {
    const RW = rw();
    const c = this.root;
    const p = player();
    const v = this.view;
    c.add(panel(this, RX, LY, RW, 350, 'light'));
    // navigation entre les prestiges déjà atteints
    const maxView = Math.min(p.prestige, PLAYER.prestiges - 1);
    const nav = (dx: number, text: string, x: number) => {
      const ok = v + dx >= 0 && v + dx <= maxView;
      const b = new Button(this, x, LY + 20, text, () => {
        if (!ok) return;
        sfx.pick();
        this.view += dx;
        this.render();
      }, 28, 24, ok ? 'blue' : 'dark');
      if (!ok) b.setAlpha(0.45);
      c.add(b);
    };
    nav(-1, '◀', RX + 26);
    c.add(label(this, RX + 46, LY + 12, `RÉCOMPENSES DU PRESTIGE ${v}`, 14, UI.textDark, { strokeThickness: 0 }));
    nav(1, '▶', RX + 280);
    const pending = pendingRewardCount();
    if (pending) {
      const all = new Button(this, RX + RW - 90, LY + 20, `Tout récupérer (${pending})`, () => this.claimAll(RX + RW - 90, LY + 20), 164, 26, 'gold');
      c.add(all);
      this.tweens.add({ targets: all, scale: 1.04, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // pastille rouge
      const dot = this.add.graphics();
      dot.fillStyle(UI.ink).fillCircle(RX + RW - 10, LY + 9, 10);
      dot.fillStyle(0xe53935).fillCircle(RX + RW - 10, LY + 9, 8);
      c.add(dot);
      c.add(label(this, RX + RW - 10, LY + 8, `${pending}`, 10, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
    } else c.add(label(this, RX + RW - 16, LY + 13, 'pièces à chaque niveau · booster tous les 5 niveaux', 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(1, 0));

    const cols = 10;
    const cw = (RW - 28) / cols;
    const ch = 29;
    const detail = label(this, RX + RW / 2, LY + 334, 'Survole un niveau pour voir sa récompense', 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0.5);
    c.add(detail);
    for (let l = 1; l <= PLAYER.levels; l++) {
      const i = l - 1;
      const x = RX + 14 + (i % cols) * cw;
      const y = LY + 36 + Math.floor(i / cols) * ch;
      const cur = !playerMaxed(p) && v === p.prestige && l === p.level;
      if (l === 1) {
        // case de départ du prestige
        c.add(this.add.rectangle(x + 1, y, cw - 2, ch - 3, 0xeeeeee, 1).setOrigin(0).setStrokeStyle(cur ? 2 : 1, cur ? 0xe53935 : 0xc9c2a6));
        c.add(label(this, x + 5, y + 2, '1', 10, '#8a94a8', { strokeThickness: 0 }));
        c.add(label(this, x + cw - 8, y + 12, 'départ', 8, '#8a94a8', { strokeThickness: 0 }).setOrigin(1, 0.5));
        continue;
      }
      const step = stepOf(v, l);
      const r = stepReward(step);
      const got = isStepClaimed(step);
      const open = isStepUnlocked(step);
      const ready = open && !got;
      const fill = ready ? 0xffcb05 : got ? (r.booster ? 0xffe9a0 : 0xd8f0d0) : 0xffffff;
      const cell = this.add.rectangle(x + 1, y, cw - 2, ch - 3, fill, 1).setOrigin(0).setStrokeStyle(cur || ready ? 2 : 1, cur ? 0xe53935 : ready ? 0xb07800 : 0xc9c2a6);
      c.add(cell);
      cell.setInteractive({ useHandCursor: ready });
      const text = `Niveau ${l} : +${fmtNum(r.gold)} pièces${r.booster ? ` et un ${REWARD_BOOSTERS[r.booster].name}` : ''}`;
      cell.on('pointerover', () => detail.setText(ready ? `${text} — clique pour récupérer` : got ? `${text} (récupéré)` : text));
      if (ready) {
        cell.on('pointerup', () => this.claim(step, x + cw / 2, y));
        this.tweens.add({ targets: cell, alpha: 0.75, duration: 520, yoyo: true, repeat: -1 });
        c.add(label(this, x + 3, y + 13, 'Récupérer', 8, '#5a3a00', { strokeThickness: 0 }).setOrigin(0, 0.5));
      } else {
        c.add(label(this, x + 5, y + 2, `${l}`, 10, got ? '#2e7d32' : '#8a94a8', { strokeThickness: 0 }));
        if (got) c.add(label(this, x + 5, y + 14, '✓', 10, '#2e7d32', { strokeThickness: 0 }));
      }
      // case à récupérer : icône plus petite, collée au bord, pour laisser la place au bouton
      const ix = ready ? x + cw - 8 : x + cw - 11;
      if (r.booster) c.add(miniBooster(this, ix, y + 12, r.booster, ready ? 17 : 22).setAlpha(open ? 1 : 0.6));
      else c.add(this.add.image(ix, y + 12, 'coin').setScale(ready ? 1 : 1.3).setAlpha(open ? 1 : 0.6));
    }
  }

  // ---------------------------------------------------------------- en bas à droite : les prestiges (récompense de passage)

  private prestigeRow(): void {
    const RW = rw();
    const c = this.root;
    const p = player();
    const py = LY + 362;
    c.add(panel(this, RX, py, RW, 104, 'panel'));
    c.add(label(this, RX + 16, py + 10, `PRESTIGES (100 niveaux chacun, +${fmtNum(PLAYER.prestigeGold)} pièces × le prestige)`, 12, UI.text));
    const step = (RW - 24) / (PLAYER.prestiges + 1);
    for (let k = 0; k <= PLAYER.prestiges; k++) {
      const x = RX + 12 + step * (k + 0.5);
      const reached = k <= p.prestige;
      const img = this.add.image(x, py + 54, `emblem_${k}`).setScale(0.62).setAlpha(reached ? 1 : 0.35);
      c.add(img);
      if (k === p.prestige + 1) this.tweens.add({ targets: img, alpha: 0.7, duration: 600, yoyo: true, repeat: -1 });
      const s = stepOf(k, 1);
      if (k > 0 && this.claimable(s)) {
        const b = new Button(this, x, py + 88, 'Récupérer', () => this.claim(s, x, py + 40), 52, 18, 'gold');
        c.add(b);
        this.tweens.add({ targets: b, scale: 1.08, duration: 420, yoyo: true, repeat: -1 });
      } else c.add(label(this, x, py + 88, PRESTIGE_TIERS[k].name, 9, reached ? toCss(PRESTIGE_TIERS[k].light) : UI.textDim).setOrigin(0.5));
    }
  }
}
