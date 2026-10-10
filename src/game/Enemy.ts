import Phaser from 'phaser';
import { getEnemy, type EnemyDef, type EnemyId } from '../config/enemies.config';
import { GAME } from '../config/game.config';
import { creatureKey, fitToSize } from '../gfx/textures';

let nextUid = 1;

export class Enemy extends Phaser.GameObjects.Sprite {
  /** Identifiant unique de cette apparition (les objets sont recyclés). */
  uid = 0;
  enemyId: EnemyId = 'ratounet';
  def: EnemyDef = getEnemy('ratounet');
  hp = 0;
  maxHp = 0;
  damage = 0;
  speed = 0;
  radius = 10;
  kbx = 0;
  kby = 0;
  flash = 0;
  /** Phase de l'animation de marche. */
  wobble = 0;

  spawn(id: EnemyId, x: number, y: number, hpMult: number, damageMult: number): this {
    this.uid = nextUid++;
    this.enemyId = id;
    this.def = getEnemy(id);
    this.maxHp = Math.max(1, Math.round(this.def.hp * hpMult));
    this.hp = this.maxHp;
    this.damage = Math.max(1, Math.round(this.def.damage * damageMult));
    this.speed = this.def.speed * Phaser.Math.FloatBetween(0.9, 1.1);
    const size = GAME.creatureSize * this.def.size;
    this.radius = size * 0.36;
    this.kbx = this.kby = 0;
    this.flash = 0;
    this.wobble = Math.random() * Math.PI * 2;
    this.setTexture(creatureKey(id));
    fitToSize(this, size);
    this.setPosition(x, y).setActive(true).setVisible(true).clearTint().setAlpha(1).setAngle(0);
    return this;
  }

  kill(): void {
    this.setActive(false).setVisible(false);
  }
}
