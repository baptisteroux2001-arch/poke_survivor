/**
 * Types élémentaires et table des efficacités.
 *
 * - `color` : couleur des placeholders, projectiles, particules.
 * - TYPE_CHART[attaquant][défenseur] = multiplicateur de dégâts (absent = ×1).
 *   Pas d'immunité totale : ce serait frustrant dans un survivor.
 */
export const TYPES = {
  normal: { label: 'Normal', color: 0xa8a878 },
  feu: { label: 'Feu', color: 0xf08030 },
  eau: { label: 'Eau', color: 0x6890f0 },
  plante: { label: 'Plante', color: 0x78c850 },
  electrik: { label: 'Électrik', color: 0xf8d030 },
  glace: { label: 'Glace', color: 0x98d8d8 },
  combat: { label: 'Combat', color: 0xc03028 },
  poison: { label: 'Poison', color: 0xa040a0 },
  sol: { label: 'Sol', color: 0xe0c068 },
  vol: { label: 'Vol', color: 0xa890f0 },
  psy: { label: 'Psy', color: 0xf85888 },
  insecte: { label: 'Insecte', color: 0xa8b820 },
  roche: { label: 'Roche', color: 0xb8a038 },
  spectre: { label: 'Spectre', color: 0x705898 },
  dragon: { label: 'Dragon', color: 0x7038f8 },
  acier: { label: 'Acier', color: 0xb8b8d0 },
  tenebres: { label: 'Ténèbres', color: 0x7a5c4a },
} as const satisfies Record<string, { label: string; color: number }>;

export type TypeId = keyof typeof TYPES;

/** Multiplicateur « super efficace ». */
export const FORT = 1.5;
/** Multiplicateur « pas très efficace ». */
export const FAIBLE = 0.66;
/** Bonus si l'attaque a le même type que le Pokémon joué (STAB). */
export const STAB = 1.25;
/** Bornes du multiplicateur contre un ennemi à double type (FORT × FORT = 2,25). */
export const TYPE_MULT_MIN = 0.44;
export const TYPE_MULT_MAX = 2.25;

export const TYPE_CHART: Partial<Record<TypeId, Partial<Record<TypeId, number>>>> = {
  normal: { roche: FAIBLE, spectre: FAIBLE, acier: FAIBLE },
  feu: { plante: FORT, glace: FORT, insecte: FORT, acier: FORT, feu: FAIBLE, eau: FAIBLE, roche: FAIBLE, dragon: FAIBLE },
  eau: { feu: FORT, sol: FORT, roche: FORT, eau: FAIBLE, plante: FAIBLE, dragon: FAIBLE },
  plante: { eau: FORT, sol: FORT, roche: FORT, feu: FAIBLE, plante: FAIBLE, poison: FAIBLE, vol: FAIBLE, insecte: FAIBLE, dragon: FAIBLE, acier: FAIBLE },
  electrik: { eau: FORT, vol: FORT, plante: FAIBLE, electrik: FAIBLE, sol: FAIBLE, dragon: FAIBLE },
  glace: { plante: FORT, sol: FORT, vol: FORT, dragon: FORT, feu: FAIBLE, eau: FAIBLE, glace: FAIBLE, acier: FAIBLE },
  combat: { normal: FORT, glace: FORT, roche: FORT, acier: FORT, tenebres: FORT, poison: FAIBLE, vol: FAIBLE, psy: FAIBLE, insecte: FAIBLE, spectre: FAIBLE },
  poison: { plante: FORT, insecte: FORT, poison: FAIBLE, sol: FAIBLE, roche: FAIBLE, spectre: FAIBLE, acier: FAIBLE },
  sol: { feu: FORT, electrik: FORT, poison: FORT, roche: FORT, acier: FORT, plante: FAIBLE, insecte: FAIBLE, vol: FAIBLE },
  vol: { plante: FORT, combat: FORT, insecte: FORT, electrik: FAIBLE, roche: FAIBLE, acier: FAIBLE },
  psy: { combat: FORT, poison: FORT, psy: FAIBLE, acier: FAIBLE, tenebres: FAIBLE },
  insecte: { plante: FORT, psy: FORT, poison: FORT, tenebres: FORT, acier: FAIBLE, feu: FAIBLE, combat: FAIBLE, vol: FAIBLE, spectre: FAIBLE },
  roche: { feu: FORT, glace: FORT, vol: FORT, insecte: FORT, combat: FAIBLE, sol: FAIBLE, acier: FAIBLE },
  spectre: { psy: FORT, spectre: FORT, normal: FAIBLE, tenebres: FAIBLE, acier: FAIBLE },
  dragon: { dragon: FORT, acier: FAIBLE },
  acier: { glace: FORT, roche: FORT, feu: FAIBLE, eau: FAIBLE, electrik: FAIBLE, acier: FAIBLE },
  tenebres: { psy: FORT, spectre: FORT, combat: FAIBLE, tenebres: FAIBLE, acier: FAIBLE },
};

/** Multiplicateur d'une attaque contre un défenseur à un ou deux types (produit, borné). */
export function typeMultiplier(attacker: TypeId, defenders: readonly TypeId[]): number {
  let m = 1;
  for (const d of defenders) m *= TYPE_CHART[attacker]?.[d] ?? 1;
  return Math.min(TYPE_MULT_MAX, Math.max(TYPE_MULT_MIN, m));
}
