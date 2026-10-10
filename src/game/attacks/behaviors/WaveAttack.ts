import { Attack } from '../Attack';

interface Wave {
  ox: number;
  oy: number;
  dir: number;
  dist: number;
  until: number;
  hits: Set<number>;
}

/** wave : vague qui part du joueur et balaie l'écran dans la direction du regard. */
export class WaveAttack extends Attack {
  private waves: Wave[] = [];

  protected trigger(): boolean {
    const p = this.game.player;
    const n = Math.max(1, this.stats.count);
    for (let i = 0; i < n; i++) {
      const dir = this.facing() + (i / n) * Math.PI * 2;
      this.waves.push({ ox: p.x, oy: p.y, dir, dist: 0, until: this.game.clock + this.stats.duration, hits: new Set() });
    }
    return true;
  }

  protected tick(dt: number): void {
    const now = this.game.clock;
    const s = this.stats;
    const length = (this.params.range ?? 220) * s.area; // largeur du front de vague
    const thick = 34 * Math.sqrt(s.area);
    const g = this.game.fxAbove;
    this.waves = this.waves.filter((w) => w.until > now);
    for (const w of this.waves) {
      w.dist += s.speed * dt;
      const ux = Math.cos(w.dir);
      const uy = Math.sin(w.dir);
      const cx = w.ox + ux * w.dist;
      const cy = w.oy + uy * w.dist;
      const px = -uy;
      const py = ux;
      const alpha = Math.min(1, (w.until - now) / 250);
      const hl = length / 2;
      const ht = thick / 2;
      g.fillStyle(this.color, 0.45 * alpha);
      g.fillPoints(
        [
          { x: cx - ux * ht + px * hl, y: cy - uy * ht + py * hl },
          { x: cx + ux * ht + px * hl * 0.9, y: cy + uy * ht + py * hl * 0.9 },
          { x: cx + ux * ht - px * hl * 0.9, y: cy + uy * ht - py * hl * 0.9 },
          { x: cx - ux * ht - px * hl, y: cy - uy * ht - py * hl },
        ],
        true,
      );
      g.lineStyle(4, 0xffffff, 0.7 * alpha).lineBetween(cx + ux * ht + px * hl * 0.9, cy + uy * ht + py * hl * 0.9, cx + ux * ht - px * hl * 0.9, cy + uy * ht - py * hl * 0.9);

      this.game.forEachEnemyNear(cx, cy, hl + 30, (e) => {
        if (w.hits.has(e.uid)) return;
        const rx = e.x - cx;
        const ry = e.y - cy;
        if (Math.abs(rx * ux + ry * uy) > ht + e.radius) return;
        if (Math.abs(rx * px + ry * py) > hl) return;
        w.hits.add(e.uid);
        this.hit(e, w.dir);
      });
    }
  }
}
