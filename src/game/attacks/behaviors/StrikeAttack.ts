import { Attack } from '../Attack';

interface Strike {
  x: number;
  y: number;
  r: number;
  /** Début de l'avertissement et instant de l'impact (horloge ms). */
  start: number;
  at: number;
}

interface Impact {
  x: number;
  y: number;
  r: number;
  until: number;
}

/** strike : frappes du ciel, annoncées par un cercle au sol. */
export class StrikeAttack extends Attack {
  private pending: Strike[] = [];
  private impacts: Impact[] = [];

  protected trigger(): boolean {
    const p = this.game.player;
    const s = this.stats;
    const pr = this.params;
    const r = (pr.radius ?? 40) * s.area;
    const delay = pr.delay ?? 450;
    const stagger = pr.stagger ?? 90;
    const scatter = pr.scatter ?? 60;
    const now = this.game.clock;
    const center = pr.randomTargets ? null : this.game.nearestEnemy(p.x, p.y, 450);
    if (!pr.randomTargets && !center) return false;

    for (let i = 0; i < s.count; i++) {
      let x: number;
      let y: number;
      if (pr.randomTargets) {
        const e = this.game.randomEnemyNear(p.x, p.y, 430);
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * 220;
        x = e ? e.x : p.x + Math.cos(a) * d;
        y = e ? e.y : p.y + Math.sin(a) * d;
      } else {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * scatter;
        x = center!.x + Math.cos(a) * d;
        y = center!.y + Math.sin(a) * d;
      }
      const start = now + i * stagger;
      this.pending.push({ x, y, r, start, at: start + delay });
    }
    return true;
  }

  protected tick(): void {
    const now = this.game.clock;
    const below = this.game.fxBelow;
    const above = this.game.fxAbove;
    const meteor = this.params.sprite === 'meteor';

    for (const st of this.pending) {
      if (st.start > now) continue;
      const k = Math.min(1, (now - st.start) / (st.at - st.start));
      below.lineStyle(2, this.color, 0.8).strokeCircle(st.x, st.y, st.r);
      below.fillStyle(this.color, 0.15 + 0.25 * k).fillCircle(st.x, st.y, st.r * k);
      if (meteor) {
        // le météore tombe en diagonale vers sa cible
        const h = (1 - k) * 260;
        above.fillStyle(this.color, 1).fillCircle(st.x + h * 0.5, st.y - h, 7 + st.r * 0.15);
        above.fillStyle(0xffffff, 0.8).fillCircle(st.x + h * 0.5, st.y - h, 3 + st.r * 0.06);
      }
      if (now >= st.at) this.impact(st);
    }
    this.pending = this.pending.filter((st) => now < st.at);

    const top = this.game.cameras.main.worldView.top;
    this.impacts = this.impacts.filter((im) => im.until > now);
    for (const im of this.impacts) {
      const a = (im.until - now) / 180;
      if (!meteor) {
        above.lineStyle(8, this.color, a).lineBetween(im.x, top, im.x, im.y);
        above.lineStyle(3, 0xffffff, a).lineBetween(im.x, top, im.x, im.y);
      }
      above.fillStyle(0xffffff, a * 0.6).fillCircle(im.x, im.y, im.r * (1.2 - a * 0.2));
    }
  }

  private impact(st: Strike): void {
    this.game.forEachEnemyNear(st.x, st.y, st.r + 24, (e) => {
      const rr = st.r + e.radius;
      if ((e.x - st.x) ** 2 + (e.y - st.y) ** 2 <= rr * rr) this.hit(e, Math.atan2(e.y - st.y, e.x - st.x));
    });
    this.impacts.push({ x: st.x, y: st.y, r: st.r, until: this.game.clock + 180 });
    this.game.effects.burst(st.x, st.y, this.color, 10);
    this.game.effects.shake(0.002, 60);
  }
}
