/**
 * Rapport d'équilibrage : lit toute la configuration du jeu et écrit dist-artifact/equilibrage.html.
 * À relancer après chaque changement (`npm run equilibrage`, fait aussi par `npm run artifact`) :
 * la page reflète toujours le code.
 */
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACHIEVEMENTS, CATEGORIES } from '../src/config/achievements.config';
import {
  ADVENTURE,
  LEAGUE,
  REGIONS,
  adventureMult,
  leagueIndex,
  leagueReward,
  stageBosses,
  stageIndex,
  HARDCORE,
  stageReward,
  waveMult,
} from '../src/config/adventure.config';
import { ATTACKS, BONUSES, DEFAULT_STATS, DRAW, EVOLUTIONS, ITEMS, ITEM_STARS, STATUS, bonusMods, type AttackId, type BonusId, type ItemId } from '../src/config/augments.config';
import { BOSS_TEMPO, DIFFICULTIES, MAX_SPEED_BONUS, STEP_SECONDS, bossTempo, difficultyMultiplier, difficultySpeed } from '../src/config/difficulty.config';
import { ECONOMY } from '../src/config/economy.config';
import { getEnemy, type EnemyId } from '../src/config/enemies.config';
import { GACHA, RARITY_ORDER } from '../src/config/gacha.config';
import { GAME } from '../src/config/game.config';
import { ARENAS, MAPS, REGION_IDS, REGION_MAPS, type RegionId } from '../src/config/maps.config';
import { POKEMON } from '../src/config/pokemon.config';
import { POKEMON_LEVELS, gainPokemonXp, pokemonXpTo, statsAtLevel } from '../src/config/progression.config';
import { RARITIES } from '../src/config/rarities.config';
import { ROSTER, GENERATIONS } from '../src/config/roster';
import { prestigeCostMult, TRAINING, TRAINING_PRESTIGE } from '../src/config/training.config';
import { levelReward, PLAYER, REWARD_BOOSTERS, xpPerPrestige, xpToNext as playerXpToNext } from '../src/config/player.config';
import { adventureXp, survivalXp } from '../src/meta/player';
import { prestigeModifiers } from '../src/meta/training';
import { BOSSES, SPAWN } from '../src/config/waves.config';
import { describeModifiers, itemTotal } from '../src/game/upgrades';
import { emptyModifiers, xpToNext } from '../src/game/stats';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Nombre à la française dans les phrases (virgule décimale). */
const fn = (v: number) => String(r2(v)).replace('.', ',');
const name = (id: string) => (POKEMON as Record<string, { name: string }>)[id]?.name ?? id;
const regionName = (r: RegionId) => REGIONS[r].name;
const mapsAll = { ...MAPS, ...ARENAS } as Record<string, (typeof MAPS)[keyof typeof MAPS]>;

let commit = '';
try {
  commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
} catch {
  // pas de git
}
const pkgVersion = (() => {
  try {
    return JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version ?? '';
  } catch {
    return '';
  }
})();

// ============================================================ Pokémon jouables

type Stat = 'hp' | 'attack' | 'defense' | 'speed' | 'luck';
const STATS: Stat[] = ['hp', 'attack', 'defense', 'speed', 'luck'];
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const rarityRows = RARITY_ORDER.map((r) => {
  const list = ROSTER.filter((p) => p.rarity === r);
  const a = Object.fromEntries(STATS.map((s) => [s, avg(list.map((p) => p.stats[s]))])) as Record<Stat, number>;
  return { id: r, label: RARITIES[r].label, color: RARITIES[r].color, n: list.length, rate: GACHA.rates[r], ...Object.fromEntries(STATS.map((s) => [s, r1(a[s])])) } as Record<string, number | string>;
});
const baseRarity = rarityRows[0] as Record<Stat, number>;
for (const row of rarityRows) row.mult = r2((row.attack as number) / baseRarity.attack);

const byGen = ([1, 2, 3, 4, 5] as const).map((g) => {
  const list = ROSTER.filter((p) => p.generation === g);
  return {
    gen: g,
    label: `${GENERATIONS[g].label} · ${GENERATIONS[g].region}`,
    n: list.length,
    ...Object.fromEntries(RARITY_ORDER.map((r) => [r, list.filter((p) => p.rarity === r).length])),
    attack: r1(avg(list.map((p) => p.stats.attack))),
    hp: Math.round(avg(list.map((p) => p.stats.hp))),
  };
});

// Pokémon qui s'écartent de la moyenne de leur rareté (Attaque)
const outliers = ROSTER.map((p) => {
  const ra = rarityRows.find((r) => r.id === p.rarity)!.attack as number;
  return { id: p.id, name: p.name, rarity: RARITIES[p.rarity].label, attack: p.stats.attack, hp: p.stats.hp, dev: r2(p.stats.attack / ra - 1) };
})
  .filter((o) => Math.abs(o.dev) >= 0.25)
  .sort((a, b) => Math.abs(b.dev) - Math.abs(a.dev))
  .slice(0, 16);

const levelGain = { ...POKEMON_LEVELS.atMax };
const secretTop = ROSTER.filter((p) => p.rarity === 'secret')
  .map((p) => {
    const s10 = statsAtLevel(p.stats, POKEMON_LEVELS.maxLevel);
    return { name: p.name, hp: p.stats.hp, attack: p.stats.attack, defense: p.stats.defense, speed: p.stats.speed, luck: p.stats.luck, attack10: s10.attack, hp10: s10.hp, signature: ATTACKS[p.signature].name };
  })
  .sort((a, b) => b.attack - a.attack);

// ============================================================ attaques

type AS = typeof DEFAULT_STATS;
function maxStats(id: AttackId): AS {
  const a = ATTACKS[id] as unknown as { base: Partial<AS>; levels: { add: Partial<AS> }[] };
  const s: AS = { ...DEFAULT_STATS, ...a.base };
  for (const l of a.levels) for (const [k, v] of Object.entries(l.add)) (s as Record<string, number>)[k] += v as number;
  return s;
}
/** Dégâts par seconde sur UNE cible, avant l'Attaque du Pokémon, les objets et les critiques (modèle simple). */
function dps(id: AttackId): { v: number; zone: string } {
  const a = ATTACKS[id] as unknown as { behavior: string; params: Record<string, number | boolean | undefined> };
  const s = maxStats(id);
  const p = a.params;
  const crit = p.alwaysCrit ? 2 : 1;
  const tick = (p.tickMs as number) ?? 500;
  switch (a.behavior) {
    case 'orbital':
      return p.continuous ? { v: (s.damage * 1000) / tick, zone: `${s.count} objets permanents` } : { v: ((s.damage * s.count * 1000) / s.cooldown) * 0.5, zone: `${s.count} objets pendant ${r1(s.duration / 1000)} s` };
    case 'aura':
      return p.pulse
        ? { v: (s.damage * (1 + ((p.echoes as number) ?? 0)) * 1000) / s.cooldown, zone: `onde de rayon ${Math.round(((p.radius as number) ?? 0) * s.area)}` }
        : { v: (s.damage * 1000) / tick, zone: `zone permanente de rayon ${Math.round(((p.radius as number) ?? 0) * s.area)}` };
    case 'trail':
      return { v: (s.damage * 1000) / tick, zone: `traînée de ${r1(s.duration / 1000)} s` };
    case 'beam':
      return { v: (s.damage * (s.duration / ((p.tickMs as number) ?? 200)) * 1000) / (s.duration + s.cooldown), zone: `rayon de portée ${p.range}` };
    case 'cone':
      return p.continuous
        ? { v: (s.damage * (s.duration / ((p.tickMs as number) ?? 200)) * 1000) / (s.duration + s.cooldown), zone: `cône continu, portée ${p.range}` }
        : { v: ((s.damage * 1000) / s.cooldown) * Math.min(s.count, 2), zone: `${s.count} coups en cône` };
    case 'strike':
      return { v: (s.damage * crit * Math.min(s.count, 2) * 1000) / s.cooldown, zone: `${s.count} frappes${p.alwaysCrit ? ', toujours critiques' : ''}` };
    case 'chain':
      return { v: (s.damage * s.count * 1000) / s.cooldown, zone: `${s.count} chaîne(s) × ${s.bounces + 1} cibles` };
    case 'wave':
      return { v: (s.damage * 1000) / s.cooldown, zone: `${s.count} vague(s) traversantes` };
    case 'mine':
      return { v: ((s.damage * s.count * 1000) / s.cooldown) * 0.5, zone: `${s.count} pièges par tir` };
    default:
      return { v: ((s.damage * s.count * 1000) / s.cooldown) * 0.6, zone: `${s.count} projectiles, perce ${s.pierce >= 99 ? 'tout' : s.pierce}${s.bounces ? `, ${s.bounces} rebonds` : ''}` };
  }
}
const statusLabel = (st?: string) => (st ? (STATUS as Record<string, { label: string }>)[st]?.label ?? st : '');
const attackRows = EVOLUTIONS.map((e) => {
  const A = ATTACKS[e.from] as unknown as { name: string; type: string; behavior: string; status?: string; levels: unknown[] };
  const E = ATTACKS[e.to] as unknown as { name: string; behavior: string; status?: string };
  const b = dps(e.from);
  const v = dps(e.to);
  const bs = maxStats(e.from);
  const es = maxStats(e.to);
  return {
    from: A.name,
    type: A.type,
    behavior: A.behavior,
    status: statusLabel(A.status),
    levels: A.levels.length + 1,
    base: Math.round(b.v),
    baseZone: b.zone,
    baseStats: `${bs.damage} dégâts · ${r2(bs.cooldown / 1000)} s · ×${bs.count}`,
    to: E.name,
    toBehavior: E.behavior,
    evo: Math.round(v.v),
    evoZone: v.zone,
    evoStats: `${es.damage} dégâts · ${r2(es.cooldown / 1000)} s · ×${es.count}`,
    ratio: r1(v.v / b.v),
  };
});
const medianBase = [...attackRows].map((r) => r.base).sort((a, b) => a - b)[Math.floor(attackRows.length / 2)];
const medianEvo = [...attackRows].map((r) => r.evo).sort((a, b) => a - b)[Math.floor(attackRows.length / 2)];
for (const r of attackRows as (typeof attackRows[number] & { verdict: string; why: string })[]) {
  const why: string[] = [];
  let verdict = 'ok';
  if (r.evo >= medianEvo * 2) (verdict = 'trop'), why.push(`évolution à ${r.evo} dégâts/s, ${fn(r.evo / medianEvo)}× la médiane`);
  else if (r.ratio > 3) (verdict = 'trop'), why.push(`évolution ×${fn(r.ratio)} par rapport au niveau max`);
  else if (r.ratio > 2.5 || r.evo >= medianEvo * 1.5) (verdict = 'fort'), why.push(`évolution forte (${r.evo} dégâts/s, ×${fn(r.ratio)})`);
  if (r.ratio < 1 && !/zone|onde/.test(r.evoZone)) (verdict = verdict === 'ok' ? 'faible' : verdict), why.push(`l'évolution fait moins de dégâts que l'attaque de base`);
  if (r.base <= medianBase * 0.5) (verdict = verdict === 'ok' ? 'faible' : verdict), why.push(`attaque de base faible (${r.base} dégâts/s)`);
  if (r.base >= medianBase * 2) (verdict = verdict === 'ok' ? 'fort' : verdict), why.push(`attaque de base forte (${r.base} dégâts/s)`);
  r.verdict = verdict;
  r.why = why.join(' ; ');
}
const statusRows = Object.entries(STATUS).map(([id, s]) => ({
  id,
  label: s.label,
  duration: s.duration,
  effect: [s.dps ? `${Math.round(s.dps * 100)} % des dégâts / s` : '', s.slow ? `−${Math.round(s.slow * 100)} % vitesse` : '', s.stopChance ? `${Math.round(s.stopChance * 100)} % de blocage (${s.stopMs} ms)` : '', s.heal ? `rend ${Math.round(s.heal * 100)} % des dégâts` : '', s.force ? `recul ${s.force}` : '', s.bossSlow ? `boss : −${Math.round(s.bossSlow * 100)} % vitesse` : '', s.maxStacks ? `cumul ×${s.maxStacks}` : '']
    .filter(Boolean)
    .join(', '),
}));

// ============================================================ objets, bonus, entraînement

const itemRows = (Object.keys(ITEMS) as ItemId[]).map((id) => {
  const it = ITEMS[id] as unknown as { name: string; desc: string; evolution: { name: string; desc: string } };
  return { id, name: it.name, star: it.desc, stars5: describeModifiers(itemTotal(id, ITEM_STARS)).join(', '), evo: `${it.evolution.name} : ${it.evolution.desc}`, max: describeModifiers(itemTotal(id, ITEM_STARS + 1)).join(', ') };
});
const bonusRows = Object.entries(BONUSES).map(([id, b]) => ({
  id,
  name: b.name,
  effect: b.coins ? `+${b.coins} pièces` : b.heal ? `Soigne ${Math.round(b.heal * 100)} % des PV` : `${describeModifiers({ ...emptyModifiers(), ...b.mods }).join(', ')} (Survie : ${describeModifiers({ ...emptyModifiers(), ...bonusMods(id as BonusId, true) }).join(', ')})`,
  weight: b.weight ?? 1,
  stack: b.mods ? 'sans limite' : '—',
}));
const trainingRows = Object.entries(TRAINING).map(([id, t]) => {
  const costs = [...(t.costs as readonly number[])];
  const max = describeModifiers({ ...emptyModifiers(), ...Object.fromEntries(Object.entries(t.perRank).map(([k, v]) => [k, (v as number) * costs.length])) });
  return { id, name: t.name, perRank: t.desc, ranks: costs.length, costs, total: costs.reduce((a, b) => a + b, 0), max: [...max, ...((t as { rerollsPerRank?: number }).rerollsPerRank ? [`+${costs.length} relances`] : [])].join(', ') };
});
const trainingTotal = trainingRows.reduce((a, t) => a + t.total, 0);
// prestiges de l'entraînement : prix d'un entraînement complet et bonus permanent atteint
const roundPrice = (n: number) => Math.round(n / (n < 100 ? 5 : n < 1000 ? 10 : 50)) * (n < 100 ? 5 : n < 1000 ? 10 : 50);
let prestigeCum = 0;
const trainingPrestige = Array.from({ length: TRAINING_PRESTIGE.max + 1 }, (_, p) => {
  const cost = trainingRows.reduce((a, t) => a + t.costs.reduce((s, c) => s + roundPrice(c * prestigeCostMult(p)), 0), 0);
  const pm = prestigeModifiers(p);
  const row = { p, mult: prestigeCostMult(p), cost, cumulative: prestigeCum + cost, bonus: [...describeModifiers(pm.mods), ...(pm.rerolls ? [`+${pm.rerolls} relance${pm.rerolls > 1 ? 's' : ''}`] : [])].join(', ') || '—' };
  if (p < TRAINING_PRESTIGE.max) prestigeCum += cost;
  return row;
});
// niveaux de joueur : XP, pièces et boosters par prestige
const playerPrestiges = Array.from({ length: PLAYER.prestiges }, (_, p) => {
  let gold = 0;
  const boosters: Record<string, number> = {};
  for (let l = 2; l <= PLAYER.levels; l++) {
    const r = levelReward(l, p);
    gold += r.gold;
    if (r.booster) boosters[r.booster] = (boosters[r.booster] ?? 0) + 1;
  }
  gold += PLAYER.prestigeGold * (p + 1);
  return { p, xp: xpPerPrestige(), gold, boosters: Object.entries(boosters).map(([k, n]) => `${n} ${REWARD_BOOSTERS[k as keyof typeof REWARD_BOOSTERS].name.replace('Booster ', '')}`).join(', ') };
});
const xpExamples = [
  ...Object.keys(DIFFICULTIES).map((d) => ({ what: `Survie ${DIFFICULTIES[d as keyof typeof DIFFICULTIES].label}, 15 min`, xp: survivalXp(15, d, 2000, 6) })),
  { what: 'Aventure Kanto 1-1 gagnée', xp: adventureXp({ region: 'kanto', world: 1, stage: 1, league: 0 }, true, 20, 300, 1) },
  { what: 'Aventure Kanto 8-10 gagnée', xp: adventureXp({ region: 'kanto', world: 8, stage: 10, league: 0 }, true, 20, 600, 2) },
  { what: 'Aventure Unys 4-5 gagnée', xp: adventureXp({ region: 'unys', world: 4, stage: 5, league: 0 }, true, 20, 600, 2) },
  { what: 'Ligue d\'Unys, Maître', xp: adventureXp({ region: 'unys', world: 0, stage: 0, league: 5 }, true, 20, 600, 2) },
  { what: 'Aventure Kanto Hardcore 1-1 gagnée', xp: adventureXp({ region: 'kanto', world: 1, stage: 1, league: 0, hard: true }, true, 20, 300, 1) },
  { what: 'Ligue d\'Unys Hardcore, Maître', xp: adventureXp({ region: 'unys', world: 0, stage: 0, league: 5, hard: true }, true, 20, 600, 2) },
  { what: 'Étape perdue à la manche 10', xp: adventureXp({ region: 'kanto', world: 3, stage: 3, league: 0 }, false, 10, 200, 1) },
];
// niveaux des Pokémon : XP cumulée, parties pour y arriver (sans bonbons), Super Bonbons par rareté
const runXp = {
  kanto: adventureXp({ region: 'kanto', world: 4, stage: 5, league: 0 }, true, 20, 500, 2),
  unys: adventureXp({ region: 'unys', world: 4, stage: 5, league: 0 }, true, 20, 600, 2),
  hard: adventureXp({ region: 'unys', world: 4, stage: 5, league: 0, hard: true }, true, 20, 600, 2),
};
const pokemonCurve = [10, 25, 50, 75, 100].map((l) => ({ level: l, xp: pokemonXpTo(l), kanto: Math.ceil(pokemonXpTo(l) / runXp.kanto), unys: Math.ceil(pokemonXpTo(l) / runXp.unys), hard: Math.ceil(pokemonXpTo(l) / runXp.hard) }));
const OLD_DUPLICATES: Record<string, number> = { commune: 34, peu_commune: 26, rare: 16, epique: 9, legendaire: 8, secret: 5 };
const candyRows = RARITY_ORDER.map((r) => {
  const per = POKEMON_LEVELS.candiesPerDuplicate[r];
  const xp = per * POKEMON_LEVELS.candyXp;
  return { id: r, label: RARITIES[r].label, candies: per, xp, oldDups: OLD_DUPLICATES[r], reach: gainPokemonXp(1, 0, xp * OLD_DUPLICATES[r]).level, share: (xp * OLD_DUPLICATES[r]) / pokemonXpTo(POKEMON_LEVELS.maxLevel) };
});
const playerLevels = { levels: PLAYER.levels, prestiges: PLAYER.prestiges, xp1: playerXpToNext(1), xp100: playerXpToNext(PLAYER.levels), perPrestige: xpPerPrestige(), prestiges10: playerPrestiges, examples: xpExamples };

// ============================================================ Survie

const diffRows = Object.entries(DIFFICULTIES).map(([id, d]) => ({ id, ...d }));
const survivalTimes = Array.from({ length: 13 }, (_, i) => i * 2.5);
/** Pokémon sauvages apparus après `m` minutes (modèle des apparitions de SPAWN, sans le plafond d'ennemis vivants). */
function spawnedBy(m: number): number {
  let n = 0;
  for (let t = 0; t < m * 60; t += 0.25) {
    const mm = t / 60;
    n += ((SPAWN.groupStart + SPAWN.groupPerMinute * mm) * 0.25) / (Math.max(SPAWN.minInterval, SPAWN.startInterval * Math.pow(SPAWN.intervalFactorPerMinute, mm)) / 1000);
  }
  return n;
}
const survivalCurve = survivalTimes.map((m) => ({
  min: m,
  ...Object.fromEntries(
    Object.entries(DIFFICULTIES).flatMap(([id, d]) => [
      [`${id}_hp`, r2(difficultyMultiplier(d, m) * d.hpMult)],
      [`${id}_dmg`, r2(difficultyMultiplier(d, m) * d.damageMult)],
      [`${id}_speed`, r2(difficultySpeed(d, m))],
    ]),
  ),
  interval: Math.round(Math.max(SPAWN.minInterval, SPAWN.startInterval * Math.pow(SPAWN.intervalFactorPerMinute, m))),
  // pièces gagnées depuis le début (débit des Pokémon + pièces des boss), avant objets et entraînement
  ...Object.fromEntries(
    Object.entries(DIFFICULTIES).map(([id, d]) => {
      const SC = ECONOMY.survivalCoins;
      const flow = SC.perMinute * m + (SC.perMinuteGrowth * m * m) / 2;
      let bossCoins = 0;
      for (let t = BOSSES.mini.everyMinutes; t <= m + 1e-6; t += BOSSES.mini.everyMinutes) bossCoins += Math.abs(t % BOSSES.boss.everyMinutes) < 1e-6 ? BOSSES.boss.coins : BOSSES.mini.coins;
      // réserve vide : petite chance de pièce sur les Pokémon en trop (estimation : tout ce qui apparaît est vaincu)
      const extra = Math.max(0, spawnedBy(m) - flow) * ECONOMY.coinDropChance * SC.emptyChanceMult;
      return [`${id}_coins`, Math.round((flow + bossCoins + extra) * d.coinMult)];
    }),
  ),
  group: r1(SPAWN.groupStart + SPAWN.groupPerMinute * m),
}));
const bossEvents: { t: number; rank: string; n: number; speed: number; attack: number; [k: string]: number | string }[] = [];
{
  let mini = 0;
  let boss = 0;
  for (let t = BOSSES.mini.everyMinutes; t <= 30.001; t += BOSSES.mini.everyMinutes) {
    const isBoss = Math.abs(t % BOSSES.boss.everyMinutes) < 1e-6;
    const n = isBoss ? boss++ : mini++;
    const R = isBoss ? BOSSES.boss : BOSSES.mini;
    const tempo = bossTempo(n);
    const ev: (typeof bossEvents)[number] = { t, rank: isBoss ? 'Boss' : 'Mini-boss', n: n + 1, speed: tempo.speed, attack: tempo.attack };
    for (const [id, d] of Object.entries(DIFFICULTIES)) {
      ev[`${id}_hp`] = Math.round(R.hp * Math.pow(d.bossGrowth, n) * d.bossHpMult);
      ev[`${id}_dmg`] = Math.round(R.damage * Math.pow(d.bossDamageGrowth, n) * d.bossDamageMult);
    }
    bossEvents.push(ev);
  }
}
const bossRanks = (['mini', 'boss'] as const).map((k) => {
  const b = BOSSES[k];
  return { id: k, every: b.everyMinutes, hp: b.hp, damage: b.damage, size: b.sizeMult, speed: b.speedMult, xp: b.xp, coins: b.coins, melee: b.meleeEveryMs, zone: b.zoneEveryMs, nova: b.novaEveryMs };
});

// ============================================================ cartes et Pokémon sauvages

function poolStats(pool: { enemy: EnemyId; weight: number }[]) {
  const tw = pool.reduce((a, e) => a + e.weight, 0) || 1;
  const w = (f: (id: EnemyId) => number) => pool.reduce((a, e) => a + f(e.enemy) * e.weight, 0) / tw;
  return { hp: r1(w((id) => getEnemy(id).hp)), damage: r1(w((id) => getEnemy(id).damage)), speed: Math.round(w((id) => getEnemy(id).speed)), xp: r1(w((id) => getEnemy(id).xp)) };
}
const mapRows = REGION_IDS.flatMap((r) =>
  (REGION_MAPS[r] as string[]).map((id) => {
    const m = mapsAll[id] as unknown as { name: string; pool: { enemy: EnemyId; weight: number; fromMinute: number }[]; miniBosses: EnemyId[]; bosses: EnemyId[] };
    const early = m.pool.filter((e) => e.fromMinute <= 0);
    return {
      id,
      region: regionName(r),
      name: m.name,
      species: m.pool.length,
      all: poolStats(m.pool),
      start: poolStats(early.length ? early : m.pool),
      last: Math.max(...m.pool.map((e) => e.fromMinute)),
      pool: m.pool.map((e) => `${name(e.enemy)} (${e.fromMinute} min)`).join(', '),
      mini: m.miniBosses.map(name).join(', '),
      bosses: m.bosses.map(name).join(', '),
    };
  }),
);
const regionWild = REGION_IDS.map((r) => {
  const rows = mapRows.filter((m) => m.region === regionName(r));
  return { region: regionName(r), hp: r1(avg(rows.map((m) => m.all.hp))), damage: r1(avg(rows.map((m) => m.all.damage))), speed: Math.round(avg(rows.map((m) => m.all.speed))), startHp: r1(avg(rows.map((m) => m.start.hp))) };
});

// ============================================================ Aventure

const adventureCurve: { region: string; label: string; g: number; hp: number; dmg: number; speed: number; league: boolean }[] = [];
const worldRows: Record<string, unknown>[] = [];
const leagueRows: Record<string, unknown>[] = [];
// Normal, puis Hardcore (mêmes régions, index décalé de HARDCORE.offset, pièces × HARDCORE.rewardMult)
const regionRows = ([false, true] as const).flatMap((hard) => REGION_IDS.map((r) => {
  const R = { ...REGIONS[r], name: hard ? `${REGIONS[r].name} HC` : REGIONS[r].name };
  let stageCoins = 0;
  R.worlds.forEach((W, i) => {
    const w = i + 1;
    let coins = 0;
    for (let s = 1; s <= ADVENTURE.stagesPerWorld; s++) {
      const g = stageIndex(w, s, r, hard);
      const m = adventureMult(g);
      coins += stageReward(w, s, true, r, hard);
      adventureCurve.push({ region: R.name, label: `${R.name} ${w}-${s}`, g, hp: r2(m.hp), dmg: r2(m.damage), speed: r2(m.speed), league: false });
    }
    stageCoins += coins;
    const g1 = stageIndex(w, 1, r, hard);
    const g10 = stageIndex(w, ADVENTURE.finalStage, r, hard);
    const mini = stageBosses(w, ADVENTURE.miniStage, r);
    const fin = stageBosses(w, ADVENTURE.finalStage, r);
    const map = mapsAll[W.map] as unknown as { name: string; pool: { enemy: EnemyId; weight: number }[] };
    worldRows.push({
      region: R.name,
      world: w,
      map: map.name,
      g: `${g1} → ${g10}`,
      hp: `×${r2(adventureMult(g1).hp)} → ×${r2(adventureMult(g10).hp)}`,
      speed: `×${r2(adventureMult(g10).speed)}`,
      wildHp: poolStats(map.pool).hp,
      mini: `${name(mini.boss)} (${Math.round(ADVENTURE.bosses.mini.hp * adventureMult(stageIndex(w, 5, r, hard)).hp)} PV)`,
      final: `${name(fin.boss)} (${Math.round(ADVENTURE.bosses.boss.hp * adventureMult(g10).hp)} PV)`,
      coins,
      badge: W.badge.name,
    });
  });
  let leagueCoins = 0;
  R.league.forEach((L, i) => {
    const l = i + 1;
    const g = leagueIndex(l, r, hard);
    const m = adventureMult(g);
    leagueCoins += leagueReward(l, true, r, hard);
    adventureCurve.push({ region: R.name, label: `${R.name} Ligue ${l}`, g, hp: r2(m.hp), dmg: r2(m.damage), speed: r2(m.speed), league: true });
    leagueRows.push({
      region: R.name,
      level: l,
      title: L.title,
      guard: name(L.guard),
      champion: name(L.champion),
      g,
      hp: `×${r2(m.hp)}`,
      championHp: Math.round(ADVENTURE.bosses.champion.hp * m.hp),
      championDmg: Math.round(ADVENTURE.bosses.champion.damage * m.damage),
      bossAttack: `×${r2(m.bossAttack)}`,
      reward: leagueReward(l, true, r, hard),
    });
  });
  return {
    id: hard ? `${r}_hc` : r,
    name: R.name,
    offset: R.offset + (hard ? HARDCORE.offset : 0),
    rewardMult: hard ? HARDCORE.rewardMult[r] : R.rewardMult,
    worlds: R.worlds.length,
    stageCoins,
    leagueCoins,
    firstG: stageIndex(1, 1, r, hard),
    lastG: leagueIndex(R.league.length, r, hard),
  };
}));

// ============================================================ économie

const achByCat = CATEGORIES.map((c) => {
  const fams = ACHIEVEMENTS.filter((a) => a.category === c.id);
  const total = fams.reduce((a, f) => a + (f as unknown as { rewards: number[] }).rewards.reduce((x, y) => x + y, 0), 0);
  return { id: c.id, label: c.label, families: fams.length, total };
});
const achTotal = achByCat.reduce((a, c) => a + c.total, 0);
const advTotal = regionRows.reduce((a, r) => a + r.stageCoins + r.leagueCoins, 0);
const income = advTotal + achTotal;

// ============================================================ alertes automatiques

const alerts: { level: 'trop' | 'fort' | 'faible' | 'info'; area: string; text: string }[] = [];
for (const a of attackRows as (typeof attackRows[number] & { verdict: string; why: string })[]) {
  if (a.verdict === 'trop') alerts.push({ level: 'trop', area: 'Attaques', text: `${a.from} → ${a.to} : ${a.why}.` });
  if (a.verdict === 'faible') alerts.push({ level: 'faible', area: 'Attaques', text: `${a.from} → ${a.to} : ${a.why}.` });
}
{
  const cd = itemTotal('vive_griffe', ITEM_STARS + 1).cooldownPct;
  const proj = itemTotal('de_pipe', ITEM_STARS + 1).projectileBonus;
  alerts.push({ level: 'info', area: 'Objets', text: `${GAME.maxItems} objets différents par partie ; Vive Griffe au max : −${Math.round(cd * 100)} % de recharge (cadence plafonnée à ×${String(GAME.formulas.maxAttackSpeed).replace('.', ',')}) ; Dé Pipé au max : +${proj} projectiles.` });
}
for (const d of diffRows) {
  // dernier boss avant 20 min : combien de fois plus fort que le premier de son rang
  const last = bossEvents.filter((e) => e.t <= 20.001).pop();
  if (!last) continue;
  const growth = Math.pow(d.bossGrowth, last.n - 1);
  if (growth >= 20) alerts.push({ level: 'fort', area: 'Survie', text: `${d.label} : le ${last.rank.toLowerCase()} de ${last.t} min a ${Math.round(growth)}× les PV du premier (×${d.bossGrowth} à chaque retour).` });
}
regionRows.forEach((_, i) => {
  if (!i) return;
  const prev = regionRows[i - 1];
  const cur = regionRows[i];
  const drop = adventureMult(prev.lastG).hp / adventureMult(cur.firstG).hp;
  if (drop > 1.5) alerts.push({ level: 'fort', area: 'Aventure', text: `${cur.name} commence ${fn(drop)}× plus facile que la fin de la Ligue de ${prev.name} (PV ×${fn(adventureMult(cur.firstG).hp)} contre ×${fn(adventureMult(prev.lastG).hp)}).` });
});
{
  const k = regionRows.find((r) => r.id === 'kanto_hc')!;
  const u = regionRows.find((r) => r.id === 'unys_hc')!;
  alerts.push({ level: 'info', area: 'Aventure', text: `Mode Hardcore (après le Maître d'Unys) : index +${HARDCORE.offset}, de ${k.firstG} (PV ×${fn(adventureMult(k.firstG).hp)}, dégâts ×${fn(adventureMult(k.firstG).damage)}) à ${u.lastG} (PV ×${fn(adventureMult(u.lastG).hp)}, dégâts ×${fn(adventureMult(u.lastG).damage)}) ; pièces ×${HARDCORE.rewardMult.kanto} à ×${HARDCORE.rewardMult.unys}.` });
}
{
  // Survie : où en est chaque difficulté à 20 min (Pokémon sauvages et 4e boss)
  const parts = Object.values(DIFFICULTIES).map((d) => {
    const m = difficultyMultiplier(d, 20);
    const bhp = Math.round(BOSSES.boss.hp * d.bossHpMult * Math.pow(d.bossGrowth, 3));
    const bdmg = Math.round(BOSSES.boss.damage * d.bossDamageMult * Math.pow(d.bossDamageGrowth, 3));
    return `${d.label} : sauvages PV ×${fn(m * d.hpMult)}, 4e boss ${bhp.toLocaleString('fr-FR')} PV / ${bdmg} dégâts, cadence ×${fn(d.bossTempo * 1.3)}`;
  });
  alerts.push({ level: 'info', area: 'Survie', text: `À 20 min — ${parts.join(' ; ')}. Objectif : un Pokémon au maximum tient 20 à 25 min en Impossible.` });
}
alerts.push({ level: 'info', area: 'Économie', text: `Entraînement complet : ${trainingTotal.toLocaleString('fr-FR')} pièces, soit ${Math.round((trainingTotal / income) * 100)} % de ce que rapportent l'Aventure et les succès (${income.toLocaleString('fr-FR')} pièces, hors Survie).` });
for (const o of outliers.slice(0, 4)) alerts.push({ level: 'info', area: 'Pokémon', text: `${o.name} (${o.rarity}) : Attaque ${fn(o.attack)}, ${o.dev > 0 ? '+' : ''}${Math.round(o.dev * 100)} % par rapport à la moyenne de sa rareté.` });
{
  const wildSpread = Math.max(...regionWild.map((w) => w.hp)) / Math.min(...regionWild.map((w) => w.hp));
  if (wildSpread > 1.25) alerts.push({ level: 'info', area: 'Survie', text: `Les Pokémon sauvages n'ont pas les mêmes PV selon la région (de ${fn(Math.min(...regionWild.map((w) => w.hp)))} à ${fn(Math.max(...regionWild.map((w) => w.hp)))} en moyenne) : en Survie, la région choisie change un peu la difficulté.` });
}

// ============================================================ page

const DATA = {
  meta: { generatedAt: new Date().toISOString(), commit, version: pkgVersion },
  counts: {
    pokemon: ROSTER.length,
    attacks: Object.keys(ATTACKS).length,
    evolutions: EVOLUTIONS.length,
    items: Object.keys(ITEMS).length,
    bonuses: Object.keys(BONUSES).length,
    maps: Object.keys(MAPS).length,
    arenas: Object.keys(ARENAS).length,
    regions: REGION_IDS.length,
    worlds: REGION_IDS.reduce((a, r) => a + REGIONS[r].worlds.length, 0),
    leagues: REGION_IDS.reduce((a, r) => a + REGIONS[r].league.length, 0),
  },
  rarity: rarityRows,
  byGen,
  outliers,
  levels: { max: POKEMON_LEVELS.maxLevel, atMax: levelGain, candyXp: POKEMON_LEVELS.candyXp, curve: pokemonCurve, candies: candyRows },
  secrets: secretTop,
  gacha: { rates: GACHA.rates, pity: GACHA.pityLegendary, tenMin: RARITIES[GACHA.tenPullMinRarity].label, price: ECONOMY.pullPrice, candies: POKEMON_LEVELS.candiesPerDuplicate },
  formulas: { ...GAME.formulas, maxAttacks: GAME.maxAttacks, maxItems: GAME.maxItems, invulnMs: GAME.player.invulnMs, magnet: GAME.player.baseMagnet, xp: GAME.xp },
  xpTable: [5, 10, 15, 20, 30, 40, 50].map((l) => ({ level: l, next: xpToNext(l), total: Array.from({ length: l - 1 }, (_, i) => xpToNext(i + 1)).reduce((a, b) => a + b, 0) })),
  attacks: attackRows,
  medians: { base: medianBase, evo: medianEvo },
  status: statusRows,
  items: itemRows,
  itemStars: ITEM_STARS,
  bonuses: bonusRows,
  draw: DRAW,
  training: trainingRows,
  trainingTotal,
  trainingPrestige,
  playerLevels,
  difficulties: diffRows,
  survival: { coins: ECONOMY.survivalCoins, stepSeconds: STEP_SECONDS, maxSpeed: MAX_SPEED_BONUS, tempo: BOSS_TEMPO, spawn: SPAWN, curve: survivalCurve, bossEvents, bossRanks, coinDrop: ECONOMY.coinDropChance, chest: ECONOMY.chest.dropChance },
  adventure: {
    rules: {
      rounds: ADVENTURE.rounds,
      roundSeconds: ADVENTURE.roundSeconds,
      hpPerStage: ADVENTURE.hpPerStage,
      damagePerStage: ADVENTURE.damagePerStage,
      hpPerRound: ADVENTURE.hpPerRound,
      damagePerRound: ADVENTURE.damagePerRound,
      speedPerStage: ADVENTURE.speedPerStage,
      maxSpeed: ADVENTURE.maxSpeedBonus,
      bossAttackPerStage: ADVENTURE.bossAttackPerStage,
      maxBossAttack: ADVENTURE.maxBossAttackBonus,
      waveBase: ADVENTURE.waveBase,
      wavePerRound: ADVENTURE.wavePerRound,
      waveRamp: ([false, true] as const)
        .flatMap((hard) =>
          REGION_IDS.map((r) => `${REGIONS[r].name}${hard ? ' HC' : ''} ×${r2(waveMult({ region: r, world: 1, stage: 1, league: 0, hard }))} → ×${r2(waveMult({ region: r, world: 0, stage: 0, league: 5, hard }))}`),
        )
        .join(', '),
      bosses: ADVENTURE.bosses,
      rewards: ADVENTURE.rewards,
      leagueFirst: LEAGUE.firstStage,
      leagueStep: LEAGUE.stepPerLevel,
    },
    regions: regionRows,
    worlds: worldRows,
    leagues: leagueRows,
    curve: adventureCurve,
  },
  maps: mapRows,
  regionWild,
  economy: { achByCat, achTotal, advTotal, trainingTotal, income, pull: ECONOMY.pullPrice },
  alerts,
};

const template = readFileSync(resolve(here, 'equilibrage.template.html'), 'utf8');
const out = resolve(root, 'dist-artifact/equilibrage.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, template.replace('/*__DATA__*/null', JSON.stringify(DATA).replace(/</g, '\\u003c')));
console.log(`${out} (${Math.round(readFileSync(out).length / 1024)} Ko, ${alerts.length} alertes)`);
