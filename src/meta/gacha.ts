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
export function rollRarity(available: Set<RarityId>, rng: Rng, minRarity: RarityId = 'commune', rates: Record<RarityId, number> = GACHA.rates): RarityId {
  const pool = RARITY_ORDER.filter((r) => available.has(r) && atLeast(r, minRarity));
  let total = 0;
  for (const r of pool) total += rates[r];
  let x = rng() * total;
  for (const r of pool) {
    x -= rates[r];
    if (x < 0) return r;
  }
  return pool[pool.length - 1];
}

/**
 * Tire `count` Pokémon.
 * - Pitié : compteur fixe, le `GACHA.pityLegendary`-ième tirage est un Légendaire garanti, puis le compteur repart
 *   de zéro. Un Légendaire (ou Secret) tombé par chance entre-temps ne remet pas le compteur à zéro.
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
    // compteur fixe : un Légendaire garanti tous les pityLegendary tirages, même si un autre est tombé entre-temps
    p = guaranteed ? 0 : p + 1;
    results.push({ id: pick(rarity).id, rarity, guaranteed });
  }

  if (count >= 10 && !results.some((r) => atLeast(r.rarity, GACHA.tenPullMinRarity))) {
    const rarity = rollRarity(available, rng, GACHA.tenPullMinRarity);
    const last = results.length - 1;
    results[last] = { id: pick(rarity).id, rarity, guaranteed: true };
  }
  // boosters des niveaux de joueur : au moins une carte de cette rareté (ou mieux)
  if (minRarity && !results.some((r) => atLeast(r.rarity, minRarity))) {
    const rarity = available.has(minRarity) || RARITY_ORDER.some((r) => available.has(r) && atLeast(r, minRarity)) ? rollRarity(available, rng, minRarity) : rollRarity(available, rng);
    const last = results.length - 1;
    results[last] = { id: pick(rarity).id, rarity, guaranteed: true };
  }
  return { results, pity: p };
}

/**
 * Booster gagné (niveaux de joueur, Hardcore) : `count` cartes aux taux normaux, mais jamais au-dessus de `rarity`,
 * et au moins une carte de `rarity` (la plus haute rareté disponible en dessous, s'il n'y en a pas).
 * Ne touche pas à la pitié du Booster Shop.
 */
export function drawRewardPack(count: number, candidates: Candidate[], rarity: RarityId, rng: Rng = Math.random): PullResult[] {
  const byRarity = new Map<RarityId, Candidate[]>();
  for (const c of candidates) {
    if (!atLeast(rarity, c.rarity)) continue; // au-dessus du maximum du booster
    const list = byRarity.get(c.rarity);
    if (list) list.push(c);
    else byRarity.set(c.rarity, [c]);
  }
  const available = new Set(byRarity.keys());
  if (!available.size) return [];
  const pick = (r: RarityId) => {
    const list = byRarity.get(r)!;
    return list[Math.floor(rng() * list.length)];
  };
  const results: PullResult[] = [];
  for (let i = 0; i < count; i++) {
    const r = rollRarity(available, rng);
    results.push({ id: pick(r).id, rarity: r, guaranteed: false });
  }
  const top = [...RARITY_ORDER].reverse().find((r) => available.has(r))!;
  if (!results.some((r) => r.rarity === top)) results[results.length - 1] = { id: pick(top).id, rarity: top, guaranteed: true };
  return results;
}

/**
 * Booster spécial (Noël) : `count` cartes parmi tous les `candidates`, avec ses propres taux et sans rareté maximum.
 * Si aucune n'atteint `min`, la dernière est relevée exactement à cette rareté : les chances de Légendaire et de Secret
 * restent celles affichées.
 */
export function drawSpecialPack(count: number, candidates: Candidate[], rates: Record<RarityId, number>, min: RarityId, rng: Rng = Math.random): PullResult[] {
  const available = new Set(candidates.map((c) => c.rarity));
  const card = (rarity: RarityId, guaranteed: boolean): PullResult => {
    const list = candidates.filter((c) => c.rarity === rarity);
    return { id: list[Math.floor(rng() * list.length)].id, rarity, guaranteed };
  };
  const results = Array.from({ length: count }, () => card(rollRarity(available, rng, 'commune', rates), false));
  if (!results.some((r) => atLeast(r.rarity, min))) results[count - 1] = card(min, true);
  return results;
}

/** Tirages restants avant le Légendaire garanti. */
export function pullsBeforePity(pity: number): number {
  return Math.max(1, GACHA.pityLegendary - pity);
}
