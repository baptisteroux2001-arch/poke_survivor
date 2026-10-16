import Phaser from 'phaser';
import { REWARD_BOOSTERS, xpToNext } from '../config/player.config';
import { fmtNum } from '../config/achievements.config';
import { PRESTIGE_TIERS } from '../gfx/emblems';
import { sfx } from '../gfx/sfx';
import { drawBarFill, panel, UI } from '../gfx/uiKit';
import type { XpGain } from '../meta/player';
import { label } from './text';

/**
 * Bandeau de fin de partie : XP de joueur gagnée, barre qui se remplit (niveau par niveau),
 * puis les récompenses des niveaux passés (pièces, boosters, prestige).
 */
export function xpSummary(scene: Phaser.Scene, x: number, y: number, w: number, gain: XpGain | undefined): void {
  if (!gain) return;
  const h = 58;
  const c = scene.add.container(x, y).setDepth(5);
  c.add(panel(scene, 0, 0, w, h, 'panel'));
  const a = gain.after;
  const emblem = scene.add.image(28, h / 2, `emblem_${gain.before.prestige}`).setScale(0.5);
  c.add(emblem);
  const title = label(scene, 52, 9, `+${fmtNum(gain.gained)} XP de joueur`, 14, '#8ad0ff');
  c.add(title);
  const lvText = label(scene, w - 12, 10, `Niveau ${gain.before.level}`, 13, UI.text).setOrigin(1, 0);
  c.add(lvText);
  const bx = 52;
  const bw = w - 64;
  const g = scene.add.graphics();
  c.add(g);
  const paint = (ratio: number) => {
    g.clear();
    g.fillStyle(UI.ink).fillRect(bx - 2, 30, bw + 4, 12);
    g.fillStyle(0x242b3f).fillRect(bx, 32, bw, 8);
    drawBarFill(g, bx, 32, bw, 8, Math.max(0, Math.min(1, ratio)), 0x42a5f5);
  };
  const before = gain.before;
  paint(before.xp / xpToNext(before.level));
  const ups = gain.levelUps;
  const gold = ups.reduce((s, u) => s + u.gold, 0);
  const boosters = ups.filter((u) => u.booster).map((u) => REWARD_BOOSTERS[u.booster!].name);
  const prestige = ups.find((u) => u.newPrestige);
  const rewardLine = [ups.length ? `${ups.filter((u) => !u.newPrestige).length} niveau${ups.length > 1 ? 'x' : ''} gagné${ups.length > 1 ? 's' : ''}` : '', gold ? `+${fmtNum(gold)} pièces` : '', ...boosters, prestige ? `PRESTIGE ${prestige.prestige} !` : '']
    .filter(Boolean)
    .join('  ·  ');
  const reward = label(scene, w / 2, h + 4, rewardLine, 12, '#ffcb05', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5, 0).setAlpha(0);
  if (reward.width > w) reward.setScale(w / reward.width);
  c.add(reward);

  // remplissage animé : une passe par niveau gagné (6 au plus), puis jusqu'à la position finale
  const steps = Math.min(ups.length, 6);
  let cur = before.xp / xpToNext(before.level);
  const fill = (to: number, duration: number, done?: () => void) => {
    const from = cur;
    scene.tweens.addCounter({ from: 0, to: 1, duration, onUpdate: (tw) => paint(from + (to - from) * (tw.getValue() ?? 0)), onComplete: () => { cur = to; done?.(); } });
  };
  let k = 0;
  const next = () => {
    if (k < steps) {
      const u = ups[k++];
      fill(1, 260, () => {
        lvText.setText(u.newPrestige ? `Prestige ${u.prestige} !` : `Niveau ${u.level} !`).setColor('#ffcb05');
        if (u.newPrestige) emblem.setTexture(`emblem_${u.prestige}`);
        scene.tweens.add({ targets: lvText, scale: 1.25, duration: 120, yoyo: true });
        sfx.pick();
        cur = 0;
        paint(0);
        next();
      });
      return;
    }
    if (ups.length > steps) {
      lvText.setText(`Niveau ${a.level} !`);
      emblem.setTexture(`emblem_${a.prestige}`);
    }
    fill(a.xp / xpToNext(a.level), 300);
    if (rewardLine) {
      scene.tweens.add({ targets: reward, alpha: 1, duration: 250 });
      if (ups.length) sfx.levelUp();
    }
    if (prestige) title.setText(`Nouveau prestige : ${PRESTIGE_TIERS[prestige.prestige].name} !`).setColor('#ffcb05');
  };
  scene.time.delayedCall(700, next);
}
