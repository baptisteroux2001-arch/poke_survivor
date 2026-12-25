import Phaser from 'phaser';
import { xpToNext } from '../config/player.config';
import { fmtNum } from '../config/achievements.config';
import { PRESTIGE_TIERS } from '../gfx/emblems';
import { sfx } from '../gfx/sfx';
import { drawBarFill, panel, UI } from '../gfx/uiKit';
import type { XpGain } from '../meta/player';
import { POKEMON_LEVELS, pokemonXpToNext } from '../config/progression.config';
import { getRosterEntry } from '../config/roster';
import { fitToSize } from '../gfx/textures';
import { save } from '../meta/save';
import { ownedKey } from '../gfx/looks';
import type { PokemonXpGain } from '../scenes/GameScene';
import { label } from './text';

/**
 * Bandeau de fin de partie : XP de joueur gagnée, barre qui se remplit (niveau par niveau),
 * puis les récompenses des niveaux passés (pièces, boosters, prestige).
 * Avec `pokemon` : une 2e ligne pour l'XP du Pokémon joué (ses niveaux gagnés).
 */
export function xpSummary(scene: Phaser.Scene, x: number, y: number, w: number, gain: XpGain | undefined, pokemon?: PokemonXpGain): void {
  if (!gain) return;
  const h = pokemon ? 88 : 58;
  const c = scene.add.container(x, y).setDepth(5);
  c.add(panel(scene, 0, 0, w, h, 'panel'));
  if (pokemon) pokemonRow(scene, c, w, pokemon);
  const a = gain.after;
  const emblem = scene.add.image(28, 29, `emblem_${gain.before.prestige}`).setScale(0.5);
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
  // les récompenses ne sont plus données d'office : elles attendent dans le profil (bouton Récompenses)
  const boosters = ups.filter((u) => u.booster).length;
  const prestige = ups.find((u) => u.newPrestige);
  const levels = ups.filter((u) => !u.newPrestige).length;
  const rewardLine = ups.length
    ? [levels ? `${levels} niveau${levels > 1 ? 'x' : ''} gagné${levels > 1 ? 's' : ''}` : '', prestige ? `PRESTIGE ${prestige.prestige} !` : '', `🎁 ${ups.length} récompense${ups.length > 1 ? 's' : ''}${boosters ? ` (dont ${boosters} booster${boosters > 1 ? 's' : ''})` : ''} à récupérer dans ton profil`]
        .filter(Boolean)
        .join('  ·  ')
    : '';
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

/** Ligne du Pokémon joué : son portrait, son nom et ses niveaux, l'XP gagnée, une barre d'XP qui se remplit. */
function pokemonRow(scene: Phaser.Scene, c: Phaser.GameObjects.Container, w: number, pk: PokemonXpGain): void {
  const y = 54;
  const g = scene.add.graphics();
  g.fillStyle(0xffffff, 0.12).fillRect(10, y - 6, w - 20, 1);
  c.add(g);
  const img = scene.add.image(28, y + 14, ownedKey(scene, pk.id));
  fitToSize(img, 26);
  c.add(img);
  const name = getRosterEntry(pk.id)?.name ?? '';
  const up = pk.after.level > pk.before.level;
  const maxed = pk.after.level >= POKEMON_LEVELS.maxLevel;
  // niveau 100 et prestige à passer : on le dit, l'XP ne sert plus avant
  const ready = save.canPrestige(pk.id) ? ' · Prestige possible !' : '';
  const t = label(scene, 52, y, `${name} · Nv. ${pk.before.level}${up ? '' : ready}`, 12, !up && ready ? '#ffcb05' : UI.text);
  c.add(t);
  c.add(label(scene, w - 12, y + 1, `+${fmtNum(pk.gained)} XP`, 12, '#9fe89a').setOrigin(1, 0));
  const bx = 52;
  const bw = w - 64;
  const bar = scene.add.graphics();
  c.add(bar);
  const paint = (ratio: number) => {
    bar.clear();
    bar.fillStyle(UI.ink).fillRect(bx - 2, y + 18, bw + 4, 10);
    bar.fillStyle(0x242b3f).fillRect(bx, y + 20, bw, 6);
    drawBarFill(bar, bx, y + 20, bw, 6, Math.max(0, Math.min(1, ratio)), maxed ? UI.gold : 0x69c06a);
  };
  const ratio = (l: number, xp: number) => (l >= POKEMON_LEVELS.maxLevel ? 1 : xp / pokemonXpToNext(l));
  paint(ratio(pk.before.level, pk.before.xp));
  const end = ratio(pk.after.level, pk.after.xp);
  scene.time.delayedCall(900, () => {
    const from = up ? 0 : ratio(pk.before.level, pk.before.xp);
    if (up) {
      t.setText(`${name} · Nv. ${pk.before.level} → ${pk.after.level}${ready || (maxed ? ' (MAX) !' : ' !')}`).setColor('#ffcb05');
      scene.tweens.add({ targets: t, scale: 1.1, duration: 140, yoyo: true });
      sfx.pick();
    }
    scene.tweens.addCounter({ from: 0, to: 1, duration: 450, onUpdate: (tw) => paint(from + (end - from) * (tw.getValue() ?? 0)) });
  });
}
