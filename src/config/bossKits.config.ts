import { POKEMON } from './pokemon.config';
import type { TypeId } from './types.config';

/**
 * Attaques des boss des étapes de l'Aventure (ceux qui ne sont ni le boss de l'étape 5, ni le boss final) :
 * chacun a une attaque de contact et une attaque de zone, choisies selon le Pokémon.
 *
 * Contact :
 * - `charge` : visée (ligne rouge) puis charge, ou élan sur place s'il est déjà près ; frappe le sol ;
 * - `leap`   : bondit sur la position du joueur (cercle rouge à l'arrivée) et retombe en frappant le sol ;
 * - `spin`   : tourbillonne en fonçant vers le joueur (anneau rouge qui fait mal au contact).
 * Zone :
 * - `circles` : cercles au sol sur et autour du joueur ;
 * - `ring`    : anneau de cercles autour du joueur, avec une seule sortie ;
 * - `rain`    : pluie de petits cercles qui tombent les uns après les autres autour du joueur ;
 * - `cross`   : croix d'explosions qui part de la position du joueur ;
 * - `nova`    : onde de projectiles tout autour du boss ;
 * - `line`    : trois lignes d'explosions qui avancent vers le joueur.
 */
export type BossContact = 'charge' | 'leap' | 'spin';
export type BossZone = 'circles' | 'ring' | 'rain' | 'cross' | 'nova' | 'line';

export interface BossKit {
  contact: BossContact;
  zone: BossZone;
}

/** Selon le premier type du Pokémon. */
const BY_TYPE: Record<TypeId, BossKit> = {
  normal: { contact: 'charge', zone: 'circles' },
  feu: { contact: 'charge', zone: 'nova' },
  eau: { contact: 'spin', zone: 'ring' },
  plante: { contact: 'spin', zone: 'rain' },
  electrik: { contact: 'charge', zone: 'cross' },
  glace: { contact: 'leap', zone: 'ring' },
  combat: { contact: 'leap', zone: 'circles' },
  poison: { contact: 'spin', zone: 'rain' },
  sol: { contact: 'leap', zone: 'ring' },
  vol: { contact: 'leap', zone: 'line' },
  psy: { contact: 'charge', zone: 'cross' },
  insecte: { contact: 'spin', zone: 'rain' },
  roche: { contact: 'leap', zone: 'rain' },
  spectre: { contact: 'charge', zone: 'ring' },
  dragon: { contact: 'charge', zone: 'line' },
  acier: { contact: 'charge', zone: 'cross' },
  tenebres: { contact: 'leap', zone: 'ring' },
};

/** Pokémon au style particulier (sinon : selon le type). */
const BY_POKEMON: Record<string, BossKit> = {
  roucoups: { contact: 'leap', zone: 'line' },
  roucarnage: { contact: 'leap', zone: 'line' },
  ptera: { contact: 'leap', zone: 'line' },
  dracaufeu: { contact: 'leap', zone: 'nova' },
  magicarpe: { contact: 'leap', zone: 'ring' },
  voltorbe: { contact: 'spin', zone: 'nova' },
  electrode: { contact: 'spin', zone: 'nova' },
  leveinard: { contact: 'spin', zone: 'circles' },
  evoli: { contact: 'charge', zone: 'rain' },
  abra: { contact: 'leap', zone: 'cross' },
  staross: { contact: 'spin', zone: 'cross' },
  tentacool: { contact: 'spin', zone: 'rain' },
  tentacruel: { contact: 'spin', zone: 'rain' },
  carabaffe: { contact: 'charge', zone: 'ring' },
  lokhlass: { contact: 'spin', zone: 'line' },
  tortank: { contact: 'charge', zone: 'nova' },
  pikachu: { contact: 'charge', zone: 'circles' },
  voltali: { contact: 'leap', zone: 'cross' },
  machopeur: { contact: 'charge', zone: 'cross' },
  mackogneur: { contact: 'leap', zone: 'cross' },
  insecateur: { contact: 'charge', zone: 'line' },
  caninos: { contact: 'charge', zone: 'rain' },
  minidraco: { contact: 'spin', zone: 'line' },
  gravalanch: { contact: 'spin', zone: 'rain' },
  florizarre: { contact: 'charge', zone: 'rain' },
};

const RANDOM_CONTACT: BossContact[] = ['charge', 'leap', 'spin'];
const RANDOM_ZONE: BossZone[] = ['circles', 'ring', 'rain', 'cross', 'nova', 'line'];

/** Attaques d'un boss. Métamorph copie au hasard. */
export function bossKit(id: string, rng: () => number = Math.random): BossKit {
  if (id === 'metamorph') return { contact: RANDOM_CONTACT[Math.floor(rng() * 3)], zone: RANDOM_ZONE[Math.floor(rng() * 6)] };
  const type = (POKEMON as Record<string, { types: readonly TypeId[] }>)[id]?.types[0] ?? 'normal';
  return BY_POKEMON[id] ?? BY_TYPE[type];
}
