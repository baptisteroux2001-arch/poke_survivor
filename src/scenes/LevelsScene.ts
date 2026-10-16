import Phaser from 'phaser';
import { music } from '../audio/music';
import { levelReward, PLAYER, REWARD_BOOSTERS, xpToNext } from '../config/player.config';
import { menuBackdrop } from '../gfx/backdrops';
import { toCss } from '../gfx/color';
import { PRESTIGE_TIERS } from '../gfx/emblems';
import { drawBarFill, panel, UI } from '../gfx/uiKit';
import { fmtNum } from '../config/achievements.config';
import { globalLevel, player, playerMaxed, rewardBoosters } from '../meta/player';
import { currentPlayer } from '../meta/profiles';
import { save } from '../meta/save';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';

/** Mini booster (récompense) dessiné en vecteur : sachet de la couleur du booster, éclat et liseré. */
export function miniBooster(scene: Phaser.Scene, x: number, y: number, color: number, h = 22): Phaser.GameObjects.Graphics {
  const w = Math.round(h * 0.68);
  const g = scene.add.graphics({ x, y });
  g.fillStyle(UI.ink).fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
  g.fillStyle(color).fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle(0xffffff, 0.35).fillRect(-w / 2, -h / 2, w, 3);
  g.fillStyle(0x000000, 0.3).fillRect(-w / 2, h / 2 - 3, w, 3);
  g.fillStyle(0xffffff, 0.85).fillCircle(0, 1, w * 0.22);
  g.fillStyle(0xffcb05).fillRect(-w / 2 + 2, -h / 2 + 4, w - 4, 2);
  return g;
}

/** Niveau de joueur : emblème du prestige, XP, les 100 récompenses du prestige et les 10 emblèmes. */
export class LevelsScene extends Phaser.Scene {
  constructor() {
    super('Levels');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    menuBackdrop(this, 0x1c2a52, 0x080c18);
    screenHeader(this, 'NIVEAU DE JOUEUR', 0x3a6ad8, currentPlayer() ?? undefined).setText(`${save.data.coins}`);
    const p = player();
    const maxed = playerMaxed(p);
    const T = PRESTIGE_TIERS[p.prestige];

    // --- à gauche : emblème, niveau, XP, boosters gagnés
    const lx = 24;
    const ly = 60;
    const lw = 280;
    panel(this, lx, ly, lw, 466, 'panel');
    const halo = this.add.circle(lx + lw / 2, ly + 84, 60, T.color, 0.25);
    this.tweens.add({ targets: halo, scale: 1.12, alpha: 0.4, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.image(lx + lw / 2, ly + 84, `emblem_${p.prestige}`).setScale(1.7);
    label(this, lx + lw / 2, ly + 156, maxed ? 'NIVEAU MAX' : `NIVEAU ${p.level}`, 24, '#ffffff', { stroke: '#10121a', strokeThickness: 5 }).setOrigin(0.5);
    label(this, lx + lw / 2, ly + 182, p.prestige ? `Prestige ${p.prestige} · ${T.name}` : 'Sans prestige · Dresseur', 14, toCss(p.prestige ? T.light : 0xff8a80)).setOrigin(0.5);
    label(this, lx + lw / 2, ly + 202, `Niveau total ${globalLevel(p)} / ${PLAYER.levels * PLAYER.prestiges}`, 12, UI.textDim).setOrigin(0.5);
    // barre d'XP
    const need = xpToNext(p.level);
    const g = this.add.graphics();
    const bx = lx + 20;
    const by = ly + 222;
    g.fillStyle(UI.ink).fillRect(bx - 2, by - 2, lw - 36, 18);
    g.fillStyle(0x242b3f).fillRect(bx, by, lw - 40, 14);
    drawBarFill(g, bx, by, lw - 40, 14, maxed ? 1 : p.xp / need, maxed ? UI.gold : 0x42a5f5);
    label(this, lx + lw / 2, by + 7, maxed ? 'Tous les niveaux sont terminés !' : `${fmtNum(p.xp)} / ${fmtNum(need)} XP`, 11, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5);
    label(this, lx + lw / 2, by + 34, `XP gagnée en tout : ${fmtNum(p.totalXp)}`, 12, UI.textDim).setOrigin(0.5);
    label(this, lx + 20, by + 62, 'L\'XP se gagne à la fin de chaque partie : Survie (selon le temps et la difficulté) ou étape d\'Aventure, même perdue. Les niveaux ne donnent aucun bonus en partie, seulement des récompenses.', 11, '#c9d3ea', { wordWrap: { width: lw - 40 }, strokeThickness: 2 });
    // boosters gagnés pas encore ouverts
    label(this, lx + 20, ly + 372, 'BOOSTERS À OUVRIR (Booster Shop)', 12, '#ffcb05');
    const rb = rewardBoosters();
    Object.entries(REWARD_BOOSTERS).forEach(([id, B], i) => {
      const x = lx + 44 + i * 64;
      miniBooster(this, x, ly + 410, B.color, 28);
      label(this, x, ly + 440, `×${rb[id as keyof typeof rb]}`, 14, rb[id as keyof typeof rb] ? '#ffffff' : UI.textDim).setOrigin(0.5);
    });

    // --- à droite : les 100 niveaux du prestige
    const rx = lx + lw + 14;
    const rw = VIEW.width - 24 - rx;
    panel(this, rx, ly, rw, 350, 'light');
    label(this, rx + 16, ly + 12, `RÉCOMPENSES DU PRESTIGE ${p.prestige}`, 14, UI.textDark, { strokeThickness: 0 });
    label(this, rx + rw - 16, ly + 13, 'pièces à chaque niveau · booster tous les 5 niveaux', 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(1, 0);
    const cols = 10;
    const cw = (rw - 28) / cols;
    const ch = 29;
    const detail = label(this, rx + rw / 2, ly + 334, 'Survole un niveau pour voir sa récompense', 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0.5);
    for (let l = 1; l <= PLAYER.levels; l++) {
      const i = l - 1;
      const x = rx + 14 + (i % cols) * cw;
      const y = ly + 36 + Math.floor(i / cols) * ch;
      const got = maxed || l <= p.level;
      const cur = !maxed && l === p.level;
      const r = levelReward(l, p.prestige);
      const cell = this.add.rectangle(x + 1, y, cw - 2, ch - 3, got ? (r.booster ? 0xffe9a0 : 0xd8f0d0) : 0xffffff, 1).setOrigin(0).setStrokeStyle(cur ? 2 : 1, cur ? 0xe53935 : 0xc9c2a6);
      cell.setInteractive();
      cell.on('pointerover', () => detail.setText(l === 1 ? 'Niveau 1 : début du prestige' : `Niveau ${l} : +${fmtNum(r.gold)} pièces${r.booster ? ` et un ${REWARD_BOOSTERS[r.booster].name}` : ''}`));
      label(this, x + 5, y + 2, `${l}`, 10, got ? '#2e7d32' : '#8a94a8', { strokeThickness: 0 });
      if (l > 1) {
        if (r.booster) miniBooster(this, x + cw - 11, y + 12, REWARD_BOOSTERS[r.booster].color, 18);
        else this.add.image(x + cw - 11, y + 12, 'coin').setScale(1.3).setAlpha(got ? 1 : 0.6);
      }
    }

    // --- en bas à droite : les prestiges
    const py = ly + 362;
    panel(this, rx, py, rw, 104, 'panel');
    label(this, rx + 16, py + 10, `PRESTIGES (100 niveaux chacun, +${fmtNum(PLAYER.prestigeGold)} pièces × le prestige)`, 12, UI.text);
    const step = (rw - 24) / (PLAYER.prestiges + 1);
    for (let k = 0; k <= PLAYER.prestiges; k++) {
      const x = rx + 12 + step * (k + 0.5);
      const got = k <= p.prestige;
      const img = this.add.image(x, py + 56, `emblem_${k}`).setScale(0.62).setAlpha(got ? 1 : 0.35);
      if (k === p.prestige + 1) this.tweens.add({ targets: img, alpha: 0.7, duration: 600, yoyo: true, repeat: -1 });
      label(this, x, py + 88, PRESTIGE_TIERS[k].name, 9, got ? toCss(PRESTIGE_TIERS[k].light) : UI.textDim).setOrigin(0.5);
    }
  }
}
