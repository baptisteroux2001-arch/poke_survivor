import type { AttackId } from './augments.config';
import type { RarityId } from './rarities.config';
import type { TypeId } from './types.config';

export interface CreatureStats {
  /** Points de vie. */
  hp: number;
  /** 10 = dégâts normaux, 15 = +50 %. */
  attack: number;
  /** Réduit les dégâts reçus (voir GAME.formulas.defenseConstant). */
  defense: number;
  /** Vitesse de déplacement (×GAME.formulas.speedScale pixels / seconde). */
  speed: number;
  /** Chance : chaque point = +0,5 % de critique. */
  luck: number;
}

export interface CreatureDef {
  name: string;
  /** Numéro de Pokédex (ordre de la collection). */
  dex: number;
  /** Un ou deux types. */
  types: readonly TypeId[];
  rarity: RarityId;
  stats: CreatureStats;
  /** Attaque signature : celle avec laquelle le Pokémon commence la partie. */
  signature: AttackId;
  /** Image dans public/ (ex. 'sprites/pokemon/pikachu.png'). Sans image : placeholder généré. */
  sprite?: string;
  /** Nom du fichier d'origine fourni. */
  originalFile?: string;
  /** Sens du regard de l'image (par défaut : GAME.sprites.defaultFacing). */
  facing?: 'left' | 'right';
  /** Multiplicateur de taille propre à ce Pokémon (1 par défaut). */
  scale?: number;
}

/**
 * Pokémon jouables. La clé (ex. `braisillon`) sert d'identifiant :
 * public/sprites/braisillon.png remplace le placeholder.
 * La collection complète (une vingtaine, avec raretés) arrive à l'étape 3.
 */
export const CREATURES = {
  braisillon: {
    dex: 901,
    name: 'Braisillon',
    types: ['feu'],
    rarity: 'commune',
    stats: { hp: 100, attack: 11, defense: 8, speed: 100, luck: 10 },
    signature: 'flammeche',
  },
  gouttelot: {
    dex: 902,
    name: 'Gouttelot',
    types: ['eau'],
    rarity: 'commune',
    stats: { hp: 115, attack: 10, defense: 10, speed: 95, luck: 8 },
    signature: 'bulles_d_o',
  },
  pousselin: {
    dex: 903,
    name: 'Pousselin',
    types: ['plante'],
    rarity: 'commune',
    stats: { hp: 110, attack: 10, defense: 9, speed: 100, luck: 12 },
    signature: 'tranch_herbe',
  },
} as const satisfies Record<string, CreatureDef>;

export type CreatureId = keyof typeof CREATURES;

export function getCreature(id: CreatureId): CreatureDef {
  return CREATURES[id];
}
