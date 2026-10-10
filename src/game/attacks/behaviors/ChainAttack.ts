import { Attack } from '../Attack';
import type { Enemy } from '../../Enemy';

interface Bolt {
  points: { x: number; y: number }[];
  until: number;
}

/** chain : éclair qui saute d'ennemi en ennemi (`bounces` sauts, `count` chaînes). */
export class ChainAttack extends Attack {
  private bolts: Bolt[] = [];

  protected trigger(): boolean {
    const p = this.game.player;
    const s = this.stats;
    const range = (this.params.range ?? 150) * s.area;
    const starts = new Set<number>();
    let fired = false;
    for (let c = 0; c < s.count; c++) {
      const first = this.game.nearestEnemy(p.x, p.y, Math.max(380, range * 2.5), starts);
      if (!first) break;
      starts.add(first.uid);
      const hits = new Set<number>();
      const points = [{ x: p.x, y: p.y }];
      let cur: Enemy | null = first;
      let from = { x: p.x, y: p.y };
      for (let j = 0; cur && j <= s.bounces; j++) {
        hits.add(cur.uid);
        points.push({ x: cur.x, y: cur.y });
        const angle = Math.atan2(cur.y - from.y, cur.x - from.x);
        from = { x: cur.x, y: cur.y };
        this.hit(cur, angle);
        cur = this.game.nearestEnemy(from.x, from.y, range, hits);
      }
      this.bolts.push({ points, until: this.game.clock + 170 });
      fired = true;
    }
    return fired;
  }

  protected tick(): void {
    const g = this.game.fxAbove;
    const now = this.game.clock;
    this.bolts = this.bolts.filter((b) => b.until > now);
    for (const b of this.bolts) {
      const alpha = (b.until - now) / 170;
      for (const [w, c] of [[6, this.color], [2, 0xffffff]] as const) {
        g.lineStyle(w, c, alpha);
        g.beginPath();
        g.moveTo(b.points[0].x, b.points[0].y);
        for (let i = 1; i < b.points.length; i++) {
          const a = b.points[i - 1];
          const z = b.points[i];
          // petit zigzag au milieu de chaque segment
          const mx = (a.x + z.x) / 2 + (Math.random() - 0.5) * 18;
          const my = (a.y + z.y) / 2 + (Math.random() - 0.5) * 18;
          g.lineTo(mx, my);
          g.lineTo(z.x, z.y);
        }
        g.strokePath();
      }
    }
  }
}
