import type { MenuIcon } from '../gfx/menuIcons';
import type { Metric, Reward } from './missions.config';
import type { RarityId } from './rarities.config';

/**
 * Événement de Noël « Booster en folie » : ses missions donnent des cadeaux, à échanger dans son shop.
 * La logique est dans meta/event.ts, les fenêtres dans ui/eventPanel.ts.
 */
export const XMAS_EVENT = {
  /** Marque dans la sauvegarde : l'événement d'une autre année aura un autre nom (et repartira de zéro). */
  id: 'booster-en-folie-2026',
  name: 'Booster en folie',
  /** Missions du 26 décembre au 8 janvier compris ; shop ouvert deux jours de plus (heure de l'appareil, mois de 0 à 11). */
  from: new Date(2026, 11, 26),
  missionsUntil: new Date(2027, 0, 9),
  shopUntil: new Date(2027, 0, 11),
  /** À la fermeture du shop, chaque cadeau qui reste devient des pièces. */
  coinsPerGift: 20,
  /** Missions du jour de l'événement : cadeaux par mission, et en plus quand toutes sont récupérées. */
  daily: { count: 3, gifts: 10, bonus: 10 },
  /** Cadeaux de chaque palier des grandes missions. */
  tierGifts: [10, 20, 30, 40, 50],
};

export interface LongMission {
  id: Metric;
  title: string;
  text: string;
  icon: MenuIcon;
  /** Objectifs des 5 paliers au rang de récompenses 1 (le compteur ne repart pas à zéro d'un palier à l'autre). */
  targets: number[];
  /** Objectif en plus par rang (0,05 = +5 % par rang). */
  grow: number;
}

export const LONG_MISSIONS: LongMission[] = [
  { id: 'cards', title: 'Booster en folie', text: 'Ouvrir des cartes de booster', icon: 'booster', targets: [20, 60, 120, 200, 300], grow: 0 },
  { id: 'epics', title: 'Belles pioches', text: 'Tirer des cartes Épiques ou mieux', icon: 'star', targets: [2, 5, 10, 18, 30], grow: 0 },
  // une partie de Survie de 10 minutes : environ 15 000 Pokémon vaincus
  { id: 'kills', title: 'Chasse de Noël', text: 'Vaincre des Pokémon sauvages', icon: 'survival', targets: [10000, 30000, 75000, 150000, 250000], grow: 0.05 },
  { id: 'bosses', title: 'Gros bonnets', text: 'Vaincre des boss', icon: 'achievements', targets: [5, 12, 22, 35, 50], grow: 0.08 },
  { id: 'stages', title: 'Route enneigée', text: "Gagner des étapes d'Aventure (même déjà faites)", icon: 'adventure', targets: [3, 7, 12, 18, 25], grow: 0 },
  { id: 'survival', title: 'Longue veillée', text: 'Jouer en Survie, en tout (minutes)', icon: 'survival', targets: [10, 30, 50, 75, 100], grow: 0.03 },
  { id: 'survivalBest', title: 'Nuit blanche', text: 'Tenir dans une seule partie de Survie (minutes)', icon: 'survival', targets: [5, 8, 10, 12, 15], grow: 0.05 },
  { id: 'evolutions', title: 'Sapin illuminé', text: 'Faire évoluer des attaques ou objets en partie', icon: 'star', targets: [5, 15, 30, 50, 80], grow: 0 },
  { id: 'heroes', title: 'Tournée des lutins', text: 'Jouer avec des Pokémon différents', icon: 'dex', targets: [2, 4, 6, 8, 10], grow: 0 },
  { id: 'runs', title: 'Marche dans la neige', text: 'Jouer des parties', icon: 'adventure', targets: [3, 8, 15, 22, 30], grow: 0 },
  { id: 'coins', title: 'Hotte pleine', text: 'Gagner des pièces en jouant', icon: 'coins', targets: [500, 1500, 3000, 4500, 6000], grow: 0.4 },
  { id: 'days', title: "Calendrier de l'Avent", text: 'Te connecter des jours différents', icon: 'login', targets: [2, 4, 6, 8, 10], grow: 0 },
];

/** Objectifs d'une grande mission selon le rang de récompenses du joueur (chiffres ronds). */
export function longTargets(m: LongMission, rank: number): number[] {
  const k = 1 + m.grow * (rank - 1);
  if (k === 1) return m.targets;
  return m.targets.map((t) => {
    const n = t * k;
    const step = n < 100 ? 1 : n < 1000 ? 50 : n < 20000 ? 500 : 5000;
    return Math.round(n / step) * step;
  });
}

export interface ShopItem {
  id: string;
  name: string;
  reward: Reward;
  /** Prix en cadeaux. */
  price: number;
  /** Nombre d'achats possibles pendant l'événement. */
  stock: number;
}

/** Shop de l'événement : tout acheter coûte 2 000 cadeaux ; les missions en donnent 2 360. */
export const EVENT_SHOP: ShopItem[] = [
  { id: 'noel', name: 'Booster de Noël', reward: { kind: 'booster', id: 'noel', n: 1 }, price: 40, stock: 15 },
  { id: 'classique', name: 'Booster Rare', reward: { kind: 'booster', id: 'classique', n: 1 }, price: 15, stock: 10 },
  { id: 'epique', name: 'Booster Épique', reward: { kind: 'booster', id: 'epique', n: 1 }, price: 25, stock: 8 },
  { id: 'legendaire', name: 'Booster Légendaire', reward: { kind: 'booster', id: 'legendaire', n: 1 }, price: 60, stock: 4 },
  { id: 'secret', name: 'Booster Secret', reward: { kind: 'booster', id: 'secret', n: 1 }, price: 150, stock: 1 },
  { id: 'coins', name: '1 000 pièces', reward: { kind: 'coins', n: 1000 }, price: 15, stock: 10 },
  { id: 'candy', name: '5 Super Bonbons', reward: { kind: 'candy', n: 5 }, price: 10, stock: 10 },
  { id: 'training', name: '1 amélioration gratuite', reward: { kind: 'training', n: 1 }, price: 30, stock: 5 },
  { id: 'xp', name: '500 XP de joueur', reward: { kind: 'xp', n: 500 }, price: 10, stock: 6 },
  { id: 'shiny', name: 'Pokémon shiny', reward: { kind: 'shiny', n: 1 }, price: 200, stock: 1 },
];

/** Booster de Noël : des cartes de toutes les générations à la fois, avec ses propres taux. */
export const XMAS_BOOSTER = {
  /** Taux par rareté, en % (le total doit faire 100). */
  rates: { commune: 40, peu_commune: 30, rare: 20, epique: 6, legendaire: 3, secret: 1 } satisfies Record<RarityId, number>,
  /** Au moins une carte de cette rareté ou mieux (la carte relevée est de cette rareté). */
  min: 'epique' as RarityId,
  /** Shiny 2 fois plus fréquents que dans les autres boosters (1 carte sur 250). */
  shinyMult: 2,
  mascot: 'cadoizo',
};
