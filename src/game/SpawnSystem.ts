import Phaser from 'phaser';
import type { EnemyId } from '../config/enemies.config';
import { SPAWN } from '../config/waves.config';
import type { GameScene } from '../scenes/GameScene';
import { weightedPick } from '../utils/random';
import type { Enemy } from './Enemy';

/** Fait apparaître les ennemis autour du joueur, de plus en plus vite. */
export class SpawnSystem {
  private timer = 600;

  constructor(private readonly game: GameScene) {}

  private get minutes(): number {
    return this.game.elapsedMs / 60000;
  }

  update(deltaMs: number): void {
    this.timer -= deltaMs;
    while (this.timer <= 0) {
      const m = this.minutes;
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
    const pool = SPAWN.pool.filter((e) => m >= e.fromMinute);
    return (weightedPick(pool, (e) => e.weight)?.enemy ?? SPAWN.pool[0].enemy) as EnemyId;
  }

  private spawn(id: EnemyId, angle: number): void {
    if (this.game.enemies.countActive(true) >= SPAWN.maxEnemies) return;
    const e = this.game.enemies.get() as Enemy | null;
    if (!e) return;
    const p = this.game.player;
    const d = SPAWN.spawnDistance + Phaser.Math.Between(0, 80);
    const m = this.minutes;
    e.spawn(id, p.x + Math.cos(angle) * d, p.y + Math.sin(angle) * d, 1 + SPAWN.hpGrowthPerMinute * m, 1 + SPAWN.damageGrowthPerMinute * m);
  }

  /** Replace devant le joueur un ennemi resté trop loin derrière. */
  relocate(e: Enemy): void {
    const p = this.game.player;
    const angle = this.spawnAngle();
    e.setPosition(p.x + Math.cos(angle) * SPAWN.spawnDistance, p.y + Math.sin(angle) * SPAWN.spawnDistance);
  }
}
