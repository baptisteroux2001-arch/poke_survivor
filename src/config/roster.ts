import { POKEMON, type PokemonDef, type PokemonId } from './pokemon.config';

/** Générations du jeu : Kanto (n° 1 à 151), Johto (n° 152 à 251), Hoenn (n° 252 à 386), Sinnoh (n° 387 à 493) et Unys (n° 494 à 649). */
export type GenerationId = 1 | 2 | 3 | 4 | 5;

export const GENERATIONS: Record<GenerationId, { label: string; region: string; first: number; last: number }> = {
  1: { label: 'Génération 1', region: 'Kanto', first: 1, last: 151 },
  2: { label: 'Génération 2', region: 'Johto', first: 152, last: 251 },
  3: { label: 'Génération 3', region: 'Hoenn', first: 252, last: 386 },
  4: { label: 'Génération 4', region: 'Sinnoh', first: 387, last: 493 },
  5: { label: 'Génération 5', region: 'Unys', first: 494, last: 649 },
};

export function generationOf(dex: number): GenerationId {
  return dex <= GENERATIONS[1].last ? 1 : dex <= GENERATIONS[2].last ? 2 : dex <= GENERATIONS[3].last ? 3 : dex <= GENERATIONS[4].last ? 4 : 5;
}

export interface RosterEntry extends PokemonDef {
  id: PokemonId;
  generation: GenerationId;
}

/** Tous les Pokémon du jeu, triés par numéro de Pokédex. */
export const ROSTER: RosterEntry[] = (Object.keys(POKEMON) as PokemonId[])
  .map((id) => ({ id, ...(POKEMON[id] as PokemonDef), generation: generationOf(POKEMON[id].dex) }))
  .sort((a, b) => a.dex - b.dex);

export function getRosterEntry(id: string): RosterEntry | undefined {
  return ROSTER.find((p) => p.id === id);
}
