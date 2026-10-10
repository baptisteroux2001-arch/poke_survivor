import { Attack } from '../Attack';

interface Ring {
  start: number;
  hits: Set<number>;
}

const PULSE_MS = 320;

/** aura : zone autour du joueur, permanente (coups réguliers) ou pulsée (onde à chaque recharge). */
export class AuraAttack extends Attack {
  private rings: Ring[] = [];

  private get radius(): number {
    return (this.params.radius ?? 70) * this.stats.area;
  }

  protected trigger(): boolean {
    if (!this.params.pulse) return true;
    this.rings.push({ start: this.game.clock, hits: new Set() });
    const heal = this.params.heal ?? 0;
    if (heal > 0) this.game.healPlayer(this.game.player.stats.maxHp * heal);
    return true;
  }

  protected tick(dt: number): void {
    const p = this.game.player;
    const R = this.radius;
    const g = this.game.fxBelow;
    const now = this.game.clock;
    const pull = this.params.pull ?? 0;

    if (!this.params.pulse) {
      const tick = this.params.tickMs ?? 500;
      const wobble = 0.5 + 0.5 * Math.sin(now / 180);
      g.fillStyle(this.color, 0.12 + 0.06 * wobble).fillCircle(p.x, p.y, R);
      g.lineStyle(2, this.color, 0.45).strokeCircle(p.x, p.y, R);
      this.game.forEachEnemyNear(p.x, p.y, R + 24, (e) => {
        const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        if (d2 > (R + e.radius) ** 2) return;
        if (pull > 0) {
          const d = Math.sqrt(d2) || 1;
          e.x -= ((e.x - p.x) / d) * pull * dt;
          e.y -= ((e.y - p.y) / d) * pull * dt;
        }
        if (this.ready(e, tick)) this.hit(e, null, { knockMult: 0.4 });
      });
      return;
    }

    this.rings = this.rings.filter((r) => now - r.start < PULSE_MS);
    for (const ring of this.rings) {
      const k = (now - ring.start) / PULSE_MS;
      const r = R * k;
      g.lineStyle(6 * (1 - k) + 2, this.color, 1 - k).strokeCircle(p.x, p.y, r);
      g.fillStyle(this.color, 0.15 * (1 - k)).fillCircle(p.x, p.y, r);
      this.game.forEachEnemyNear(p.x, p.y, r + 24, (e) => {
        if (ring.hits.has(e.uid)) return;
        if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > (r + e.radius) ** 2) return;
        ring.hits.add(e.uid);
        this.hit(e, null);
      });
    }
  }
}
