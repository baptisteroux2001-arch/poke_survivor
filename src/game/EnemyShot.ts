import { foeShot } from '../gfx/bossFx';
import Phaser from 'phaser';

/** Projectile tiré par un boss (onde de projectiles). Touche le joueur, pas les ennemis. */
export class EnemyShot extends Phaser.GameObjects.Image {
  vx = 0;
  vy = 0;
  life = 0;
  damage = 0;
  /** Tourne sur lui-même (étoile, feuille…) ; sinon il pointe là où il va. */
  spin = true;
  private age = 0;
  private turn = 0;
  private hold = 0;
  private halt = 0;
  private go = 0;
  private goSpeed = 0;

  fire(x: number, y: number, vx: number, vy: number, damage: number, tint: number, texture = 'enemy_orb'): this {
    // tir ordinaire : boule à pointes de la couleur de l'attaque, cœur blanc (se voit sur tous les sols)
    if (texture === 'enemy_orb') { texture = foeShot(this.scene, tint); tint = 0xffffff; }
    this.setTexture(texture).setPosition(x, y).setActive(true).setVisible(true).setScale(2).setTint(tint).setDepth(1e7 - 31);
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.life = 4.5;
    this.spin = !/^[pf]j_(orb|wisp|dart|crescent|drop|shard)_/.test(texture);
    this.setRotation(Math.atan2(vy, vx));
    this.age = this.turn = this.hold = this.halt = this.go = 0;
    return this;
  }

  /**
   * Trajectoire spéciale (secondes) : `turn` tourne en avançant (rad/s) ; `hold` attend avant de partir ;
   * `halt` s'arrête en l'air, puis repart vers le joueur à `go`.
   */
  path(o: { turn?: number; hold?: number; halt?: number; go?: number; goSpeed?: number }): void {
    this.turn = o.turn ?? 0;
    this.hold = o.hold ?? 0;
    this.halt = o.halt ?? 0;
    this.go = o.go ?? 0;
    this.goSpeed = o.goSpeed ?? 200;
    if (this.go) this.life = this.go + 2.6;
  }

  step(dt: number, target: { x: number; y: number }): void {
    this.age += dt;
    this.life -= dt;
    if (this.turn) {
      const c = Math.cos(this.turn * dt);
      const s = Math.sin(this.turn * dt);
      [this.vx, this.vy] = [this.vx * c - this.vy * s, this.vx * s + this.vy * c];
    }
    let k = 1;
    if (this.age < this.hold) k = 0;
    if (this.go) {
      // freine, clignote juste avant de repartir (il montre alors où il va), puis file vers le joueur
      if (this.age < this.halt) k = 1 - this.age / this.halt;
      else if (this.age < this.go) {
        k = 0;
        this.setRotation(Math.atan2(target.y - this.y, target.x - this.x)).setScale(this.go - this.age < 0.3 ? 2.6 : 2);
      } else {
        const a = Math.atan2(target.y - this.y, target.x - this.x);
        this.vx = Math.cos(a) * this.goSpeed;
        this.vy = Math.sin(a) * this.goSpeed;
        this.setScale(2);
        this.go = 0;
      }
    }
    this.x += this.vx * k * dt;
    this.y += this.vy * k * dt;
    if (this.spin) this.rotation += dt * 6;
    else if (k > 0) this.setRotation(Math.atan2(this.vy, this.vx));
  }

  kill(): void {
    this.setActive(false).setVisible(false);
  }
}
