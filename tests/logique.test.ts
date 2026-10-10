import { describe, expect, it } from 'vitest';
import { ATTACKS, BONUSES, EVOLUTIONS, PASSIVES, attackMaxLevel, passiveLevelBonus, type AttackId } from '../src/config/augments.config';
import { CREATURES } from '../src/config/creatures.config';
import { ENEMIES } from '../src/config/enemies.config';
import { GAME } from '../src/config/game.config';
import { SPAWN } from '../src/config/waves.config';
import { TYPES, TYPE_MULT_MAX, typeMultiplier } from '../src/config/types.config';
import { computeAttackStats } from '../src/game/attacks/attackStats';
import { computeHit } from '../src/game/damage';
import { addModifiers, computePlayerStats, damageTaken, emptyModifiers, xpToNext } from '../src/game/stats';
import { availableOptions, evolutionHint, pickChoices, readyEvolutions, type Loadout } from '../src/game/upgrades';
import { seededRng } from '../src/utils/random';

const CTX = { luck: 0 };
const noCrit = { damageMult: 1, critChance: 0, critMult: 2 };

describe('types', () => {
  it('applique les forces et faiblesses', () => {
    expect(typeMultiplier('feu', ['plante'])).toBeGreaterThan(1);
    expect(typeMultiplier('feu', ['eau'])).toBeLessThan(1);
    expect(typeMultiplier('feu', ['normal'])).toBe(1);
  });

  it('cumule les deux types du défenseur, dans les bornes', () => {
    expect(typeMultiplier('feu', ['plante', 'insecte'])).toBeCloseTo(2.25);
    expect(typeMultiplier('glace', ['dragon', 'vol'])).toBeLessThanOrEqual(TYPE_MULT_MAX);
  });

  it('STAB : +25 % si le Pokémon partage le type de l\'attaque (double type compris)', () => {
    const sans = computeHit(20, noCrit, 'feu', ['eau'], ['normal']);
    const avec = computeHit(20, noCrit, 'feu', ['eau', 'feu'], ['normal']);
    expect(avec.amount).toBe(25);
    expect(sans.amount).toBe(20);
  });

  it('le critique multiplie les dégâts, et peut être garanti', () => {
    expect(computeHit(10, { damageMult: 1, critChance: 1, critMult: 2 }, 'normal', [], ['feu']).amount).toBe(20);
    expect(computeHit(10, noCrit, 'normal', [], ['feu'], { alwaysCrit: true }).crit).toBe(true);
  });
});

describe('stats', () => {
  it('les passifs modifient les stats', () => {
    const base = CREATURES.braisillon.stats;
    const mods = addModifiers(emptyModifiers(), passiveLevelBonus('baie_sitrus', 1), 2);
    expect(computePlayerStats(base, mods).maxHp).toBe(Math.round(base.hp * 1.3));
  });

  it('Dé Pipé donne +1 projectile aux niveaux 1, 3 et 5 seulement', () => {
    const mods = emptyModifiers();
    const counts: number[] = [];
    for (let l = 1; l <= 5; l++) {
      addModifiers(mods, passiveLevelBonus('de_pipe', l));
      counts.push(computePlayerStats(CREATURES.braisillon.stats, mods).projectileBonus);
    }
    expect(counts).toEqual([1, 1, 2, 2, 3]);
  });

  it('la défense puis l\'armure réduisent les dégâts, jamais sous 1', () => {
    expect(damageTaken(10, 0)).toBe(10);
    expect(damageTaken(10, 50)).toBe(5);
    expect(damageTaken(10, 50, 2)).toBe(3);
    expect(damageTaken(1, 1000, 10)).toBe(1);
  });

  it("l'XP nécessaire augmente avec le niveau", () => {
    for (let l = 1; l < 50; l++) expect(xpToNext(l + 1)).toBeGreaterThanOrEqual(xpToNext(l));
  });
});

describe('attaques', () => {
  it('chaque attaque normale a 8 niveaux', () => {
    for (const [id, a] of Object.entries(ATTACKS)) {
      if (a.learnable) expect(attackMaxLevel(id as AttackId), id).toBe(8);
    }
  });

  it('cumule les améliorations et ne dépasse pas le niveau max', () => {
    const lvl1 = computeAttackStats('flammeche', 1);
    expect(computeAttackStats('flammeche', 2).count).toBe(lvl1.count + 1);
    expect(computeAttackStats('flammeche', 99)).toEqual(computeAttackStats('flammeche', 8));
  });
});

describe('level-up', () => {
  it('propose des choix différents', () => {
    const lo: Loadout = { attacks: { flammeche: 1 }, passives: {} };
    for (let seed = 1; seed < 50; seed++) {
      const choices = pickChoices(lo, 3, CTX, seededRng(seed));
      expect(choices).toHaveLength(3);
      expect(new Set(choices.map((c) => JSON.stringify(c))).size).toBe(3);
    }
  });

  it("le type du Pokémon joué n'influence pas les attaques proposées", () => {
    const lo: Loadout = { attacks: {}, passives: {} };
    let feu = 0;
    let eau = 0;
    for (let seed = 1; seed < 3000; seed++) {
      for (const c of pickChoices(lo, 3, CTX, seededRng(seed))) {
        if (c.kind === 'attack-new' && c.id === 'flammeche') feu++;
        if (c.kind === 'attack-new' && c.id === 'bulles_d_o') eau++;
      }
    }
    expect(feu / eau).toBeGreaterThan(0.85);
    expect(feu / eau).toBeLessThan(1.15);
  });

  it("propose toujours l'évolution quand elle est prête, et la signale avant", () => {
    const evo = EVOLUTIONS[0];
    const lo: Loadout = { attacks: { [evo.from]: attackMaxLevel(evo.from) }, passives: {} };
    expect(evolutionHint({ kind: 'passive-new', id: evo.passive }, lo)?.level).toBe('ready');
    lo.passives[evo.passive] = 1;
    expect(readyEvolutions(lo)).toHaveLength(1);
    expect(pickChoices(lo, 3, CTX, seededRng(7))[0]).toEqual({ kind: 'evolve', evo });
  });

  it("n'offre plus l'attaque d'origine une fois évoluée", () => {
    const evo = EVOLUTIONS[0];
    const lo: Loadout = { attacks: { [evo.to]: 1 }, passives: { [evo.passive]: 1 } };
    expect(availableOptions(lo).some((o) => o.kind === 'attack-new' && o.id === evo.from)).toBe(false);
  });

  it('propose des bonus quand tout est au maximum', () => {
    const attacks = Object.fromEntries(
      (Object.keys(ATTACKS) as AttackId[]).filter((id) => ATTACKS[id].learnable).slice(0, GAME.maxAttacks).map((id) => [id, attackMaxLevel(id)]),
    );
    const passives = Object.fromEntries(Object.entries(PASSIVES).slice(0, GAME.maxPassives).map(([id, p]) => [id, p.maxLevel]));
    const choices = pickChoices({ attacks, passives }, 3, { luck: 0 }, seededRng(1));
    expect(choices.every((c) => c.kind === 'bonus' || c.kind === 'evolve')).toBe(true);
    expect(choices).toHaveLength(3);
  });
});

describe('configuration', () => {
  it('les références entre fichiers de config sont valides', () => {
    for (const c of Object.values(CREATURES)) {
      expect(ATTACKS).toHaveProperty(c.signature);
      for (const t of c.types) expect(TYPES).toHaveProperty(t);
    }
    for (const e of Object.values(ENEMIES)) for (const t of e.types) expect(TYPES).toHaveProperty(t);
    for (const e of SPAWN.pool) expect(ENEMIES).toHaveProperty(e.enemy);
    for (const evo of EVOLUTIONS) {
      expect(ATTACKS).toHaveProperty(evo.from);
      expect(ATTACKS).toHaveProperty(evo.to);
      expect(PASSIVES).toHaveProperty(evo.passive);
      expect(ATTACKS[evo.to].learnable).toBe(false);
    }
    expect(Object.keys(BONUSES).length).toBeGreaterThanOrEqual(3);
    expect(CREATURES).toHaveProperty(GAME.starterId);
  });
});
