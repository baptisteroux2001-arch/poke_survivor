import type { PokemonStats } from './pokemon.config';
import type { RarityId } from './rarities.config';

/**
 * Niveaux des Pokémon (1 à 100), comme dans les jeux :
 * - le Pokémon joué gagne de l'XP à chaque partie (la même que l'XP de joueur, voir meta/player) ;
 * - un doublon tiré au Booster Shop donne des Super Bonbons de CE Pokémon : chacun vaut `candyXp` XP.
 *   Une quantité fixe d'XP (pas un niveau entier) : très efficace au début, beaucoup moins vers le niveau 100.
 *   Les Pokémon rares sortent moins souvent : leurs doublons donnent un peu plus de bonbons, mais pas trop, car
 *   les Légendaires sont garantis (pitié, boosters gagnés). Avec autant de doublons qu'il en fallait pour finir
 *   l'ancien niveau 10 (Commune 34 … Secret 5), les bonbons font environ la moitié du chemin jusqu'au niveau 100
 *   pour les Communes à Rares, et un tiers pour les Épiques, Légendaires et Secrets ; le reste se gagne en jouant.
 *
 * Puissance : le niveau 100 donne le même bonus qu'avant (+54 % PV et Attaque, +45 % Défense, +13,5 % Vitesse),
 * réparti également sur les 99 niveaux. La rareté garde donc tout son poids (un Secret niveau 1 frappe plus fort
 * qu'une Commune niveau 100).
 */
export const POKEMON_LEVELS = {
  maxLevel: 100,
  /** XP pour passer du niveau N au N+1 : base + perLevel × (N − 1) (40 au niveau 1, 2 000 au niveau 99 ; ≈ 101 000 en tout). */
  xp: { base: 40, perLevel: 20 },
  /** Bonus de stats au niveau max (0.54 = +54 %), réparti également du niveau 1 au niveau max. */
  atMax: { hp: 0.54, attack: 0.54, defense: 0.45, speed: 0.135, luck: 0 } satisfies Record<keyof PokemonStats, number>,
  /** XP donnée par un Super Bonbon. */
  candyXp: 500,
  /** Super Bonbons gagnés à chaque doublon, selon la rareté. */
  candiesPerDuplicate: { commune: 3, peu_commune: 4, rare: 6, epique: 8, legendaire: 9, secret: 12 } satisfies Record<RarityId, number>,
  /** Pokémon au niveau max qui a passé ses 5 prestiges (prestige.config) : le doublon rapporte des pièces à la place (par bonbon). */
  coinsPerCandyAtMax: 10,
};

/** XP pour passer du niveau `level` au suivant (0 au niveau max). */
export function pokemonXpToNext(level: number): number {
  if (level >= POKEMON_LEVELS.maxLevel) return 0;
  const X = POKEMON_LEVELS.xp;
  return X.base + X.perLevel * (Math.max(1, level) - 1);
}

/** XP totale pour aller du niveau 1 au niveau `level`. */
export function pokemonXpTo(level: number): number {
  let t = 0;
  for (let l = 1; l < Math.min(level, POKEMON_LEVELS.maxLevel); l++) t += pokemonXpToNext(l);
  return t;
}

/** Ajoute de l'XP à un Pokémon (niveau, XP dans le niveau) : nouveau niveau et XP restante (0 au niveau max). */
export function gainPokemonXp(level: number, xp: number, amount: number): { level: number; xp: number } {
  let l = Math.max(1, Math.min(level, POKEMON_LEVELS.maxLevel));
  let x = Math.max(0, xp) + Math.max(0, Math.round(amount));
  while (l < POKEMON_LEVELS.maxLevel && x >= pokemonXpToNext(l)) {
    x -= pokemonXpToNext(l);
    l++;
  }
  return { level: l, xp: l >= POKEMON_LEVELS.maxLevel ? 0 : x };
}

/** Ancien niveau (1 à 10, avant le passage à 100 niveaux) → nouveau niveau (10 → 100). */
export function migrateOldLevel(old: number): number {
  return Math.min(POKEMON_LEVELS.maxLevel, 1 + 11 * (Math.max(1, Math.min(10, Math.round(old))) - 1));
}

/** Stats d'un Pokémon à un niveau donné. */
export function statsAtLevel(stats: PokemonStats, level: number): PokemonStats {
  const k = Math.max(0, Math.min(level, POKEMON_LEVELS.maxLevel) - 1) / (POKEMON_LEVELS.maxLevel - 1);
  const p = POKEMON_LEVELS.atMax;
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    hp: Math.round(stats.hp * (1 + p.hp * k)),
    attack: r1(stats.attack * (1 + p.attack * k)),
    defense: r1(stats.defense * (1 + p.defense * k)),
    speed: Math.round(stats.speed * (1 + p.speed * k)),
    luck: Math.round(stats.luck * (1 + p.luck * k)),
  };
}
