import Phaser from 'phaser';
import { Attack } from '../Attack';

/** beam : rayon pixel art dans la direction du regard, actif pendant `duration`. */
export class BeamAttack extends Attack {
  private activeUntil = 0;
  private startedAt = 0;
  private ray: Phaser.GameObjects.TileSprite | null = null;
  private frameTimer = 0;

  protected trigger(): boolean {
    this.startedAt = this.game.clock;
    this.activeUntil = this.game.clock + this.stats.duration;
    return true;
  }

  protected nextDelay(): number {
    return this.stats.duration + this.stats.cooldown;
  }

  protected tick(dt: number): void {
    const now = this.game.clock;
    if (now >= this.activeUntil) {
      this.ray?.setVisible(false);
      return;
    }
    const p = this.game.player;
    const s = this.stats;
    const dir = this.facing();
    const len = this.params.range ?? 320;
    const width = 12 * s.area;
    const grow = Math.min(1, (now - this.startedAt) / 120);
    const end = Math.min(1, (this.activeUntil - now) / 120);
    const w = width * Math.min(grow, end);

    if (!this.ray) {
      this.ray = this.game.add.tileSprite(0, 0, len, 16, 'fx_beam', 0).setOrigin(0, 0.5);
      this.ray.setTint(this.color).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 20);
    }
    this.frameTimer += dt;
    if (this.frameTimer > 0.06) {
      this.frameTimer = 0;
      this.ray.setFrame((Number(this.ray.frame.name) + 1) % 4);
    }
    this.ray.setVisible(true).setPosition(p.x, p.y).setRotation(dir).setScale(1, Math.max(0.1, w / 8));
    this.ray.tilePositionX -= dt * 500;

    const ux = Math.cos(dir);
    const uy = Math.sin(dir);
    const tick = this.params.tickMs ?? 250;
    // on parcourt le rayon par tronçons pour interroger la grille
    for (let t = 0; t <= len; t += 60) {
      const cx = p.x + ux * t;
      const cy = p.y + uy * t;
      this.game.forEachEnemyNear(cx, cy, 60 + width, (e) => {
        const rx = e.x - p.x;
        const ry = e.y - p.y;
        const along = rx * ux + ry * uy;
        if (along < 0 || along > len) return;
        const perp = Math.abs(rx * uy - ry * ux);
        if (perp > width / 2 + e.radius) return;
        if (this.ready(e, tick)) this.hit(e, dir, { knockMult: 0.3 });
      });
    }
  }

  destroy(): void {
    this.ray?.destroy();
    this.ray = null;
  }
}
