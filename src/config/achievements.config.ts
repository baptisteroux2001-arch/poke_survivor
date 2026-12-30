import type { SaveData } from '../meta/save';
import { ADVENTURE, HARDCORE, REGIONS, trophyKey } from './adventure.config';
import { MAPS, REGION_IDS, type RegionId } from './maps.config';
import { ROSTER } from './roster';
import { POKEMON_LEVELS } from './progression.config';
import { PLAYER } from './player.config';
import { TRAINING_PRESTIGE } from './training.config';
import { MAX_RANK, RANKS } from './missions.config';
import { SHINY_HUNTER } from './shiny.config';

/**
 * Succès : des familles de missions à paliers (500 Pokémon vaincus, puis 1 000, puis 10 000…).
 * Chaque palier atteint rapporte des pièces, à récupérer dans l'écran Succès.
 * `progress` lit la sauvegarde (statistiques, Aventure, collection…).
 */
export type AchievementCategory = 'combat' | 'survie' | 'aventure' | 'collection' | 'divers';

export interface AchievementFamily {
  id: string;
  category: AchievementCategory;
  /** Aventure : région (sous-onglet de l'écran Succès), ou le sous-onglet du mode Hardcore. */
  region?: RegionId | 'hardcore';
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

/** Mode Survie : survivre 5, 10, 15, 20, 30, 45 puis 60 minutes, dans une difficulté. */
function survie(id: 'facile' | 'moyen' | 'difficile' | 'impossible', label: string, color: number, mult: number): AchievementFamily {
  return {
    id: `survie_${id}`,
    category: 'survie',
    title: `Survivant ${label}`,
    desc: `Survivre {n} en Survie ${label}`,
    icon: { text: label.slice(0, 3).toUpperCase() },
    color,
    // Difficile s'arrête à 45 min, Impossible à 30 min (au-delà, même un Pokémon au maximum ne tient pas)
    targets: (id === 'impossible' ? [5, 10, 15, 20, 25, 30] : id === 'difficile' ? [5, 10, 15, 20, 30, 45] : [5, 10, 15, 20, 30, 45, 60]).map((m) => m * 60),
    rewards: (id === 'impossible' ? [100, 200, 400, 700, 1200, 2500] : id === 'difficile' ? [100, 200, 400, 700, 1200, 2500] : [100, 200, 400, 700, 1200, 2000, 3500]).map((r) => Math.round((r * mult) / 50) * 50),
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
    targets: [500, 1000, 10000, 100000, 500000, 1000000, 2500000, 5000000],
    rewards: [100, 200, 500, 1500, 4000, 10000, 20000, 40000],
    progress: (d) => d.stats.kills,
  },
  {
    id: 'bosses',
    category: 'combat',
    title: 'Tueur de géants',
    desc: 'Vaincre {n} boss (champions de la Ligue compris)',
    icon: { creature: 'ronflex' },
    color: 0xff7a1a,
    targets: [1, 10, 50, 100, 500, 1000, 2500, 5000, 10000],
    rewards: [100, 250, 500, 1000, 3000, 6000, 10000, 20000, 40000],
    progress: (d) => d.stats.bossKills,
  },
  {
    id: 'evolutions',
    category: 'combat',
    title: 'Évolution',
    desc: 'Faire évoluer {n} attaques ou objets',
    icon: { text: '★' },
    color: 0xffcb05,
    targets: [1, 10, 50, 200, 500, 1000, 2500],
    rewards: [150, 400, 1000, 3000, 6000, 12000, 25000],
    progress: (d) => d.stats.evolutions,
  },
  {
    id: 'level',
    category: 'combat',
    title: 'Expérience',
    desc: 'Atteindre le niveau {n} pendant une partie',
    icon: { text: 'Nv' },
    color: 0x42a5f5,
    targets: [10, 20, 30, 50, 75, 100, 150],
    rewards: [100, 250, 600, 1500, 3000, 6000, 12000],
    progress: (d) => d.stats.bestLevel,
  },
  // ---------------------------------------------------------------- survie
  survie('facile', 'Facile', 0x48d058, 1),
  survie('moyen', 'Moyen', 0xf8c828, 1.5),
  survie('difficile', 'Difficile', 0xf04030, 2),
  survie('impossible', 'Impossible', 0xa040e0, 3),
  // ---------------------------------------------------------------- aventure : un sous-onglet par région, chaque monde (moitié, puis en entier), puis la Ligue
  ...REGION_IDS.flatMap((r, k): AchievementFamily[] => {
    const R = REGIONS[r];
    const p = R.prefix;
    // Kanto garde ses identifiants (« monde_3 », « ligue ») : les paliers déjà récupérés restent comptés
    const id = (base: string) => (r === 'kanto' ? base : `${base}_${r}`);
    const m = [1, 1.5, 2, 2.5, 3][k];
    const round = (x: number) => (x < 500 ? Math.round(x / 10) * 10 : Math.round(x / 50) * 50);
    return [
      ...R.worlds.map(
        (w, i): AchievementFamily => ({
          id: id(`monde_${i + 1}`),
          category: 'aventure',
          region: r,
          title: `Monde ${i + 1} · ${MAPS[w.map].name}`,
          desc: '',
          tierDesc: [`Finir la moitié du monde ${i + 1} (étape 5)`, `Finir le monde ${i + 1} (badge)`],
          icon: { tex: `badge_${w.badge.shape}` },
          color: MAPS[w.map].color,
          // étapes gagnées (elles se débloquent dans l'ordre) : la moitié = 5, tout le monde = 10
          targets: [5, 10],
          rewards: [50 + 50 * (i + 1), 150 + 150 * (i + 1)].map((x) => round(x * m)),
          progress: (d) => Array.from({ length: 10 }, (_, s) => cleared(d, `${p}${i + 1}-${s + 1}`)).filter(Boolean).length,
        }),
      ),
      {
        id: id('ligue'),
        category: 'aventure',
        region: r,
        title: r === 'kanto' ? 'Ligue Pokémon' : `Ligue de ${R.name}`,
        desc: '',
        tierDesc: R.league.map((L, i) => (i === R.league.length - 1 ? `Devenir Maître de la Ligue${r === 'kanto' ? '' : ` de ${R.name}`}` : `Vaincre ${L.title.replace('Conseil 4 — ', 'le Conseil ')}`)),
        icon: { tex: trophyKey(r, R.league.length) },
        color: r === 'kanto' ? 0x7e57c2 : R.color,
        targets: R.league.map((_, i) => i + 1),
        rewards: [500, 750, 1000, 1500, 3000].map((x) => round(x * m)),
        progress: (d) => R.league.filter((_, i) => cleared(d, `${p}L-${i + 1}`)).length,
      },
    ];
  }),
  // ---------------------------------------------------------------- aventure Hardcore : une famille par région (badges, puis la Ligue), et le total des badges
  ...REGION_IDS.map((r, k): AchievementFamily => {
    const R = REGIONS[r];
    const p = `X${R.prefix}`;
    const m = [1, 1.25, 1.5, 1.75, 2][k];
    const n = R.worlds.length;
    return {
      id: `hardcore_${r}`,
      category: 'aventure',
      region: 'hardcore',
      title: `${R.name} ${HARDCORE.name}`,
      desc: '',
      tierDesc: [
        ...[2, 4, 6, n].map((b) => `Gagner ${b === n ? `les ${n}` : b} badges ${HARDCORE.name} de ${R.name}`),
        `Vaincre 2 Conseils 4 ${HARDCORE.name} de ${R.name}`,
        `Vaincre les 4 Conseils 4 ${HARDCORE.name} de ${R.name}`,
        `Devenir Maître de la Ligue ${HARDCORE.name} de ${R.name}`,
      ],
      icon: { tex: `hc_badge_${R.worlds[n - 1].badge.shape}` },
      color: HARDCORE.color,
      // badges, puis niveaux de la Ligue (débloqués avec les 8 badges)
      targets: [2, 4, 6, 8, 10, 12, 13],
      rewards: [800, 1200, 1600, 2500, 3000, 4000, 8000].map((x) => Math.round((x * m) / 50) * 50),
      progress: (d) =>
        R.worlds.filter((_, i) => cleared(d, `${p}${i + 1}-${ADVENTURE.finalStage}`)).length + R.league.filter((_, i) => cleared(d, `${p}L-${i + 1}`)).length,
    };
  }),
  {
    id: 'hardcore_badges',
    category: 'aventure',
    region: 'hardcore',
    title: `Légende ${HARDCORE.name}`,
    desc: `Gagner {n} badges ${HARDCORE.name}, toutes régions comprises`,
    icon: { tex: trophyKey('kanto', 5, true) },
    color: 0x8a1020,
    targets: [8, 16, 24, 32, 40],
    rewards: [5000, 8000, 12000, 16000, 25000],
    progress: (d) => REGION_IDS.reduce((t, r) => t + REGIONS[r].worlds.filter((_, i) => cleared(d, `X${REGIONS[r].prefix}${i + 1}-${ADVENTURE.finalStage}`)).length, 0),
  },
  // ---------------------------------------------------------------- collection
  {
    id: 'pokedex',
    category: 'collection',
    title: 'Pokédex',
    desc: 'Posséder {n} Pokémon différents',
    icon: { creature: 'bulbizarre' },
    color: 0xe53935,
    targets: [5, 10, 20, 40, 75, 110, 151, 200, 250, 300, 350, 400, 500, 575, ROSTER.length],
    rewards: [50, 80, 100, 150, 250, 350, 500, 650, 800, 950, 1100, 1250, 1500, 1750, 2000],
    progress: (d) => Object.keys(d.owned).length,
  },
  ...([1, 2, 3, 4, 5] as const).map((g): AchievementFamily => {
    const ids = ROSTER.filter((p) => p.generation === g).map((p) => p.id);
    const n = ids.length;
    return {
      id: `pokedex_gen${g}`,
      category: 'collection',
      title: `Pokédex de ${['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unys'][g - 1]}`,
      desc: `Posséder {n} Pokémon de la génération ${g}`,
      icon: { creature: ['pikachu', 'germignon', 'arcko', 'tortipouss', 'vipelierre'][g - 1] },
      color: [0xe53935, 0x5b8fd8, 0x3fae6a, 0x8a6ad8, 0x4a4a58][g - 1],
      targets: [Math.round(n / 4), Math.round(n / 2), Math.round((n * 3) / 4), n],
      rewards: [50, 100, 200, 400],
      progress: (d) => ids.filter((id) => d.owned[id]).length,
    };
  }),
  {
    id: 'shiny',
    category: 'collection',
    title: 'Chromatique',
    desc: 'Obtenir {n} Pokémon shiny',
    icon: { text: '✦' },
    color: 0xffd54f,
    // 1 carte sur 500 : un 1er shiny vers 500 cartes, une vingtaine sur tout le Pokédex
    targets: [1, 3, 5, 10, 25, 50],
    rewards: [500, 1000, 2000, 5000, 12000, 30000],
    progress: (d) => Object.values(d.owned).filter((o) => o.shiny).length,
  },
  {
    id: 'shiny_sauvages',
    category: 'combat',
    title: 'Chasseur de shiny',
    desc: 'Vaincre {n} Pokémon sauvages shiny',
    icon: { text: '✧' },
    color: 0xf0c040,
    // 1 Pokémon sauvage sur 4096, comme dans les jeux ; la Survie en donne vite plusieurs (voir shiny.config)
    targets: SHINY_HUNTER.targets,
    rewards: SHINY_HUNTER.rewards,
    progress: (d) => d.stats.shinyKills ?? 0,
  },
  {
    id: 'captures',
    category: 'collection',
    title: 'Collectionneur',
    desc: 'Ouvrir {n} cartes au Booster Shop',
    icon: { creature: 'mew' },
    color: 0xb44dff,
    targets: [10, 50, 100, 500, 1000, 2500, 5000, 10000],
    rewards: [100, 300, 600, 2000, 5000, 10000, 20000, 40000],
    progress: (d) => d.gacha.totalPulls,
  },
  {
    id: 'pokemon_max',
    category: 'collection',
    title: 'Éleveur',
    desc: `Monter {n} Pokémon au niveau ${POKEMON_LEVELS.maxLevel}`,
    icon: { creature: 'leveinard' },
    color: 0xf080b0,
    // 1 Pokémon au niveau 100 ≈ 100 000 XP : en jouant et avec ses Super Bonbons
    targets: [1, 3, 5, 10, 20, 30],
    rewards: [1000, 2000, 3500, 6000, 10000, 15000],
    progress: (d) => Object.values(d.owned).filter((o) => o.prestige || o.level >= POKEMON_LEVELS.maxLevel).length,
  },
  {
    id: 'pokemon_niveau',
    category: 'collection',
    title: 'Partenaire',
    desc: 'Monter un Pokémon au niveau {n}',
    icon: { creature: 'pikachu' },
    color: 0x69c06a,
    targets: [10, 25, 50, 75, 100],
    rewards: [150, 400, 800, 1500, 2500],
    progress: (d) => Math.max(0, ...Object.values(d.owned).map((o) => (o.prestige ? POKEMON_LEVELS.maxLevel : o.level))),
  },
  // ---------------------------------------------------------------- divers
  {
    id: 'runs',
    category: 'divers',
    title: 'Habitué',
    desc: 'Jouer {n} parties',
    icon: { text: '▶' },
    color: 0x3b6fd8,
    targets: [1, 10, 50, 100, 500, 1000, 2500],
    rewards: [50, 150, 400, 800, 2000, 4000, 8000],
    progress: (d) => d.stats.runs,
  },
  {
    id: 'coins',
    category: 'divers',
    title: 'Fortune',
    desc: 'Gagner {n} pièces au total',
    icon: { tex: 'coin' },
    color: 0xffcb05,
    targets: [1000, 10000, 100000, 1000000, 5000000, 10000000],
    rewards: [100, 500, 2000, 10000, 30000, 60000],
    progress: (d) => d.stats.coinsEarned,
  },
  {
    id: 'joueur',
    category: 'divers',
    title: 'Dresseur confirmé',
    desc: 'Atteindre le niveau de joueur {n} (prestiges compris)',
    icon: { tex: 'emblem_3' },
    color: 0x3a6ad8,
    targets: [10, 25, 50, 100, 200, 300, 500, 750, 1000],
    rewards: [200, 500, 1000, 2500, 5000, 7500, 12000, 20000, 40000],
    progress: (d) => (d.player ? Math.min(PLAYER.levels * PLAYER.prestiges, d.player.prestige * PLAYER.levels + d.player.level) : 1),
  },
  {
    id: 'prestige_entrainement',
    category: 'divers',
    title: 'Maître entraîneur',
    desc: "Passer le prestige {n} de l'entraînement",
    icon: { tex: 'medal_3' },
    color: 0xe0702a,
    targets: Array.from({ length: TRAINING_PRESTIGE.max }, (_, i) => i + 1),
    rewards: [2000, 3000, 4000, 5000, 6500, 8000, 10000, 12500, 15000, 20000],
    progress: (d) => d.trainingPrestige ?? 0,
  },
  {
    id: 'rang_missions',
    category: 'divers',
    title: 'Rang de récompenses',
    desc: '',
    icon: { tex: trophyKey('kanto', 5) },
    color: 0x2e9a8a,
    // rang 2 à 10 : la qualité des récompenses des missions et des 7 jours (voir missions.config)
    tierDesc: RANKS.tiers.slice(1).map((n, i) => `Rang ${i + 2}/${MAX_RANK} des missions : ${n} paliers d'Aventure atteints`),
    targets: RANKS.tiers.slice(1),
    rewards: [200, 400, 800, 1200, 1600, 2000, 3000, 4000, 6000],
    progress: adventureTiers,
  },
];

/** Paliers de succès « Aventure » atteints (toutes régions, Normal et Hardcore) : ils donnent le rang de récompenses. */
export function adventureTiers(d: SaveData): number {
  return ACHIEVEMENTS.filter((f) => f.category === 'aventure').reduce((n, f) => {
    const p = f.progress(d);
    return n + f.targets.filter((t) => p >= t).length;
  }, 0);
}

/** Écriture française des grands nombres (« 10 000 »). */
export const fmtNum = (n: number): string => Math.floor(n).toLocaleString('fr-FR').replace(/ | /g, ' ');
