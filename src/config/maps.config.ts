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
  ambient: 'pollen' | 'sable' | 'poussiere' | 'braises' | 'bulles' | 'etincelles' | 'brume' | 'cristaux';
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
      { enemy: 'magicarpe', weight: 4, fromMinute: 0 },
      { enemy: 'tentacool', weight: 4, fromMinute: 1 },
      { enemy: 'voltorbe', weight: 3, fromMinute: 2 },
      { enemy: 'fantominus', weight: 3, fromMinute: 3 },
      { enemy: 'machoc', weight: 3, fromMinute: 4 },
      { enemy: 'racaillou', weight: 2, fromMinute: 5 },
      { enemy: 'roucoups', weight: 3, fromMinute: 7 },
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
      { enemy: 'goupix', weight: 6, fromMinute: 0 },
      { enemy: 'abra', weight: 4, fromMinute: 0 },
      { enemy: 'racaillou', weight: 3, fromMinute: 1 },
      { enemy: 'machoc', weight: 4, fromMinute: 2 },
      { enemy: 'insecateur', weight: 3, fromMinute: 3 },
      { enemy: 'kadabra', weight: 3, fromMinute: 5 },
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
      { enemy: 'roucool', weight: 4, fromMinute: 0 },
      { enemy: 'machoc', weight: 4, fromMinute: 1 },
      { enemy: 'minidraco', weight: 3, fromMinute: 2 },
      { enemy: 'fantominus', weight: 3, fromMinute: 3 },
      { enemy: 'gravalanch', weight: 2, fromMinute: 5 },
      { enemy: 'spectrum', weight: 2, fromMinute: 6 },
      { enemy: 'machopeur', weight: 2, fromMinute: 8 },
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
      { enemy: 'caninos', weight: 4, fromMinute: 1 },
      { enemy: 'voltorbe', weight: 3, fromMinute: 2 },
      { enemy: 'reptincel', weight: 3, fromMinute: 3 },
      { enemy: 'magmar', weight: 2, fromMinute: 5 },
      { enemy: 'electrode', weight: 2, fromMinute: 6 },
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
      { enemy: 'stari', weight: 4, fromMinute: 1 },
      { enemy: 'carapuce', weight: 4, fromMinute: 2 },
      { enemy: 'staross', weight: 3, fromMinute: 4 },
      { enemy: 'carabaffe', weight: 3, fromMinute: 5 },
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
      { enemy: 'electrode', weight: 3, fromMinute: 2 },
      { enemy: 'voltali', weight: 3, fromMinute: 3 },
      { enemy: 'raichu', weight: 2, fromMinute: 5 },
      { enemy: 'elektek', weight: 2, fromMinute: 6 },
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
      { enemy: 'abra', weight: 4, fromMinute: 0 },
      { enemy: 'metamorph', weight: 3, fromMinute: 1 },
      { enemy: 'spectrum', weight: 4, fromMinute: 2 },
      { enemy: 'kadabra', weight: 3, fromMinute: 4 },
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
      { enemy: 'magicarpe', weight: 3, fromMinute: 0 },
      { enemy: 'draco', weight: 4, fromMinute: 2 },
      { enemy: 'ptera', weight: 2, fromMinute: 4 },
      { enemy: 'carabaffe', weight: 2, fromMinute: 5 },
    ],
    miniBosses: ['draco', 'ptera'],
    bosses: ['dracolosse', 'leviator'],
  },
} as const satisfies Record<string, MapDef>;

export type MapId = keyof typeof MAPS;
export const MAP_IDS = Object.keys(MAPS) as MapId[];

export function getMap(id: MapId): MapDef {
  return MAPS[id];
}
