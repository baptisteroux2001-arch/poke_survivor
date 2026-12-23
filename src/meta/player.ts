import { getDifficulty } from '../config/difficulty.config';
import type { RegionId } from '../config/maps.config';
import { levelReward, PLAYER, REWARD_BOOSTER_IDS, xpToNext, type RewardBoosterId } from '../config/player.config';
import { ADVENTURE, WORLDS, regionRank, worldRank } from '../config/adventure.config';
import { save } from './save';

export interface PlayerProgress {
  /** Niveau dans le prestige (1 à 100). */
  level: number;
  /** Prestige (0 à 10 ; 10 = tous les niveaux terminés). */
  prestige: number;
  /** XP dans le niveau en cours. */
  xp: number;
  /** XP gagnée depuis le début. */
  totalXp: number;
  /** Récompenses récupérées : toutes les étapes jusqu'à celle-ci, plus celles de la liste. */
  claimedUpTo?: number;
  claimedExtra?: number[];
}

export const freshPlayer = (): PlayerProgress => ({ level: 1, prestige: 0, xp: 0, totalXp: 0, claimedUpTo: 0, claimedExtra: [] });

export function player(): PlayerProgress {
  save.data.player ??= freshPlayer();
  const p = save.data.player;
  // ancienne sauvegarde : les récompenses des niveaux déjà atteints ont été données automatiquement
  p.claimedUpTo ??= rewardSteps(p);
  p.claimedExtra ??= [];
  return p;
}

// ---------------------------------------------------------------- récompenses à récupérer

/**
 * Étapes de récompense, dans l'ordre : pour chaque prestige P (0 à 9), les niveaux 2 à 100
 * (étapes P × 100 + 1 … P × 100 + 99), puis le passage au prestige P + 1 (étape (P + 1) × 100).
 * 1 000 étapes en tout ; elles se débloquent en jouant et se récupèrent dans l'écran des niveaux.
 */
export const REWARD_STEPS = PLAYER.prestiges * PLAYER.levels;

/** Étapes débloquées (0 au tout début, 1 000 quand tout est terminé). */
export function rewardSteps(p: PlayerProgress = player()): number {
  if (playerMaxed(p)) return REWARD_STEPS;
  return p.prestige * PLAYER.levels + (p.level - 1);
}

export interface StepReward {
  step: number;
  prestige: number;
  /** Niveau atteint (le niveau 1 du prestige pour un passage de prestige). */
  level: number;
  /** Passage à un nouveau prestige. */
  prestigeUp: boolean;
  gold: number;
  booster: RewardBoosterId | null;
}

/** Récompense d'une étape. */
export function stepReward(step: number): StepReward {
  const P = Math.floor(step / PLAYER.levels);
  const r = step % PLAYER.levels;
  if (r === 0) return { step, prestige: P, level: P >= PLAYER.prestiges ? PLAYER.levels : 1, prestigeUp: true, gold: PLAYER.prestigeGold * P, booster: null };
  return { step, prestige: P, level: r + 1, prestigeUp: false, ...levelReward(r + 1, P) };
}

/** Étape de la récompense d'un niveau (2 à 100) d'un prestige, ou du passage au prestige `prestige` (level = 1). */
export function stepOf(prestige: number, level: number): number {
  return level <= 1 ? prestige * PLAYER.levels : prestige * PLAYER.levels + (level - 1);
}

export function isStepClaimed(step: number, p: PlayerProgress = player()): boolean {
  return step <= (p.claimedUpTo ?? 0) || (p.claimedExtra ?? []).includes(step);
}

export function isStepUnlocked(step: number, p: PlayerProgress = player()): boolean {
  return step >= 1 && step <= rewardSteps(p);
}

/** Récompenses débloquées et pas encore récupérées. */
export function pendingSteps(p: PlayerProgress = player()): number[] {
  const out: number[] = [];
  for (let s = (p.claimedUpTo ?? 0) + 1; s <= rewardSteps(p); s++) if (!isStepClaimed(s, p)) out.push(s);
  return out;
}

export function pendingRewardCount(p: PlayerProgress = player()): number {
  return pendingSteps(p).length;
}

/** Récupère une récompense débloquée : pièces et booster. Renvoie la récompense, ou null. */
export function claimStep(step: number): StepReward | null {
  const p = player();
  if (!isStepUnlocked(step, p) || isStepClaimed(step, p)) return null;
  const r = stepReward(step);
  grant(r);
  p.claimedExtra!.push(step);
  compactClaims(p);
  save.write();
  return r;
}

/** « Tout récupérer » : toutes les récompenses débloquées. Renvoie le total. */
export function claimAllSteps(): { count: number; gold: number; boosters: Partial<Record<RewardBoosterId, number>> } {
  const p = player();
  const steps = pendingSteps(p);
  const boosters: Partial<Record<RewardBoosterId, number>> = {};
  let gold = 0;
  for (const s of steps) {
    const r = stepReward(s);
    grant(r);
    gold += r.gold;
    if (r.booster) boosters[r.booster] = (boosters[r.booster] ?? 0) + 1;
  }
  p.claimedUpTo = rewardSteps(p);
  p.claimedExtra = [];
  save.write();
  return { count: steps.length, gold, boosters };
}

function grant(r: StepReward): void {
  if (r.gold) save.addCoins(r.gold);
  if (r.booster) rewardBoosters()[r.booster] += 1;
}

/** Fait avancer le repère des étapes récupérées d'affilée (la liste reste courte). */
function compactClaims(p: PlayerProgress): void {
  const extra = new Set(p.claimedExtra);
  let up = p.claimedUpTo ?? 0;
  while (extra.has(up + 1)) extra.delete(++up);
  p.claimedUpTo = up;
  p.claimedExtra = [...extra].sort((a, b) => a - b);
}

/** Tous les niveaux terminés (prestige 10). */
export function playerMaxed(p: PlayerProgress = player()): boolean {
  return p.prestige >= PLAYER.prestiges;
}

/** Niveau total (1 à 1 000). */
export function globalLevel(p: PlayerProgress = player()): number {
  return Math.min(PLAYER.prestiges * PLAYER.levels, p.prestige * PLAYER.levels + p.level);
}

/** Boosters gagnés, pas encore ouverts. */
export function rewardBoosters(): Record<RewardBoosterId, number> {
  const r = (save.data.rewardBoosters ??= {});
  for (const id of REWARD_BOOSTER_IDS) r[id] ??= 0;
  return r as Record<RewardBoosterId, number>;
}

export interface LevelUp {
  level: number;
  prestige: number;
  gold: number;
  booster: RewardBoosterId | null;
  /** Nouveau prestige atteint à ce moment-là. */
  newPrestige: boolean;
}

export interface XpGain {
  gained: number;
  before: PlayerProgress;
  after: PlayerProgress;
  levelUps: LevelUp[];
}

/** Ajoute de l'XP de joueur : passe les niveaux et les prestiges. Leurs récompenses sont à récupérer (écran des niveaux). */
export function addPlayerXp(amount: number): XpGain {
  const p = player();
  const before = { ...p };
  const levelUps: LevelUp[] = [];
  const gained = Math.max(0, Math.round(amount));
  p.totalXp += gained;
  if (!playerMaxed(p)) p.xp += gained;
  while (!playerMaxed(p) && p.xp >= xpToNext(p.level)) {
    p.xp -= xpToNext(p.level);
    if (p.level < PLAYER.levels) {
      p.level += 1;
      const r = levelReward(p.level, p.prestige);
      levelUps.push({ level: p.level, prestige: p.prestige, ...r, newPrestige: false });
    } else {
      // niveau 100 terminé : prestige suivant
      p.prestige += 1;
      const done = playerMaxed(p);
      p.level = done ? PLAYER.levels : 1;
      if (done) p.xp = 0;
      levelUps.push({ level: p.level, prestige: p.prestige, gold: PLAYER.prestigeGold * p.prestige, booster: null, newPrestige: true });
    }
  }
  save.write();
  return { gained, before, after: { ...p }, levelUps };
}

/** XP d'une partie de Survie. */
export function survivalXp(minutes: number, difficulty: string, kills: number, bossKills: number): number {
  const X = PLAYER.xp;
  const d = getDifficulty(difficulty);
  return Math.round(minutes * X.survivalPerMinute * d.xpMult + Math.min(kills, X.killsCap) * X.perKill + bossKills * X.perBoss);
}

/** XP d'une étape (ou d'un niveau de Ligue) d'Aventure : victoire, ou part de l'XP selon les manches jouées. */
export function adventureXp(a: { region: RegionId; world: number; stage: number; league: number; hard?: boolean }, won: boolean, round: number, kills: number, bossKills: number): number {
  const X = PLAYER.xp;
  let win: number;
  if (a.league) win = (X.leagueBase + X.leaguePerLevel * (a.league - 1)) * (1 + X.perRegion * regionRank(a.region, a.hard));
  else {
    const n = worldRank(a.world, a.region, a.hard);
    const kanto = Math.min(n, WORLDS.length - 1);
    win = X.stageBase + X.perWorld * kanto + X.perWorldLater * (n - kanto) + X.perStage * (a.stage - 1);
    if (a.stage === ADVENTURE.finalStage) win *= 2;
    else if (a.stage === ADVENTURE.miniStage) win *= 1.5;
  }
  const part = won ? 1 : X.lossShare * Math.min(1, Math.max(0, round - 1) / ADVENTURE.rounds);
  return Math.round(win * part + Math.min(kills, X.killsCap) * X.perKill * 0.5 + bossKills * X.perBoss);
}
