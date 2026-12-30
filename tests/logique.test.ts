import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ATTACKS, BONUSES, EVOLUTIONS, ITEMS, ITEM_STARS, attackMaxLevel, evolutionOf, itemStepBonus, type AttackId, type BonusId, type ItemId } from '../src/config/augments.config';
import { POKEMON } from '../src/config/pokemon.config';
import { ROSTER } from '../src/config/roster';
import { ENEMIES } from '../src/config/enemies.config';
import { GAME } from '../src/config/game.config';
import { BOSSES } from '../src/config/waves.config';
import { MAPS } from '../src/config/maps.config';
import { ADVENTURE, LEAGUE, WORLDS, adventureMult, leagueReward, stageIndex, stageReward, waveMult, waveSize } from '../src/config/adventure.config';
import { badges, isLeagueUnlocked, isRevealed, isStageUnlocked, markRevealed, nextStage, pendingReveal, recordStageClear } from '../src/meta/adventure';
import { freshStats, save } from '../src/meta/save';
import { DIFFICULTIES, STEP_SECONDS, difficultyMultiplier } from '../src/config/difficulty.config';
import { TYPES, TYPE_MULT_MAX, typeMultiplier } from '../src/config/types.config';
import { computeAttackStats } from '../src/game/attacks/attackStats';
import { computeHit } from '../src/game/damage';
import { addModifiers, computePlayerStats, damageTaken, emptyModifiers, xpToNext } from '../src/game/stats';
import { availableOptions, describeModifiers, describeOption, itemTotal, pickChoices, type Loadout } from '../src/game/upgrades';
import { seededRng } from '../src/utils/random';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GACHA } from '../src/config/gacha.config';
import { drawPack } from '../src/meta/gacha';
import { POKEMON_LEVELS, gainPokemonXp, migrateOldLevel, pokemonXpTo, pokemonXpToNext, statsAtLevel } from '../src/config/progression.config';
import { TRAINING, trainingCost } from '../src/config/training.config';
import { trainingModifiers } from '../src/meta/training';
import { SHINY_COLORS } from '../src/config/shiny.data';
import { SHINY } from '../src/config/shiny.config';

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
    const base = POKEMON.salameche.stats;
    const mods = addModifiers(emptyModifiers(), itemStepBonus('baie_sitrus', 1), 2);
    expect(computePlayerStats(base, mods).maxHp).toBe(Math.round(base.hp * 1.3));
  });

  it('Dé Pipé : +1 projectile aux étoiles 1 et 3, +1 à l’évolution', () => {
    const mods = emptyModifiers();
    const counts: number[] = [];
    for (let l = 1; l <= 5; l++) {
      addModifiers(mods, itemStepBonus('de_pipe', l));
      counts.push(computePlayerStats(POKEMON.salameche.stats, mods).projectileBonus);
    }
    expect(counts).toEqual([1, 1, 2, 2, 2]);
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
    const lo: Loadout = { attacks: { flammeche: 1 }, items: {} };
    for (let seed = 1; seed < 50; seed++) {
      const choices = pickChoices(lo, 3, CTX, seededRng(seed));
      expect(choices).toHaveLength(3);
      expect(new Set(choices.map((c) => JSON.stringify(c))).size).toBe(3);
    }
  });

  it("le type du Pokémon joué n'influence pas les attaques proposées", () => {
    const lo: Loadout = { attacks: {}, items: {} };
    let feu = 0;
    let eau = 0;
    for (let seed = 1; seed < 4000; seed++) {
      for (const c of pickChoices(lo, 3, CTX, seededRng(seed))) {
        if (c.kind === 'attack-new' && c.id === 'flammeche') feu++;
        if (c.kind === 'attack-new' && c.id === 'bulles_d_o') eau++;
      }
    }
    expect(feu / eau).toBeGreaterThan(0.8);
    expect(feu / eau).toBeLessThan(1.25);
  });

  it('4 attaques au maximum par partie', () => {
    expect(GAME.maxAttacks).toBe(4);
    const lo: Loadout = { attacks: { flammeche: 1, eclair: 1, surf: 1, meteores: 1 }, items: {} };
    expect(availableOptions(lo).some((o) => o.kind === 'attack-new')).toBe(false);
  });

  it('6 objets différents au maximum par partie', () => {
    expect(GAME.maxItems).toBe(6);
    const six = Object.fromEntries((Object.keys(ITEMS) as ItemId[]).slice(0, 6).map((id) => [id, 1]));
    expect(availableOptions({ attacks: {}, items: six }).some((o) => o.kind === 'item-new')).toBe(false);
    const five = Object.fromEntries((Object.keys(ITEMS) as ItemId[]).slice(0, 5).map((id) => [id, 1]));
    expect(availableOptions({ attacks: {}, items: five }).some((o) => o.kind === 'item-new')).toBe(true);
  });

  it('bonus de fin légers et sans limite, cadence au plus ×3 (entraînement × partie)', () => {
    expect(BONUSES.force.mods?.damagePct).toBeLessThanOrEqual(0.02);
    const attacks = Object.fromEntries(EVOLUTIONS.slice(0, GAME.maxAttacks).map((e) => [e.to, 1]));
    const items = Object.fromEntries((Object.keys(ITEMS) as ItemId[]).slice(0, GAME.maxItems).map((id) => [id, ITEM_STARS + 1]));
    const rng = seededRng(7);
    let stats = 0;
    for (let i = 0; i < 200; i++) for (const c of pickChoices({ attacks, items }, 3, CTX, rng)) if (c.kind === 'bonus' && BONUSES[c.id].mods) stats++;
    // environ la moitié des choix de fin sont des bonus de stat
    expect(stats).toBeGreaterThan(200);
    expect(stats).toBeLessThan(450);
    const mods = emptyModifiers();
    mods.cooldownPct = 2;
    expect(computePlayerStats(POKEMON.salameche.stats, mods).cooldownMult).toBeCloseTo(1 / 3);
    // entraînement complet + prestige 10 (−60 %, ×2,5) : sous le plafond, les objets de cadence servent encore
    const meta = emptyModifiers();
    meta.metaCooldownPct = 0.6;
    expect(computePlayerStats(POKEMON.salameche.stats, meta).cooldownMult).toBeCloseTo(0.4);
    meta.cooldownPct = 0.1;
    expect(computePlayerStats(POKEMON.salameche.stats, meta).cooldownMult).toBeCloseTo(0.36);
    meta.cooldownPct = 0.4;
    expect(computePlayerStats(POKEMON.salameche.stats, meta).cooldownMult).toBeCloseTo(1 / 3);
  });

  it('les ennemis vont un peu plus vite avec la difficulté (plafonné), les boss attaquent plus souvent', async () => {
    const { difficultySpeed, bossTempo, MAX_SPEED_BONUS } = await import('../src/config/difficulty.config');
    const { adventureMult } = await import('../src/config/adventure.config');
    for (const d of Object.values(DIFFICULTIES)) {
      expect(difficultySpeed(d, 0)).toBe(1);
      expect(difficultySpeed(d, 1)).toBeGreaterThan(1);
      expect(difficultySpeed(d, 120)).toBeCloseTo(1 + MAX_SPEED_BONUS);
    }
    expect(difficultySpeed(DIFFICULTIES.facile, 5)).toBeLessThan(difficultySpeed(DIFFICULTIES.difficile, 5));
    expect(bossTempo(0)).toEqual({ speed: 1, attack: 1 });
    expect(bossTempo(2).attack).toBeGreaterThan(bossTempo(1).attack);
    expect(bossTempo(50).speed).toBeLessThanOrEqual(1.3);
    expect(bossTempo(50).attack).toBeLessThanOrEqual(1.5);
    expect(adventureMult(0).speed).toBe(1);
    expect(adventureMult(100).speed).toBeGreaterThan(1);
    expect(adventureMult(1000).speed).toBeLessThanOrEqual(1.35);
    expect(adventureMult(1000).bossAttack).toBeLessThanOrEqual(1.6);
  });

  it("une attaque au niveau max propose son évolution max, sans objet requis, puis l'originale disparaît", () => {
    const lo: Loadout = { attacks: { flammeche: attackMaxLevel('flammeche') }, items: {} };
    expect(availableOptions(lo)).toContainEqual({ kind: 'attack-evolve', id: 'flammeche', to: 'lance_flammes' });
    const after: Loadout = { attacks: { lance_flammes: 1 }, items: {} };
    const opts = availableOptions(after);
    expect(opts.some((o) => 'id' in o && (o.id === 'flammeche' || o.id === 'lance_flammes'))).toBe(false);
  });

  it("un objet monte de 1 à 5 étoiles, puis évolue à la 6e fois, puis n'est plus proposé", () => {
    expect(availableOptions({ attacks: {}, items: { aimant: 4 } })).toContainEqual({ kind: 'item-up', id: 'aimant', toStars: 5 });
    expect(availableOptions({ attacks: {}, items: { aimant: 5 } })).toContainEqual({ kind: 'item-evolve', id: 'aimant' });
    expect(availableOptions({ attacks: {}, items: { aimant: 6 } }).some((o) => 'id' in o && o.id === 'aimant')).toBe(false);
  });

  it("l'évolution max d'un objet s'ajoute aux 5 étoiles", () => {
    expect(itemTotal('bandeau_choix', 5).damagePct).toBeCloseTo(0.5);
    expect(itemTotal('bandeau_choix', 6).damagePct).toBeCloseTo(0.85);
    expect(itemTotal('de_pipe', 5).projectileBonus).toBe(2);
    expect(itemTotal('de_pipe', 6).projectileBonus).toBe(3);
    expect(describeModifiers(itemTotal('bandeau_choix', 6))).toEqual(['+85 % dégâts']);
  });

  it('propose des bonus quand tout est au maximum', () => {
    const attacks = Object.fromEntries(EVOLUTIONS.slice(0, GAME.maxAttacks).map((e) => [e.to, 1]));
    const items = Object.fromEntries((Object.keys(ITEMS) as ItemId[]).slice(0, GAME.maxItems).map((id) => [id, ITEM_STARS + 1]));
    // tirage au hasard : 3 bonus différents, surtout des stats et des potions, rarement une Bourse
    const rng = seededRng(3);
    const n: Record<string, number> = { stat: 0, potion: 0, coins: 0, hyper: 0, petite: 0 };
    for (let i = 0; i < 3000; i++) {
      const choices = pickChoices({ attacks, items }, 3, CTX, rng);
      expect(choices).toHaveLength(3);
      expect(choices.every((c) => c.kind === 'bonus')).toBe(true);
      const ids = choices.map((c) => (c.kind === 'bonus' ? c.id : 'pieces'));
      expect(new Set(ids).size).toBe(3);
      for (const id of ids) {
        const b = BONUSES[id];
        if (b.mods) n.stat++;
        else if (b.heal) n.potion++;
        else n.coins++;
        if (id === 'hyper_potion') n.hyper++;
        if (id === 'potion') n.petite++;
      }
    }
    expect(n.coins).toBeLessThan(n.potion);
    expect(n.potion).toBeLessThan(n.stat);
    expect(n.coins).toBeGreaterThan(0);
    // l'Hyper Potion est plus rare que la Potion
    expect(n.hyper).toBeLessThan(n.petite);
    expect(BONUSES.pieces.coins).toBe(10);
  });

  it('les bonus sortent rarement avant, un peu plus avec de la Chance', () => {
    const lo = { attacks: { flammeche: 1 }, items: {} } as Loadout;
    const rate = (luck: number) => {
      const rng = seededRng(7);
      let n = 0;
      for (let i = 0; i < 3000; i++) n += pickChoices(lo, 3, { luck }, rng).filter((c) => c.kind === 'bonus').length;
      return n / 9000;
    };
    const base = rate(0);
    expect(base).toBeGreaterThan(0);
    expect(base).toBeLessThan(0.03);
    expect(rate(6)).toBeGreaterThan(base * 2);
  });
});

describe('roster', () => {
  it('les Pokémon des générations 1 à 5 (sauf Scorplane), numéros uniques, sprites présents', async () => {
    const { existsSync } = await import('node:fs');
    const list = Object.values(POKEMON);
    expect(list).toHaveLength(648);
    expect(new Set(list.map((p) => p.dex)).size).toBe(list.length);
    // n° 207 (Scorplane) : pas d'image fournie
    for (let d = 1; d <= 649; d++) if (d !== 207) expect(list.some((p) => p.dex === d), `n° ${d}`).toBe(true);
    expect(ROSTER.filter((p) => p.generation === 1)).toHaveLength(151);
    expect(ROSTER.filter((p) => p.generation === 2)).toHaveLength(99);
    expect(ROSTER.filter((p) => p.generation === 3)).toHaveLength(135);
    expect(ROSTER.filter((p) => p.generation === 4)).toHaveLength(107);
    expect(ROSTER.filter((p) => p.generation === 5)).toHaveLength(156);
    for (const id of ['victini', 'kyurem', 'keldeo', 'meloetta', 'genesect'] as const) expect(POKEMON[id].rarity, id).toBe('secret');
    for (const id of ['cobaltium', 'terrakium', 'viridium', 'boreas', 'fulguris', 'reshiram', 'zekrom', 'demeteros'] as const) expect(POKEMON[id].rarity, id).toBe('legendaire');
    for (const id of ['arceus', 'darkrai', 'cresselia', 'crehelf', 'crefollet', 'crefadet'] as const) expect(POKEMON[id].rarity, id).toBe('secret');
    for (const id of ['dialga', 'palkia', 'giratina', 'heatran', 'regigigas', 'phione', 'manaphy', 'shaymin'] as const) expect(POKEMON[id].rarity, id).toBe('legendaire');
    expect(POKEMON.deoxys.rarity).toBe('secret');
    expect(POKEMON.jirachi.rarity).toBe('secret');
    for (const p of list) expect(existsSync(`public/${p.sprite}`), p.sprite).toBe(true);
  });

  it("l'attaque signature dépend du type principal", () => {
    const SIG: Record<string, string> = {
      feu: 'flammeche', eau: 'bulles_d_o', plante: 'tranch_herbe', electrik: 'eclair', psy: 'choc_mental', spectre: 'ball_ombre',
      glace: 'laser_glace', roche: 'piege_de_roc', dragon: 'draco_meteore', normal: 'meteores', poison: 'detritus',
      insecte: 'double_dard', combat: 'poing_karate', sol: 'os_merang', vol: 'tornade',
      acier: 'griffe_acier', tenebres: 'tranche_nuit',
    };
    for (const p of Object.values(POKEMON)) {
      const main = p.types[0] === 'normal' && p.types[1] ? p.types[1] : p.types[0];
      expect(p.signature, p.name).toBe(SIG[main]);
      expect(ATTACKS[p.signature].learnable, p.name).toBe(true);
    }
    for (const id of Object.values(SIG)) expect(ATTACKS).toHaveProperty(id);
  });

  it('Mew et Mewtwo sont secrets, les oiseaux légendaires', () => {
    expect(POKEMON.mew.rarity).toBe('secret');
    expect(POKEMON.mewtwo.rarity).toBe('secret');
    for (const id of ['artikodin', 'electhor', 'sulfura'] as const) expect(POKEMON[id].rarity).toBe('legendaire');
  });
});

describe('mode Survie', () => {
  it('les 40 cartes (8 par région) ont la même chance', async () => {
    const { REGION_MAPS } = await import('../src/config/maps.config');
    const w = Object.values(MAPS).map((m) => m.weight);
    expect(w).toHaveLength(40);
    for (const x of w) expect(x / w.reduce((a, b) => a + b, 0)).toBeCloseTo(1 / 40);
    expect(new Set(Object.values(REGION_MAPS).flat()).size).toBe(40);
    for (const ids of Object.values(REGION_MAPS)) expect(ids).toHaveLength(8);
  });
  it('la difficulté monte de Facile à Impossible', () => {
    const { facile, moyen, difficile, impossible } = DIFFICULTIES;
    for (const k of ['hpMult', 'damageMult', 'bossHpMult', 'bossDamageMult', 'coinMult', 'stepBonus', 'bossGrowth', 'speedPerStep'] as const) {
      expect(facile[k]).toBeLessThan(moyen[k]);
      expect(moyen[k]).toBeLessThan(difficile[k]);
      expect(difficile[k]).toBeLessThan(impossible[k]);
    }
  });
  it('Survie : les pièces suivent un débit par minute, et la difficulté pèse lourd', async () => {
    const { ECONOMY } = await import('../src/config/economy.config');
    const SC = ECONOMY.survivalCoins;
    const at = (m: number) => SC.perMinute * m + (SC.perMinuteGrowth * m * m) / 2;
    // Facile, 15 min : quelques centaines de pièces (avant : des milliers)
    expect(at(15)).toBeGreaterThan(200);
    expect(at(15)).toBeLessThan(700);
    const { facile, moyen, difficile } = DIFFICULTIES;
    expect(moyen.coinMult).toBeGreaterThanOrEqual(facile.coinMult * 2);
    expect(difficile.coinMult).toBeGreaterThanOrEqual(facile.coinMult * 3);
  });
  it('le multiplicateur de difficulté monte toutes les 30 secondes, sans limite', () => {
    const { facile, moyen, difficile } = DIFFICULTIES;
    expect(STEP_SECONDS).toBe(30);
    expect(difficultyMultiplier(facile, 0)).toBe(1);
    expect(difficultyMultiplier(facile, 0.45)).toBe(1);
    expect(difficultyMultiplier(facile, 0.5)).toBe(1.1);
    expect(difficultyMultiplier(facile, 1)).toBe(1.2);
    expect(difficultyMultiplier(moyen, 0.5)).toBe(1.15);
    expect(difficultyMultiplier(moyen, 1)).toBe(1.3);
    expect(difficultyMultiplier(difficile, 0.5)).toBe(1.22);
    expect(difficultyMultiplier(difficile, 1)).toBe(1.44);
    expect(difficultyMultiplier(facile, 10)).toBe(3);
    // toujours plus dur : avec le temps, et de Facile à Difficile
    for (let m = 0; m < 60; m += 1) {
      for (const d of [facile, moyen, difficile]) expect(difficultyMultiplier(d, m + 1)).toBeGreaterThan(difficultyMultiplier(d, m));
      expect(difficultyMultiplier(facile, m) * facile.hpMult).toBeLessThan(difficultyMultiplier(moyen, m) * moyen.hpMult);
      expect(difficultyMultiplier(moyen, m) * moyen.hpMult).toBeLessThan(difficultyMultiplier(difficile, m) * difficile.hpMult);
    }
  });
  it('le boss est plus fort que le mini-boss et arrive deux fois moins souvent', () => {
    expect(BOSSES.boss.hp).toBeGreaterThan(BOSSES.mini.hp);
    expect(BOSSES.boss.damage).toBeGreaterThan(BOSSES.mini.damage);
    expect(BOSSES.boss.everyMinutes).toBe(BOSSES.mini.everyMinutes * 2);
  });
});

describe('mode Aventure', () => {
  it('8 mondes de 10 étapes, des boss et des Pokémon qui existent', () => {
    expect(WORLDS).toHaveLength(8);
    expect(new Set(WORLDS.map((w) => w.map)).size).toBe(8);
    for (const w of WORLDS) {
      expect(MAPS).toHaveProperty(w.map);
      for (const id of [...w.bosses.flat().filter((x) => x !== null), w.mini, w.final]) expect(ENEMIES, id!).toHaveProperty(id!);
    }
    expect(LEAGUE.levels).toHaveLength(5);
    for (const l of LEAGUE.levels) for (const id of [l.guard, l.champion]) expect(ENEMIES, id).toHaveProperty(id);
    expect(ADVENTURE.rounds).toBe(20);
    expect(ADVENTURE.microRound).toBe(10);
  });
  it('nombre de Pokémon sauvages : une seule courbe, toujours plus à chaque monde et à la Ligue, de Kanto 1-1 au Maître d’Unys Hardcore', () => {
    const regions = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unys'] as const;
    // toute l'Aventure dans l'ordre où on la joue
    const path = [false, true].flatMap((hard) =>
      regions.flatMap((region) => [
        ...Array.from({ length: 80 }, (_, i) => ({ region, hard, world: Math.floor(i / 10) + 1, stage: (i % 10) + 1, league: 0 })),
        ...Array.from({ length: 5 }, (_, i) => ({ region, hard, world: 0, stage: 0, league: i + 1 })),
      ]),
    );
    expect(path).toHaveLength(850);
    for (let i = 1; i < path.length; i++) {
      const step = waveMult(path[i]) - waveMult(path[i - 1]);
      expect(step, `étape ${i}`).toBeGreaterThan(0);
      expect(step, `saut ${i}`).toBeLessThan(0.05); // fluide : pas de saut
    }
    // d'un monde au suivant (ou à la Ligue), on voit vraiment plus de Pokémon à la fin de l'étape
    const starts = path.filter((x) => x.stage === 1 || x.league === 1);
    for (let i = 1; i < starts.length; i++) expect(waveSize(19, starts[i])).toBeGreaterThan(waveSize(19, starts[i - 1]));
    expect(waveSize(1, path[0])).toBe(ADVENTURE.waveBase);
    expect(waveMult(path[425])).toBeCloseTo(3, 1); // le Hardcore commence à ×3
    expect(waveSize(ADVENTURE.rounds, path[200])).toBe(0);
  });
  it('la difficulté et les récompenses montent au fil de l’aventure, la Ligue est la plus dure', () => {
    let prev = adventureMult(-1);
    for (let w = 1; w <= 8; w++) {
      for (let st = 1; st <= 10; st++) {
        const m = adventureMult(stageIndex(w, st));
        expect(m.hp).toBeGreaterThan(prev.hp);
        expect(m.damage).toBeGreaterThan(prev.damage);
        prev = m;
      }
    }
    expect(adventureMult(LEAGUE.firstStage).hp).toBeGreaterThan(adventureMult(stageIndex(8, 10)).hp);
    expect(adventureMult(0, 20).hp).toBeGreaterThan(adventureMult(0, 1).hp);
    expect(stageReward(2, 1, true)).toBeGreaterThan(stageReward(1, 1, true));
    expect(stageReward(1, 10, true)).toBeGreaterThan(stageReward(1, 9, true));
    expect(stageReward(1, 1, false)).toBeLessThan(stageReward(1, 1, true));
  });
  it('les récompenses sont des chiffres ronds', () => {
    const all: number[] = [];
    for (let w = 1; w <= 8; w++) for (let st = 1; st <= 10; st++) all.push(stageReward(w, st, true), stageReward(w, st, false));
    for (let l = 1; l <= 5; l++) all.push(leagueReward(l, true), leagueReward(l, false));
    for (const r of all) {
      expect(r % 10).toBe(0);
      if (r >= 500) expect(r % 50).toBe(0);
    }
  });
  it('les pièces augmentent de monde en monde et d\'étape en étape, plus pour les boss', () => {
    for (let w = 1; w <= 8; w++) {
      for (let st = 2; st <= 10; st++) if (st !== 6) expect(stageReward(w, st, true)).toBeGreaterThan(stageReward(w, st - 1, true));
      expect(stageReward(w, 5, true)).toBeGreaterThan(stageReward(w, 9, true));
      if (w > 1) for (let st = 1; st <= 10; st++) expect(stageReward(w, st, true)).toBeGreaterThan(stageReward(w - 1, st, true));
    }
    expect([1, 2, 3, 4, 5].map((l) => leagueReward(l, true))).toEqual([600, 800, 1000, 1200, 1800]);
  });
  it('déblocage : 1-1 dès le début, étape par étape, badge au boss, Ligue avec les 8 badges', () => {
    save.data.adventure = { cleared: {} };
    save.data.settings.debugUnlockAll = false;
    expect(isStageUnlocked(1, 1)).toBe(true);
    expect(isStageUnlocked(1, 2)).toBe(false);
    expect(isStageUnlocked(2, 1)).toBe(false);
    for (let st = 1; st <= 9; st++) recordStageClear(1, st);
    expect(isStageUnlocked(1, 10)).toBe(true);
    expect(isStageUnlocked(2, 1)).toBe(false);
    expect(recordStageClear(1, 10).badge).toBe(true);
    expect(recordStageClear(1, 10).badge).toBe(false); // rejouée : pas de 2e badge
    expect(badges()).toEqual([1]);
    expect(isStageUnlocked(2, 1)).toBe(true);
    expect(nextStage()).toEqual({ world: 2, stage: 1 });
    expect(isLeagueUnlocked()).toBe(false);
    for (let w = 2; w <= 8; w++) for (let st = 1; st <= 10; st++) recordStageClear(w, st);
    expect(isLeagueUnlocked()).toBe(true);
    save.data.adventure = { cleared: {} };
  });
});

describe('configuration', () => {
  it('les références entre fichiers de config sont valides', () => {
    for (const c of Object.values(POKEMON)) {
      expect(ATTACKS).toHaveProperty(c.signature);
      for (const t of c.types) expect(TYPES).toHaveProperty(t);
    }
    for (const id of Object.keys(ENEMIES)) expect(POKEMON, `ennemi ${id}`).toHaveProperty(id);
    for (const m of Object.values(MAPS)) {
      for (const e of m.pool) expect(ENEMIES).toHaveProperty(e.enemy);
      for (const b of [...m.miniBosses, ...m.bosses]) expect(ENEMIES).toHaveProperty(b);
      expect(m.pool.some((e) => e.fromMinute === 0)).toBe(true);
    }
    for (const evo of EVOLUTIONS) {
      expect(ATTACKS).toHaveProperty(evo.from);
      expect(ATTACKS[evo.to].learnable).toBe(false);
    }
    // chaque attaque normale a une évolution max, chaque évolution vient d'une attaque
    for (const id of Object.keys(ATTACKS) as AttackId[]) {
      if (ATTACKS[id].learnable) expect(evolutionOf(id), id).toBeDefined();
      else expect(EVOLUTIONS.some((e) => e.to === id), id).toBe(true);
    }
    for (const it of Object.values(ITEMS)) {
      for (const icon of [it.icon, it.evolution.icon]) expect(existsSync(`public/sprites/items/${icon}.png`), icon).toBe(true);
    }
    expect(Object.keys(BONUSES).length).toBeGreaterThanOrEqual(3);
    for (const b of Object.values(BONUSES)) expect(existsSync(`public/sprites/items/${b.icon}.png`), b.icon).toBe(true);
    expect(POKEMON).toHaveProperty(GAME.starterId);
  });
});

describe('gacha', () => {
  const candidates = Object.entries(POKEMON).map(([id, p]) => ({ id, rarity: p.rarity }));

  it('respecte les taux configurés (à 1 % près)', () => {
    const rng = seededRng(42);
    const counts: Record<string, number> = {};
    const N = 200000;
    let pity = 0;
    for (let i = 0; i < N; i++) {
      const { results, pity: p } = drawPack(1, 0, candidates, rng);
      pity = p;
      counts[results[0].rarity] = (counts[results[0].rarity] ?? 0) + 1;
    }
    void pity;
    for (const [r, rate] of Object.entries(GACHA.rates)) expect(Math.abs(((counts[r] ?? 0) / N) * 100 - rate), r).toBeLessThan(1);
  });

  it('pitié : Légendaire garanti au 60e tirage sans Légendaire', () => {
    const neverLucky = () => 0; // toujours la rareté la plus commune
    const { results, pity } = drawPack(1, GACHA.pityLegendary - 1, candidates, neverLucky);
    expect(results[0].rarity).toBe('legendaire');
    expect(results[0].guaranteed).toBe(true);
    expect(pity).toBe(0);
    expect(drawPack(1, 10, candidates, neverLucky).pity).toBe(11);
  });

  it('x10 : au moins un Rare garanti', () => {
    for (let seed = 1; seed < 300; seed++) {
      const { results } = drawPack(10, 0, candidates, seededRng(seed));
      expect(results).toHaveLength(10);
      expect(results.some((r) => ['rare', 'epique', 'legendaire', 'secret'].includes(r.rarity))).toBe(true);
    }
    expect(drawPack(10, 0, candidates, () => 0).results[9].rarity).toBe('rare');
  });

  it('les taux font 100 %', () => {
    expect(Object.values(GACHA.rates).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
  });
});

describe('niveaux des Pokémon', () => {
  it('100 niveaux gagnés à l’XP, courbe croissante, environ 100 000 XP en tout', () => {
    expect(POKEMON_LEVELS.maxLevel).toBe(100);
    for (let l = 2; l < 100; l++) expect(pokemonXpToNext(l)).toBeGreaterThan(pokemonXpToNext(l - 1));
    expect(pokemonXpToNext(100)).toBe(0);
    expect(pokemonXpTo(100)).toBeGreaterThan(80000);
    expect(pokemonXpTo(100)).toBeLessThan(130000);
    // gain d'XP : plusieurs niveaux d'un coup, jamais au-delà de 100
    expect(gainPokemonXp(1, 0, pokemonXpToNext(1))).toEqual({ level: 2, xp: 0 });
    expect(gainPokemonXp(1, 0, pokemonXpTo(10) + 5)).toEqual({ level: 10, xp: 5 });
    expect(gainPokemonXp(99, 0, 1e9)).toEqual({ level: 100, xp: 0 });
  });

  it('niveau 100 : le bonus de l’ancien niveau 10 (+54 %), la rareté garde son poids', () => {
    const s1 = statsAtLevel(POKEMON.pikachu.stats, 1);
    const s100 = statsAtLevel(POKEMON.pikachu.stats, 100);
    expect(s1).toEqual(POKEMON.pikachu.stats);
    expect(s100.attack / s1.attack).toBeCloseTo(1.54, 1);
    expect(s100.hp / s1.hp).toBeCloseTo(1.54, 1);
    for (let l = 2; l <= 100; l++) expect(statsAtLevel(POKEMON.pikachu.stats, l).hp).toBeGreaterThanOrEqual(statsAtLevel(POKEMON.pikachu.stats, l - 1).hp);
    // moyenne d'Attaque : un Secret niveau 1 au-dessus d'une Commune niveau 100
    const avg = (r: string) => {
      const l = ROSTER.filter((p) => p.rarity === r).map((p) => POKEMON[p.id as keyof typeof POKEMON].stats.attack);
      return l.reduce((a, b) => a + b, 0) / l.length;
    };
    expect(avg('secret')).toBeGreaterThan(avg('commune') * 1.54);
    // anciens niveaux : le 10 devient le 100
    expect(migrateOldLevel(1)).toBe(1);
    expect(migrateOldLevel(10)).toBe(100);
  });

  it('Super Bonbons : liés au Pokémon, XP fixe, au plus la moitié du chemin avec les doublons de l’ancien niveau 10', () => {
    const oldDuplicates = { commune: 34, peu_commune: 26, rare: 16, epique: 9, legendaire: 8, secret: 5 } as const;
    const C = POKEMON_LEVELS.candiesPerDuplicate;
    for (const [r, n] of Object.entries(oldDuplicates)) {
      const xp = n * C[r as keyof typeof oldDuplicates] * POKEMON_LEVELS.candyXp;
      // Communes à Rares : environ la moitié ; Épiques et plus (Légendaires garantis) : environ un tiers
      const [min, max] = ['commune', 'peu_commune', 'rare'].includes(r) ? [0.4, 0.6] : [0.25, 0.42];
      expect(xp / pokemonXpTo(100), r).toBeGreaterThan(min);
      expect(xp / pokemonXpTo(100), r).toBeLessThan(max);
    }
    // plus la rareté est haute, plus un doublon donne de bonbons
    const order = ['commune', 'peu_commune', 'rare', 'epique', 'legendaire', 'secret'] as const;
    for (let k = 1; k < order.length; k++) expect(C[order[k]]).toBeGreaterThan(C[order[k - 1]]);
    const owned = save.data.owned;
    save.data.owned = {};
    const coins = save.data.coins;
    expect(save.grant('pikachu')).toEqual({ candies: 0, coins: 0, newShiny: false });
    const c = POKEMON_LEVELS.candiesPerDuplicate[ROSTER.find((p) => p.id === 'pikachu')!.rarity];
    expect(save.grant('pikachu')).toEqual({ candies: c, coins: 0, newShiny: false });
    expect(save.data.owned.pikachu.candies).toBe(c);
    const fed = save.feedCandies('pikachu');
    expect(fed.used).toBe(c);
    expect(save.data.owned.pikachu.level).toBe(gainPokemonXp(1, 0, c * POKEMON_LEVELS.candyXp).level);
    // XP de combat
    const before = save.data.owned.pikachu.level;
    save.addPokemonXp('pikachu', 20000);
    expect(save.data.owned.pikachu.level).toBeGreaterThan(before);
    // niveau max, prestiges à passer : les bonbons (et ceux des doublons) sont gardés pour remonter
    save.addPokemonXp('pikachu', 1e9);
    expect(save.data.owned.pikachu.level).toBe(100);
    save.data.owned.pikachu.candies = 3;
    expect(save.feedCandies('pikachu').used).toBe(0);
    expect(save.grant('pikachu').candies).toBe(c);
    expect(save.data.owned.pikachu.candies).toBe(3 + c);
    // niveau max et prestiges finis : les bonbons et les doublons deviennent des pièces
    save.data.owned.pikachu.prestige = 5;
    const atMax = save.data.coins;
    save.data.owned.pikachu.candies = 3;
    expect(save.feedCandies('pikachu').used).toBe(0);
    // bonbons qui restent au niveau max : changés en pièces
    expect(save.data.owned.pikachu.candies).toBe(0);
    expect(save.data.coins).toBe(atMax + 3 * POKEMON_LEVELS.coinsPerCandyAtMax);
    expect(save.grant('pikachu')).toEqual({ candies: 0, coins: c * POKEMON_LEVELS.coinsPerCandyAtMax, newShiny: false });
    expect(save.data.coins).toBe(atMax + (3 + c) * POKEMON_LEVELS.coinsPerCandyAtMax);
    save.data.owned = owned;
    save.data.coins = coins;
  });
});

describe('shiny', () => {
  it('chaque Pokémon a ses couleurs shiny, qui ne touchent que des couleurs de son dessin', () => {
    for (const p of ROSTER) {
      const s = SHINY_COLORS[p.id];
      expect(s, p.id).toBeTruthy();
      expect(s.length % 12, p.id).toBe(0);
      expect(/^[0-9a-f]*$/.test(s), p.id).toBe(true);
    }
  });
  it('rares : 1 carte sur 500 au booster, 1 Pokémon sauvage sur 4096', () => {
    expect(SHINY.boosterRate).toBeCloseTo(1 / 500);
    expect(SHINY.enemyRate).toBeCloseTo(1 / 4096);
  });
  it('carte shiny : nouveau Pokémon en shiny, ou version shiny en plus ; on peut repasser en normal', () => {
    const owned = save.data.owned;
    save.data.owned = {};
    expect(save.grant('evoli', true)).toEqual({ candies: 0, coins: 0, newShiny: true });
    expect(save.hasShiny('evoli') && save.look('evoli') === 'shiny').toBe(true);
    save.grant('pikachu');
    expect(save.hasShiny('pikachu')).toBe(false);
    expect(save.grant('pikachu', true).newShiny).toBe(true);
    expect(save.grant('pikachu', true).newShiny).toBe(false); // déjà shiny : simple doublon
    expect(save.shinyCount()).toBe(2);
    save.setLook('pikachu', 'normal');
    expect(save.look('pikachu')).toBe('normal');
    expect(save.hasShiny('pikachu')).toBe(true);
    save.data.owned = owned;
  });
});

describe('entraînement', () => {
  it('coût croissant, rang max', () => {
    const c0 = trainingCost('attaque', 0)!;
    const c1 = trainingCost('attaque', 1)!;
    expect(c1).toBeGreaterThan(c0);
    expect(trainingCost('attaque', TRAINING.attaque.costs.length)).toBeNull();
  });

  it('les rangs donnent des bonus de stats et des relances', () => {
    expect(TRAINING).not.toHaveProperty('aimant');
    expect(TRAINING.chance.perRank).toEqual({ luck: 1 });
    for (const t of Object.values(TRAINING)) for (const c of t.costs) expect(c % 10, t.name).toBe(0);
    const { mods, rerolls } = trainingModifiers({ attaque: 3, defense: 2, relance: 2 });
    expect(mods.damagePct).toBeCloseTo(0.12);
    expect(mods.defensePct).toBeCloseTo(0.1);
    expect(rerolls).toBe(2);
    expect(computePlayerStats(POKEMON.pikachu.stats, mods).defense).toBeCloseTo(POKEMON.pikachu.stats.defense * 1.1);
  });
});

describe('capture : équité des tirages', () => {
  it.each([1, 2, 3, 4, 5])('booster génération %i : dans une même rareté, chaque Pokémon a la même chance (± 8 %)', (gen) => {
    const cands = ROSTER.filter((p) => p.generation === gen).map((p) => ({ id: p.id as string, rarity: p.rarity }));
    const rng = seededRng(2024 + gen);
    const counts: Record<string, number> = {};
    const perRarity: Record<string, number> = {};
    let pity = 0;
    for (let i = 0; i < 110000; i++) {
      const r = drawPack(10, pity, cands, rng);
      pity = r.pity;
      for (const x of r.results) {
        counts[x.id] = (counts[x.id] ?? 0) + 1;
        perRarity[x.rarity] = (perRarity[x.rarity] ?? 0) + 1;
      }
    }
    for (const rarity of Object.keys(GACHA.rates)) {
      const ids = cands.filter((c) => c.rarity === rarity).map((c) => c.id);
      if (!ids.length) continue;
      const expected = perRarity[rarity] / ids.length;
      for (const id of ids) expect(Math.abs(counts[id] / expected - 1), `${id} (${rarity})`).toBeLessThan(0.08);
    }
  }, 60000);
});

describe('dévoilement des îles et des étages', () => {
  it('une île débloquée reste sous les nuages jusqu’à son animation', () => {
    save.data.settings.debugUnlockAll = false;
    const cleared: Record<string, number> = {};
    for (let s = 1; s <= 10; s++) cleared[`1-${s}`] = 1;
    // ancienne sauvegarde (sans liste) : ce qui est débloqué est déjà dévoilé, pas d'animation
    save.data.adventure = { cleared: { ...cleared } };
    expect(pendingReveal('W2')).toBe(false);
    expect(isRevealed('W2')).toBe(true);
    // nouvelle partie : seule l'île 1 est dévoilée ; finir le monde 1 met l'île 2 en attente d'animation
    save.data.adventure = { cleared: { ...cleared }, revealed: ['W1'] };
    expect(pendingReveal('W2')).toBe(true);
    expect(isRevealed('W2')).toBe(false);
    expect(pendingReveal('W3')).toBe(false);
    markRevealed('W2');
    expect(pendingReveal('W2')).toBe(false);
    expect(isRevealed('W2')).toBe(true);
    // la Ligue : l'île dévoile aussi la 1re salle ; la 2e attend la victoire à la 1re
    for (let w = 1; w <= 8; w++) for (let s = 1; s <= 10; s++) save.data.adventure.cleared[`${w}-${s}`] = 1;
    expect(pendingReveal('LIGUE')).toBe(true);
    markRevealed('LIGUE');
    expect(isRevealed('L1')).toBe(true);
    expect(pendingReveal('L2')).toBe(false);
    save.data.adventure.cleared['L-1'] = 1;
    expect(pendingReveal('L2')).toBe(true);
  });
});

describe('quiz du premier Pokémon', () => {
  it('chaque Pokémon de départ peut être le résultat du quiz', async () => {
    const { QUIZ, STARTERS, quizResult } = await import('../src/config/quiz.config');
    const commons = STARTERS;
    for (const id of commons) expect(POKEMON[id].rarity, id).toBe('commune');
    const reached = new Set<string>();
    const n = QUIZ.length;
    for (let code = 0; code < 4 ** n; code++) {
      const choices = Array.from({ length: n }, (_, q) => Math.floor(code / 4 ** q) % 4);
      reached.add(quizResult(choices, commons, () => 0));
    }
    for (const id of commons) expect(reached.has(id), id).toBe(true);
  });
});

describe('musiques', () => {
  it('chaque monde et chaque membre de la Ligue a sa musique, bien écrite', async () => {
    const { TRACKS, noteFreq } = await import('../src/audio/music');
    for (const [id, m] of Object.entries(MAPS)) expect(TRACKS, id).toHaveProperty((m as { music?: string }).music ?? id);
    // chaque monde de chaque région a un thème qui lui est propre
    const worldTracks = Object.entries(MAPS).map(([id, m]) => (m as { music?: string }).music ?? id);
    expect(new Set(worldTracks).size).toBe(Object.keys(MAPS).length);
    for (let l = 1; l <= LEAGUE.levels.length; l++) expect(TRACKS).toHaveProperty(`league${l}`);
    const { REGIONS } = await import('../src/config/adventure.config');
    // Johto, Hoenn, Sinnoh et Unys : une musique propre à chaque combat de Ligue
    for (const r of ['johto', 'hoenn', 'sinnoh', 'unys'] as const) {
      const ids = REGIONS[r].league.map((L) => L.music);
      expect(new Set(ids).size, r).toBe(5);
      for (const id of ids) expect(TRACKS, `${r} : ${id}`).toHaveProperty(id!);
    }
    for (const [id, t] of Object.entries(TRACKS) as [string, { lead: string[]; bass: string[]; arp?: string[]; drums: string[] }][]) {
      for (const bar of [...t.lead, ...t.bass, ...(t.arp ?? []), ...t.drums]) expect(bar.trim().split(/\s+/).length, `${id} : « ${bar} »`).toBe(8);
      for (const bar of [...t.lead, ...t.bass, ...(t.arp ?? [])])
        for (const n of bar.trim().split(/\s+/)) if (n !== '.' && n !== '-') expect(noteFreq(n), `${id} : ${n}`).toBeGreaterThan(20);
    }
  });
});

describe('comptes', () => {
  it('connexion : bon mot de passe, mauvais refusé, ancien mot de passe tronqué réparé', async () => {
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; }, clear: () => store.clear() };
    (globalThis as unknown as { localStorage: typeof ls }).localStorage = ls;
    const P = await import('../src/meta/profiles');
    await P.createProfile('Batox', 'sqzd1234R', false);
    expect(await P.login('batox', 'sqzd1234R')).toBe(P.saveKeyFor('Batox'));
    expect(await P.login('Batox', 'faux')).toBeNull();
    // compte créé pendant le bug : seuls les caractères non bloqués avaient été enregistrés
    await P.createProfile('Ami', 'pikachu', false);
    expect(await P.login('Ami', 'pikachu')).not.toBeNull();
    await P.createProfile('Vieux', 'pikachu'.replace(/[zqsdr1-4]/gi, ''), false);
    expect(await P.login('Vieux', 'pikachu')).not.toBeNull();
    await P.createProfile('Tronque', 'mot', false); // « mots » tapé, « s » bloqué
    expect(await P.login('Tronque', 'mots')).not.toBeNull();
    expect(await P.login('Tronque', 'mots')).not.toBeNull(); // réparé : le vrai mot de passe est enregistré
  });
});

describe('succès', () => {
  it('paliers bien formés : objectifs et récompenses croissants, autant de récompenses que de paliers', async () => {
    const { ACHIEVEMENTS } = await import('../src/config/achievements.config');
    const ids = new Set<string>();
    for (const f of ACHIEVEMENTS) {
      expect(ids.has(f.id), f.id).toBe(false);
      ids.add(f.id);
      expect(f.rewards.length, f.id).toBe(f.targets.length);
      for (let k = 1; k < f.targets.length; k++) {
        expect(f.targets[k], f.id).toBeGreaterThan(f.targets[k - 1]);
        expect(f.rewards[k], f.id).toBeGreaterThanOrEqual(f.rewards[k - 1]);
      }
      for (const r of f.rewards) expect(r % 10, f.id).toBe(0);
    }
  });
  it('statistiques de fin de partie, paliers, récupération des pièces, annonces', async () => {
    const A = await import('../src/meta/achievements');
    const { ACHIEVEMENTS } = await import('../src/config/achievements.config');
    const { freshStats } = await import('../src/meta/save');
    save.data.stats = freshStats();
    save.data.achievements = { claimed: {}, notified: {} };
    save.data.adventure = { cleared: {} };
    const kills = ACHIEVEMENTS.find((f) => f.id === 'kills')!;
    const facile = ACHIEVEMENTS.find((f) => f.id === 'survie_facile')!;
    A.recordRun({ kills: 1200, bossKills: 2, evolutions: 1, level: 12, survie: { difficulty: 'facile', seconds: 11 * 60 } });
    expect(save.data.stats.runs).toBe(1);
    expect(A.tierReached(kills)).toBe(2); // 500 et 1 000
    expect(A.tierReached(facile)).toBe(2); // 5 et 10 min
    const news = A.takeNewlyReached();
    expect(news.some((n) => n.family.id === 'kills' && n.tier === 2)).toBe(true);
    expect(A.takeNewlyReached()).toHaveLength(0); // annoncé une seule fois
    const before = save.data.coins;
    expect(A.claim(kills)).toBe(100);
    expect(A.claim(kills)).toBe(200);
    expect(A.claim(kills)).toBe(0); // palier 3 pas atteint
    expect(save.data.coins).toBe(before + 300);
    // un meilleur temps ne baisse jamais
    A.recordRun({ kills: 0, bossKills: 0, evolutions: 0, level: 1, survie: { difficulty: 'facile', seconds: 60 } });
    expect(save.data.stats.survie.facile).toBe(11 * 60);
    // monde 1 : moitié puis badge
    const m1 = ACHIEVEMENTS.find((f) => f.id === 'monde_1')!;
    for (let st = 1; st <= 5; st++) save.data.adventure.cleared[`1-${st}`] = 1;
    expect(A.tierReached(m1)).toBe(1);
    for (let st = 6; st <= 10; st++) save.data.adventure.cleared[`1-${st}`] = 1;
    expect(A.tierReached(m1)).toBe(2);
    expect(A.claimAll()).toBeGreaterThan(0);
    expect(A.claimableCount()).toBe(0);
  });
});

describe('visite guidée', () => {
  it('chaque étape a un titre, un texte, et vise une zone connue du menu', async () => {
    const { tutorialSteps } = await import('../src/config/tutorial.config');
    const steps = tutorialSteps('Carapuce', { move: 'ZQSD', choices: '1 à 4', reroll: 'R', pause: 'Échap' });
    const scenes = ['Adventure', 'Setup', 'Collection', 'Gacha', 'Training', 'Achievements', 'Settings'];
    expect(steps.length).toBeGreaterThanOrEqual(8);
    for (const s of steps) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.text.length).toBeGreaterThan(20);
      expect(s.text).not.toMatch(/undefined|NaN/);
      if (s.target?.startsWith('entry:')) expect(scenes).toContain(s.target.slice(6));
    }
    // tous les écrans du menu sont expliqués
    for (const sc of scenes) expect(steps.some((s) => s.target === `entry:${sc}`)).toBe(true);
  });
});

describe('capture : vérification complète des taux (Pokémon réels du jeu)', () => {
  it('chaque rareté a des Pokémon (sinon ses chances passeraient aux autres)', async () => {
    const { ROSTER } = await import('../src/config/roster');
    for (const r of Object.keys(GACHA.rates)) expect(ROSTER.some((p) => p.rarity === r), r).toBe(true);
  });

  it('un tirage simple suit les taux affichés (500 000 tirages)', async () => {
    const { ROSTER } = await import('../src/config/roster');
    const cands = ROSTER.map((p) => ({ id: p.id, rarity: p.rarity }));
    const rng = seededRng(7);
    const N = 500_000;
    const counts: Record<string, number> = {};
    for (let i = 0; i < N; i++) {
      const r = drawPack(1, 0, cands, rng).results[0].rarity; // pitié à 0 : le taux « de base »
      counts[r] = (counts[r] ?? 0) + 1;
    }
    for (const [r, rate] of Object.entries(GACHA.rates)) {
      const got = ((counts[r] ?? 0) / N) * 100;
      // marge : 5 écarts-types
      const tol = 5 * 100 * Math.sqrt((rate / 100) * (1 - rate / 100) / N);
      expect(Math.abs(got - rate), `${r} : ${got.toFixed(3)} % au lieu de ${rate} %`).toBeLessThan(tol);
    }
  }, 60000);

  it('en jeu réel (x1 et x10, pitié conservée) : un Légendaire tous les 60 tirages pile, même si un autre est tombé avant, toujours un Rare par x10', async () => {
    const { ROSTER } = await import('../src/config/roster');
    const cands = ROSTER.map((p) => ({ id: p.id, rarity: p.rarity }));
    const rng = seededRng(99);
    const rank = (r: string) => ['commune', 'peu_commune', 'rare', 'epique', 'legendaire', 'secret'].indexOf(r);
    let pity = 0;
    let streak = 0;
    let maxStreak = 0;
    let total = 0;
    let legendOrBetter = 0;
    let lucky = 0;
    for (let i = 0; i < 60000; i++) {
      const n = rng() < 0.5 ? 1 : 10;
      const { results, pity: p } = drawPack(n, pity, cands, rng);
      if (n === 10) expect(results.some((x) => rank(x.rarity) >= rank('rare'))).toBe(true);
      for (const x of results) {
        total++;
        // compteur fixe : le 60e, 120e… tirage est toujours un Légendaire garanti
        if (total % GACHA.pityLegendary === 0) expect(x.rarity === 'legendaire' && x.guaranteed).toBe(true);
        if (rank(x.rarity) >= rank('legendaire')) {
          legendOrBetter++;
          if (total % GACHA.pityLegendary !== 0) lucky++;
          streak = 0;
        } else maxStreak = Math.max(maxStreak, ++streak);
      }
      // un Légendaire tombé par chance ne remet pas le compteur à zéro
      expect(p).toBe(total % GACHA.pityLegendary);
      pity = p;
    }
    expect(lucky).toBeGreaterThan(0);
    expect(maxStreak).toBeLessThanOrEqual(GACHA.pityLegendary - 1);
    // avec la garantie fixe, Légendaire + Secret sortent environ 3 % + 1/60 ≈ 4,6 % du temps
    const eff = (legendOrBetter / total) * 100;
    expect(eff).toBeGreaterThan(GACHA.rates.legendaire + GACHA.rates.secret);
    expect(eff).toBeLessThan(5.2);
  }, 60000);
});

describe('connexion persistante', () => {
  it('on reste connecté sur l’appareil (même navigateur fermé) jusqu’à « Se déconnecter »', async () => {
    const mk = () => {
      const store = new Map<string, string>();
      return { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; }, clear: () => store.clear() };
    };
    const g = globalThis as unknown as { localStorage: ReturnType<typeof mk>; sessionStorage: ReturnType<typeof mk> };
    g.localStorage = mk();
    g.sessionStorage = mk();
    const P = await import('../src/meta/profiles');
    await P.createProfile('Sacha', 'pika', false);
    // « Rester connecté » coché : navigateur fermé puis rouvert, la connexion est gardée
    P.setCurrentPlayer('Sacha', true);
    expect(P.sessionRemembered()).toBe(true);
    g.sessionStorage = mk();
    expect(P.sessionProfile()).toBe('Sacha');
    // décoché : la connexion ne dure que le temps de l'onglet
    P.setCurrentPlayer('Sacha', false);
    expect(P.sessionRemembered()).toBe(false);
    expect(P.sessionProfile()).toBe('Sacha');
    g.sessionStorage = mk();
    expect(P.sessionProfile()).toBeNull();
    // ancienne connexion gardée seulement dans l'onglet : toujours reconnue
    g.localStorage.removeItem('poke-survivor-session');
    g.sessionStorage.setItem('poke-survivor-session', 'Sacha');
    expect(P.sessionProfile()).toBe('Sacha');
    // se déconnecter
    P.setCurrentPlayer(null);
    expect(P.sessionProfile()).toBeNull();
  });

  it('code de sauvegarde : le compte et sa partie se retrouvent ailleurs, avec le mot de passe', async () => {
    const mk = () => {
      const store = new Map<string, string>();
      return { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; }, clear: () => store.clear() };
    };
    const g = globalThis as unknown as { localStorage: ReturnType<typeof mk>; sessionStorage: ReturnType<typeof mk> };
    g.localStorage = mk();
    g.sessionStorage = mk();
    const P = await import('../src/meta/profiles');
    await P.createProfile('Ondine', 'staross', false);
    g.localStorage.setItem(P.saveKeyFor('Ondine'), JSON.stringify({ coins: 4321 }));
    const code = P.exportAccount('Ondine')!;
    expect(code.startsWith('PSV1-')).toBe(true);
    // autre navigateur : rien n'existe
    g.localStorage = mk();
    expect((await P.importAccount('nimporte quoi', 'staross')).ok).toBe(false);
    expect((await P.importAccount(code, 'faux')).ok).toBe(false);
    const r = await P.importAccount(code, 'staross');
    expect(r).toEqual({ ok: true, name: 'Ondine' });
    expect(JSON.parse(g.localStorage.getItem(P.saveKeyFor('Ondine'))!).coins).toBe(4321);
    expect(await P.login('Ondine', 'staross')).toBe(P.saveKeyFor('Ondine'));
    // déjà là : il faut confirmer le remplacement
    const again = await P.importAccount(code, 'staross');
    expect(again.ok).toBe(false);
    expect(!again.ok && again.exists).toBe(true);
    expect((await P.importAccount(code, 'staross', true)).ok).toBe(true);
    // changer de mot de passe
    expect(await P.changePassword('Ondine', 'faux', 'cascade')).not.toBeNull();
    expect(await P.changePassword('Ondine', 'staross', 'cascade')).toBeNull();
    expect(await P.login('Ondine', 'staross')).toBeNull();
    expect(await P.login('Ondine', 'cascade')).toBe(P.saveKeyFor('Ondine'));
  });
});

describe('V1', () => {
  it('la partie de test « Batox » repart de zéro, les autres comptes ne bougent pas', () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const full = JSON.stringify({ coins: 50000, owned: { mew: { level: 10, fragments: 0 } }, selected: 'mew', starterChosen: true, settings: { debugUnlockAll: true } });
    store.set('poke-survivor-save:batox', full);
    store.set('poke-survivor-save:ami', full);
    save.load('poke-survivor-save:batox');
    expect(save.data.coins).toBe(0);
    expect(save.data.starterChosen).toBe(false);
    expect(save.data.settings.debugUnlockAll).toBe(false);
    // la nouvelle partie est gardée ensuite
    save.data.coins = 123;
    save.write();
    save.load('poke-survivor-save:batox');
    expect(save.data.coins).toBe(123);
    // un ancien onglet réécrit l'ancienne partie (sans la marque V1) : elle est de nouveau effacée
    store.set('poke-survivor-save:batox', full);
    save.load('poke-survivor-save:batox');
    expect(save.data.coins).toBe(0);
    // un autre compte garde sa partie
    save.load('poke-survivor-save:ami');
    expect(save.data.coins).toBe(50000);
    // le réglage « Tout débloquer » des Paramètres est gardé tel quel
    expect(save.data.settings.debugUnlockAll).toBe(true);
    // niveaux 1-10 passés à 1-100 une seule fois : Mew niveau 10 devient niveau 100
    expect(save.data.owned.mew).toEqual({ level: 100, xp: 0, candies: 0 });
    expect(save.data.levels100).toBe(true);
    save.data.owned.mew.level = 7;
    save.write();
    save.load('poke-survivor-save:ami');
    expect(save.data.owned.mew.level).toBe(7);
    // fragments en réserve : convertis en Super Bonbons (10 fragments = 2 doublons)
    store.set('poke-survivor-save:vieux', JSON.stringify({ v1: true, owned: { pikachu: { level: 3, fragments: 10 } }, selected: 'pikachu', starterChosen: true }));
    save.load('poke-survivor-save:vieux');
    const r = ROSTER.find((p) => p.id === 'pikachu')!.rarity;
    expect(save.data.owned.pikachu).toEqual({ level: 23, xp: 0, candies: 2 * POKEMON_LEVELS.candiesPerDuplicate[r] });
    save.unload();
  });
});

describe('régions de l’Aventure', () => {
  it('Kanto, Johto, Hoenn : 8 mondes, une Ligue de 5, uniquement des Pokémon de leur génération', async () => {
    const { REGIONS, stageBosses } = await import('../src/config/adventure.config');
    const { REGION_MAPS, getMap } = await import('../src/config/maps.config');
    const { bossKit } = await import('../src/config/bossKits.config');
    const gen = (id: string) => ROSTER.find((p) => p.id === id)!.generation;
    for (const [r, R] of Object.entries(REGIONS)) {
      expect(R.worlds.map((w) => w.map), r).toEqual(REGION_MAPS[r as keyof typeof REGION_MAPS]);
      expect(R.league, r).toHaveLength(5);
      const ids: string[] = [];
      R.worlds.forEach((w, wi) => {
        const m = getMap(w.map);
        ids.push(...m.pool.map((e) => e.enemy), ...m.miniBosses, ...m.bosses, w.mini, w.final);
        const count = new Map<string, number>();
        for (let st = 1; st <= 10; st++) {
          const b = stageBosses(wi + 1, st, r as 'kanto');
          ids.push(b.guard, b.boss);
          count.set(b.guard, (count.get(b.guard) ?? 0) + 1);
          count.set(b.boss, (count.get(b.boss) ?? 0) + 1);
          expect(b.guard, `${w.map} ${st}`).not.toBe(b.boss);
          expect(ENEMIES, b.boss).toHaveProperty(b.boss);
          if (st > 1) expect(b.boss, `${w.map} ${st}`).not.toBe(stageBosses(wi + 1, st - 1, r as 'kanto').boss);
          expect(['charge', 'leap', 'spin']).toContain(bossKit(b.guard).contact);
        }
        for (const [id, n] of count) expect(n, `${w.map} : ${id}`).toBeLessThanOrEqual(2);
        expect(count.size, w.map).toBeGreaterThanOrEqual(9);
      });
      for (const L of R.league) {
        const m = getMap(L.map);
        ids.push(L.guard, L.champion, ...m.pool.map((e) => e.enemy));
        if (r !== 'kanto') expect(m.look, L.map).toBeTruthy();
      }
      for (const id of ids) {
        expect(ENEMIES, `${r} : ${id}`).toHaveProperty(id);
        expect(gen(id), `${r} : ${id}`).toBe(R.generation);
      }
      // chaque Pokémon de la génération apparaît quelque part dans sa région
      for (const p of ROSTER.filter((x) => x.generation === R.generation)) expect(ids, `${r} : ${p.id} absent`).toContain(p.id);
      // un Pokémon sauvage n'a jamais les stats de remplacement des boss (1 PV)
      for (const w of R.worlds) for (const e of getMap(w.map).pool) expect(ENEMIES[e.enemy as keyof typeof ENEMIES].hp, e.enemy).toBeGreaterThan(1);
      for (const L of R.league) for (const e of getMap(L.map).pool) expect(ENEMIES[e.enemy as keyof typeof ENEMIES].hp, e.enemy).toBeGreaterThan(1);
    }
  });
  it('Johto s’ouvre avec le Maître de Kanto, Hoenn avec celui de Johto ; chaque région a ses clés', async () => {
    const { REGIONS, leagueIndex } = await import('../src/config/adventure.config');
    const A = await import('../src/meta/adventure');
    save.data.settings.debugUnlockAll = false;
    save.data.adventure = { cleared: {}, revealed: [] };
    expect(A.isRegionUnlocked('kanto')).toBe(true);
    expect(A.isRegionUnlocked('johto')).toBe(false);
    expect(A.isStageUnlocked(1, 1, 'johto')).toBe(false);
    save.data.adventure.cleared['L-5'] = 1;
    expect(A.isRegionUnlocked('johto')).toBe(true);
    expect(A.isStageUnlocked(1, 1, 'johto')).toBe(true);
    expect(A.pendingReveal(A.worldReveal(1, 'johto'))).toBe(true);
    expect(A.isRegionUnlocked('hoenn')).toBe(false);
    const r = A.recordStageClear(1, 1, 'johto');
    expect(save.data.adventure.cleared['J1-1']).toBe(1);
    expect(r.reward).toBeGreaterThan(stageReward(1, 1, true));
    expect(A.isStageUnlocked(1, 2, 'johto')).toBe(true);
    expect(A.isStageUnlocked(1, 2)).toBe(false);
    for (let w = 1; w <= 8; w++) save.data.adventure.cleared[`J${w}-10`] = 1;
    expect(A.badges('johto')).toHaveLength(8);
    expect(A.isLeagueUnlocked('johto')).toBe(true);
    expect(A.isLeagueUnlocked('kanto')).toBe(false);
    save.data.adventure.cleared[`JL-${REGIONS.johto.league.length}`] = 1;
    expect(A.isRegionUnlocked('hoenn')).toBe(true);
    // la difficulté et les pièces montent d'une région à l'autre
    expect(stageIndex(1, 1, 'johto')).toBeGreaterThan(stageIndex(1, 1));
    expect(stageIndex(1, 1, 'hoenn')).toBeGreaterThan(stageIndex(1, 1, 'johto'));
    for (const reg of ['johto', 'hoenn', 'sinnoh', 'unys'] as const)
      for (let w = 1; w <= 8; w++) for (let st = 1; st <= 10; st++) expect(stageReward(w, st, true, reg) % 10).toBe(0);
    // Unys s'ouvre avec le Maître de Sinnoh, après Hoenn ; sa difficulté démarre sous la Ligue de Sinnoh
    expect(A.isRegionUnlocked('unys')).toBe(false);
    save.data.adventure.cleared[`SL-${REGIONS.sinnoh.league.length}`] = 1;
    expect(A.isRegionUnlocked('unys')).toBe(true);
    expect(A.recordStageClear(1, 1, 'unys').reward).toBeGreaterThan(stageReward(1, 1, true, 'sinnoh'));
    expect(save.data.adventure.cleared['U1-1']).toBe(1);
    expect(stageIndex(1, 1, 'unys')).toBeGreaterThan(stageIndex(1, 1, 'sinnoh'));
    expect(stageIndex(1, 1, 'unys')).toBeLessThan(leagueIndex(5, 'sinnoh'));
    save.data.adventure = { cleared: {} };
  });
});

describe('boss des étapes', () => {
  it('chaque monde : 10 étapes, boss différents d’une étape à l’autre, aucun plus de 2 fois, des attaques pour chacun', async () => {
    const { stageBosses } = await import('../src/config/adventure.config');
    const { bossKit } = await import('../src/config/bossKits.config');
    for (const [wi, w] of WORLDS.entries()) {
      expect(w.bosses, w.map).toHaveLength(10);
      expect(w.bosses[ADVENTURE.miniStage - 1][1], w.map).toBeNull();
      expect(w.bosses[ADVENTURE.finalStage - 1][1], w.map).toBeNull();
      const count = new Map<string, number>();
      const add = (id: string) => count.set(id, (count.get(id) ?? 0) + 1);
      for (let s = 1; s <= 10; s++) {
        const b = stageBosses(wi + 1, s);
        add(b.guard);
        add(b.boss);
        expect(b.guard, `${w.map} ${s}`).not.toBe(b.boss);
        expect(POKEMON, b.guard).toHaveProperty(b.guard);
        expect(ENEMIES, b.boss).toHaveProperty(b.boss);
        expect(b.rank).toBe(s === 10 ? 'boss' : s === 5 ? 'mini' : 'micro');
        if (s > 1) expect(b.boss, `${w.map} ${s}`).not.toBe(stageBosses(wi + 1, s - 1).boss);
        const k = bossKit(b.guard);
        expect(['charge', 'leap', 'spin']).toContain(k.contact);
        expect(['circles', 'ring', 'rain', 'cross', 'nova', 'line', 'beam', 'vortex', 'summon', 'cage']).toContain(k.zone);
      }
      for (const [id, n] of count) expect(n, `${w.map} : ${id}`).toBeLessThanOrEqual(2);
      // au moins 9 Pokémon différents par monde
      expect(count.size, w.map).toBeGreaterThanOrEqual(9);
    }
  });
});

describe('prestiges et niveaux de joueur', () => {
  it('Impossible : plus dur que Difficile, rapporte plus de pièces et d\'XP', () => {
    const { difficile, impossible } = DIFFICULTIES;
    expect(impossible.hpMult).toBeGreaterThan(difficile.hpMult);
    expect(impossible.coinMult).toBeGreaterThan(difficile.coinMult);
    expect(impossible.xpMult).toBeGreaterThan(difficile.xpMult);
    expect(freshStats().survie).toHaveProperty('impossible');
  });

  it('prestige de l\'entraînement : seulement quand tout est au max, remet à zéro, bonus permanent, prix plus élevés', async () => {
    const { TRAINING_PRESTIGE, trainingCostAt } = await import('../src/config/training.config');
    const T = await import('../src/meta/training');
    save.data.training = {};
    save.data.trainingPrestige = 0;
    expect(T.canPrestigeTraining()).toBe(false);
    for (const id of Object.keys(TRAINING) as (keyof typeof TRAINING)[]) save.data.training[id] = TRAINING[id].costs.length;
    expect(T.maxedTrainings()).toBe(Object.keys(TRAINING).length);
    expect(T.canPrestigeTraining()).toBe(true);
    const fullDamage = T.trainingModifiers().mods.damagePct;
    expect(T.prestigeTraining()).toBe(true);
    expect(T.trainingPrestige()).toBe(1);
    expect(save.data.training).toEqual({});
    // bonus permanent appliqué en partie, même sans aucune amélioration achetée
    expect(T.allTrainingModifiers().mods.damagePct).toBeCloseTo(fullDamage / 10);
    // au prestige 10 : exactement un entraînement complet, dans chaque catégorie
    const full = T.trainingModifiers(Object.fromEntries(Object.keys(TRAINING).map((id) => [id, TRAINING[id as keyof typeof TRAINING].costs.length])));
    const p10 = T.prestigeModifiers(TRAINING_PRESTIGE.max);
    for (const [k, v] of Object.entries(full.mods)) expect(p10.mods[k as keyof typeof p10.mods], k).toBeCloseTo(v as number);
    expect(p10.rerolls).toBe(full.rerolls);
    expect(T.prestigeModifiers(5).mods.maxHpPct).toBeCloseTo(full.mods.maxHpPct / 2);
    // prix : montent à chaque prestige, chiffres ronds
    for (let p = 0; p < TRAINING_PRESTIGE.max; p++) expect(trainingCostAt('attaque', 9, p + 1)!).toBeGreaterThan(trainingCostAt('attaque', 9, p)!);
    for (let p = 0; p <= TRAINING_PRESTIGE.max; p++) expect(trainingCostAt('attaque', 3, p)! % 10).toBe(0);
    // le dernier prestige ne se dépasse pas
    save.data.trainingPrestige = TRAINING_PRESTIGE.max;
    for (const id of Object.keys(TRAINING) as (keyof typeof TRAINING)[]) save.data.training[id] = TRAINING[id].costs.length;
    expect(T.canPrestigeTraining()).toBe(false);
    save.data.training = {};
    save.data.trainingPrestige = 0;
  });

  it('niveaux de joueur : 100 niveaux × 10 prestiges, récompenses à chaque niveau, boosters tous les 5', async () => {
    const { PLAYER, levelReward, xpPerPrestige, xpToNext: toNext } = await import('../src/config/player.config');
    const Pm = await import('../src/meta/player');
    expect(PLAYER.levels * PLAYER.prestiges).toBe(1000);
    // les premiers niveaux vont vite, les derniers demandent plus
    expect(toNext(1)).toBeLessThan(toNext(50));
    expect(toNext(100)).toBeLessThan(1000);
    // récompenses d'un prestige : 20 boosters (dont Épique, Légendaire et Secret aux paliers)
    const boosters = Array.from({ length: 100 }, (_, i) => levelReward(i + 1, 0).booster).filter(Boolean);
    expect(boosters).toHaveLength(20);
    expect(levelReward(25, 0).booster).toBe('epique');
    expect(levelReward(45, 0).booster).toBe('classique');
    expect(levelReward(50, 0).booster).toBe('legendaire');
    expect(levelReward(55, 0).booster).toBe('epique');
    expect(levelReward(90, 0).booster).toBe('legendaire');
    expect(boosters.filter((b) => b === 'legendaire')).toHaveLength(5);
    expect(boosters.filter((b) => b === 'epique')).toHaveLength(6);
    expect(levelReward(100, 0).booster).toBe('secret');
    expect(levelReward(7, 0).booster).toBeNull();
    expect(levelReward(10, 5).gold).toBeGreaterThan(levelReward(10, 0).gold);
    // XP : une partie de Survie de 15 min en Moyen fait passer quelques niveaux au début
    const xp15 = Pm.survivalXp(15, 'moyen', 2000, 6);
    expect(xp15).toBeGreaterThan(500);
    expect(xpPerPrestige() / xp15).toBeGreaterThan(20);
    expect(xpPerPrestige() / xp15).toBeLessThan(120);
    expect(Pm.survivalXp(15, 'impossible', 2000, 6)).toBeGreaterThan(xp15);
    // une étape d'Aventure perdue rapporte moins qu'une victoire
    const a = { region: 'kanto' as const, world: 3, stage: 4, league: 0 };
    expect(Pm.adventureXp(a, true, 20, 500, 2)).toBeGreaterThan(Pm.adventureXp(a, false, 10, 500, 2));
    expect(Pm.adventureXp({ ...a, region: 'unys' }, true, 20, 500, 2)).toBeGreaterThan(Pm.adventureXp(a, true, 20, 500, 2));
    // gain d'XP : niveaux et prestiges ; les récompenses attendent d'être récupérées
    save.data.player = Pm.freshPlayer();
    save.data.rewardBoosters = {};
    const coins = save.data.coins;
    const g = Pm.addPlayerXp(toNext(1) + toNext(2) + toNext(3) + toNext(4) + 1);
    expect(g.after.level).toBe(5);
    expect(g.levelUps.map((u) => u.level)).toEqual([2, 3, 4, 5]);
    expect(save.data.coins).toBe(coins);
    expect(Pm.rewardBoosters().classique).toBe(0);
    expect(Pm.pendingSteps()).toEqual([1, 2, 3, 4]);
    // une case à la fois (dans n'importe quel ordre), puis « tout récupérer »
    const r3 = Pm.claimStep(3)!;
    expect(r3.level).toBe(4);
    expect(save.data.coins - coins).toBe(levelReward(4, 0).gold);
    expect(Pm.claimStep(3)).toBeNull();
    expect(Pm.claimStep(50)).toBeNull(); // pas encore débloquée
    expect(Pm.pendingSteps()).toEqual([1, 2, 4]);
    const all = Pm.claimAllSteps();
    expect(all.count).toBe(3);
    expect(save.data.coins - coins).toBe(g.levelUps.reduce((s, u) => s + u.gold, 0));
    expect(Pm.rewardBoosters().classique).toBe(1);
    expect(Pm.pendingRewardCount()).toBe(0);
    // tout un prestige d'un coup : prestige 1, niveau 1 ; le Secret du niveau 100 et le prestige sont à récupérer
    Pm.addPlayerXp(xpPerPrestige());
    expect(Pm.player().prestige).toBe(1);
    expect(Pm.rewardBoosters().secret).toBe(0);
    expect(Pm.stepReward(Pm.stepOf(1, 1))).toMatchObject({ prestigeUp: true, gold: PLAYER.prestigeGold });
    expect(Pm.pendingSteps()).toContain(Pm.stepOf(0, 100));
    expect(Pm.pendingSteps()).toContain(Pm.stepOf(1, 1));
    Pm.claimAllSteps();
    expect(Pm.rewardBoosters().secret).toBe(1);
    // fin des 1 000 niveaux : prestige 10, plus de niveau au-delà ; 1 000 récompenses en tout
    Pm.addPlayerXp(xpPerPrestige() * 20);
    expect(Pm.player().prestige).toBe(10);
    expect(Pm.playerMaxed()).toBe(true);
    expect(Pm.globalLevel()).toBe(1000);
    expect(Pm.rewardSteps()).toBe(Pm.REWARD_STEPS);
    const left = Pm.pendingRewardCount();
    expect(Pm.claimAllSteps().count).toBe(left);
    expect(Pm.pendingRewardCount()).toBe(0);
    const before = { ...Pm.player() };
    expect(Pm.addPlayerXp(5000).levelUps).toHaveLength(0);
    expect(Pm.player().level).toBe(before.level);
    // ancienne sauvegarde (sans repère) : les récompenses déjà atteintes comptent comme récupérées
    save.data.player = { level: 30, prestige: 2, xp: 0, totalXp: 99999 };
    expect(Pm.pendingRewardCount()).toBe(0);
    save.data.player = Pm.freshPlayer();
    save.data.rewardBoosters = {};
  });

  it('boosters gagnés : leur rareté est garantie et jamais dépassée, sans toucher à la pitié', async () => {
    const { REWARD_BOOSTERS, REWARD_BOOSTER_IDS } = await import('../src/config/player.config');
    const { drawRewardPack } = await import('../src/meta/gacha');
    const rng = seededRng(77);
    for (const gen of [1, 2, 3, 4, 5] as const) {
      const pool = ROSTER.filter((p) => p.generation === gen).map((p) => ({ id: p.id, rarity: p.rarity }));
      for (const B of REWARD_BOOSTER_IDS.map((id) => REWARD_BOOSTERS[id])) {
        let below = 0;
        for (let k = 0; k < 300; k++) {
          const results = drawRewardPack(B.cards, pool, B.rarity, rng);
          expect(results).toHaveLength(5);
          // au moins une carte de la rareté du booster, aucune au-dessus
          expect(results.some((r) => r.rarity === B.rarity), `${B.name} G${gen}`).toBe(true);
          for (const r of results) expect(RARITY_RANK(r.rarity), `${B.name} G${gen}`).toBeLessThanOrEqual(RARITY_RANK(B.rarity));
          below += results.filter((r) => RARITY_RANK(r.rarity) < RARITY_RANK(B.rarity)).length;
        }
        // les autres cartes restent aux taux normaux (surtout des raretés plus basses)
        expect(below, B.name).toBeGreaterThan(300 * 2);
      }
    }
  });
});

function RARITY_RANK(r: string): number {
  return ['commune', 'peu_commune', 'rare', 'epique', 'legendaire', 'secret'].indexOf(r);
}

describe('Aventure Hardcore', () => {
  it('s’ouvre avec le Maître d’Unys, garde sa propre progression et démarre plus fort', async () => {
    const C = await import('../src/config/adventure.config');
    const A = await import('../src/meta/adventure');
    const { REGION_IDS } = await import('../src/config/maps.config');
    const { adventureXp, rewardBoosters } = await import('../src/meta/player');
    save.data.settings.debugUnlockAll = false;
    save.data.settings.adventureMode = 'hardcore';
    save.data.adventure = { cleared: {}, revealed: [] };
    save.data.rewardBoosters = {};
    // pas encore débloqué : le mode reste Normal
    expect(A.isHardcoreUnlocked()).toBe(false);
    expect(A.adventureMode()).toBe('normal');
    expect(A.isRegionUnlocked('kanto', 'hardcore')).toBe(false);
    expect(A.isStageUnlocked(1, 1, 'kanto', 'hardcore')).toBe(false);
    save.data.adventure.cleared[`UL-${C.REGIONS.unys.league.length}`] = 1;
    expect(A.isHardcoreUnlocked()).toBe(true);
    expect(A.adventureMode()).toBe('hardcore');
    expect(A.pendingReveal(A.worldReveal(1, 'kanto', 'hardcore'))).toBe(true);
    expect(A.worldReveal(1, 'kanto', 'hardcore')).toBe('XW1');
    // Kanto Hardcore : clés à part (le Normal n'est pas touché, et inversement)
    expect(A.isStageUnlocked(1, 1)).toBe(true);
    expect(A.isStageUnlocked(1, 2)).toBe(false);
    save.data.adventure.cleared['1-1'] = 1;
    expect(A.isStageUnlocked(1, 2)).toBe(false);
    const first = A.recordStageClear(1, 1);
    expect(save.data.adventure.cleared['X1-1']).toBe(1);
    expect(first.reward).toBe(C.stageReward(1, 1, true, 'kanto', true));
    expect(first.reward).toBeGreaterThan(C.stageReward(1, 1, true, 'unys'));
    expect(first.booster).toBeNull();
    expect(A.isStageUnlocked(1, 2)).toBe(true);
    // boss de fin de monde : badge Hardcore + booster Épique, une seule fois
    for (let st = 2; st <= 9; st++) A.recordStageClear(1, st);
    const fin = A.recordStageClear(1, 10);
    expect(fin.badge).toBe(true);
    expect(fin.booster).toBe('epique');
    expect(A.recordStageClear(1, 10).booster).toBeNull();
    expect(rewardBoosters().epique).toBe(1);
    expect(A.badges('kanto', 'hardcore')).toEqual([1]);
    expect(A.badges('kanto', 'normal')).toEqual([]);
    // Ligue Hardcore : Conseils 4 = Légendaire, Maître = Secret, puis Johto Hardcore s'ouvre
    for (let w = 2; w <= 8; w++) save.data.adventure.cleared[`X${w}-10`] = 1;
    expect(A.isLeagueUnlocked('kanto', 'hardcore')).toBe(true);
    expect(A.isLeagueUnlocked('kanto', 'normal')).toBe(false);
    expect(A.recordLeagueClear(1).booster).toBe('legendaire');
    for (let l = 2; l <= 4; l++) A.recordLeagueClear(l);
    expect(A.isRegionUnlocked('johto', 'hardcore')).toBe(false);
    expect(A.recordLeagueClear(5).booster).toBe('secret');
    expect(A.isRegionUnlocked('johto', 'hardcore')).toBe(true);
    expect(A.isRegionUnlocked('johto', 'normal')).toBe(false);
    expect(rewardBoosters()).toMatchObject({ epique: 1, legendaire: 4, secret: 1 });
    // même croissance d'étape en étape, base plus haute ; Kanto Hardcore ne repart pas trop bas après Unys
    for (const r of REGION_IDS) {
      expect(C.stageIndex(3, 4, r, true) - C.stageIndex(3, 4, r)).toBe(C.HARDCORE.offset);
      expect(C.leagueIndex(5, r, true) - C.leagueIndex(5, r)).toBe(C.HARDCORE.offset);
      for (let w = 1; w <= 8; w++) for (let st = 1; st <= 10; st++) expect(C.stageReward(w, st, true, r, true) % 10).toBe(0);
    }
    const unysEnd = C.adventureMult(C.leagueIndex(5, 'unys')).hp;
    const hardStart = C.adventureMult(C.stageIndex(1, 1, 'kanto', true)).hp;
    expect(hardStart).toBeGreaterThan(C.adventureMult(C.stageIndex(1, 1, 'unys')).hp);
    expect(unysEnd / hardStart).toBeLessThan(1.5);
    // XP de joueur : plus qu'en Normal
    const a = { region: 'kanto' as const, world: 1, stage: 1, league: 0 };
    expect(adventureXp({ ...a, hard: true }, true, 20, 0, 0)).toBeGreaterThan(adventureXp({ ...a, region: 'unys' }, true, 20, 0, 0));
    // reveal : les clés Hardcore se lisent avec leur région
    A.markRevealed(A.leagueReveal('johto', 'hardcore'));
    expect(save.data.adventure.revealed).toContain('XJL1');
    save.data.settings.adventureMode = 'normal';
    save.data.adventure = { cleared: {} };
    save.data.rewardBoosters = {};
  });

  it('les succès Hardcore suivent les clés « X »', async () => {
    const { ACHIEVEMENTS } = await import('../src/config/achievements.config');
    const fams = ACHIEVEMENTS.filter((f) => f.region === 'hardcore');
    expect(fams).toHaveLength(6);
    const d = structuredClone(save.data);
    d.adventure = { cleared: { 'X1-10': 1, 'X2-10': 1, 'XL-1': 1, 'XJ1-10': 1, '3-10': 1 } };
    expect(fams.find((f) => f.id === 'hardcore_kanto')!.progress(d)).toBe(3);
    expect(fams.find((f) => f.id === 'hardcore_johto')!.progress(d)).toBe(1);
    expect(fams.find((f) => f.id === 'hardcore_badges')!.progress(d)).toBe(3);
    for (const f of fams) {
      expect(f.targets.length).toBe(f.rewards.length);
      if (f.tierDesc) expect(f.tierDesc.length).toBe(f.targets.length);
    }
  });
});

describe('boss : attaques et difficulté', () => {
  it("les boss de l'Aventure ont une attaque signature nommée, plus forte selon le rang", async () => {
    const { bossSignature } = await import('../src/config/bossKits.config');
    const { BOSSES } = await import('../src/config/waves.config');
    const src = readFileSync(resolve(__dirname, '../src/config/bossKits.config.ts'), 'utf8');
    const moves = new Set<string>();
    for (const id of Object.keys(POKEMON)) {
      const s = bossSignature(id);
      expect(s.name.length, id).toBeGreaterThan(2);
      moves.add(s.move);
    }
    // les 6 attaques signature servent toutes
    for (const m of ['meteor', 'spiral', 'shockwave', 'tornado', 'homing', 'grid']) expect(moves, m).toContain(m);
    // les Pokémon qui ont leur propre signature existent
    const block = src.slice(src.indexOf('SIGNATURE_BY_POKEMON'), src.indexOf('export function bossSignature'));
    for (const [, id] of block.matchAll(/^  (\w+): \{ move/gm)) expect(POKEMON, id).toHaveProperty(id);
    // boss d'étape < boss du milieu < boss de fin de monde < champion de la Ligue
    expect(BOSSES.micro.signatureLevel).toBe(0);
    expect(BOSSES.mini.signatureLevel).toBe(1);
    expect(BOSSES.boss.signatureLevel).toBe(2);
    expect(BOSSES.boss.enrage).toBe(true);
    expect(BOSSES.champion.signatureLevel).toBe(3);
    expect(BOSSES.champion.signatureEveryMs).toBeGreaterThan(0);
    expect(BOSSES.champion.enrage).toBeUndefined();
  });

  it('chaque boss a un kit selon son type ; les zones des rangs hauts sont plus fournies', async () => {
    const { bossKit } = await import('../src/config/bossKits.config');
    const { BOSSES } = await import('../src/config/waves.config');
    const zones = new Set<string>();
    for (const id of Object.keys(POKEMON)) {
      const k = bossKit(id, () => 0.3);
      zones.add(k.zone);
    }
    // les 10 attaques de zone servent toutes
    for (const z of ['circles', 'ring', 'rain', 'cross', 'nova', 'line', 'beam', 'vortex', 'summon', 'cage']) expect(zones, z).toContain(z);
    expect(BOSSES.champion.zoneBonus).toBeGreaterThan(BOSSES.boss.zoneBonus);
    expect(BOSSES.boss.zoneBonus).toBeGreaterThan(BOSSES.micro.zoneBonus);
    for (const r of Object.values(BOSSES)) expect(r.summonCount).toBeGreaterThan(0);
  });

  it('Ligue : chaque garde et chaque champion a sa propre signature, plus fournie pour les champions et les Maîtres', async () => {
    const { LEAGUE_BOSSES } = await import('../src/config/leagueBoss.config');
    const { REGIONS } = await import('../src/config/adventure.config');
    const names = new Set<string>();
    const gestures = new Set<string>();
    let n = 0;
    for (const R of Object.values(REGIONS)) {
      R.league.forEach((L, i) => {
        for (const [id, power] of [[L.guard, 1], [L.champion, i === 4 ? 3 : 2]] as const) {
          const d = LEAGUE_BOSSES[id]!;
          expect(d, id).toBeDefined();
          n++;
          names.add(d.name);
          const beats = d.beats(power);
          expect(beats.length, id).toBeGreaterThan(0);
          for (const b of beats) {
            gestures.add(b.do === 'lanes' ? `lanes-${b.kind}` : b.do);
            // annonce assez longue, rayons pas trop larges
            if ('delay' in b && b.delay) expect(b.delay, id).toBeGreaterThanOrEqual(900);
          }
          // les gardes restent simples, les champions enchaînent plusieurs gestes
          if (power === 1) expect(beats.length, id).toBeLessThanOrEqual(2);
          else expect(beats.length, id).toBeGreaterThanOrEqual(id === 'rayquaza' ? 1 : 2);
          // Maître : signature encore plus fournie en phase 2
          if (power === 3) expect(JSON.stringify(d.beats(4)), id).not.toBe(JSON.stringify(beats));
        }
      });
    }
    expect(n).toBe(50);
    expect(names.size).toBe(50);
    expect(Object.keys(LEAGUE_BOSSES).length).toBe(50);
    expect(gestures.size).toBeGreaterThanOrEqual(18);
  });

  it('Survie : de Facile à Impossible, tout monte ensemble ; les dégâts des boss montent moins vite que leurs PV', () => {
    const order = ['facile', 'moyen', 'difficile', 'impossible'] as const;
    for (let k = 1; k < order.length; k++) {
      const a = DIFFICULTIES[order[k - 1]];
      const b = DIFFICULTIES[order[k]];
      for (const key of ['hpMult', 'damageMult', 'stepBonus', 'bossGrowth', 'bossDamageGrowth', 'bossTempo', 'coinMult', 'xpMult'] as const) expect(b[key], `${order[k]} ${key}`).toBeGreaterThan(a[key]);
      expect(b.bossZoneBonus).toBeGreaterThanOrEqual(a.bossZoneBonus);
    }
    for (const d of Object.values(DIFFICULTIES)) expect(d.bossDamageGrowth).toBeLessThan(d.bossGrowth);
    // Impossible à 20 min : PV des sauvages autour de ×39, plus ×40+ comme avant
    expect(difficultyMultiplier(DIFFICULTIES.impossible, 20) * DIFFICULTIES.impossible.hpMult).toBeLessThan(42);
  });
});

describe('planche de dessins de la partie', () => {
  it('range tous les dessins sans chevauchement ni débordement, ou renonce s’ils ne tiennent pas', async () => {
    const { packBoxes } = await import('../src/utils/pack');
    const boxes = Array.from({ length: 120 }, (_, i) => ({ w: 6 + ((i * 37) % 90), h: 8 + ((i * 53) % 110) }));
    const pad = 2;
    const spots = packBoxes(boxes, 1024, 1024, pad)!;
    expect(spots).toHaveLength(boxes.length);
    boxes.forEach((a, i) => {
      const p = spots[i];
      expect(p.x).toBeGreaterThanOrEqual(pad);
      expect(p.y).toBeGreaterThanOrEqual(pad);
      expect(p.x + a.w + pad).toBeLessThanOrEqual(1024);
      expect(p.y + a.h + pad).toBeLessThanOrEqual(1024);
      for (let j = i + 1; j < boxes.length; j++) {
        const q = spots[j];
        const b = boxes[j];
        // au moins 2 marges entre deux dessins, dans un sens ou dans l'autre
        const apart = p.x + a.w + 2 * pad <= q.x || q.x + b.w + 2 * pad <= p.x || p.y + a.h + 2 * pad <= q.y || q.y + b.h + 2 * pad <= p.y;
        expect(apart).toBe(true);
      }
    });
    expect(packBoxes(boxes, 128, 128, pad)).toBeNull();
    expect(packBoxes([{ w: 200, h: 5 }], 128, 1024, pad)).toBeNull();
  });
});

describe('récompenses 7 jours et missions', () => {
  const load = async () => {
    const M = await import('../src/meta/missions');
    const C = await import('../src/config/missions.config');
    return { M, C };
  };
  /** Compte neuf (un Pokémon), sans mission en cours. */
  const reset = () => {
    save.data.missions = undefined;
    save.data.freeTraining = 0;
    save.data.coins = 0;
    save.data.owned = { carapuce: { level: 5, xp: 0, candies: 0 } };
    save.data.selected = 'carapuce';
    save.data.adventure = { cleared: {} };
    save.data.training = {};
    save.data.trainingPrestige = 0;
    save.data.rewardBoosters = {};
    save.data.player = undefined;
    save.data.stats = freshStats();
  };
  const finish = (list: { got: number; target: number }[]) => list.forEach((m) => (m.got = m.target));

  it('numéro de jour : change à minuit, un de plus chaque jour (même aux changements d’heure)', async () => {
    const { M } = await load();
    expect(M.dayNumber(new Date(2026, 11, 24, 0, 0))).toBe(M.dayNumber(new Date(2026, 11, 24, 23, 59)));
    for (let i = 0; i < 400; i++) expect(M.dayNumber(new Date(2026, 0, 1 + i + 1, 12)) - M.dayNumber(new Date(2026, 0, 1 + i, 12))).toBe(1);
  });

  it('7 jours : un par jour de connexion, un jour raté repart au jour 1, une nouvelle série suit le jour 7', async () => {
    const { M } = await load();
    reset();
    const T = M.dayNumber();
    expect(M.missions(T).login.step).toBe(1);
    expect(M.missions(T).login.step).toBe(1); // reconnecté le même jour
    expect(M.claimLogin(1)).toHaveLength(1);
    expect(save.data.coins).toBe(100);
    expect(M.claimLogin(1)).toHaveLength(0); // une seule fois
    expect(M.claimLogin(2)).toHaveLength(0); // pas encore
    for (let d = 2; d <= 7; d++) expect(M.missions(T + d - 1).login.step).toBe(d);
    // jour 8 : nouvelle série ; les jours 2 à 7 pas récupérés ont été versés, pas perdus
    const m = M.missions(T + 7);
    expect(m.login).toMatchObject({ step: 1, claimed: [] });
    expect(m.late!.length).toBe(7); // 6 jours, le 7e donne 2 récompenses
    expect(save.data.freeTraining).toBe(1);
    // un jour raté
    M.missions(T + 8);
    expect(m.login.step).toBe(2);
    M.missions(T + 10);
    expect(m.login.step).toBe(1);
  });

  it('horloge reculée : pas de récompense en plus ; horloge corrigée de loin : on repart d’aujourd’hui', async () => {
    const { M } = await load();
    reset();
    const T = M.dayNumber();
    M.missions(T);
    M.missions(T + 1);
    expect(M.missions(T).login.step).toBe(2);
    expect(M.missions(T + 1).login.step).toBe(2);
    M.missions(T + 40);
    const back = M.missions(T + 2);
    expect(back.login.step).toBe(1);
    expect(M.missions(T + 3).login.step).toBe(2);
    expect(M.monthEndsIn(back)).toBeGreaterThan(0);
    expect(M.monthEndsIn(back)).toBeLessThanOrEqual(30);
  });

  it('missions du jour : 4 différentes, renouvelées chaque jour, faisables avec un compte neuf', async () => {
    const { M, C } = await load();
    reset();
    const T = M.dayNumber();
    const seen = new Set<string>();
    for (let d = 0; d < 60; d++) {
      const list = M.missions(T + d).daily.list;
      expect(list).toHaveLength(C.DAILY_COUNT);
      expect(new Set(list.map((m) => m.id)).size).toBe(C.DAILY_COUNT);
      for (const m of list) {
        seen.add(m.id);
        expect(m.got).toBe(0);
        // rien d'impossible : ni Hardcore, ni Ligue, ni équipe avec un seul Pokémon
        expect(['hard', 'league', 'heroes']).not.toContain(m.id);
      }
    }
    expect(seen.size).toBeGreaterThan(8);
  });

  it('30 jours : une semaine s’ouvre tous les 7 jours, les anciennes restent faisables, tout repart au bout de 30 jours', async () => {
    const { M, C } = await load();
    reset();
    const T = M.dayNumber();
    const opened = Array.from({ length: 30 }, (_, d) => M.missions(T + d).month.weeks.length);
    expect([0, 6, 7, 13, 14, 20, 21, 29].map((d) => opened[d])).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    const m = M.missions(T + 29);
    for (const w of m.month.weeks) expect(new Set(w.list.map((x) => x.id)).size).toBe(C.WEEK_COUNT);
    // la même action compte pour la semaine 1 comme pour la semaine 4
    m.month.weeks[0].list[0] = { id: 'kills', target: 1000, got: 0 };
    m.month.weeks[3].list[0] = { id: 'kills', target: 3000, got: 0 };
    M.missionEvent({ kills: 1200 }, T + 29);
    expect(m.month.weeks[0].list[0].got).toBe(1000);
    expect(m.month.weeks[3].list[0].got).toBe(1200);
    const next = M.missions(T + 30);
    expect(next.month.start).toBe(T + 30);
    expect(next.month.weeks).toHaveLength(1);
    expect(next.month.weeks[0].list.every((x) => x.got === 0 || x.id === 'days')).toBe(true);
  });

  it('avancement : cumul, meilleur résultat d’une partie, Pokémon différents, missions du jour comptées', async () => {
    const { M } = await load();
    reset();
    const T = M.dayNumber();
    const m = M.missions(T);
    m.daily.list = [
      { id: 'level', target: 20, got: 0 },
      { id: 'runs', target: 2, got: 0 },
      { id: 'heroes', target: 2, got: 0 },
    ];
    m.month.weeks[0].list[0] = { id: 'dailies', target: 5, got: 0 };
    M.missionEvent({ level: 12, runs: 1, hero: 'carapuce' }, T);
    M.missionEvent({ level: 9, runs: 1, hero: 'carapuce' }, T);
    expect(m.daily.list.map((x) => x.got)).toEqual([12, 2, 1]);
    M.missionEvent({ level: 30, runs: 1, hero: 'pikachu' }, T);
    expect(m.daily.list.map((x) => x.got)).toEqual([20, 2, 2]);
    expect(m.month.weeks[0].list[0].got).toBe(3);
  });

  it('récupérer : une seule fois, bonus quand tout est fini, grand prix avec un shiny après les 4 semaines', async () => {
    const { M, C } = await load();
    reset();
    const now = M.dayNumber();
    const m = M.missions(now);
    expect(M.claimDaily(0)).toHaveLength(0);
    expect(M.claimDaily('bonus')).toHaveLength(0);
    finish(m.daily.list);
    expect(M.dailyPending(m)).toBe(C.DAILY_COUNT + 1);
    for (let i = 0; i < C.DAILY_COUNT; i++) expect(M.claimDaily(i)).toHaveLength(1);
    expect(M.claimDaily(0)).toHaveLength(0);
    expect(M.claimDaily('bonus')).toHaveLength(1);
    expect(M.claimDaily('bonus')).toHaveLength(0);
    expect(save.data.rewardBoosters!.classique).toBe(1);
    expect(save.data.owned.carapuce.candies).toBeGreaterThan(0);
    // les 4 semaines : on recule le début du cycle de 21 jours
    m.month.start = now - 21;
    M.missions(now);
    m.daily.day = now;
    expect(m.month.weeks).toHaveLength(4);
    expect(M.claimMonth()).toHaveLength(0);
    for (const w of m.month.weeks) finish(w.list);
    for (let k = 1; k <= 4; k++) {
      for (let i = 0; i < C.WEEK_COUNT; i++) expect(M.claimWeek(k, i)).toHaveLength(1);
      expect(M.claimWeek(k, 'bonus').length).toBeGreaterThan(0);
    }
    const prize = M.claimMonth();
    const shiny = prize.find((g) => g.shiny)!.shiny!;
    expect(save.hasShiny(shiny)).toBe(true);
    expect(M.claimMonth()).toHaveLength(0);
    expect(M.monthPending(m)).toBe(0);
    expect(save.data.freeTraining).toBe(4 + 2);
  });

  it('rang de récompenses : lu dans les succès d’Aventure, et des récompenses qui montent avec lui', async () => {
    const { M, C } = await load();
    const { REGIONS, HARDCORE } = await import('../src/config/adventure.config');
    const { REGION_IDS } = await import('../src/config/maps.config');
    const { ACHIEVEMENTS } = await import('../src/config/achievements.config');
    void HARDCORE;
    reset();
    expect(M.rewardRank()).toBe(1);
    const ranks: number[] = [];
    for (const pre of ['', 'X'])
      for (const r of REGION_IDS) {
        const R = REGIONS[r];
        R.worlds.forEach((_, w) => { for (let s = 1; s <= 10; s++) save.data.adventure.cleared[`${pre}${R.prefix}${w + 1}-${s}`] = 1; });
        R.league.forEach((_, l) => (save.data.adventure.cleared[`${pre}${R.prefix}L-${l + 1}`] = 1));
        ranks.push(M.rewardRank());
      }
    expect(ranks.slice(0, 5)).toEqual([3, 4, 5, 6, 7]); // Kanto, Johto, Hoenn, Sinnoh, Unys
    for (let i = 1; i < ranks.length; i++) expect(ranks[i]).toBeGreaterThanOrEqual(ranks[i - 1]);
    expect(ranks[9]).toBe(C.MAX_RANK);
    const f = ACHIEVEMENTS.find((a) => a.id === 'rang_missions')!;
    expect(f.progress(save.data)).toBe(C.RANKS.tiers[C.MAX_RANK - 1]);
    const value = (list: { kind: string; n: number }[]) => list.filter((r) => r.kind !== 'booster').reduce((t, r) => t + r.n, 0);
    for (let k = 2; k <= C.MAX_RANK; k++) {
      for (let d = 1; d <= 7; d++) expect(value(C.loginReward(d, k))).toBeGreaterThanOrEqual(value(C.loginReward(d, k - 1)));
      for (let i = 0; i < 5; i++) expect(value(C.weekReward(1, i, k))).toBeGreaterThanOrEqual(value(C.weekReward(1, i, k - 1)));
      for (const m of C.MISSIONS) if (m.weekly) expect(C.missionTarget(m, k, 1)).toBeGreaterThanOrEqual(C.missionTarget(m, k - 1, 1));
    }
    // un joueur qui a tout fini peut encore recevoir des missions
    save.data.missions = undefined;
    expect(M.missions(M.dayNumber()).daily.list).toHaveLength(C.DAILY_COUNT);
  });

  it('niveau d’entraînement gratuit : un rang sans pièces, seulement s’il en reste', async () => {
    const T = await import('../src/meta/training');
    reset();
    expect(T.applyFreeTraining('attaque')).toBe(false);
    save.data.freeTraining = 1;
    expect(T.applyFreeTraining('attaque')).toBe(true);
    expect(T.trainingRank('attaque')).toBe(1);
    expect(save.data.coins).toBe(0);
    expect(T.freeTraining()).toBe(0);
    save.data.freeTraining = 1;
    save.data.training.attaque = TRAINING.attaque.costs.length;
    expect(T.applyFreeTraining('attaque')).toBe(false);
    expect(T.freeTraining()).toBe(1);
  });

  it('visite guidée : les 7 jours, les 30 jours et les missions du jour sont expliqués', async () => {
    const { tutorialSteps } = await import('../src/config/tutorial.config');
    const targets = tutorialSteps('Carapuce', { move: 'ZQSD', choices: '1 à 4', reroll: 'R', pause: 'Échap' }).map((s) => s.target);
    for (const t of ['icon:login', 'icon:month', 'icon:daily']) expect(targets).toContain(t);
  });
});

describe('version 1.2', () => {
  const keep = <T>(fn: () => T): T => {
    const { owned, coins, selected } = save.data;
    try {
      return fn();
    } finally {
      Object.assign(save.data, { owned, coins, selected });
    }
  };

  it('prestiges : au niveau 100 seulement, retour au niveau 1, attaque de base puis apparences, 5 au plus', async () => {
    const { MAX_POKEMON_PRESTIGE, startAttackLevel } = await import('../src/config/prestige.config');
    expect(MAX_POKEMON_PRESTIGE).toBe(5);
    expect([0, 1, 2, 3, 4, 5].map(startAttackLevel)).toEqual([1, 2, 3, 3, 4, 4]);
    keep(() => {
      save.data.owned = { pikachu: { level: 99, xp: 0, candies: 7, shiny: true, shinyOn: true } };
      expect(save.prestigeUp('pikachu')).toBe(false);
      const looks = ['shiny', 'shiny', 'obsidienne', 'obsidienne', 'prismatique'];
      for (let k = 1; k <= 5; k++) {
        save.data.owned.pikachu.level = 100;
        expect(save.canPrestige('pikachu')).toBe(true);
        expect(save.prestigeUp('pikachu')).toBe(true);
        expect(save.data.owned.pikachu).toMatchObject({ level: 1, xp: 0, candies: 7, prestige: k, shiny: true });
        expect(save.look('pikachu')).toBe(looks[k - 1]);
        expect(save.hasLook('pikachu', 'obsidienne')).toBe(k >= 3);
        expect(save.hasLook('pikachu', 'prismatique')).toBe(k >= 5);
      }
      save.data.owned.pikachu.level = 100;
      expect(save.prestigeUp('pikachu')).toBe(false);
      expect(save.finished('pikachu')).toBe(true);
      for (const l of ['normal', 'shiny', 'obsidienne', 'prismatique'] as const) {
        save.setLook('pikachu', l);
        expect(save.look('pikachu')).toBe(l);
      }
    });
  });

  it('une apparence pas encore gagnée ne peut pas être choisie', () => {
    keep(() => {
      save.data.owned = { pikachu: { level: 100, xp: 0, candies: 0, prestige: 2 }, evoli: { level: 99, xp: 0, candies: 0 }, mew: { level: 100, xp: 0, candies: 0, prestige: 5 } };
      // pastille du menu : seul Pikachu peut passer un prestige
      expect(save.prestigeReady()).toBe(1);
      for (const l of ['shiny', 'obsidienne', 'prismatique'] as const) save.setLook('pikachu', l);
      expect(save.look('pikachu')).toBe('normal');
    });
  });

  it('succès : un prestige ne fait pas perdre le niveau 100 atteint', async () => {
    const { ACHIEVEMENTS } = await import('../src/config/achievements.config');
    keep(() => {
      save.data.owned = { pikachu: { level: 1, xp: 0, candies: 0, prestige: 1 } };
      expect(ACHIEVEMENTS.find((a) => a.id === 'pokemon_max')!.progress(save.data)).toBe(1);
      expect(ACHIEVEMENTS.find((a) => a.id === 'pokemon_niveau')!.progress(save.data)).toBe(100);
    });
  });

  it('Super Bonbons gagnés : au Pokémon choisi, même au niveau 100 ; à un autre quand il a fini ses prestiges', async () => {
    const { candyTarget } = await import('../src/meta/missions');
    keep(() => {
      save.data.owned = { pikachu: { level: 100, xp: 0, candies: 0 }, evoli: { level: 40, xp: 0, candies: 0 }, mew: { level: 100, xp: 0, candies: 0 } };
      save.data.selected = 'pikachu';
      expect(candyTarget()).toBe('pikachu');
      save.data.owned.pikachu.prestige = 5;
      expect(candyTarget()).toBe('evoli');
    });
  });

  it('cadeau de Noël : une seule fois par joueur, pendant les fêtes, contenu exact', async () => {
    const { claimGift, giftAvailable } = await import('../src/meta/gift');
    const { rewardBoosters } = await import('../src/meta/player');
    const D = save.data;
    const before = { coins: D.coins, gifts: D.gifts, free: D.freeTraining, player: D.player, boosters: D.rewardBoosters, owned: D.owned, selected: D.selected };
    Object.assign(D, { coins: 0, gifts: undefined, freeTraining: 0, player: undefined, rewardBoosters: {}, owned: { pikachu: { level: 5, xp: 0, candies: 0 } }, selected: 'pikachu' });
    const day = new Date(2026, 11, 25, 12);
    expect(giftAvailable(new Date(2026, 11, 20))).toBe(false);
    expect(giftAvailable(new Date(2027, 0, 10, 23))).toBe(true);
    expect(giftAvailable(new Date(2027, 0, 11))).toBe(false);
    const { missions } = await import('../src/meta/missions');
    const { useGiftPart } = await import('../src/meta/gift');
    const { applyFreeTraining } = await import('../src/meta/training');
    const { stats, training, missions: oldMissions } = D;
    D.stats = freshStats();
    D.training = {};
    D.missions = undefined;
    const M = missions();
    for (const id of ['training', 'coins', 'xp', 'cards']) M.daily.list.push({ id, target: 9999, got: 0 });
    const extra = () => M.daily.list.slice(-4).map((q) => q.got);
    expect(claimGift(day)).toHaveLength(5);
    // rien de tout ça ne fait avancer une mission ou un succès, même quand on s'en sert plus tard
    expect(D.stats.coinsEarned).toBe(0);
    expect(useGiftPart('booster')).toBe(true);
    expect(useGiftPart('booster')).toBe(false);
    for (let k = 0; k < 3; k++) expect(applyFreeTraining('attaque' as never)).toBe(true);
    expect(extra()).toEqual([0, 0, 0, 0]);
    // un niveau gratuit gagné autrement compte toujours
    D.freeTraining = 1;
    applyFreeTraining('attaque' as never);
    expect(extra()).toEqual([1, 0, 0, 0]);
    D.freeTraining = 3;
    Object.assign(D, { stats, training, missions: oldMissions, giftLeft: undefined });
    expect(D.coins).toBe(5000);
    expect(rewardBoosters().secret).toBe(1);
    expect(D.freeTraining).toBe(3);
    expect(D.player!.totalXp).toBe(1000);
    expect(D.owned.pikachu.candies).toBe(10);
    expect(giftAvailable(day)).toBe(false);
    expect(claimGift(day)).toEqual([]);
    expect(D.coins).toBe(5000);
    Object.assign(D, { coins: before.coins, gifts: before.gifts, freeTraining: before.free, player: before.player, rewardBoosters: before.boosters, owned: before.owned, selected: before.selected });
  });

  it('bonus passifs : chiffres ronds ou demis, les mêmes en Survie et en Aventure', () => {
    for (const [id, b] of Object.entries(BONUSES) as [BonusId, (typeof BONUSES)[BonusId]][]) {
      for (const [k, v] of Object.entries(b.mods ?? {}) as [string, number][]) {
        // régénération : par 10 s ; chance : en points ; le reste : en %
        const shown = k === 'regen' ? v * 10 : k === 'luck' ? v : v * 100;
        expect(shown * 2, id).toBeCloseTo(Math.round(shown * 2), 6);
        expect(shown, id).toBeGreaterThan(0);
      }
    }
    expect(describeOption({ kind: 'bonus', id: 'force' }).desc).toBe('+0,5 % dégâts');
    expect(describeOption({ kind: 'bonus', id: 'vitalite' }).desc).toBe('+1 % PV max');
  });

  it("niveaux en jeu : inchangés jusqu'au niveau 20, puis de plus en plus longs", () => {
    const { base, exponent, steepFrom } = GAME.xp;
    const old = (l: number) => Math.round(base * Math.pow(l, exponent));
    for (let l = 1; l <= steepFrom; l++) expect(Math.abs(xpToNext(l) - old(l)), `niveau ${l}`).toBeLessThanOrEqual(1);
    expect(xpToNext(40) / old(40)).toBeGreaterThan(2);
    expect(xpToNext(60) / old(60)).toBeGreaterThan(xpToNext(40) / old(40));
  });

  it("Feu d'Enfer et Feu Sacré n'existent plus, et la note de mise à jour est celle de la version du jeu", async () => {
    expect('feu_d_enfer' in ATTACKS || 'feu_sacre' in ATTACKS).toBe(false);
    const { VERSION, NEWS } = await import('../src/config/news.config');
    expect(JSON.parse(readFileSync('package.json', 'utf8')).version).toBe(`${VERSION}.0`);
    expect(NEWS.map((n) => n.version)).toEqual([VERSION, '1.4', '1.3', '1.2', '1.1']);
    for (const n of NEWS) expect(n.items.length).toBeLessThanOrEqual(7);
  });

  it('tutoriel : une étape explique les prestiges des Pokémon', async () => {
    const { tutorialSteps } = await import('../src/config/tutorial.config');
    const step = tutorialSteps('Pikachu', { move: '', choices: '', reroll: '', pause: '' }).find((x) => x.title === 'Prestiges des Pokémon');
    expect(step?.text).toContain('prestiges 1, 2 et 4');
    expect(step?.text).toContain('Obsidienne (prestige 3)');
  });
});

describe('événement de Noël « Booster en folie »', () => {
  const at = (m: number, d: number, h = 12) => vi.setSystemTime(new Date(m === 12 ? 2026 : 2027, m - 1, d, h));
  let before: typeof save.data;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    before = save.data;
    save.data = { ...structuredClone(before), coins: 0, event: undefined, missions: undefined, giftLeft: undefined, freeTraining: 0, training: {}, rewardBoosters: {}, player: undefined, stats: freshStats(), owned: { pikachu: { level: 5, xp: 0, candies: 0 } }, selected: 'pikachu' };
  });
  afterEach(() => {
    save.data = before;
    vi.useRealTimers();
  });

  it('dure 15 jours, puis 2 jours de shop', async () => {
    const { eventPhase, eventDaysLeft, xmasEvent } = await import('../src/meta/event');
    const phase = (m: number, d: number, h?: number) => (at(m, d, h), eventPhase());
    expect(phase(12, 24, 23)).toBe('before');
    expect(xmasEvent()).toBeNull();
    expect(phase(12, 25, 0)).toBe('open');
    expect(eventDaysLeft()).toBe(15);
    expect(phase(1, 8, 23)).toBe('open');
    expect(eventDaysLeft()).toBe(1);
    expect(phase(1, 9, 0)).toBe('shop');
    expect(phase(1, 10, 23)).toBe('shop');
    expect(phase(1, 11, 0)).toBe('over');
  });

  it('les missions suffisent pour vider le shop, avec de la marge ; objectifs croissants à tous les rangs', async () => {
    const { EVENT_SHOP, LONG_MISSIONS, XMAS_BOOSTER, XMAS_EVENT, longTargets } = await import('../src/config/event.config');
    const shop = EVENT_SHOP.reduce((n, i) => n + i.price * i.stock, 0);
    const long = LONG_MISSIONS.length * XMAS_EVENT.tierGifts.reduce((a, b) => a + b, 0);
    const D = XMAS_EVENT.daily;
    expect(shop).toBe(2000);
    expect(long + 15 * (D.count * D.gifts + D.bonus)).toBe(2400);
    for (const m of LONG_MISSIONS)
      for (let rank = 1; rank <= 10; rank++) {
        const t = longTargets(m, rank);
        expect(t).toHaveLength(5);
        t.forEach((n, i) => expect(n, `${m.id} rang ${rank}`).toBeGreaterThan(i ? t[i - 1] : 0));
      }
    expect(Object.values(XMAS_BOOSTER.rates).reduce((a, b) => a + b, 0)).toBe(100);
    // shiny : 1 carte sur 167 environ (3 fois plus que les autres boosters)
    expect(SHINY.boosterRate * XMAS_BOOSTER.shinyMult).toBeCloseTo(3 / 500, 6);
  });

  it('missions : avancent en jouant, paliers et missions du jour récupérés une seule fois', async () => {
    const E = await import('../src/meta/event');
    const { missionEvent, missions } = await import('../src/meta/missions');
    at(12, 26);
    const st = E.xmasEvent()!;
    expect(st.daily).toHaveLength(3);
    const daily = missions().daily.list.map((q) => q.id);
    for (const q of st.daily) expect(daily).not.toContain(q.id);
    const q = st.long.find((x) => x.id === 'evolutions')!;
    missionEvent({ evolutions: 16 });
    expect(q.got).toBe(16);
    expect(E.claimEventTier('evolutions')).toBe(10);
    expect(E.claimEventTier('evolutions')).toBe(20);
    expect(E.claimEventTier('evolutions')).toBe(0);
    expect(st.gifts).toBe(30);
    st.daily.forEach((x) => (x.got = x.target));
    expect([0, 1, 2, 0].map((i) => E.claimEventDaily(i))).toEqual([10, 10, 20, 0]);
    expect(st.gifts).toBe(70);
    // jours de connexion : un par jour, et missions du jour finies mais oubliées versées le lendemain
    expect(st.long.find((x) => x.id === 'days')!.got).toBe(1);
    at(12, 27);
    E.xmasEvent()!.daily[0].got = 1e9;
    E.xmasEvent();
    expect(st.long.find((x) => x.id === 'days')!.got).toBe(2);
    at(12, 28);
    expect(E.xmasEvent()!.gifts).toBe(80);
    expect(missions().late?.join()).toContain('10 cadeaux');
  });

  it('shop : prix, stock, et ce qui en vient ne compte que pour les missions de l’événement', async () => {
    const E = await import('../src/meta/event');
    const { missions } = await import('../src/meta/missions');
    const { applyFreeTraining } = await import('../src/meta/training');
    const { rewardBoosters } = await import('../src/meta/player');
    at(12, 26);
    const st = E.xmasEvent()!;
    st.gifts = 39;
    expect(E.buyEventItem('noel')).toEqual([]);
    st.gifts = 40 + 30 + 150;
    expect(E.buyEventItem('noel')).toHaveLength(1);
    expect(E.buyEventItem('training')).toHaveLength(1);
    expect(E.buyEventItem('secret')).toHaveLength(1);
    expect(st.gifts).toBe(0);
    st.gifts = 1000;
    expect(E.buyEventItem('secret')).toEqual([]); // un seul en stock
    expect(st.gifts).toBe(1000);
    expect(rewardBoosters()).toMatchObject({ noel: 1, secret: 1 });
    // niveau gratuit du shop : rien pour la mission « du jour »
    const M = missions();
    M.daily.list.push({ id: 'training', target: 99, got: 0 });
    st.daily.push({ id: 'training', target: 99, got: 0 });
    save.data.freeTraining = 2;
    applyFreeTraining('attaque');
    expect([M.daily.list.at(-1)!.got, st.daily.at(-1)!.got]).toEqual([0, 1]);
    // le suivant vient d'ailleurs : il compte partout
    applyFreeTraining('attaque');
    expect([M.daily.list.at(-1)!.got, st.daily.at(-1)!.got]).toEqual([1, 2]);
    expect([E.useEventPart('noel'), E.useEventPart('noel')]).toEqual([true, false]);
  });

  it('fin : paliers oubliés versés, plus de progression, puis les cadeaux restants deviennent des pièces', async () => {
    const E = await import('../src/meta/event');
    const { missionEvent, missions } = await import('../src/meta/missions');
    at(1, 8);
    const st = E.xmasEvent()!;
    missionEvent({ bosses: 12 });
    at(1, 9);
    missionEvent({ bosses: 500 });
    expect(E.xmasEvent()!.gifts).toBe(30);
    expect(st.long.find((x) => x.id === 'bosses')!.got).toBe(12);
    expect(E.buyEventItem('candy')).toHaveLength(1);
    at(1, 11);
    missions(); // les missions du jour ordinaires finies versent aussi leurs pièces
    const coins = save.data.coins;
    expect(E.xmasEvent()).toBeNull();
    expect(save.data.coins).toBe(coins + 20 * 20);
    expect(E.xmasEvent()).toBeNull();
    expect(save.data.coins).toBe(coins + 400);
    expect(missions().late?.join()).toContain('400 pièces');
  });

  it('Booster de Noël : toutes les générations, Épique ou mieux garanti, taux affichés', async () => {
    const { XMAS_BOOSTER } = await import('../src/config/event.config');
    const { REWARD_BOOSTERS } = await import('../src/config/player.config');
    const { drawSpecialPack } = await import('../src/meta/gacha');
    const rng = seededRng(5);
    const count: Record<string, number> = {};
    const gens = new Set<number>();
    const N = 10000;
    for (let k = 0; k < N; k++) {
      const r = drawSpecialPack(REWARD_BOOSTERS.noel.cards, ROSTER, XMAS_BOOSTER.rates, XMAS_BOOSTER.min, rng);
      expect(r).toHaveLength(10);
      expect(r.some((c) => ['epique', 'legendaire', 'secret'].includes(c.rarity))).toBe(true);
      for (const c of r) {
        count[c.rarity] = (count[c.rarity] ?? 0) + 1;
        gens.add(ROSTER.find((p) => p.id === c.id)!.generation);
      }
    }
    expect(gens.size).toBe(5);
    expect(count.legendaire / (N * 10)).toBeCloseTo(0.03, 2);
    expect(count.secret / (N * 10)).toBeCloseTo(0.01, 2);
  });
});
