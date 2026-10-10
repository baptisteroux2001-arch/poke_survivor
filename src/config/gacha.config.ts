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
   * Plus la rareté est haute, plus un doublon rapporte : chaque Pokémon progresse à peu près
   * au même rythme, quelle que soit sa rareté.
   */
  duplicateFragments: {
    commune: 20,
    peu_commune: 30,
    rare: 60,
    epique: 120,
    legendaire: 100,
    secret: 250,
  } satisfies Record<RarityId, number>,
};

/** Ordre des raretés, de la plus commune à la plus rare. */
export const RARITY_ORDER: RarityId[] = ['commune', 'peu_commune', 'rare', 'epique', 'legendaire', 'secret'];
