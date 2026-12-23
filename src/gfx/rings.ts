import Phaser from 'phaser';

interface Ring {
  x: number;
  y: number;
  from: number;
  to: number;
  t: number;
  duration: number;
  strokes: RingStroke[];
  ease: (k: number) => number;
  alpha: number;
}

export interface RingStroke {
  color: number;
  width: number;
  /** Rayon du trait : rayon de l'anneau × mult + add. */
  mult?: number;
  add?: number;
  alpha?: number;
}

/** Anneaux qui s'élargissent en s'effaçant, tous dessinés par un seul objet (au lieu d'un objet et une animation chacun). */
export class RingLayer {
  private readonly g: Phaser.GameObjects.Graphics;
  private rings: Ring[] = [];
  private drawn = false;
  private pts: { x: number; y: number }[] = [];

  constructor(scene: Phaser.Scene, depth: number, blend: Phaser.BlendModes = Phaser.BlendModes.NORMAL) {
    this.g = scene.add.graphics().setDepth(depth).setBlendMode(blend);
    const step = (_t: number, dt: number) => this.update(dt);
    scene.events.on(Phaser.Scenes.Events.UPDATE, step);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, step));
  }

  add(x: number, y: number, from: number, to: number, duration: number, strokes: RingStroke[], alpha = 1, ease: (k: number) => number = Phaser.Math.Easing.Cubic.Out): void {
    this.rings.push({ x, y, from, to, t: 0, duration, strokes, ease, alpha });
  }

  private update(dt: number): void {
    if (!this.rings.length && !this.drawn) return;
    const g = this.g.clear();
    this.drawn = this.rings.length > 0;
    this.rings = this.rings.filter((o) => {
      o.t += dt;
      if (o.t >= o.duration) return false;
      const k = o.ease(o.t / o.duration);
      const r = o.from + (o.to - o.from) * k;
      const a = o.alpha * (1 - k);
      for (const s of o.strokes) {
        const rr = r * (s.mult ?? 1) + (s.add ?? 0);
        if (rr > 0.5) g.lineStyle(s.width, s.color, a * (s.alpha ?? 1)).strokePoints(this.circle(o.x, o.y, rr), true, true);
      }
      return true;
    });
  }

  /** Cercle avec juste assez de côtés pour paraître rond. */
  private circle(x: number, y: number, r: number): Phaser.Types.Math.Vector2Like[] {
    const n = Phaser.Math.Clamp(Math.round(r * 0.6), 16, 48);
    this.pts.length = 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.pts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
    }
    return this.pts;
  }
}
