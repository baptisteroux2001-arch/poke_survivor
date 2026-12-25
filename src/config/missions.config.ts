import type { RewardBoosterId } from './player.config';
import { REWARD_BOOSTERS } from './player.config';
import type { MenuIcon } from '../gfx/menuIcons';
import type { RarityId } from './rarities.config';

/**
 * Récompenses de connexion (7 jours), missions du jour et missions des 30 jours.
 * La logique (jours, remises à zéro, progression) est dans meta/missions.ts.
 */

// ---------------------------------------------------------------- récompenses

export type Reward =
  | { kind: 'coins'; n: number }
  | { kind: 'booster'; id: RewardBoosterId; n: number }
  /** XP de joueur. */
  | { kind: 'xp'; n: number }
  /** Super Bonbons, pour le Pokémon choisi. */
  | { kind: 'candy'; n: number }
  /** Pokémon shiny au hasard (que le joueur n'a pas encore en shiny). */
  | { kind: 'shiny'; n: number }
  /** Niveaux d'entraînement gratuits, à utiliser dans l'écran Entraînement. */
  | { kind: 'training'; n: number };

const s = (n: number): string => (n > 1 ? 's' : '');
const fmt = (n: number): string => n.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');

/** Récompense en toutes lettres. */
export function rewardText(r: Reward): string {
  switch (r.kind) {
    case 'coins':
      return `${fmt(r.n)} pièces`;
    case 'booster':
      return `${r.n} ${REWARD_BOOSTERS[r.id].name}`;
    case 'xp':
      return `${fmt(r.n)} XP de joueur`;
    case 'candy':
      return `${r.n} Super Bonbon${s(r.n)}`;
    case 'shiny':
      return `${r.n} Pokémon shiny`;
    case 'training':
      return `${r.n} niveau${r.n > 1 ? 'x' : ''} d'entraînement gratuit${s(r.n)}`;
  }
}

/** Récompense en court, à côté de son icône. */
export function rewardShort(r: Reward): string {
  switch (r.kind) {
    case 'coins':
      return `+${fmt(r.n)}`;
    case 'booster':
      return REWARD_BOOSTERS[r.id].name.replace('Booster ', '') + (r.n > 1 ? ` ×${r.n}` : '');
    case 'xp':
      return `+${fmt(r.n)} XP`;
    default:
      return `×${r.n}`;
  }
}

// ---------------------------------------------------------------- rang de récompenses

/**
 * Rang de récompenses (1 à 10) : la qualité de toutes ces récompenses suit l'avancement dans l'Aventure.
 * Il se lit dans les Succès : c'est le nombre de paliers de succès « Aventure » atteints (21 par région en Normal,
 * puis ceux du Hardcore). Rang 3 = Kanto terminé, 4 = Johto, 5 = Hoenn, 6 = Sinnoh, 7 = Unys, 10 = tout le Hardcore.
 */
export const RANKS = {
  /** Paliers de succès « Aventure » à atteindre pour chaque rang. */
  tiers: [0, 11, 21, 42, 63, 84, 105, 118, 131, 145],
  /** Pièces et XP de joueur : multipliées selon le rang (les étapes rapportent aussi de plus en plus). */
  mult: [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7],
  /** Super Bonbons : multipliés selon le rang. */
  candy: [1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3],
};
export const MAX_RANK = RANKS.tiers.length;

export function rankFor(adventureTiers: number): number {
  return RANKS.tiers.filter((t) => adventureTiers >= t).length;
}

/** Rareté du Pokémon shiny offert : au moins celle-ci, selon le rang. */
export function shinyMinRarity(rank: number): RarityId {
  return rank >= 7 ? 'epique' : rank >= 4 ? 'rare' : 'commune';
}

/** Arrondi à un chiffre rond. */
const nice = (n: number): number => {
  const step = n < 200 ? 10 : n < 1000 ? 50 : 100;
  return Math.max(step, Math.round(n / step) * step);
};
const coins = (base: number, rank: number): Reward => ({ kind: 'coins', n: nice(base * RANKS.mult[rank - 1]) });
const xp = (base: number, rank: number): Reward => ({ kind: 'xp', n: nice(base * RANKS.mult[rank - 1]) });
const candy = (base: number, rank: number): Reward => ({ kind: 'candy', n: Math.round(base * RANKS.candy[rank - 1]) });
/** Booster de qualité `q` (0 = Rare … 3 = Secret) : un cran de plus au rang `up`, deux au rang `up2`. */
const BOOSTERS: RewardBoosterId[] = ['classique', 'epique', 'legendaire', 'secret'];
const booster = (q: number, rank: number, up = 99, up2 = 99): Reward => ({ kind: 'booster', id: BOOSTERS[Math.min(3, q + (rank >= up ? 1 : 0) + (rank >= up2 ? 1 : 0))], n: 1 });

// ---------------------------------------------------------------- 7 jours

export const LOGIN_DAYS = 7;

/** Récompense du jour `day` (1 à 7) de la série de connexion. */
export function loginReward(day: number, rank: number): Reward[] {
  switch (day) {
    case 1:
      return [coins(100, rank)];
    case 2:
      return [candy(2, rank)];
    case 3:
      return [coins(200, rank)];
    case 4:
      return [xp(250, rank)];
    case 5:
      return [booster(0, rank, 5)];
    case 6:
      return [coins(350, rank)];
    default:
      return [booster(1, rank, 7), { kind: 'training', n: 1 }];
  }
}

// ---------------------------------------------------------------- missions

/** Ce qui fait avancer les missions. `max` : le meilleur résultat d'une seule partie (pas un cumul). */
export type Metric =
  | 'kills'
  | 'bosses'
  | 'stages'
  | 'hard'
  | 'league'
  | 'survival'
  | 'survivalBest'
  | 'evolutions'
  | 'level'
  | 'runs'
  | 'coins'
  | 'cards'
  /** Cartes Épiques ou mieux (événement de Noël seulement). */
  | 'epics'
  | 'training'
  | 'heroes'
  | 'xp'
  | 'killsOne'
  | 'days'
  | 'dailies';

/** Condition pour pouvoir recevoir la mission. */
export type Need = 'league' | 'hardcore' | 'training' | 'team';

export interface MissionDef {
  id: Metric;
  text: (n: number) => string;
  icon: MenuIcon;
  /** Objectif au rang 1 (absent : jamais tirée dans cette série). */
  daily?: number;
  weekly?: number;
  /** Objectif en plus par rang (0,15 = +15 % par rang), et selon la semaine (faux : toujours le même objectif). */
  grow: number;
  byWeek?: boolean;
  max?: boolean;
  need?: Need;
}

export const MISSIONS: MissionDef[] = [
  { id: 'kills', text: (n) => `Vaincre ${fmt(n)} Pokémon sauvages`, icon: 'survival', daily: 1500, weekly: 12000, grow: 0.15, byWeek: true },
  { id: 'killsOne', text: (n) => `Vaincre ${fmt(n)} Pokémon en une seule partie`, icon: 'survival', daily: 600, weekly: 1500, grow: 0.12, max: true, byWeek: true },
  { id: 'bosses', text: (n) => `Vaincre ${n} boss`, icon: 'achievements', daily: 3, weekly: 20, grow: 0.08, byWeek: true },
  { id: 'stages', text: (n) => `Gagner ${n} étape${s(n)} d'Aventure (même déjà faites)`, icon: 'adventure', daily: 2, weekly: 10, grow: 0, byWeek: true },
  { id: 'hard', text: (n) => `Gagner ${n} étape${s(n)} en Hardcore`, icon: 'adventure', daily: 2, weekly: 8, grow: 0, byWeek: true, need: 'hardcore' },
  { id: 'league', text: (n) => `Gagner ${n} combat${s(n)} de la Ligue (même déjà faits)`, icon: 'achievements', weekly: 3, grow: 0, need: 'league' },
  { id: 'survival', text: (n) => `Jouer ${n} minutes en mode Survie, en tout`, icon: 'survival', daily: 8, weekly: 45, grow: 0.03, byWeek: true },
  { id: 'survivalBest', text: (n) => `Tenir ${n} minutes dans une partie de Survie`, icon: 'survival', daily: 5, weekly: 10, grow: 0.05, max: true, byWeek: true },
  { id: 'evolutions', text: (n) => `Faire évoluer ${n} attaque${s(n)} ou objet${s(n)} en partie`, icon: 'star', daily: 1, weekly: 8, grow: 0, byWeek: true },
  { id: 'level', text: (n) => `Atteindre le niveau ${n} dans une partie`, icon: 'star', daily: 15, weekly: 25, grow: 0.04, max: true, byWeek: true },
  { id: 'runs', text: (n) => `Jouer ${n} parties`, icon: 'adventure', daily: 3, weekly: 15, grow: 0, byWeek: true },
  { id: 'coins', text: (n) => `Gagner ${fmt(n)} pièces en jouant`, icon: 'coins', daily: 200, weekly: 2500, grow: 0.4, byWeek: true },
  { id: 'cards', text: (n) => `Ouvrir ${n} cartes au Booster Shop`, icon: 'booster', daily: 3, weekly: 20, grow: 0, byWeek: true },
  { id: 'training', text: (n) => `Monter ${n} niveau${n > 1 ? 'x' : ''} d'entraînement`, icon: 'training', daily: 1, weekly: 3, grow: 0, need: 'training' },
  { id: 'heroes', text: (n) => `Jouer avec ${n} Pokémon différents`, icon: 'dex', daily: 2, weekly: 4, grow: 0, need: 'team' },
  { id: 'xp', text: (n) => `Gagner ${fmt(n)} XP de joueur en jouant`, icon: 'star', daily: 400, weekly: 4000, grow: 0.15, byWeek: true },
  { id: 'days', text: (n) => `Te connecter ${n} jours différents`, icon: 'login', weekly: 4, grow: 0 },
  { id: 'dailies', text: (n) => `Terminer ${n} missions du jour`, icon: 'daily', weekly: 10, grow: 0 },
];

export const missionDef = (id: string): MissionDef | undefined => MISSIONS.find((m) => m.id === id);

/** Une partie compte pour « Jouer N parties » après ce temps (ou si l'étape est gagnée). */
export const MIN_RUN_SECONDS = 60;

export const DAILY_COUNT = 4;
export const WEEK_COUNT = 5;
export const MONTH = {
  /** Durée du cycle : 4 semaines de 7 jours et 2 jours pour finir, puis tout repart à zéro. */
  days: 30,
  weeks: 4,
  weekDays: 7,
  /** Objectifs et récompenses, de plus en plus gros au fil des semaines. */
  targetMult: [1, 1.15, 1.3, 1.45],
  rewardMult: [1, 1.2, 1.4, 1.6],
};

function roundTarget(n: number): number {
  const step = n < 20 ? 1 : n < 100 ? 5 : n < 1000 ? 50 : 500;
  return Math.max(1, Math.round(n / step) * step);
}

/** Objectif d'une mission : `week` 0 = mission du jour, 1 à 4 = semaine du cycle de 30 jours. */
export function missionTarget(m: MissionDef, rank: number, week: number): number {
  const base = (week ? m.weekly : m.daily) ?? 1;
  let k = 1 + m.grow * (rank - 1);
  if (week && m.byWeek) k *= m.max ? Math.sqrt(MONTH.targetMult[week - 1]) : MONTH.targetMult[week - 1];
  return roundTarget(base * k);
}

/** Récompense de la mission du jour n° `slot` (0 à 3). */
export function dailyReward(slot: number, rank: number): Reward[] {
  return [[coins(100, rank)], [candy(1, rank)], [xp(120, rank)], [coins(150, rank)]][slot] ?? [coins(100, rank)];
}

/** Les 4 missions du jour terminées. */
export function dailyBonus(rank: number): Reward[] {
  return [booster(0, rank, 6)];
}

/** Récompense de la mission n° `slot` (0 à 4) de la semaine `week` (1 à 4). */
export function weekReward(week: number, slot: number, rank: number): Reward[] {
  const k = MONTH.rewardMult[week - 1];
  return [[coins(400 * k, rank)], [candy(4 * k, rank)], [xp(600 * k, rank)], [booster(0, rank, 4, 8)], [coins(600 * k, rank)]][slot] ?? [coins(400 * k, rank)];
}

/** Les 5 missions d'une semaine terminées. */
export function weekBonus(_week: number, rank: number): Reward[] {
  return [booster(1, rank, 6), { kind: 'training', n: 1 }];
}

/** Les 20 missions des 4 semaines terminées. */
export function monthPrize(rank: number): Reward[] {
  return [{ kind: 'shiny', n: 1 }, booster(2, rank, 7), { kind: 'training', n: 2 }, coins(3000, rank)];
}
