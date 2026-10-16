import { GACHA, RARITY_ORDER } from '../config/gacha.config';
import type { RarityId } from '../config/rarities.config';
import type { Rng } from '../utils/random';

export interface Candidate {
  id: string;
  rarity: RarityId;
}

export interface PullResult {
  id: string;
  rarity: RarityId;
  /** Tiré grâce à la pitié ou à la garantie du x10. */
  guaranteed: boolean;
}

function atLeast(r: RarityId, min: RarityId): boolean {
  return RARITY_ORDER.indexOf(r) >= RARITY_ORDER.indexOf(min);
}

/** Tire une rareté selon les taux (en ne gardant que les raretés qui ont des Pokémon). */
export function rollRarity(available: Set<RarityId>, rng: Rng, minRarity: RarityId = 'commune'): RarityId {
  const pool = RARITY_ORDER.filter((r) => available.has(r) && atLeast(r, minRarity));
  let total = 0;
  for (const r of pool) total += GACHA.rates[r];
  let x = rng() * total;
  for (const r of pool) {
    x -= GACHA.rates[r];
    if (x < 0) return r;
  }
  return pool[pool.length - 1];
}

/**
 * Tire `count` Pokémon.
 * - Pitié : après `GACHA.pityLegendary - 1` tirages sans Légendaire ni Secret, le suivant est Légendaire.
 * - x10 : si aucun résultat n'atteint `GACHA.tenPullMinRarity`, le dernier est relevé à cette rareté.
 * - `minRarity` (boosters gagnés avec les niveaux) : pareil, avec cette rareté.
 * Renvoie les résultats et le nouveau compteur de pitié.
 */
export function drawPack(count: number, pity: number, candidates: Candidate[], rng: Rng = Math.random, minRarity?: RarityId): { results: PullResult[]; pity: number } {
  const byRarity = new Map<RarityId, Candidate[]>();
  for (const c of candidates) {
    const list = byRarity.get(c.rarity);
    if (list) list.push(c);
    else byRarity.set(c.rarity, [c]);
  }
  const available = new Set(byRarity.keys());
  const pick = (r: RarityId) => {
    const list = byRarity.get(r)!;
    return list[Math.floor(rng() * list.length)];
  };

  const results: PullResult[] = [];
  let p = pity;
  for (let i = 0; i < count; i++) {
    let rarity: RarityId;
    let guaranteed = false;
    if (p + 1 >= GACHA.pityLegendary && available.has('legendaire')) {
      rarity = 'legendaire';
      guaranteed = true;
    } else {
      rarity = rollRarity(available, rng);
    }
    p = atLeast(rarity, 'legendaire') ? 0 : p + 1;
    results.push({ id: pick(rarity).id, rarity, guaranteed });
  }

  if (count >= 10 && !results.some((r) => atLeast(r.rarity, GACHA.tenPullMinRarity))) {
    const rarity = rollRarity(available, rng, GACHA.tenPullMinRarity);
    const last = results.length - 1;
    results[last] = { id: pick(rarity).id, rarity, guaranteed: true };
    if (atLeast(rarity, 'legendaire')) p = 0;
  }
  // boosters des niveaux de joueur : au moins une carte de cette rareté (ou mieux)
  if (minRarity && !results.some((r) => atLeast(r.rarity, minRarity))) {
    const rarity = available.has(minRarity) || RARITY_ORDER.some((r) => available.has(r) && atLeast(r, minRarity)) ? rollRarity(available, rng, minRarity) : rollRarity(available, rng);
    const last = results.length - 1;
    results[last] = { id: pick(rarity).id, rarity, guaranteed: true };
    if (atLeast(rarity, 'legendaire')) p = 0;
  }
  return { results, pity: p };
}

/** Tirages restants avant le Légendaire garanti. */
export function pullsBeforePity(pity: number): number {
  return Math.max(1, GACHA.pityLegendary - pity);
}
