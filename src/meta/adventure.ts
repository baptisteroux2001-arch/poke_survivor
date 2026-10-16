import { ADVENTURE, REGIONS, hardcoreBooster, leagueReward, stageReward, type AdventureMode } from '../config/adventure.config';
import { REGION_IDS, type RegionId } from '../config/maps.config';
import type { RewardBoosterId } from '../config/player.config';
import { rewardBoosters } from './player';
import { save } from './save';

/**
 * Progression du mode Aventure (étapes gagnées, mondes, régions et Ligues débloqués, badges).
 * Chaque région a ses clés : « 1-3 » / « L-2 » à Kanto, « J1-3 » / « JL-2 » à Johto, « H1-3 » / « HL-2 » à Hoenn.
 * En Hardcore, les clés sont précédées de « X » (« X1-3 », « XJL-2 ») : une progression à part, sur les mêmes mondes.
 * Sans mode précisé, les fonctions suivent le mode choisi dans l'écran Aventure (`adventureMode`).
 */

/** Debug « Tout débloquer » : toutes les étapes, régions et le Hardcore sont jouables (les badges restent à gagner). */
const debug = (): boolean => save.data.settings.debugUnlockAll;

const HARD_PREFIX = 'X';
const LAST_REGION = REGION_IDS[REGION_IDS.length - 1];

const rawCleared = (key: string): boolean => (save.data.adventure.cleared[key] ?? 0) > 0;

/** Hardcore débloqué pour de vrai : Maître de la Ligue de la dernière région (Unys) en Normal. */
function hardcoreReallyUnlocked(): boolean {
  return rawCleared(`${REGIONS[LAST_REGION].prefix}L-${REGIONS[LAST_REGION].league.length}`);
}

export function isHardcoreUnlocked(): boolean {
  return debug() || hardcoreReallyUnlocked();
}

/** Mode affiché dans l'Aventure (Hardcore seulement s'il est débloqué). */
export function adventureMode(): AdventureMode {
  return save.data.settings.adventureMode === 'hardcore' && isHardcoreUnlocked() ? 'hardcore' : 'normal';
}

export function setAdventureMode(mode: AdventureMode): void {
  if (save.data.settings.adventureMode === mode) return;
  save.data.settings.adventureMode = mode;
  save.write();
}

const prefix = (region: RegionId, mode: AdventureMode): string => (mode === 'hardcore' ? HARD_PREFIX : '') + REGIONS[region].prefix;
export const stageKey = (world: number, stage: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): string => `${prefix(region, mode)}${world}-${stage}`;
export const leagueKey = (level: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): string => `${prefix(region, mode)}L-${level}`;

export function clearCount(key: string): number {
  return save.data.adventure.cleared[key] ?? 0;
}

export function isCleared(key: string): boolean {
  return clearCount(key) > 0;
}

/** Région précédente (celle dont il faut devenir Maître de la Ligue). */
export function previousRegion(region: RegionId): RegionId | null {
  const i = REGION_IDS.indexOf(region);
  return i > 0 ? REGION_IDS[i - 1] : null;
}

/**
 * Vraiment débloquée (sans le debug) : Kanto dès le début, puis chaque région après le Maître de la précédente.
 * En Hardcore, Kanto s'ouvre avec le mode lui-même.
 */
function regionReallyUnlocked(region: RegionId, mode: AdventureMode): boolean {
  if (mode === 'hardcore' && !hardcoreReallyUnlocked()) return false;
  const prev = previousRegion(region);
  return !prev || isCleared(leagueKey(REGIONS[prev].league.length, prev, mode));
}

export function isRegionUnlocked(region: RegionId, mode: AdventureMode = adventureMode()): boolean {
  return debug() || regionReallyUnlocked(region, mode);
}

export function isStageUnlocked(world: number, stage: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): boolean {
  if (debug()) return true;
  if (stage === 1) return world === 1 ? regionReallyUnlocked(region, mode) : isCleared(stageKey(world - 1, ADVENTURE.stagesPerWorld, region, mode));
  return isCleared(stageKey(world, stage - 1, region, mode));
}

export function isWorldUnlocked(world: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): boolean {
  return isStageUnlocked(world, 1, region, mode);
}

export function worldProgress(world: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): number {
  let n = 0;
  for (let s = 1; s <= ADVENTURE.stagesPerWorld; s++) if (isCleared(stageKey(world, s, region, mode))) n++;
  return n;
}

/** Mondes de la région dont on a le badge (boss de fin vaincu). */
export function badges(region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): number[] {
  return REGIONS[region].worlds.map((_, i) => i + 1).filter((w) => isCleared(stageKey(w, ADVENTURE.finalStage, region, mode)));
}

const allBadges = (region: RegionId, mode: AdventureMode): boolean => badges(region, mode).length === REGIONS[region].worlds.length;

export function isLeagueUnlocked(region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): boolean {
  return debug() || allBadges(region, mode);
}

export function isLeagueLevelUnlocked(level: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): boolean {
  if (!isLeagueUnlocked(region, mode)) return false;
  return debug() || level === 1 || isCleared(leagueKey(level - 1, region, mode));
}

// ---------------------------------------------------------------- dévoilement (nuages, cadenas)

/**
 * Clés de dévoilement : îles des mondes (« W3 »), île de la Ligue (« LIGUE »), salles de la Ligue (« L2 »),
 * précédées du préfixe de la région (« JW3 », « HLIGUE »…), et de « X » en Hardcore (« XW1 », « XJLIGUE »).
 */
export const worldReveal = (world: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): string => `${prefix(region, mode)}W${world}`;
export const leagueReveal = (region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): string => `${prefix(region, mode)}LIGUE`;
export const LEAGUE_REVEAL = 'LIGUE';
export const roomReveal = (level: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): string => `${prefix(region, mode)}L${level}`;

/** Mode, région et partie d'une clé de dévoilement. */
function parseReveal(key: string): { mode: AdventureMode; region: RegionId; rest: string } {
  const mode: AdventureMode = key.startsWith(HARD_PREFIX) ? 'hardcore' : 'normal';
  const k = mode === 'hardcore' ? key.slice(HARD_PREFIX.length) : key;
  const region = REGION_IDS.find((r) => REGIONS[r].prefix && k.startsWith(REGIONS[r].prefix)) ?? 'kanto';
  return { mode, region, rest: k.slice(REGIONS[region].prefix.length) };
}

/** Débloqué pour de vrai (sans le debug « Tout débloquer »). */
function reallyUnlocked(key: string): boolean {
  const { mode, region, rest } = parseReveal(key);
  if (!regionReallyUnlocked(region, mode)) return false;
  if (rest === 'LIGUE') return allBadges(region, mode);
  const n = Number(rest.slice(1));
  if (rest[0] === 'W') return n === 1 || isCleared(stageKey(n - 1, ADVENTURE.stagesPerWorld, region, mode));
  return allBadges(region, mode) && (n === 1 || isCleared(leagueKey(n - 1, region, mode)));
}

const allRevealKeys = (): string[] =>
  (['normal', 'hardcore'] as AdventureMode[]).flatMap((m) =>
    REGION_IDS.flatMap((r) => [...REGIONS[r].worlds.map((_, i) => worldReveal(i + 1, r, m)), leagueReveal(r, m), ...REGIONS[r].league.map((_, i) => roomReveal(i + 1, r, m))]),
  );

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
  const { mode, region, rest } = parseReveal(key);
  if (rest === 'LIGUE' && !list.includes(roomReveal(1, region, mode))) list.push(roomReveal(1, region, mode));
  save.write();
}

/** Trophées de la Ligue de la région gagnés (numéros des niveaux battus). */
export function trophies(region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): number[] {
  return REGIONS[region].league.map((_, i) => i + 1).filter((l) => isCleared(leagueKey(l, region, mode)));
}

export function leagueProgress(region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): number {
  return trophies(region, mode).length;
}

/** Prochaine étape à jouer dans la région (la première non gagnée et débloquée). */
export function nextStage(region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): { world: number; stage: number } | null {
  for (let w = 1; w <= REGIONS[region].worlds.length; w++) {
    for (let s = 1; s <= ADVENTURE.stagesPerWorld; s++) if (!isCleared(stageKey(w, s, region, mode)) && isStageUnlocked(w, s, region, mode)) return { world: w, stage: s };
  }
  return null;
}

export interface ClearResult {
  firstClear: boolean;
  reward: number;
  /** Badge gagné à l'instant (monde fini pour la 1re fois). */
  badge: boolean;
  /** Hardcore : booster gagné à la 1re victoire (boss de fin de monde, Conseil 4, Maître). */
  booster?: RewardBoosterId | null;
}

/** 1re victoire en Hardcore : le booster va dans la réserve (à ouvrir dans le Booster Shop). */
function grantBooster(firstClear: boolean, mode: AdventureMode, stage: number, league: number, region: RegionId): RewardBoosterId | null {
  if (!firstClear || mode !== 'hardcore') return null;
  const id = hardcoreBooster(stage, league, region);
  if (id) rewardBoosters()[id] += 1;
  return id;
}

/** Enregistre une victoire et verse la récompense. */
export function recordStageClear(world: number, stage: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): ClearResult {
  const key = stageKey(world, stage, region, mode);
  const firstClear = !isCleared(key);
  const reward = stageReward(world, stage, firstClear, region, mode === 'hardcore');
  save.data.adventure.cleared[key] = clearCount(key) + 1;
  const booster = grantBooster(firstClear, mode, stage, 0, region);
  save.addCoins(reward);
  return { firstClear, reward, badge: firstClear && stage === ADVENTURE.finalStage, booster };
}

export function recordLeagueClear(level: number, region: RegionId = 'kanto', mode: AdventureMode = adventureMode()): ClearResult {
  const key = leagueKey(level, region, mode);
  const firstClear = !isCleared(key);
  const reward = leagueReward(level, firstClear, region, mode === 'hardcore');
  save.data.adventure.cleared[key] = clearCount(key) + 1;
  const booster = grantBooster(firstClear, mode, 0, level, region);
  save.addCoins(reward);
  return { firstClear, reward, badge: false, booster };
}
