import type { SaveData } from '../meta/save';
import { ADVENTURE, LEAGUE, REGIONS, WORLDS } from './adventure.config';
import { MAPS } from './maps.config';
import { ROSTER } from './roster';

/**
 * Succès : des familles de missions à paliers (500 Pokémon vaincus, puis 1 000, puis 10 000…).
 * Chaque palier atteint rapporte des pièces, à récupérer dans l'écran Succès.
 * `progress` lit la sauvegarde (statistiques, Aventure, collection…).
 */
export type AchievementCategory = 'combat' | 'survie' | 'aventure' | 'collection' | 'divers';

export interface AchievementFamily {
  id: string;
  category: AchievementCategory;
  /** Nom (le numéro du palier est ajouté : « Chasseur III »). */
  title: string;
  /** Description d'un palier, `{n}` = objectif. */
  desc: string;
  /** Pastille : un Pokémon (`creature`), une texture du jeu (`tex`) ou un symbole court (`text`). */
  icon: { creature?: string; tex?: string; text?: string };
  color: number;
  /** Objectifs croissants, et pièces gagnées à chaque palier. */
  targets: number[];
  rewards: number[];
  /** Progression actuelle (même unité que les objectifs). */
  progress: (d: SaveData) => number;
  /** Affichage de la progression (ex. minutes). */
  format?: (n: number) => string;
  /** Description propre à chaque palier (remplace `desc`). */
  tierDesc?: string[];
}

export const CATEGORIES: { id: AchievementCategory; label: string; color: number }[] = [
  { id: 'combat', label: 'Combat', color: 0xe53935 },
  { id: 'survie', label: 'Survie', color: 0x2e9a4e },
  { id: 'aventure', label: 'Aventure', color: 0x3b6fd8 },
  { id: 'collection', label: 'Collection', color: 0xb44dff },
  { id: 'divers', label: 'Divers', color: 0xf0a020 },
];

const cleared = (d: SaveData, key: string): boolean => (d.adventure.cleared[key] ?? 0) > 0;
const minutes = (n: number): string => `${Math.floor(n / 60)} min`;

/** Mode Survie : survivre 5, 10, 15, 20 puis 30 minutes, dans une difficulté. */
function survie(id: 'facile' | 'moyen' | 'difficile', label: string, color: number, mult: number): AchievementFamily {
  return {
    id: `survie_${id}`,
    category: 'survie',
    title: `Survivant ${label}`,
    desc: `Survivre {n} en Survie ${label}`,
    icon: { text: label.slice(0, 3).toUpperCase() },
    color,
    targets: [5, 10, 15, 20, 30].map((m) => m * 60),
    rewards: [100, 200, 400, 700, 1200].map((r) => Math.round((r * mult) / 50) * 50),
    progress: (d) => d.stats.survie[id],
    format: minutes,
  };
}

export const ACHIEVEMENTS: AchievementFamily[] = [
  // ---------------------------------------------------------------- combat
  {
    id: 'kills',
    category: 'combat',
    title: 'Chasseur',
    desc: 'Vaincre {n} Pokémon sauvages',
    icon: { creature: 'roucool' },
    color: 0xe53935,
    targets: [500, 1000, 10000, 100000, 500000, 1000000],
    rewards: [100, 200, 500, 1500, 4000, 10000],
    progress: (d) => d.stats.kills,
  },
  {
    id: 'bosses',
    category: 'combat',
    title: 'Tueur de géants',
    desc: 'Vaincre {n} boss (champions de la Ligue compris)',
    icon: { creature: 'ronflex' },
    color: 0xff7a1a,
    targets: [1, 10, 50, 100, 500, 1000],
    rewards: [100, 250, 500, 1000, 3000, 6000],
    progress: (d) => d.stats.bossKills,
  },
  {
    id: 'evolutions',
    category: 'combat',
    title: 'Évolution',
    desc: 'Faire évoluer {n} attaques ou objets',
    icon: { text: '★' },
    color: 0xffcb05,
    targets: [1, 10, 50, 200],
    rewards: [150, 400, 1000, 3000],
    progress: (d) => d.stats.evolutions,
  },
  {
    id: 'level',
    category: 'combat',
    title: 'Expérience',
    desc: 'Atteindre le niveau {n} pendant une partie',
    icon: { text: 'Nv' },
    color: 0x42a5f5,
    targets: [10, 20, 30, 50],
    rewards: [100, 250, 600, 1500],
    progress: (d) => d.stats.bestLevel,
  },
  // ---------------------------------------------------------------- survie
  survie('facile', 'Facile', 0x48d058, 1),
  survie('moyen', 'Moyen', 0xf8c828, 1.5),
  survie('difficile', 'Difficile', 0xf04030, 2),
  // ---------------------------------------------------------------- aventure : chaque monde (moitié, puis en entier), puis la Ligue
  ...WORLDS.map(
    (w, i): AchievementFamily => ({
      id: `monde_${i + 1}`,
      category: 'aventure',
      title: `Monde ${i + 1} · ${MAPS[w.map].name}`,
      desc: '',
      tierDesc: [`Finir la moitié du monde ${i + 1} (étape 5)`, `Finir le monde ${i + 1} (badge)`],
      icon: { tex: `badge_${w.badge.shape}` },
      color: MAPS[w.map].color,
      // étapes gagnées (elles se débloquent dans l'ordre) : la moitié = 5, tout le monde = 10
      targets: [5, 10],
      rewards: [50 + 50 * (i + 1), 150 + 150 * (i + 1)],
      progress: (d) => Array.from({ length: 10 }, (_, s) => cleared(d, `${i + 1}-${s + 1}`)).filter(Boolean).length,
    }),
  ),
  {
    id: 'ligue',
    category: 'aventure',
    title: 'Ligue Pokémon',
    desc: '',
    tierDesc: LEAGUE.levels.map((L, k) => (k === LEAGUE.levels.length - 1 ? 'Devenir Maître de la Ligue' : `Vaincre ${L.title.replace('Conseil 4 — ', 'le Conseil ')}`)),
    icon: { tex: 'trophy_5' },
    color: 0x7e57c2,
    targets: LEAGUE.levels.map((_, k) => k + 1),
    rewards: [500, 750, 1000, 1500, 3000],
    progress: (d) => LEAGUE.levels.filter((_, k) => cleared(d, `L-${k + 1}`)).length,
  },
  // ---------------------------------------------------------------- aventure : Johto et Hoenn (badges, puis Ligue)
  ...(['johto', 'hoenn'] as const).flatMap((r, k): AchievementFamily[] => {
    const R = REGIONS[r];
    const m = k === 0 ? 1 : 1.4;
    const p = R.prefix;
    return [
      {
        id: `badges_${r}`,
        category: 'aventure',
        title: `Badges de ${R.name}`,
        desc: `Gagner {n} badges à ${R.name}`,
        icon: { tex: `badge_${R.worlds[0].badge.shape}` },
        color: R.color,
        targets: [1, 2, 4, 6, 8],
        rewards: [300, 500, 800, 1200, 2000].map((x) => Math.round((x * m) / 50) * 50),
        progress: (d) => R.worlds.filter((_, w) => cleared(d, `${p}${w + 1}-${ADVENTURE.finalStage}`)).length,
      },
      {
        id: `ligue_${r}`,
        category: 'aventure',
        title: `Ligue de ${R.name}`,
        desc: '',
        tierDesc: R.league.map((L, i) => (i === R.league.length - 1 ? `Devenir Maître de la Ligue de ${R.name}` : `Vaincre ${L.title.replace('Conseil 4 — ', 'le Conseil ')}`)),
        icon: { tex: 'trophy_5' },
        color: R.color,
        targets: R.league.map((_, i) => i + 1),
        rewards: [750, 1100, 1500, 2250, 4500].map((x) => Math.round((x * m) / 50) * 50),
        progress: (d) => R.league.filter((_, i) => cleared(d, `${p}L-${i + 1}`)).length,
      },
    ];
  }),
  // ---------------------------------------------------------------- collection
  {
    id: 'pokedex',
    category: 'collection',
    title: 'Pokédex',
    desc: 'Posséder {n} Pokémon différents',
    icon: { creature: 'bulbizarre' },
    color: 0xe53935,
    targets: [5, 10, 20, 40, 75, 110, 151, 200, 250, 300, ROSTER.length],
    rewards: [50, 80, 100, 150, 250, 350, 500, 650, 800, 950, 1200],
    progress: (d) => Object.keys(d.owned).length,
  },
  {
    id: 'captures',
    category: 'collection',
    title: 'Collectionneur',
    desc: 'Ouvrir {n} cartes au Booster Shop',
    icon: { creature: 'mew' },
    color: 0xb44dff,
    targets: [10, 50, 100, 500, 1000],
    rewards: [100, 300, 600, 2000, 5000],
    progress: (d) => d.gacha.totalPulls,
  },
  // ---------------------------------------------------------------- divers
  {
    id: 'runs',
    category: 'divers',
    title: 'Habitué',
    desc: 'Jouer {n} parties',
    icon: { text: '▶' },
    color: 0x3b6fd8,
    targets: [1, 10, 50, 100, 500],
    rewards: [50, 150, 400, 800, 2000],
    progress: (d) => d.stats.runs,
  },
  {
    id: 'coins',
    category: 'divers',
    title: 'Fortune',
    desc: 'Gagner {n} pièces au total',
    icon: { tex: 'coin' },
    color: 0xffcb05,
    targets: [1000, 10000, 100000, 1000000],
    rewards: [100, 500, 2000, 10000],
    progress: (d) => d.stats.coinsEarned,
  },
];

/** Écriture française des grands nombres (« 10 000 »). */
export const fmtNum = (n: number): string => Math.floor(n).toLocaleString('fr-FR').replace(/ | /g, ' ');
