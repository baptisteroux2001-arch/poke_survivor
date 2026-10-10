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
  /** Un ou deux types. */
  types: readonly TypeId[];
  rarity: RarityId;
  stats: CreatureStats;
  starterAttack: AttackId;
}

/**
 * Pokémon jouables. La clé (ex. `braisillon`) sert d'identifiant :
 * public/sprites/braisillon.png remplace le placeholder.
 * La collection complète (une vingtaine, avec raretés) arrive à l'étape 3.
 */
export const CREATURES = {
  braisillon: {
    name: 'Braisillon',
    types: ['feu'],
    rarity: 'commune',
    stats: { hp: 100, attack: 11, defense: 8, speed: 100, luck: 10 },
    starterAttack: 'flammeche',
  },
  gouttelot: {
    name: 'Gouttelot',
    types: ['eau'],
    rarity: 'commune',
    stats: { hp: 115, attack: 10, defense: 10, speed: 95, luck: 8 },
    starterAttack: 'bulles_d_o',
  },
  pousselin: {
    name: 'Pousselin',
    types: ['plante'],
    rarity: 'commune',
    stats: { hp: 110, attack: 10, defense: 9, speed: 100, luck: 12 },
    starterAttack: 'tranch_herbe',
  },
} as const satisfies Record<string, CreatureDef>;

export type CreatureId = keyof typeof CREATURES;

export function getCreature(id: CreatureId): CreatureDef {
  return CREATURES[id];
}
