import { CREATURES, type CreatureDef, type CreatureId } from './creatures.config';

export interface RosterEntry extends CreatureDef {
  id: CreatureId;
}

/** Tous les Pokémon du jeu, triés par numéro de Pokédex. */
export const ROSTER: RosterEntry[] = (Object.keys(CREATURES) as CreatureId[])
  .map((id) => ({ id, ...(CREATURES[id] as CreatureDef) }))
  .sort((a, b) => a.dex - b.dex);

export function getRosterEntry(id: string): RosterEntry | undefined {
  return ROSTER.find((p) => p.id === id);
}
