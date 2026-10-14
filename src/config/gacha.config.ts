import type { RarityId } from './rarities.config';

/** Gacha : tous les réglages des tirages (les prix sont dans economy.config.ts). */
export const GACHA = {
  /** Taux par rareté, en % (le total doit faire 100). */
  rates: {
    commune: 50,
    peu_commune: 30,
    rare: 14,
    epique: 4.4,
    legendaire: 1.5,
    secret: 0.1,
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
    commune: 5,
    peu_commune: 5,
    rare: 5,
    epique: 5,
    legendaire: 5,
    secret: 5,
  } satisfies Record<RarityId, number>,
};

/** Ordre des raretés, de la plus commune à la plus rare. */
export const RARITY_ORDER: RarityId[] = ['commune', 'peu_commune', 'rare', 'epique', 'legendaire', 'secret'];
