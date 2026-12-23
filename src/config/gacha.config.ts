import type { RarityId } from './rarities.config';

/** Gacha : tous les réglages des tirages (les prix sont dans economy.config.ts). */
export const GACHA = {
  /** Taux par rareté, en % (le total doit faire 100). */
  rates: {
    commune: 50,
    peu_commune: 30,
    rare: 14,
    epique: 4,
    legendaire: 1.5,
    secret: 0.5,
  } satisfies Record<RarityId, number>,
  /** Tirage x10 : au moins un Pokémon de cette rareté ou mieux. */
  tenPullMinRarity: 'rare' as RarityId,
  /** Pitié : un Légendaire est garanti tous les `pityLegendary` tirages (un Légendaire tombé par chance ne remet pas le compteur à zéro). */
  pityLegendary: 60,
  // doublons : Super Bonbons du Pokémon (voir progression.config.ts)
};

/** Ordre des raretés, de la plus commune à la plus rare. */
export const RARITY_ORDER: RarityId[] = ['commune', 'peu_commune', 'rare', 'epique', 'legendaire', 'secret'];
