import Phaser from 'phaser';
import type { DifficultyDef } from '../config/difficulty.config';
import type { EnemyId } from '../config/enemies.config';
import type { MapDef } from '../config/maps.config';
import { BOSSES, SPAWN } from '../config/waves.config';
import type { GameScene } from '../scenes/GameScene';
import { weightedPick } from '../utils/random';
import type { Enemy } from './Enemy';

/**
 * Fait apparaître les Pokémon sauvages de la carte autour du joueur, de plus en plus vite,
 * plus un mini-boss toutes les 5 minutes et un boss toutes les 10 minutes.
 */
export class SpawnSystem {
  private timer = 600;
  /** Prochaine minute de mini-boss / boss. */
  private nextBossMinute = BOSSES.mini.everyMinutes;
  private miniCount = 0;
  private bossCount = 0;

  constructor(
    private readonly game: GameScene,
    private readonly map: MapDef,
    private readonly difficulty: DifficultyDef,
  ) {}

  private get minutes(): number {
    return this.game.elapsedMs / 60000;
  }

  update(deltaMs: number): void {
    const m = this.minutes;
    if (m >= this.nextBossMinute) {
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
    const m = this.minutes;
    const pool = this.map.pool.filter((e) => m >= e.fromMinute);
    return weightedPick(pool, (e) => e.weight)?.enemy ?? this.map.pool[0].enemy;
  }

  private spawn(id: EnemyId, angle: number): Enemy | null {
    if (this.game.enemies.countActive(true) >= SPAWN.maxEnemies) return null;
    const e = this.game.enemies.get() as Enemy | null;
    if (!e) return null;
    const p = this.game.player;
    const d = SPAWN.spawnDistance + Phaser.Math.Between(0, 80);
    const m = this.minutes;
    const hp = (1 + SPAWN.hpGrowthPerMinute * m) * this.difficulty.hpMult;
    const dmg = (1 + SPAWN.damageGrowthPerMinute * m) * this.difficulty.damageMult;
    return e.spawn(id, p.x + Math.cos(angle) * d, p.y + Math.sin(angle) * d, hp, dmg, this.game.enemyTexture(id));
  }

  /** Mini-boss ou boss : PV et dégâts de BOSSES, croissance du temps, difficulté. */
  spawnBoss(rank: 'mini' | 'boss'): Enemy | null {
    const list = rank === 'boss' ? this.map.bosses : this.map.miniBosses;
    const n = rank === 'boss' ? this.bossCount++ : this.miniCount++;
    const id = list[n % list.length];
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
    const m = this.minutes;
    e.spawn(id, p.x + Math.cos(angle) * SPAWN.spawnDistance * 0.8, p.y + Math.sin(angle) * SPAWN.spawnDistance * 0.8, 1, 1, this.game.enemyTexture(id));
    const hp = r.hp * (1 + SPAWN.hpGrowthPerMinute * m) * this.difficulty.bossHpMult;
    const dmg = r.damage * (1 + SPAWN.damageGrowthPerMinute * m) * this.difficulty.bossDamageMult;
    e.makeBoss(rank, hp, dmg, r.sizeMult, r.speedMult, r.xp, this.game.clock, r.chargeEveryMs * 0.6, r.novaEveryMs * 0.5);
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
