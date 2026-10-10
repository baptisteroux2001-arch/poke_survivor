import { describe, expect, it } from 'vitest';
import { ATTACKS, attackMaxLevel } from '../src/config/attacks.config';
import { CREATURES } from '../src/config/creatures.config';
import { ENEMIES } from '../src/config/enemies.config';
import { GAME } from '../src/config/game.config';
import { PASSIVES } from '../src/config/passives.config';
import { SPAWN } from '../src/config/waves.config';
import { TYPES } from '../src/config/types.config';
import { computeAttackStats } from '../src/game/attacks/attackStats';
import { computeHit, typeMultiplier } from '../src/game/damage';
import { addModifiers, computePlayerStats, damageTaken, emptyModifiers, xpToNext } from '../src/game/stats';
import { availableOptions, pickChoices, type Loadout } from '../src/game/upgrades';
import { seededRng } from '../src/utils/random';

describe('types', () => {
  it('applique les forces et faiblesses', () => {
    expect(typeMultiplier('feu', 'plante')).toBeGreaterThan(1);
    expect(typeMultiplier('feu', 'eau')).toBeLessThan(1);
    expect(typeMultiplier('feu', 'normal')).toBe(1);
  });

  it('un coup super efficace fait plus de dégâts', () => {
    const stats = { damageMult: 1, critChance: 0, critMult: 2 };
    const fort = computeHit(10, stats, 'eau', 'feu');
    const faible = computeHit(10, stats, 'eau', 'plante');
    expect(fort.amount).toBeGreaterThan(faible.amount);
    expect(fort.effectiveness).toBe('fort');
    expect(faible.effectiveness).toBe('faible');
  });

  it('le critique double les dégâts', () => {
    const hit = computeHit(10, { damageMult: 1, critChance: 1, critMult: 2 }, 'normal', 'feu');
    expect(hit).toEqual({ amount: 20, crit: true, effectiveness: 'normal' });
  });
});

describe('stats', () => {
  it('les passifs modifient les stats', () => {
    const base = CREATURES.braisillon.stats;
    const mods = addModifiers(emptyModifiers(), PASSIVES.pv_max.perLevel, 2);
    const s0 = computePlayerStats(base, emptyModifiers());
    const s2 = computePlayerStats(base, mods);
    expect(s2.maxHp).toBe(Math.round(base.hp * 1.3));
    expect(s2.moveSpeed).toBe(s0.moveSpeed);
  });

  it('la recharge ne descend pas sous 25 %', () => {
    const mods = addModifiers(emptyModifiers(), { cooldownPct: 5 });
    expect(computePlayerStats(CREATURES.braisillon.stats, mods).cooldownMult).toBe(0.25);
  });

  it("la défense réduit les dégâts, jamais sous 1", () => {
    expect(damageTaken(10, 0)).toBe(10);
    expect(damageTaken(10, 50)).toBe(5);
    expect(damageTaken(1, 1000)).toBe(1);
  });

  it("l'XP nécessaire augmente avec le niveau", () => {
    for (let l = 1; l < 50; l++) expect(xpToNext(l + 1)).toBeGreaterThanOrEqual(xpToNext(l));
  });
});

describe('attaques', () => {
  it('cumule les améliorations de niveau', () => {
    const lvl1 = computeAttackStats('flammeche', 1);
    const lvl2 = computeAttackStats('flammeche', 2);
    expect(lvl1).toEqual(ATTACKS.flammeche.base);
    expect(lvl2.count).toBe(lvl1.count + 1);
  });

  it('ne dépasse pas le niveau max', () => {
    const max = attackMaxLevel('flammeche');
    expect(computeAttackStats('flammeche', max + 5)).toEqual(computeAttackStats('flammeche', max));
  });
});

describe('augmentations', () => {
  it('propose 3 choix différents', () => {
    const lo: Loadout = { attacks: { flammeche: 1 }, passives: {} };
    for (let seed = 1; seed < 50; seed++) {
      const choices = pickChoices(lo, 3, seededRng(seed));
      expect(choices).toHaveLength(3);
      expect(new Set(choices.map((c) => `${c.kind}:${'id' in c ? c.id : ''}`)).size).toBe(3);
    }
  });

  it("ne propose plus d'attaque au niveau max ni de 7e passif", () => {
    const passives = Object.fromEntries(Object.keys(PASSIVES).map((id) => [id, 1]));
    const lo: Loadout = { attacks: { flammeche: attackMaxLevel('flammeche') }, passives };
    const opts = availableOptions(lo);
    expect(opts.some((o) => o.kind === 'attack-up' && o.id === 'flammeche')).toBe(false);
    expect(opts.every((o) => o.kind !== 'passive-new')).toBe(true);
  });

  it("propose un soin quand tout est au maximum", () => {
    const attacks = Object.fromEntries(Object.keys(ATTACKS).map((id) => [id, attackMaxLevel(id as keyof typeof ATTACKS)]));
    const passives = Object.fromEntries(Object.entries(PASSIVES).map(([id, p]) => [id, p.maxLevel]));
    const choices = pickChoices({ attacks, passives }, 3, seededRng(1));
    expect(choices.map((c) => c.kind)).toEqual(['heal']);
  });
});

describe('configuration', () => {
  it('les références entre fichiers de config sont valides', () => {
    for (const c of Object.values(CREATURES)) {
      expect(ATTACKS).toHaveProperty(c.starterAttack);
      expect(TYPES).toHaveProperty(c.type);
    }
    for (const e of SPAWN.pool) expect(ENEMIES).toHaveProperty(e.enemy);
    expect(CREATURES).toHaveProperty(GAME.starterId);
  });
});
