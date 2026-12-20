import { POKEMON } from './pokemon.config';
import type { TypeId } from './types.config';

/**
 * Attaques des boss (Aventure et Survie, tous les rangs) : chacun a une attaque de contact et une attaque de zone,
 * choisies selon le Pokémon. Les rangs ajoutent leurs propres attaques (onde des boss ; double onde, ligne,
 * charges enchaînées et attaque ultime des champions), voir waves.config.ts.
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
 * - `line`    : trois lignes d'explosions qui avancent vers le joueur ;
 * - `beam`    : rayon qui balaie un éventail (zone rouge annoncée, puis le rayon passe) ;
 * - `vortex`  : siphon qui aspire le joueur vers le boss, cœur qui brûle, puis souffle final ;
 * - `summon`  : appelle des Pokémon sauvages en renfort autour du joueur ;
 * - `cage`    : anneaux d'explosions qui se referment sur le joueur, avec une sortie alignée.
 */
export type BossContact = 'charge' | 'leap' | 'spin';
export type BossZone = 'circles' | 'ring' | 'rain' | 'cross' | 'nova' | 'line' | 'beam' | 'vortex' | 'summon' | 'cage';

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
  sol: { contact: 'leap', zone: 'cage' },
  vol: { contact: 'leap', zone: 'line' },
  psy: { contact: 'charge', zone: 'cross' },
  insecte: { contact: 'spin', zone: 'summon' },
  roche: { contact: 'leap', zone: 'rain' },
  spectre: { contact: 'charge', zone: 'vortex' },
  dragon: { contact: 'charge', zone: 'beam' },
  acier: { contact: 'charge', zone: 'beam' },
  tenebres: { contact: 'leap', zone: 'vortex' },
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
const RANDOM_ZONE: BossZone[] = ['circles', 'ring', 'rain', 'cross', 'nova', 'line', 'beam', 'vortex', 'summon', 'cage'];

/** Attaques d'un boss. Métamorph copie au hasard. */
export function bossKit(id: string, rng: () => number = Math.random): BossKit {
  if (id === 'metamorph') return { contact: RANDOM_CONTACT[Math.floor(rng() * 3)], zone: RANDOM_ZONE[Math.floor(rng() * RANDOM_ZONE.length)] };
  const type = (POKEMON as Record<string, { types: readonly TypeId[] }>)[id]?.types[0] ?? 'normal';
  return BY_POKEMON[id] ?? BY_TYPE[type];
}

/**
 * Attaque ultime des champions de la Ligue, selon leur premier type : une version renforcée d'une attaque de zone.
 * - `beam`   : Ultralaser, deux rayons opposés qui balaient tout autour ;
 * - `vortex` : Siphon géant, qui aspire plus fort et finit par une onde de projectiles ;
 * - `cage`   : Séisme, quatre anneaux qui se referment, puis une pluie de cercles ;
 * - `summon` : Appel de la horde, six renforts et une pluie de cercles.
 */
export type BossUltimate = 'beam' | 'vortex' | 'cage' | 'summon';

export const ULTIMATE_NAMES: Record<BossUltimate, string> = { beam: 'Ultralaser', vortex: 'Siphon géant', cage: 'Séisme', summon: 'Appel de la horde' };

const ULTIMATE_BY_TYPE: Record<TypeId, BossUltimate> = {
  feu: 'beam',
  electrik: 'beam',
  dragon: 'beam',
  acier: 'beam',
  psy: 'beam',
  eau: 'vortex',
  glace: 'vortex',
  spectre: 'vortex',
  tenebres: 'vortex',
  sol: 'cage',
  roche: 'cage',
  combat: 'cage',
  normal: 'cage',
  plante: 'summon',
  insecte: 'summon',
  poison: 'summon',
  vol: 'summon',
};

export function bossUltimate(id: string): BossUltimate {
  const type = (POKEMON as Record<string, { types: readonly TypeId[] }>)[id]?.types[0] ?? 'normal';
  return ULTIMATE_BY_TYPE[type];
}

/**
 * Attaques signature des boss de l'Aventure (boss des étapes, boss du milieu de monde, boss de fin de monde),
 * annoncées par leur nom. Une par type (certains Pokémon ont la leur) ; elles montent en puissance avec le rang
 * (voir `signatureLevel` dans waves.config.ts : 0 boss d'étape, 1 boss du milieu, 2 boss de fin de monde).
 * - `meteor`    : météores qui tombent l'un après l'autre sur la position du joueur (grosses ombres au sol) ;
 * - `spiral`    : spirale de projectiles qui tourne autour du boss ;
 * - `shockwave` : ondes de choc qui s'élargissent depuis le boss, avec une brèche pour passer ;
 * - `tornado`   : tornades qui poursuivent le joueur quelques secondes ;
 * - `homing`    : orbes lents qui suivent le joueur ;
 * - `grid`      : quadrillage de lignes d'explosions autour du joueur, avec une brèche dans chaque ligne.
 */
export type BossSignatureMove = 'meteor' | 'spiral' | 'shockwave' | 'tornado' | 'homing' | 'grid';

export interface BossSignature {
  move: BossSignatureMove;
  name: string;
}

const SIGNATURE_BY_TYPE: Record<TypeId, BossSignature> = {
  normal: { move: 'shockwave', name: 'Hyper Voix' },
  feu: { move: 'meteor', name: 'Déluge de Feu' },
  eau: { move: 'spiral', name: 'Hydro-Spirale' },
  plante: { move: 'tornado', name: 'Tempête Florale' },
  electrik: { move: 'grid', name: 'Cage-Éclair' },
  glace: { move: 'meteor', name: 'Grêle' },
  combat: { move: 'shockwave', name: 'Onde de Choc' },
  poison: { move: 'homing', name: 'Bombe Beurk' },
  sol: { move: 'shockwave', name: 'Ampleur' },
  vol: { move: 'tornado', name: 'Tornade' },
  psy: { move: 'spiral', name: 'Psyko-Spirale' },
  insecte: { move: 'homing', name: 'Nuée de Dards' },
  roche: { move: 'meteor', name: 'Éboulement' },
  spectre: { move: 'homing', name: 'Feu Follet' },
  dragon: { move: 'meteor', name: 'Draco-Météore' },
  acier: { move: 'grid', name: "Rideau d'Acier" },
  tenebres: { move: 'spiral', name: 'Vibrobscur' },
};

/** Pokémon célèbres avec leur propre attaque signature. */
const SIGNATURE_BY_POKEMON: Record<string, BossSignature> = {
  dracaufeu: { move: 'spiral', name: 'Rafale Flamme' },
  tortank: { move: 'spiral', name: 'Hydrocanon' },
  florizarre: { move: 'tornado', name: 'Lance-Soleil' },
  pikachu: { move: 'grid', name: 'Fatal-Foudre' },
  raichu: { move: 'grid', name: 'Fatal-Foudre' },
  ronflex: { move: 'shockwave', name: 'Plaquage' },
  leviator: { move: 'tornado', name: 'Ouragan' },
  ectoplasma: { move: 'homing', name: "Ball'Ombre" },
  onix: { move: 'shockwave', name: 'Séisme' },
  mewtwo: { move: 'spiral', name: 'Frappe Psy' },
  dracolosse: { move: 'meteor', name: 'Draco-Météore' },
  lugia: { move: 'tornado', name: 'Aéroblast' },
  ho_oh: { move: 'meteor', name: 'Feu Sacré' },
  tyranocif: { move: 'meteor', name: 'Lame de Roc' },
  metalosse: { move: 'grid', name: 'Poing Météor' },
  rayquaza: { move: 'tornado', name: 'Draco-Ascension' },
  groudon: { move: 'shockwave', name: 'Lame Pangéenne' },
  kyogre: { move: 'spiral', name: "Onde Originelle" },
  dialga: { move: 'grid', name: 'Hurle-Temps' },
  palkia: { move: 'spiral', name: 'Spatio-Rift' },
  giratina: { move: 'homing', name: 'Revenant' },
  zekrom: { move: 'grid', name: 'Éclair Croix' },
  reshiram: { move: 'meteor', name: 'Flamme Croix' },
};

export function bossSignature(id: string): BossSignature {
  const type = (POKEMON as Record<string, { types: readonly TypeId[] }>)[id]?.types[0] ?? 'normal';
  return SIGNATURE_BY_POKEMON[id] ?? SIGNATURE_BY_TYPE[type];
}
