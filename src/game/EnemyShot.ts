import Phaser from 'phaser';

/** Projectile tiré par un boss (onde de projectiles). Touche le joueur, pas les ennemis. */
export class EnemyShot extends Phaser.GameObjects.Image {
  vx = 0;
  vy = 0;
  life = 0;
  damage = 0;

  fire(x: number, y: number, vx: number, vy: number, damage: number, tint: number): this {
    this.setTexture('enemy_orb').setPosition(x, y).setActive(true).setVisible(true).setScale(2).setTint(tint).setDepth(1e7 - 30);
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.life = 4.5;
    return this;
  }

  kill(): void {
    this.setActive(false).setVisible(false);
  }
}
