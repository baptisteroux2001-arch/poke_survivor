import Phaser from 'phaser';
import type { TypeId } from '../config/types.config';

export class Projectile extends Phaser.GameObjects.Image {
  vx = 0;
  vy = 0;
  damage = 0;
  attackType: TypeId = 'normal';
  pierce = 1;
  life = 0;
  radius = 6;
  /** uid des ennemis déjà touchés (un projectile ne touche qu'une fois chaque ennemi). */
  hits = new Set<number>();

  fire(x: number, y: number, angle: number, speed: number, damage: number, type: TypeId, pierce: number, area: number, lifeMs: number): this {
    this.setTexture(`proj_${type}`);
    this.setPosition(x, y).setActive(true).setVisible(true).setScale(2 * area).setRotation(angle);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.damage = damage;
    this.attackType = type;
    this.pierce = pierce;
    this.life = lifeMs / 1000;
    this.radius = 7 * area;
    this.hits.clear();
    return this;
  }

  kill(): void {
    this.setActive(false).setVisible(false);
  }
}
