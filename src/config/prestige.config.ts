/**
 * Prestiges des Pokémon : au niveau 100, un Pokémon peut passer un prestige. Il repart au niveau 1 (XP à zéro) et gagne
 * une récompense définitive, à lui seul. 5 prestiges au plus, sur tous les Pokémon.
 */

/** Apparence d'un Pokémon : normale, shiny (à trouver) ou gagnée avec ses prestiges. */
export type Look = 'normal' | 'shiny' | 'obsidienne' | 'prismatique';

export const LOOKS: Record<Look, { name: string; color: number }> = {
  normal: { name: 'Normal', color: 0x5a6078 },
  shiny: { name: 'Shiny', color: 0xe0a020 },
  obsidienne: { name: 'Obsidienne', color: 0x4a4468 },
  prismatique: { name: 'Prismatique', color: 0xb050d8 },
};
export const LOOK_IDS = Object.keys(LOOKS) as Look[];

export type PrestigeReward =
  /** Niveaux en plus pour l'attaque de base (signature) au début de chaque partie. */
  | { kind: 'attack'; levels: number }
  | { kind: 'look'; look: Look };

/** Récompense de chaque prestige (le premier en tête). */
export const PRESTIGE_REWARDS: PrestigeReward[] = [
  { kind: 'attack', levels: 1 },
  { kind: 'attack', levels: 1 },
  { kind: 'look', look: 'obsidienne' },
  { kind: 'attack', levels: 1 },
  { kind: 'look', look: 'prismatique' },
];
export const MAX_POKEMON_PRESTIGE = PRESTIGE_REWARDS.length;

/** Niveau de l'attaque de base au début d'une partie. */
export function startAttackLevel(prestige: number): number {
  return PRESTIGE_REWARDS.slice(0, prestige).reduce((n, r) => n + (r.kind === 'attack' ? r.levels : 0), 1);
}

/** Prestige qui débloque une apparence (0 : elle ne vient pas des prestiges). */
export function lookPrestige(look: Look): number {
  return PRESTIGE_REWARDS.findIndex((r) => r.kind === 'look' && r.look === look) + 1;
}
