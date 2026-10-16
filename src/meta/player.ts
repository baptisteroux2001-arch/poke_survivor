import { getDifficulty } from '../config/difficulty.config';
import { REGION_IDS, type RegionId } from '../config/maps.config';
import { levelReward, PLAYER, REWARD_BOOSTER_IDS, xpToNext, type RewardBoosterId } from '../config/player.config';
import { ADVENTURE, HARDCORE } from '../config/adventure.config';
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
}

export const freshPlayer = (): PlayerProgress => ({ level: 1, prestige: 0, xp: 0, totalXp: 0 });

export function player(): PlayerProgress {
  save.data.player ??= freshPlayer();
  return save.data.player;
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

/** Ajoute de l'XP de joueur : passe les niveaux et les prestiges, donne leurs récompenses. */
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
  const boosters = rewardBoosters();
  for (const u of levelUps) {
    if (u.gold) save.addCoins(u.gold);
    if (u.booster) boosters[u.booster] += 1;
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
  const reg = 1 + X.perRegion * (Math.max(0, REGION_IDS.indexOf(a.region)) + (a.hard ? HARDCORE.xpRegionShift : 0));
  let win: number;
  if (a.league) win = (X.leagueBase + X.leaguePerLevel * (a.league - 1)) * reg;
  else {
    win = (X.stageBase + X.perWorld * (a.world - 1) + X.perStage * (a.stage - 1)) * reg;
    if (a.stage === ADVENTURE.finalStage) win *= 2;
    else if (a.stage === ADVENTURE.miniStage) win *= 1.5;
  }
  const part = won ? 1 : X.lossShare * Math.min(1, Math.max(0, round - 1) / ADVENTURE.rounds);
  return Math.round(win * part + Math.min(kills, X.killsCap) * X.perKill * 0.5 + bossKills * X.perBoss);
}
