import { SHINY } from '../config/shiny.config';
import { bossKit, bossSignature, type BossKit } from '../config/bossKits.config';
import type { LeagueBossDef, LeaguePower } from '../config/leagueBoss.config';
import Phaser from 'phaser';
import { bossTempo, type DifficultyDef } from '../config/difficulty.config';
import type { EnemyId } from '../config/enemies.config';
import type { MapDef } from '../config/maps.config';
import { BOSSES, SPAWN, type BossRankId } from '../config/waves.config';
import type { GameScene } from '../scenes/GameScene';
import { weightedPick } from '../utils/random';
import type { Enemy } from './Enemy';

/** Règles d'apparition selon le mode de jeu. */
export interface SpawnRules {
  /** Multiplicateurs actuels des PV et dégâts des Pokémon sauvages. */
  hp(): number;
  damage(): number;
  /** Multiplicateur de vitesse des Pokémon sauvages (1 si absent). */
  speed?(): number;
  /** Mode Survie : un boss automatique toutes les 2 min 30 (mini-boss, puis boss une fois sur deux), avec cette difficulté. */
  autoBosses?: DifficultyDef;
  /**
   * Aventure : pas d'apparitions continues, seulement des vagues de taille fixe (startWave).
   * `poolMinutes` dit quelles espèces de la carte sont déjà arrivées.
   */
  waves?: { poolMinutes: () => number; group: { min: number; max: number } };
}

/**
 * Fait apparaître les Pokémon sauvages de la carte autour du joueur, de plus en plus vite.
 * En mode Survie, ajoute un boss toutes les 2 min 30 : mini-boss à 2:30, 7:30, 12:30…, gros boss à 5, 10, 15… min ;
 * en Aventure, les boss sont appelés par les manches (voir GameScene).
 */
export class SpawnSystem {
  private timer = 600;
  /** Prochaine minute de mini-boss / boss. */
  private nextBossMinute = BOSSES.mini.everyMinutes;
  private miniCount = 0;
  private bossCount = 0;
  /** Vague en cours (Aventure) : Pokémon encore à faire venir, et rythme. */
  private wave = { left: 0, timer: 0, interval: 0 };

  constructor(
    private readonly game: GameScene,
    private readonly map: MapDef,
    private readonly rules: SpawnRules,
  ) {}

  private get minutes(): number {
    return this.game.elapsedMs / 60000;
  }

  /** Aventure : lance une vague de `count` Pokémon, qui arrivent par groupes pendant `windowMs`. */
  startWave(count: number, windowMs: number): void {
    const g = this.rules.waves?.group ?? { min: 3, max: 3 };
    const groups = Math.max(1, Math.ceil(count / ((g.min + g.max) / 2)));
    this.wave = { left: count, timer: 0, interval: windowMs / groups };
  }

  /** Pokémon de la vague pas encore arrivés. */
  get waveLeft(): number {
    return this.wave.left;
  }

  update(deltaMs: number): void {
    if (this.rules.waves) {
      // Aventure : uniquement la vague en cours, rien d'autre (pas de réapparition)
      const w = this.wave;
      w.timer -= deltaMs;
      // plus personne à combattre : le groupe suivant arrive tout de suite (le début des étapes ne traîne pas)
      if (w.left > 0 && w.timer > 0 && this.game.enemies.countActive(true) === 0) w.timer = 0;
      while (w.left > 0 && w.timer <= 0) {
        w.timer += w.interval;
        const g = this.rules.waves.group;
        const n = Math.min(w.left, Phaser.Math.Between(g.min, g.max));
        w.left -= n;
        const angle = this.spawnAngle();
        const id = this.pickEnemy();
        for (let i = 0; i < n; i++) this.spawn(id, angle + Phaser.Math.FloatBetween(-0.25, 0.25));
      }
      return;
    }
    const m = this.minutes;
    if (this.rules.autoBosses && m >= this.nextBossMinute) {
      const rank = this.nextBossMinute % BOSSES.boss.everyMinutes === 0 ? 'boss' : 'mini';
      this.nextBossMinute += BOSSES.mini.everyMinutes;
      this.spawnBoss(rank);
    }
    this.timer -= deltaMs;
    while (this.timer <= 0) {
      this.timer += Math.max(SPAWN.minInterval, SPAWN.startInterval * Math.pow(SPAWN.intervalFactorPerMinute, m));
      const groupF = SPAWN.groupStart + SPAWN.groupPerMinute * m;
      const group = Math.floor(groupF) + (Math.random() < groupF % 1 ? 1 : 0);
      const angle = this.spawnAngle();
      const id = this.pickEnemy();
      for (let i = 0; i < group; i++) this.spawn(id, angle + Phaser.Math.FloatBetween(-0.25, 0.25));
    }
  }

  /** Angle d'apparition : plutôt devant le joueur s'il se déplace. */
  private spawnAngle(): number {
    const p = this.game.player;
    if (p.moving && Math.random() < 0.6) {
      return Math.atan2(p.facingY, p.facingX) + Phaser.Math.FloatBetween(-1, 1);
    }
    return Math.random() * Math.PI * 2;
  }

  private pickEnemy(): EnemyId {
    const m = this.rules.waves ? this.rules.waves.poolMinutes() : this.minutes;
    const pool = this.map.pool.filter((e) => m >= e.fromMinute);
    return weightedPick(pool, (e) => e.weight)?.enemy ?? this.map.pool[0].enemy;
  }

  private spawn(id: EnemyId, angle: number): Enemy | null {
    if (this.game.enemies.countActive(true) >= SPAWN.maxEnemies) return null;
    const e = this.game.enemies.get() as Enemy | null;
    if (!e) return null;
    const p = this.game.player;
    const d = SPAWN.spawnDistance + Phaser.Math.Between(0, 80);
    const hp = this.rules.hp();
    const dmg = this.rules.damage();
    // Pokémon sauvage shiny : 1 chance sur 4096, comme dans les jeux
    const shiny = Math.random() < SHINY.enemyRate;
    const spawned = e.spawn(id, p.x + Math.cos(angle) * d, p.y + Math.sin(angle) * d, hp, dmg, this.game.enemyTexture(id, shiny), this.rules.speed?.() ?? 1);
    if (shiny && spawned) this.game.markShiny(spawned);
    return spawned;
  }

  /** Mode Survie : mini-boss ou boss de la carte, × bossGrowth de la difficulté à chaque apparition. */
  spawnBoss(rank: 'mini' | 'boss'): Enemy | null {
    const diff = this.rules.autoBosses;
    if (!diff) return null;
    const list = rank === 'boss' ? this.map.bosses : this.map.miniBosses;
    const n = rank === 'boss' ? this.bossCount++ : this.miniCount++;
    const id = list[n % list.length];
    const r = BOSSES[rank];
    // pas de multiplicateur de temps : PV × bossGrowth, dégâts × bossDamageGrowth à chaque nouvelle apparition
    // (mini-boss et boss séparément)
    const hpGrowth = Math.pow(diff.bossGrowth, n);
    const dmgGrowth = Math.pow(diff.bossDamageGrowth, n);
    // un peu plus rapide, avec des attaques plus fréquentes, à chaque retour ; plus vif et plus de zones selon la difficulté
    const t = bossTempo(n);
    return this.spawnBossAs(rank, id, r.hp * hpGrowth * diff.bossHpMult, r.damage * dmgGrowth * diff.bossDamageMult, { speed: t.speed, tempo: t.attack * diff.bossTempo, zoneBonus: diff.bossZoneBonus });
  }

  /** Renforts appelés par un boss : Pokémon sauvages de la carte, en cercle autour d'un point. Renvoie le nombre apparu. */
  summon(x: number, y: number, count: number, radius: number, onSpawn?: (x: number, y: number) => void): number {
    let n = 0;
    const off = Math.random() * Math.PI * 2;
    for (let k = 0; k < count; k++) {
      if (this.game.enemies.countActive(true) >= SPAWN.maxEnemies) break;
      const e = this.game.enemies.get() as Enemy | null;
      if (!e) break;
      const id = this.pickEnemy();
      const a = off + (k / count) * Math.PI * 2;
      const sx = x + Math.cos(a) * radius;
      const sy = y + Math.sin(a) * radius;
      e.spawn(id, sx, sy, this.rules.hp(), this.rules.damage(), this.game.enemyTexture(id), this.rules.speed?.() ?? 1);
      onSpawn?.(sx, sy);
      n++;
    }
    return n;
  }

  /** Fait apparaître un boss d'un rang donné, avec des PV et dégâts précis. */
  spawnBossAs(rank: BossRankId, id: EnemyId, hp: number, dmg: number, extra: { kit?: BossKit; title?: string; speed?: number; tempo?: number; zoneBonus?: number; signature?: boolean; league?: { def: LeagueBossDef; power: LeaguePower } } = {}): Enemy | null {
    const r = BOSSES[rank];
    // on fait de la place si la horde est pleine : le boss doit toujours arriver
    if (this.game.enemies.countActive(true) >= SPAWN.maxEnemies) {
      const victim = (this.game.enemies.getChildren() as Enemy[]).find((x) => x.active && !x.boss);
      victim?.kill();
    }
    const e = this.game.enemies.get() as Enemy | null;
    if (!e) return null;
    const p = this.game.player;
    const angle = this.spawnAngle();
    e.spawn(id, p.x + Math.cos(angle) * SPAWN.spawnDistance * 0.8, p.y + Math.sin(angle) * SPAWN.spawnDistance * 0.8, 1, 1, this.game.enemyTexture(id));
    e.makeBoss(rank, hp, dmg, r.sizeMult, r.speedMult * (extra.speed ?? 1), r.xp, this.game.clock, r, extra.tempo ?? 1);
    if (e.brain) {
      // attaques du Pokémon (contact et zone selon son type), zones plus fournies
      e.brain.kit = extra.kit ?? bossKit(id);
      e.brain.zoneBonus = r.zoneBonus + (extra.zoneBonus ?? 0);
      // Aventure : attaque signature selon le rang (et phase 2 à mi-vie pour les boss de fin de monde)
      if (extra.signature && r.signatureEveryMs) {
        e.brain.signature = bossSignature(id);
        e.brain.sigLevel = r.signatureLevel ?? 0;
        e.brain.nextSignature = this.game.clock + (r.signatureEveryMs * 0.55) / (extra.tempo ?? 1);
        e.brain.enrage = !!r.enrage;
        // Ligue : signature propre à chaque boss, phase 2 pour les Maîtres seulement
        if (extra.league) {
          e.brain.league = extra.league.def;
          e.brain.power = extra.league.power;
          e.brain.enrage = extra.league.power === 3;
        }
      }
    }
    e.title = extra.title;
    this.game.events.emit('boss-spawn', e);
    return e;
  }

  /** Replace devant le joueur un ennemi resté trop loin derrière. */
  relocate(e: Enemy): void {
    const p = this.game.player;
    const angle = this.spawnAngle();
    e.setPosition(p.x + Math.cos(angle) * SPAWN.spawnDistance, p.y + Math.sin(angle) * SPAWN.spawnDistance);
  }
}
