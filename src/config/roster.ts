import { POKEMON, type PokemonDef, type PokemonId } from './pokemon.config';

export interface RosterEntry extends PokemonDef {
  id: PokemonId;
}

/** Tous les Pokémon du jeu, triés par numéro de Pokédex. */
export const ROSTER: RosterEntry[] = (Object.keys(POKEMON) as PokemonId[])
  .map((id) => ({ id, ...(POKEMON[id] as PokemonDef) }))
  .sort((a, b) => a.dex - b.dex);

export function getRosterEntry(id: string): RosterEntry | undefined {
  return ROSTER.find((p) => p.id === id);
}
