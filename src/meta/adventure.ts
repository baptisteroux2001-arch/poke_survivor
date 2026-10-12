import { ADVENTURE, LEAGUE, WORLDS, leagueReward, stageReward } from '../config/adventure.config';
import { save } from './save';

/** Progression du mode Aventure (étapes gagnées, mondes et Ligue débloqués, badges). */

export const stageKey = (world: number, stage: number): string => `${world}-${stage}`;
export const leagueKey = (level: number): string => `L-${level}`;

export function clearCount(key: string): number {
  return save.data.adventure.cleared[key] ?? 0;
}

export function isCleared(key: string): boolean {
  return clearCount(key) > 0;
}

/** Debug « Tout débloquer » : toutes les étapes sont jouables (les badges restent à gagner). */
const debug = (): boolean => save.data.settings.debugUnlockAll;

export function isStageUnlocked(world: number, stage: number): boolean {
  if (debug()) return true;
  if (stage === 1) return world === 1 || isCleared(stageKey(world - 1, ADVENTURE.stagesPerWorld));
  return isCleared(stageKey(world, stage - 1));
}

export function isWorldUnlocked(world: number): boolean {
  return isStageUnlocked(world, 1);
}

export function worldProgress(world: number): number {
  let n = 0;
  for (let s = 1; s <= ADVENTURE.stagesPerWorld; s++) if (isCleared(stageKey(world, s))) n++;
  return n;
}

/** Mondes dont on a le badge (boss de fin vaincu). */
export function badges(): number[] {
  return WORLDS.map((_, i) => i + 1).filter((w) => isCleared(stageKey(w, ADVENTURE.finalStage)));
}

export function isLeagueUnlocked(): boolean {
  return debug() || badges().length === WORLDS.length;
}

export function isLeagueLevelUnlocked(level: number): boolean {
  if (!isLeagueUnlocked()) return false;
  return debug() || level === 1 || isCleared(leagueKey(level - 1));
}

// ---------------------------------------------------------------- dévoilement (nuages, cadenas)

/** Clés de dévoilement : îles des mondes (« W3 »), île de la Ligue (« LIGUE »), salles de la Ligue (« L2 »). */
export const worldReveal = (world: number): string => `W${world}`;
export const LEAGUE_REVEAL = 'LIGUE';
export const roomReveal = (level: number): string => `L${level}`;

/** Débloqué pour de vrai (sans le debug « Tout débloquer »). */
function reallyUnlocked(key: string): boolean {
  if (key === LEAGUE_REVEAL) return badges().length === WORLDS.length;
  const n = Number(key.slice(1));
  if (key[0] === 'W') return n === 1 || isCleared(stageKey(n - 1, ADVENTURE.stagesPerWorld));
  return badges().length === WORLDS.length && (n === 1 || isCleared(leagueKey(n - 1)));
}

const allRevealKeys = (): string[] => [...WORLDS.map((_, i) => worldReveal(i + 1)), LEAGUE_REVEAL, ...LEAGUE.levels.map((_, i) => roomReveal(i + 1))];

/** Ancienne sauvegarde : tout ce qui est déjà débloqué est considéré comme dévoilé (pas d'animation). */
function revealed(): string[] {
  const a = save.data.adventure;
  if (!a.revealed) {
    a.revealed = allRevealKeys().filter(reallyUnlocked);
    save.write();
  }
  return a.revealed;
}

/** Visible (pas sous les nuages) : dévoilé, ou debug « Tout débloquer ». */
export function isRevealed(key: string): boolean {
  return debug() || revealed().includes(key);
}

/** Débloqué mais pas encore dévoilé : l'animation de déverrouillage doit être jouée. */
export function pendingReveal(key: string): boolean {
  return !debug() && reallyUnlocked(key) && !revealed().includes(key);
}

export function markRevealed(key: string): void {
  const list = revealed();
  if (list.includes(key)) return;
  list.push(key);
  // la 1re salle de la Ligue s'ouvre avec l'île
  if (key === LEAGUE_REVEAL && !list.includes(roomReveal(1))) list.push(roomReveal(1));
  save.write();
}

/** Trophées de la Ligue gagnés (numéros des niveaux battus). */
export function trophies(): number[] {
  return LEAGUE.levels.map((_, i) => i + 1).filter((l) => isCleared(leagueKey(l)));
}

export function leagueProgress(): number {
  return LEAGUE.levels.filter((_, i) => isCleared(leagueKey(i + 1))).length;
}

/** Prochaine étape à jouer (la première non gagnée et débloquée). */
export function nextStage(): { world: number; stage: number } | null {
  for (let w = 1; w <= WORLDS.length; w++) {
    for (let s = 1; s <= ADVENTURE.stagesPerWorld; s++) if (!isCleared(stageKey(w, s)) && isStageUnlocked(w, s)) return { world: w, stage: s };
  }
  return null;
}

export interface ClearResult {
  firstClear: boolean;
  reward: number;
  /** Badge gagné à l'instant (monde fini pour la 1re fois). */
  badge: boolean;
}

/** Enregistre une victoire et verse la récompense. */
export function recordStageClear(world: number, stage: number): ClearResult {
  const key = stageKey(world, stage);
  const firstClear = !isCleared(key);
  const reward = stageReward(world, stage, firstClear);
  save.data.adventure.cleared[key] = clearCount(key) + 1;
  save.addCoins(reward);
  return { firstClear, reward, badge: firstClear && stage === ADVENTURE.finalStage };
}

export function recordLeagueClear(level: number): ClearResult {
  const key = leagueKey(level);
  const firstClear = !isCleared(key);
  const reward = leagueReward(level, firstClear);
  save.data.adventure.cleared[key] = clearCount(key) + 1;
  save.addCoins(reward);
  return { firstClear, reward, badge: false };
}
