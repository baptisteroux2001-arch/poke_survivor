import type { EnemyId } from './enemies.config';
import type { OutlineStyle } from '../gfx/outline';

export interface SpawnEntry {
  enemy: EnemyId;
  /** Poids relatif dans le tirage. */
  weight: number;
  /** Minute à partir de laquelle il peut apparaître. */
  fromMinute: number;
}

export interface MapDef {
  name: string;
  /** Chance relative d'être tirée au début d'une partie de Survie. */
  weight: number;
  /** Couleur du titre de la carte (bannière d'arrivée, aperçus). */
  color: number;
  /**
   * Lisibilité des Pokémon sauvages sur ce sol : contour sombre collé à la silhouette,
   * plus un liseré clair sur les sols sombres.
   */
  enemyOutline: OutlineStyle;
  /** Ambiance : particules qui flottent à l'écran. */
  ambient: 'pollen' | 'sable' | 'poussiere' | 'braises' | 'bulles' | 'etincelles' | 'brume' | 'cristaux' | 'neige' | 'paillettes';
  /** Pokémon sauvages de la carte. */
  pool: SpawnEntry[];
  /** Mini-boss (toutes les 5 min) et boss (toutes les 10 min), pris dans l'ordre puis en boucle. */
  miniBosses: EnemyId[];
  bosses: EnemyId[];
}

/** Cartes du mode Survie (une est tirée au hasard selon `weight` : même chance pour chacune). */
export const MAPS = {
  prairie: {
    name: 'Prairie',
    weight: 1,
    color: 0x7cc77c,
    enemyOutline: { color: 0x14101c, width: 2 },
    ambient: 'pollen',
    pool: [
      { enemy: 'roucool', weight: 6, fromMinute: 0 },
      { enemy: 'rattata', weight: 5, fromMinute: 0 },
      { enemy: 'chenipan', weight: 4, fromMinute: 0 },
      { enemy: 'zigzaton', weight: 4, fromMinute: 0 },
      { enemy: 'chenipotte', weight: 3, fromMinute: 0 },
      { enemy: 'fouinette', weight: 4, fromMinute: 1 },
      { enemy: 'germignon', weight: 4, fromMinute: 1 },
      { enemy: 'nirondelle', weight: 3, fromMinute: 1 },
      { enemy: 'coxy', weight: 3, fromMinute: 2 },
      { enemy: 'mystherbe', weight: 3, fromMinute: 2 },
      { enemy: 'granivol', weight: 3, fromMinute: 3 },
      { enemy: 'hoothoot', weight: 3, fromMinute: 3 },
      { enemy: 'roucoups', weight: 3, fromMinute: 5 },
      { enemy: 'fouinar', weight: 2, fromMinute: 6 },
      { enemy: 'lineon', weight: 2, fromMinute: 6 },
      { enemy: 'noarfang', weight: 2, fromMinute: 7 },
    ],
    miniBosses: ['roucarnage', 'tentacruel'],
    bosses: ['ronflex', 'florizarre'],
  },
  desert: {
    name: 'Désert',
    weight: 1,
    color: 0xf0c86a,
    enemyOutline: { color: 0x2a1408, width: 2 },
    ambient: 'sable',
    pool: [
      { enemy: 'sabelette', weight: 6, fromMinute: 0 },
      { enemy: 'taupiqueur', weight: 5, fromMinute: 0 },
      { enemy: 'abo', weight: 4, fromMinute: 0 },
      { enemy: 'kraknoix', weight: 4, fromMinute: 0 },
      { enemy: 'machoc', weight: 4, fromMinute: 1 },
      { enemy: 'phanpy', weight: 4, fromMinute: 1 },
      { enemy: 'makuhita', weight: 3, fromMinute: 1 },
      { enemy: 'cacnea', weight: 3, fromMinute: 1 },
      { enemy: 'mimigal', weight: 3, fromMinute: 2 },
      { enemy: 'balbuto', weight: 3, fromMinute: 2 },
      { enemy: 'insecateur', weight: 3, fromMinute: 3 },
      { enemy: 'debugant', weight: 2, fromMinute: 3 },
      { enemy: 'migalos', weight: 2, fromMinute: 4 },
      { enemy: 'sablaireau', weight: 2, fromMinute: 5 },
      { enemy: 'vibrava', weight: 2, fromMinute: 5 },
      { enemy: 'machopeur', weight: 2, fromMinute: 7 },
    ],
    miniBosses: ['feunard', 'insecateur'],
    bosses: ['dracolosse', 'alakazam'],
  },
  roche: {
    name: 'Roche',
    weight: 1,
    color: 0xb8aea4,
    enemyOutline: { color: 0x0e0c14, width: 2, rim: { color: 0xfff6e0, alpha: 0.45, width: 1 } },
    ambient: 'poussiere',
    pool: [
      { enemy: 'racaillou', weight: 6, fromMinute: 0 },
      { enemy: 'kabuto', weight: 4, fromMinute: 0 },
      { enemy: 'embrylex', weight: 4, fromMinute: 1 },
      { enemy: 'amonita', weight: 3, fromMinute: 1 },
      { enemy: 'tarinor', weight: 3, fromMinute: 1 },
      { enemy: 'onix', weight: 3, fromMinute: 2 },
      { enemy: 'simularbre', weight: 3, fromMinute: 3 },
      { enemy: 'lilia', weight: 2, fromMinute: 3 },
      { enemy: 'anorith', weight: 2, fromMinute: 3 },
      { enemy: 'caratroc', weight: 2, fromMinute: 4 },
      { enemy: 'gravalanch', weight: 2, fromMinute: 5 },
      { enemy: 'ymphect', weight: 2, fromMinute: 5 },
      { enemy: 'solaroc', weight: 2, fromMinute: 6 },
    ],
    miniBosses: ['ptera', 'mackogneur'],
    bosses: ['grolem', 'ectoplasma'],
  },
  volcan: {
    name: 'Volcan',
    weight: 1,
    color: 0xff7a2a,
    enemyOutline: { color: 0x0a0606, width: 2 },
    ambient: 'braises',
    pool: [
      { enemy: 'salameche', weight: 5, fromMinute: 0 },
      { enemy: 'goupix', weight: 5, fromMinute: 0 },
      { enemy: 'hericendre', weight: 5, fromMinute: 0 },
      { enemy: 'poussifeu', weight: 4, fromMinute: 0 },
      { enemy: 'chamallot', weight: 4, fromMinute: 0 },
      { enemy: 'caninos', weight: 4, fromMinute: 1 },
      { enemy: 'limagma', weight: 4, fromMinute: 1 },
      { enemy: 'magby', weight: 3, fromMinute: 2 },
      { enemy: 'malosse', weight: 3, fromMinute: 2 },
      { enemy: 'ponyta', weight: 3, fromMinute: 3 },
      { enemy: 'reptincel', weight: 3, fromMinute: 3 },
      { enemy: 'galifeu', weight: 3, fromMinute: 3 },
      { enemy: 'feurisson', weight: 2, fromMinute: 4 },
      { enemy: 'magmar', weight: 2, fromMinute: 5 },
      { enemy: 'volcaropod', weight: 2, fromMinute: 5 },
      { enemy: 'chartor', weight: 2, fromMinute: 5 },
    ],
    miniBosses: ['arcanin', 'magmar'],
    bosses: ['dracaufeu', 'sulfura'],
  },
  ocean: {
    name: 'Océan',
    weight: 1,
    color: 0x4fc3f7,
    // sol bleu-vert foncé : les Pokémon Eau (bleu clair) ressortent, avec contour sombre et liseré clair
    enemyOutline: { color: 0x061018, width: 2, rim: { color: 0xeaffff, alpha: 0.55, width: 1 } },
    ambient: 'bulles',
    pool: [
      { enemy: 'magicarpe', weight: 6, fromMinute: 0 },
      { enemy: 'tentacool', weight: 5, fromMinute: 0 },
      { enemy: 'marill', weight: 4, fromMinute: 0 },
      { enemy: 'gobou', weight: 4, fromMinute: 0 },
      { enemy: 'goelise', weight: 3, fromMinute: 0 },
      { enemy: 'stari', weight: 4, fromMinute: 1 },
      { enemy: 'kaiminus', weight: 4, fromMinute: 1 },
      { enemy: 'nenupiot', weight: 3, fromMinute: 1 },
      { enemy: 'carapuce', weight: 4, fromMinute: 2 },
      { enemy: 'loupio', weight: 3, fromMinute: 2 },
      { enemy: 'obalie', weight: 3, fromMinute: 2 },
      { enemy: 'remoraid', weight: 3, fromMinute: 3 },
      { enemy: 'carvanha', weight: 3, fromMinute: 3 },
      { enemy: 'staross', weight: 3, fromMinute: 4 },
      { enemy: 'qwilfish', weight: 2, fromMinute: 5 },
      { enemy: 'carabaffe', weight: 3, fromMinute: 5 },
      { enemy: 'wailmer', weight: 2, fromMinute: 5 },
      { enemy: 'crocrodil', weight: 2, fromMinute: 6 },
    ],
    miniBosses: ['aquali', 'lokhlass'],
    bosses: ['leviator', 'tortank'],
  },
  centrale: {
    name: 'Centrale',
    weight: 1,
    color: 0xffd54f,
    // sol métallique gris-bleu foncé : les Pokémon Électrik (jaunes) ressortent nettement
    enemyOutline: { color: 0x0a0c10, width: 2 },
    ambient: 'etincelles',
    pool: [
      { enemy: 'pikachu', weight: 6, fromMinute: 0 },
      { enemy: 'voltorbe', weight: 5, fromMinute: 0 },
      { enemy: 'wattouat', weight: 4, fromMinute: 0 },
      { enemy: 'pichu', weight: 3, fromMinute: 0 },
      { enemy: 'dynavolt', weight: 4, fromMinute: 0 },
      { enemy: 'magneti', weight: 4, fromMinute: 1 },
      { enemy: 'posipi', weight: 3, fromMinute: 1 },
      { enemy: 'negapi', weight: 3, fromMinute: 1 },
      { enemy: 'electrode', weight: 3, fromMinute: 2 },
      { enemy: 'elekid', weight: 3, fromMinute: 2 },
      { enemy: 'galekid', weight: 3, fromMinute: 2 },
      { enemy: 'voltali', weight: 3, fromMinute: 3 },
      { enemy: 'lainergie', weight: 3, fromMinute: 3 },
      { enemy: 'raichu', weight: 2, fromMinute: 5 },
      { enemy: 'magneton', weight: 2, fromMinute: 5 },
      { enemy: 'elektek', weight: 2, fromMinute: 6 },
      { enemy: 'elecsprint', weight: 2, fromMinute: 6 },
    ],
    miniBosses: ['raichu', 'elektek'],
    bosses: ['electhor', 'voltali'],
  },
  tour: {
    name: 'Tour Hantée',
    weight: 1,
    color: 0xb39ddb,
    // dalles gris-bleu (pas violettes) + liseré clair : les spectres violets ne s'y fondent pas
    enemyOutline: { color: 0x0c0a14, width: 2, rim: { color: 0xf0eaff, alpha: 0.55, width: 1 } },
    ambient: 'brume',
    pool: [
      { enemy: 'fantominus', weight: 6, fromMinute: 0 },
      { enemy: 'natu', weight: 4, fromMinute: 0 },
      { enemy: 'abra', weight: 4, fromMinute: 0 },
      { enemy: 'polichombr', weight: 4, fromMinute: 0 },
      { enemy: 'skelenox', weight: 4, fromMinute: 0 },
      { enemy: 'cornebre', weight: 4, fromMinute: 1 },
      { enemy: 'metamorph', weight: 3, fromMinute: 1 },
      { enemy: 'spoink', weight: 3, fromMinute: 1 },
      { enemy: 'spectrum', weight: 4, fromMinute: 2 },
      { enemy: 'feuforeve', weight: 3, fromMinute: 2 },
      { enemy: 'tenefix', weight: 3, fromMinute: 2 },
      { enemy: 'zarbi', weight: 3, fromMinute: 3 },
      { enemy: 'soporifik', weight: 3, fromMinute: 3 },
      { enemy: 'kadabra', weight: 3, fromMinute: 4 },
      { enemy: 'girafarig', weight: 2, fromMinute: 5 },
      { enemy: 'qulbutoke', weight: 2, fromMinute: 5 },
      { enemy: 'branette', weight: 2, fromMinute: 6 },
    ],
    miniBosses: ['ectoplasma', 'kadabra'],
    bosses: ['alakazam', 'mewtwo'],
  },
  antre: {
    name: 'Antre des Dragons',
    weight: 1,
    color: 0x4dd0e1,
    enemyOutline: { color: 0x06060c, width: 2, rim: { color: 0xe8f8ff, alpha: 0.5, width: 1 } },
    ambient: 'cristaux',
    pool: [
      { enemy: 'minidraco', weight: 6, fromMinute: 0 },
      { enemy: 'hypotrempe', weight: 5, fromMinute: 0 },
      { enemy: 'draby', weight: 4, fromMinute: 0 },
      { enemy: 'tylton', weight: 4, fromMinute: 0 },
      { enemy: 'draco', weight: 4, fromMinute: 2 },
      { enemy: 'hypocean', weight: 3, fromMinute: 3 },
      { enemy: 'farfuret', weight: 3, fromMinute: 3 },
      { enemy: 'ptera', weight: 2, fromMinute: 4 },
      { enemy: 'drackhaus', weight: 3, fromMinute: 4 },
      { enemy: 'hyporoi', weight: 2, fromMinute: 6 },
    ],
    miniBosses: ['draco', 'ptera'],
    bosses: ['dracolosse', 'leviator'],
  },
} as const satisfies Record<string, MapDef>;

export type MapId = keyof typeof MAPS;

/**
 * Arènes de la Ligue : une carte propre à chaque membre du Conseil, puis au Maître
 * (pas tirées au hasard en Survie).
 */
export const ARENAS = {
  arene_glace: {
    name: 'Arène de Glace',
    weight: 0,
    color: 0x9ad8ff,
    enemyOutline: { color: 0x0e1a3a, width: 2 },
    ambient: 'neige',
    pool: [
      { enemy: 'stari', weight: 5, fromMinute: 0 },
      { enemy: 'carapuce', weight: 4, fromMinute: 0 },
      { enemy: 'tentacool', weight: 4, fromMinute: 0 },
      { enemy: 'staross', weight: 3, fromMinute: 1 },
      { enemy: 'carabaffe', weight: 3, fromMinute: 2 },
      { enemy: 'aquali', weight: 2, fromMinute: 3 },
      { enemy: 'tentacruel', weight: 2, fromMinute: 4 },
    ],
    miniBosses: ['lokhlass'],
    bosses: ['artikodin'],
  },
  arene_foudre: {
    name: 'Arène de Foudre',
    weight: 0,
    color: 0xffd84a,
    enemyOutline: { color: 0x0a0a12, width: 2, rim: { color: 0xc8d0e0, alpha: 0.55, width: 1 } },
    ambient: 'etincelles',
    pool: [
      { enemy: 'voltorbe', weight: 6, fromMinute: 0 },
      { enemy: 'pikachu', weight: 4, fromMinute: 0 },
      { enemy: 'electrode', weight: 4, fromMinute: 1 },
      { enemy: 'voltali', weight: 3, fromMinute: 2 },
      { enemy: 'raichu', weight: 3, fromMinute: 3 },
      { enemy: 'metamorph', weight: 1, fromMinute: 4 },
    ],
    miniBosses: ['elektek'],
    bosses: ['electhor'],
  },
  arene_feu: {
    name: 'Arène de Feu',
    weight: 0,
    color: 0xff8a3c,
    enemyOutline: { color: 0x12060a, width: 2, rim: { color: 0xffd0a0, alpha: 0.5, width: 1 } },
    ambient: 'braises',
    pool: [
      { enemy: 'salameche', weight: 5, fromMinute: 0 },
      { enemy: 'goupix', weight: 5, fromMinute: 0 },
      { enemy: 'caninos', weight: 4, fromMinute: 0 },
      { enemy: 'reptincel', weight: 3, fromMinute: 2 },
      { enemy: 'magmar', weight: 3, fromMinute: 3 },
      { enemy: 'feunard', weight: 2, fromMinute: 4 },
    ],
    miniBosses: ['arcanin'],
    bosses: ['sulfura'],
  },
  arene_psy: {
    name: 'Arène Psy',
    weight: 0,
    color: 0xd88aff,
    enemyOutline: { color: 0x0e0618, width: 2, rim: { color: 0xe8d0ff, alpha: 0.5, width: 1 } },
    ambient: 'cristaux',
    pool: [
      { enemy: 'abra', weight: 5, fromMinute: 0 },
      { enemy: 'fantominus', weight: 5, fromMinute: 0 },
      { enemy: 'kadabra', weight: 4, fromMinute: 1 },
      { enemy: 'spectrum', weight: 3, fromMinute: 2 },
      { enemy: 'metamorph', weight: 2, fromMinute: 3 },
      { enemy: 'ectoplasma', weight: 1, fromMinute: 5 },
    ],
    miniBosses: ['alakazam'],
    bosses: ['mewtwo'],
  },
  arene_maitre: {
    name: 'Salle du Maître',
    weight: 0,
    color: 0xffcb05,
    enemyOutline: { color: 0x14101c, width: 2 },
    ambient: 'paillettes',
    pool: [
      { enemy: 'minidraco', weight: 4, fromMinute: 0 },
      { enemy: 'roucoups', weight: 4, fromMinute: 0 },
      { enemy: 'kadabra', weight: 3, fromMinute: 0 },
      { enemy: 'electrode', weight: 3, fromMinute: 1 },
      { enemy: 'machopeur', weight: 3, fromMinute: 1 },
      { enemy: 'draco', weight: 3, fromMinute: 2 },
      { enemy: 'reptincel', weight: 2, fromMinute: 2 },
      { enemy: 'staross', weight: 2, fromMinute: 3 },
      { enemy: 'ptera', weight: 1, fromMinute: 4 },
    ],
    miniBosses: ['dracolosse'],
    bosses: ['mew'],
  },
} satisfies Record<string, MapDef>;

/** Cartes des mondes (Aventure et Survie). */
export type WorldMapId = keyof typeof MAPS;
/** Arènes de la Ligue. */
export type ArenaId = keyof typeof ARENAS;
export type FieldId = WorldMapId | ArenaId;

/** Cartes tirées au hasard en Survie (les 8 mondes). */
export const MAP_IDS = Object.keys(MAPS) as WorldMapId[];
export const ARENA_IDS = Object.keys(ARENAS) as ArenaId[];

export function getMap(id: FieldId): MapDef {
  return (MAPS as Record<string, MapDef>)[id] ?? (ARENAS as Record<string, MapDef>)[id];
}
