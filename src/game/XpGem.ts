import Phaser from 'phaser';
import { GAME } from '../config/game.config';

export function gemTier(value: number): number {
  let tier = 0;
  GAME.gems.tiers.forEach((t, i) => {
    if (value >= t.minValue) tier = i;
  });
  return tier;
}

export class XpGem extends Phaser.GameObjects.Image {
  value = 1;
  attracted = false;
  speed = 0;

  drop(x: number, y: number, value: number): this {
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
    this.setTexture(`gem_${gemTier(this.value)}`);
  }

  kill(): void {
    this.setActive(false).setVisible(false);
  }
}
