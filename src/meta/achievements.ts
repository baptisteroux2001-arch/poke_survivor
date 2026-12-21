import { ACHIEVEMENTS, type AchievementFamily } from '../config/achievements.config';
import type { DifficultyId } from '../config/difficulty.config';
import { save } from './save';

/** Succès : paliers atteints, à récupérer (pièces), et annonces des nouveaux paliers. */

/** Nombre de paliers atteints dans une famille. */
export function tierReached(f: AchievementFamily): number {
  const p = f.progress(save.data);
  return f.targets.filter((t) => p >= t).length;
}

export function tierClaimed(f: AchievementFamily): number {
  return Math.min(f.targets.length, save.data.achievements.claimed[f.id] ?? 0);
}

/** Paliers atteints mais pas encore récupérés. */
export function pendingTiers(f: AchievementFamily): number {
  return Math.max(0, tierReached(f) - tierClaimed(f));
}

export function claimableCount(): number {
  return ACHIEVEMENTS.reduce((n, f) => n + pendingTiers(f), 0);
}

/** Récupère le prochain palier atteint d'une famille ; renvoie les pièces gagnées (0 si rien). */
export function claim(f: AchievementFamily): number {
  if (pendingTiers(f) <= 0) return 0;
  const tier = tierClaimed(f);
  const reward = f.rewards[tier] ?? 0;
  save.data.achievements.claimed[f.id] = tier + 1;
  save.data.coins += reward; // pas compté dans « pièces gagnées » (succès « Fortune »)
  save.write();
  return reward;
}

/** Récupère tous les paliers atteints ; renvoie le total de pièces. */
export function claimAll(): number {
  let total = 0;
  for (const f of ACHIEVEMENTS) while (pendingTiers(f) > 0) total += claim(f);
  return total;
}

/** Paliers atteints depuis la dernière annonce (pour la notification), puis marqués comme annoncés. */
export function takeNewlyReached(): { family: AchievementFamily; tier: number }[] {
  const out: { family: AchievementFamily; tier: number }[] = [];
  const notified = save.data.achievements.notified;
  for (const f of ACHIEVEMENTS) {
    const reached = tierReached(f);
    for (let t = (notified[f.id] ?? 0) + 1; t <= reached; t++) out.push({ family: f, tier: t });
    if (reached > (notified[f.id] ?? 0)) notified[f.id] = reached;
  }
  if (out.length) save.write();
  return out;
}

/** Ancienne sauvegarde (avant les succès) : ce qui est déjà atteint n'est pas annoncé d'un coup… mais reste à récupérer. */
export function initNotified(): void {
  const a = save.data.achievements;
  if (Object.keys(a.notified).length) return;
  for (const f of ACHIEVEMENTS) a.notified[f.id] = tierReached(f);
  save.write();
}

/** Fin de partie : cumule les statistiques. */
export function recordRun(r: { kills: number; bossKills: number; shinyKills?: number; evolutions: number; level: number; survie?: { difficulty: DifficultyId; seconds: number } }): void {
  const s = save.data.stats;
  s.kills += r.kills;
  s.bossKills += r.bossKills;
  s.shinyKills = (s.shinyKills ?? 0) + (r.shinyKills ?? 0);
  s.evolutions += r.evolutions;
  s.runs += 1;
  s.bestLevel = Math.max(s.bestLevel, r.level);
  if (r.survie) s.survie[r.survie.difficulty] = Math.max(s.survie[r.survie.difficulty] ?? 0, Math.floor(r.survie.seconds));
  save.write();
}

/** Titre d'un palier : « Chasseur III ». */
export function tierTitle(f: AchievementFamily, tier: number): string {
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  return f.targets.length > 1 && !f.tierDesc ? `${f.title} ${roman[tier - 1] ?? tier}` : f.title;
}

/** Description d'un palier (1 = premier). */
export function tierDescription(f: AchievementFamily, tier: number, fmt: (n: number) => string): string {
  if (f.tierDesc) return f.tierDesc[tier - 1] ?? f.tierDesc[f.tierDesc.length - 1];
  const t = f.targets[Math.min(tier, f.targets.length) - 1];
  return f.desc.replace('{n}', f.format ? f.format(t) : fmt(t));
}
