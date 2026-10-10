import type { RarityId } from './rarities.config';

/** Gacha : tous les réglages des tirages (les prix sont dans economy.config.ts). */
export const GACHA = {
  /** Taux par rareté, en % (le total doit faire 100). */
  rates: {
    commune: 45,
    peu_commune: 28,
    rare: 17,
    epique: 7,
    legendaire: 2.5,
    secret: 0.5,
  } satisfies Record<RarityId, number>,
  /** Tirage x10 : au moins un Pokémon de cette rareté ou mieux. */
  tenPullMinRarity: 'rare' as RarityId,
  /** Pitié : un Légendaire est garanti au bout de ce nombre de tirages sans Légendaire (ni Secret). */
  pityLegendary: 60,
  /**
   * Fragments gagnés quand on retire un Pokémon déjà obtenu (ils servent à le monter de niveau).
   * Les coûts de niveau, plus bas pour les raretés élevées, sont dans progression.config.ts.
   */
  duplicateFragments: {
    commune: 10,
    peu_commune: 10,
    rare: 10,
    epique: 10,
    legendaire: 10,
    secret: 10,
  } satisfies Record<RarityId, number>,
};

/** Ordre des raretés, de la plus commune à la plus rare. */
export const RARITY_ORDER: RarityId[] = ['commune', 'peu_commune', 'rare', 'epique', 'legendaire', 'secret'];
