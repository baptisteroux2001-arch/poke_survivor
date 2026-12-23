import Phaser from 'phaser';
import { TYPES } from '../config/types.config';
import { SHOT_DEPTH } from '../gfx/attackFx';
import type { GameScene } from '../scenes/GameScene';
import type { Attack } from './attacks/Attack';
import type { Enemy } from './Enemy';

export type BulletMode = 'straight' | 'homing' | 'boomerang' | 'bounce';

export interface BulletSpec {
  mode: BulletMode;
  x: number;
  y: number;
  angle: number;
  speed: number;
  /** Durée de vie (ms). Pour un boomerang : durée totale aller-retour. */
  lifeMs: number;
  area: number;
  pierce: number;
  bounces: number;
  texture: string;
  tint: number;
  /** Virage maximal (rad / s) pour une tête chercheuse. */
  turnRate?: number;
  /** Rebondit aussi sur les ennemis (mode bounce). */
  enemyBounce?: boolean;
  /** S'accroche au premier ennemi touché. */
  attach?: boolean;
  attachTickMs?: number;
  /** Se divise en N à la fin de sa course. */
  split?: number;
  /** Rotation propre (rad / s) ; sinon orienté selon la vitesse. */
  spin?: number;
  /** Attire les ennemis proches (pixels / s). */
  pull?: number;
}

/** Projectile générique : droit, tête chercheuse, boomerang, rebond, accroche. */
export class Bullet extends Phaser.GameObjects.Image {
  owner!: Attack;
  spec!: BulletSpec;
  vx = 0;
  vy = 0;
  speed = 0;
  life = 0;
  age = 0;
  radius = 6;
  pierce = 1;
  bounces = 0;
  returning = false;
  target: Enemy | null = null;
  targetUid = 0;
  attached: Enemy | null = null;
  attachedUid = 0;
  attachTimer = 0;
  /** uid des ennemis déjà touchés. */
  hits = new Set<number>();
  /** Halo lumineux sous le projectile et minuterie de la traînée. */
  private halo: Phaser.GameObjects.Image | null = null;
  private trailT = 0;

  fire(owner: Attack, spec: BulletSpec): this {
    this.owner = owner;
    this.spec = spec;
    this.setTexture(spec.texture);
    // textures « pj_ » déjà colorées ; les autres sont teintées à la couleur du type
    if (spec.texture.startsWith('pj_')) this.clearTint();
    else this.setTint(spec.tint);
    this.setPosition(spec.x, spec.y).setActive(true).setVisible(true).setAlpha(1).setScale((spec.texture.startsWith('pj_') ? 1.5 : 2) * spec.area).setRotation(spec.angle);
    const game = this.scene as GameScene;
    this.halo ??= game.vfx.halo(spec.tint);
    this.halo.setTint(spec.tint).setScale(0.75 * spec.area).setAlpha(0.45).setVisible(true).setPosition(spec.x, spec.y).setDepth(SHOT_DEPTH.halo);
    this.setDepth(SHOT_DEPTH.shot);
    this.trailT = 0;
    this.speed = spec.speed;
    this.vx = Math.cos(spec.angle) * spec.speed;
    this.vy = Math.sin(spec.angle) * spec.speed;
    this.life = spec.lifeMs / 1000;
    this.age = 0;
    this.radius = 7 * spec.area;
    this.pierce = spec.pierce;
    this.bounces = spec.bounces;
    this.returning = false;
    this.target = null;
    this.attached = null;
    this.attachTimer = 0;
    this.hits.clear();
    return this;
  }

  kill(): void {
    this.setActive(false).setVisible(false);
    this.halo?.setVisible(false);
    this.attached = null;
    this.target = null;
  }

  /** Mise à jour (dt en secondes). */
  step(game: GameScene, dt: number): void {
    this.age += dt;
    this.life -= dt;

    if (this.attached) {
      this.stepAttached(game, dt);
      return;
    }
    if (this.life <= 0 && this.spec.mode !== 'boomerang') {
      this.expire(game);
      return;
    }

    switch (this.spec.mode) {
      case 'homing':
        this.steerToTarget(game, dt);
        break;
      case 'boomerang':
        if (this.stepBoomerang(game)) return;
        break;
      default:
        break;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.spec.mode === 'bounce' && this.bounceOnScreen(game)) return;

    if (this.spec.spin) this.rotation += this.spec.spin * dt;
    else this.rotation = Math.atan2(this.vy, this.vx);
    this.halo?.setPosition(this.x, this.y);
    this.trailT -= dt;
    if (this.trailT <= 0) {
      this.trailT = 0.035;
      game.vfx.trail(this.x, this.y, this.spec.tint);
    }

    this.collide(game);
  }

  private collide(game: GameScene): void {
    const pull = this.spec.pull ?? 0;
    if (pull > 0) {
      const R = this.radius * 4 + 40;
      const dt = game.game.loop.delta / 1000;
      game.forEachEnemyNear(this.x, this.y, R, (e) => {
        const dx = this.x - e.x;
        const dy = this.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > R || e.boss) return;
        e.x += (dx / d) * pull * dt;
        e.y += (dy / d) * pull * dt;
      });
    }
    game.forEachEnemyNear(this.x, this.y, this.radius + 26, (e) => {
      if (this.hits.has(e.uid)) return;
      const r = this.radius + e.radius;
      if ((e.x - this.x) ** 2 + (e.y - this.y) ** 2 > r * r) return;
      this.hits.add(e.uid);
      this.owner.hit(e, Math.atan2(this.vy, this.vx), { mult: game.player.stats.projDamageMult });
      game.vfx.impact((this.x + e.x) / 2, (this.y + e.y) / 2, this.spec.tint, 0.8);
      if (!this.active) return true;

      if (this.spec.attach && e.active) {
        this.attached = e;
        this.attachedUid = e.uid;
        return true;
      }
      if (this.spec.mode === 'bounce' && this.spec.enemyBounce && this.bounces > 0) {
        // rebond sur l'ennemi : on repart dans la direction opposée au centre de l'ennemi
        const a = Math.atan2(this.y - e.y, this.x - e.x);
        this.vx = Math.cos(a) * this.speed;
        this.vy = Math.sin(a) * this.speed;
        this.bounces--;
        return true;
      }
      if ((this.spec.mode === 'straight' || this.spec.mode === 'homing') && this.bounces > 0) {
        // ricochet vers l'ennemi suivant
        const next = game.nearestEnemy(this.x, this.y, 260, this.hits);
        if (next) {
          const a = Math.atan2(next.y - this.y, next.x - this.x);
          this.vx = Math.cos(a) * this.speed;
          this.vy = Math.sin(a) * this.speed;
          this.target = next;
          this.targetUid = next.uid;
          this.bounces--;
          return true;
        }
      }
      this.pierce--;
      if (this.pierce <= 0) {
        game.effects.spark(this.x, this.y, this.spec.tint, 3);
        this.kill();
        return true;
      }
    });
  }

  private stepAttached(game: GameScene, dt: number): void {
    const e = this.attached!;
    if (!e.active || e.uid !== this.attachedUid || this.life <= 0) {
      this.kill();
      return;
    }
    this.setPosition(e.x, e.y - e.radius * 0.4);
    this.halo?.setPosition(this.x, this.y);
    this.attachTimer += dt * 1000;
    const tick = this.spec.attachTickMs ?? 500;
    if (this.attachTimer >= tick) {
      this.attachTimer -= tick;
      this.owner.hit(e, null, { mult: 0.5 * game.player.stats.projDamageMult, knockMult: 0, small: true });
      game.effects.spark(this.x, this.y, this.spec.tint, 2);
    }
  }

  private steerToTarget(game: GameScene, dt: number): void {
    if (!this.target || !this.target.active || this.target.uid !== this.targetUid) {
      this.target = game.nearestEnemy(this.x, this.y, 420, this.hits);
      this.targetUid = this.target?.uid ?? 0;
    }
    if (!this.target) return;
    const want = Math.atan2(this.target.y - this.y, this.target.x - this.x);
    const cur = Math.atan2(this.vy, this.vx);
    const diff = Phaser.Math.Angle.Wrap(want - cur);
    const maxTurn = (this.spec.turnRate ?? 4) * dt;
    const a = cur + Phaser.Math.Clamp(diff, -maxTurn, maxTurn);
    this.vx = Math.cos(a) * this.speed;
    this.vy = Math.sin(a) * this.speed;
  }

  /** Renvoie true si le boomerang est revenu (et a disparu). */
  private stepBoomerang(game: GameScene): boolean {
    const half = this.spec.lifeMs / 2000;
    const p = game.player;
    if (!this.returning) {
      const k = Math.max(0.05, 1 - this.age / half);
      const a = Math.atan2(this.vy, this.vx);
      this.vx = Math.cos(a) * this.speed * k;
      this.vy = Math.sin(a) * this.speed * k;
      if (this.age >= half) {
        this.returning = true;
        this.hits.clear(); // peut toucher à nouveau au retour
      }
      return false;
    }
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 18 || this.age > half * 4) {
      this.kill();
      return true;
    }
    const s = this.speed * Math.min(1.6, 0.25 + (this.age - half) / half);
    this.vx = (dx / d) * s;
    this.vy = (dy / d) * s;
    return false;
  }

  /** Rebond sur les bords de l'écran. Renvoie true si la bulle est sortie pour de bon. */
  private bounceOnScreen(game: GameScene): boolean {
    const v = game.viewRect;
    const out = (this.x < v.left && this.vx < 0) || (this.x > v.right && this.vx > 0) || (this.y < v.top && this.vy < 0) || (this.y > v.bottom && this.vy > 0);
    if (!out) return false;
    if (this.bounces <= 0) {
      // plus de rebond : la bulle sort de l'écran puis disparaît
      if (this.x < v.left - 60 || this.x > v.right + 60 || this.y < v.top - 60 || this.y > v.bottom + 60) {
        this.kill();
        return true;
      }
      return false;
    }
    if ((this.x < v.left && this.vx < 0) || (this.x > v.right && this.vx > 0)) this.vx = -this.vx;
    if ((this.y < v.top && this.vy < 0) || (this.y > v.bottom && this.vy > 0)) this.vy = -this.vy;
    this.bounces--;
    this.hits.clear();
    // au lieu d'un rebond en miroir (qui part n'importe où), on repart vers l'ennemi le plus proche
    const t = game.nearestEnemy(this.x, this.y, 700);
    if (t) {
      const a = Math.atan2(t.y - this.y, t.x - this.x);
      this.vx = Math.cos(a) * this.speed;
      this.vy = Math.sin(a) * this.speed;
    }
    return false;
  }

  private expire(game: GameScene): void {
    const n = this.spec.split ?? 0;
    if (n > 0) {
      const base = Math.atan2(this.vy, this.vx);
      for (let i = 0; i < n; i++) {
        game.spawnBullet(this.owner, {
          ...this.spec,
          x: this.x,
          y: this.y,
          angle: base + ((i + 0.5) / n) * Math.PI * 2,
          lifeMs: this.spec.lifeMs * 0.5,
          area: this.spec.area * 0.6,
          split: 0,
        });
      }
    }
    game.effects.spark(this.x, this.y, this.spec.tint ?? TYPES.normal.color, 2);
    this.kill();
  }
}
