import { ADVENTURE, REGIONS, leagueReward, stageReward } from '../config/adventure.config';
import { REGION_IDS, type RegionId } from '../config/maps.config';
import { save } from './save';

/**
 * Progression du mode Aventure (étapes gagnées, mondes, régions et Ligues débloqués, badges).
 * Chaque région a ses clés : « 1-3 » / « L-2 » à Kanto, « J1-3 » / « JL-2 » à Johto, « H1-3 » / « HL-2 » à Hoenn.
 */

const prefix = (region: RegionId): string => REGIONS[region].prefix;
export const stageKey = (world: number, stage: number, region: RegionId = 'kanto'): string => `${prefix(region)}${world}-${stage}`;
export const leagueKey = (level: number, region: RegionId = 'kanto'): string => `${prefix(region)}L-${level}`;

export function clearCount(key: string): number {
  return save.data.adventure.cleared[key] ?? 0;
}

export function isCleared(key: string): boolean {
  return clearCount(key) > 0;
}

/** Debug « Tout débloquer » : toutes les étapes et régions sont jouables (les badges restent à gagner). */
const debug = (): boolean => save.data.settings.debugUnlockAll;

/** Région précédente (celle dont il faut devenir Maître de la Ligue). */
export function previousRegion(region: RegionId): RegionId | null {
  const i = REGION_IDS.indexOf(region);
  return i > 0 ? REGION_IDS[i - 1] : null;
}

/** Vraiment débloquée (sans le debug) : Kanto dès le début, puis chaque région après le Maître de la précédente. */
function regionReallyUnlocked(region: RegionId): boolean {
  const prev = previousRegion(region);
  return !prev || isCleared(leagueKey(REGIONS[prev].league.length, prev));
}

export function isRegionUnlocked(region: RegionId): boolean {
  return debug() || regionReallyUnlocked(region);
}

export function isStageUnlocked(world: number, stage: number, region: RegionId = 'kanto'): boolean {
  if (debug()) return true;
  if (stage === 1) return world === 1 ? regionReallyUnlocked(region) : isCleared(stageKey(world - 1, ADVENTURE.stagesPerWorld, region));
  return isCleared(stageKey(world, stage - 1, region));
}

export function isWorldUnlocked(world: number, region: RegionId = 'kanto'): boolean {
  return isStageUnlocked(world, 1, region);
}

export function worldProgress(world: number, region: RegionId = 'kanto'): number {
  let n = 0;
  for (let s = 1; s <= ADVENTURE.stagesPerWorld; s++) if (isCleared(stageKey(world, s, region))) n++;
  return n;
}

/** Mondes de la région dont on a le badge (boss de fin vaincu). */
export function badges(region: RegionId = 'kanto'): number[] {
  return REGIONS[region].worlds.map((_, i) => i + 1).filter((w) => isCleared(stageKey(w, ADVENTURE.finalStage, region)));
}

const allBadges = (region: RegionId): boolean => badges(region).length === REGIONS[region].worlds.length;

export function isLeagueUnlocked(region: RegionId = 'kanto'): boolean {
  return debug() || allBadges(region);
}

export function isLeagueLevelUnlocked(level: number, region: RegionId = 'kanto'): boolean {
  if (!isLeagueUnlocked(region)) return false;
  return debug() || level === 1 || isCleared(leagueKey(level - 1, region));
}

// ---------------------------------------------------------------- dévoilement (nuages, cadenas)

/**
 * Clés de dévoilement : îles des mondes (« W3 »), île de la Ligue (« LIGUE »), salles de la Ligue (« L2 »),
 * précédées du préfixe de la région (« JW3 », « HLIGUE »…).
 */
export const worldReveal = (world: number, region: RegionId = 'kanto'): string => `${prefix(region)}W${world}`;
export const leagueReveal = (region: RegionId = 'kanto'): string => `${prefix(region)}LIGUE`;
export const LEAGUE_REVEAL = leagueReveal('kanto');
export const roomReveal = (level: number, region: RegionId = 'kanto'): string => `${prefix(region)}L${level}`;

/** Région et partie d'une clé de dévoilement. */
function parseReveal(key: string): { region: RegionId; rest: string } {
  const region = REGION_IDS.find((r) => REGIONS[r].prefix && key.startsWith(REGIONS[r].prefix)) ?? 'kanto';
  return { region, rest: key.slice(prefix(region).length) };
}

/** Débloqué pour de vrai (sans le debug « Tout débloquer »). */
function reallyUnlocked(key: string): boolean {
  const { region, rest } = parseReveal(key);
  if (!regionReallyUnlocked(region)) return false;
  if (rest === 'LIGUE') return allBadges(region);
  const n = Number(rest.slice(1));
  if (rest[0] === 'W') return n === 1 || isCleared(stageKey(n - 1, ADVENTURE.stagesPerWorld, region));
  return allBadges(region) && (n === 1 || isCleared(leagueKey(n - 1, region)));
}

const allRevealKeys = (): string[] =>
  REGION_IDS.flatMap((r) => [...REGIONS[r].worlds.map((_, i) => worldReveal(i + 1, r)), leagueReveal(r), ...REGIONS[r].league.map((_, i) => roomReveal(i + 1, r))]);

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
  const { region, rest } = parseReveal(key);
  if (rest === 'LIGUE' && !list.includes(roomReveal(1, region))) list.push(roomReveal(1, region));
  save.write();
}

/** Trophées de la Ligue de la région gagnés (numéros des niveaux battus). */
export function trophies(region: RegionId = 'kanto'): number[] {
  return REGIONS[region].league.map((_, i) => i + 1).filter((l) => isCleared(leagueKey(l, region)));
}

export function leagueProgress(region: RegionId = 'kanto'): number {
  return trophies(region).length;
}

/** Prochaine étape à jouer dans la région (la première non gagnée et débloquée). */
export function nextStage(region: RegionId = 'kanto'): { world: number; stage: number } | null {
  for (let w = 1; w <= REGIONS[region].worlds.length; w++) {
    for (let s = 1; s <= ADVENTURE.stagesPerWorld; s++) if (!isCleared(stageKey(w, s, region)) && isStageUnlocked(w, s, region)) return { world: w, stage: s };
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
export function recordStageClear(world: number, stage: number, region: RegionId = 'kanto'): ClearResult {
  const key = stageKey(world, stage, region);
  const firstClear = !isCleared(key);
  const reward = stageReward(world, stage, firstClear, region);
  save.data.adventure.cleared[key] = clearCount(key) + 1;
  save.addCoins(reward);
  return { firstClear, reward, badge: firstClear && stage === ADVENTURE.finalStage };
}

export function recordLeagueClear(level: number, region: RegionId = 'kanto'): ClearResult {
  const key = leagueKey(level, region);
  const firstClear = !isCleared(key);
  const reward = leagueReward(level, firstClear, region);
  save.data.adventure.cleared[key] = clearCount(key) + 1;
  save.addCoins(reward);
  return { firstClear, reward, badge: false };
}
