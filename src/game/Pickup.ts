import Phaser from 'phaser';
import { GAME } from '../config/game.config';

export function gemTier(value: number): number {
  let tier = 0;
  GAME.gems.tiers.forEach((t, i) => {
    if (value >= t.minValue) tier = i;
  });
  return tier;
}

export type PickupKind = 'xp' | 'coin' | 'chest' | 'magnet';

/** Objet ramassable : gemme d'XP, pièce, coffre ou aimant. */
export class Pickup extends Phaser.GameObjects.Image {
  kind: PickupKind = 'xp';
  value = 1;
  attracted = false;
  speed = 0;

  drop(kind: PickupKind, x: number, y: number, value: number): this {
    this.kind = kind;
    this.value = value;
    this.attracted = false;
    this.speed = 0;
    this.refreshTexture();
    this.setPosition(x, y).setActive(true).setVisible(true).setScale(2).setDepth(y - 1000);
    return this;
  }

  addValue(v: number): void {
    this.value += v;
    this.refreshTexture();
  }

  private refreshTexture(): void {
    this.setTexture(this.kind === 'xp' ? `gem_${gemTier(this.value)}` : this.kind);
  }

  kill(): void {
    this.setActive(false).setVisible(false);
  }
}
