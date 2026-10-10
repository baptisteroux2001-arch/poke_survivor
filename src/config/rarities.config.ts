/**
 * Raretés des créatures.
 * - `color` : couleur du contour des placeholders et des cadres d'interface.
 * Les taux du gacha seront dans gacha.config.ts (étape 4).
 */
export const RARITIES = {
  commune: { label: 'Commune', color: 0xc8c8c8 },
  peu_commune: { label: 'Peu commune', color: 0x5cd65c },
  rare: { label: 'Rare', color: 0x3d9bff },
  epique: { label: 'Épique', color: 0xb44dff },
  legendaire: { label: 'Légendaire', color: 0xffc21a },
  secret: { label: 'Secret', color: 0xff3355 },
} as const satisfies Record<string, { label: string; color: number }>;

export type RarityId = keyof typeof RARITIES;
