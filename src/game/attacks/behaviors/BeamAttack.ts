import { Attack } from '../Attack';

/** beam : rayon dans la direction du regard, actif pendant `duration`. */
export class BeamAttack extends Attack {
  private activeUntil = 0;
  private startedAt = 0;

  protected trigger(): boolean {
    this.startedAt = this.game.clock;
    this.activeUntil = this.game.clock + this.stats.duration;
    return true;
  }

  protected nextDelay(): number {
    return this.stats.duration + this.stats.cooldown;
  }

  protected tick(): void {
    const now = this.game.clock;
    if (now >= this.activeUntil) return;
    const p = this.game.player;
    const s = this.stats;
    const dir = this.facing();
    const len = this.params.range ?? 320;
    const width = 12 * s.area;
    const grow = Math.min(1, (now - this.startedAt) / 120);
    const end = Math.min(1, (this.activeUntil - now) / 120);
    const w = width * Math.min(grow, end);
    const ex = p.x + Math.cos(dir) * len;
    const ey = p.y + Math.sin(dir) * len;
    const g = this.game.fxAbove;
    g.lineStyle(w * 2.2, this.color, 0.25).lineBetween(p.x, p.y, ex, ey);
    g.lineStyle(w, this.color, 0.8).lineBetween(p.x, p.y, ex, ey);
    g.lineStyle(Math.max(1, w * 0.35), 0xffffff, 0.9).lineBetween(p.x, p.y, ex, ey);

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
}
