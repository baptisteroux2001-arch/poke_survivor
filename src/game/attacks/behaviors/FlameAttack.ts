import Phaser from 'phaser';
import { loopFx } from '../../../gfx/fx';
import { Attack } from '../Attack';

/** Taille du dessin du jet (fx_firejet) : longueur, et demi-largeur des flammes au plus large. */
const JET = { w: 160, half: 18 };
/** Allumage et extinction (ms). */
const IGNITE = 160;
const FADE = 220;
/** Vitesse à laquelle le jet pivote vers sa cible (radians par seconde) : il balaie au lieu de sauter d'un ennemi à l'autre. */
const TURN = 9;

/** beam avec `flame` : faisceau de feu (Lance-Flammes), serré à la sortie puis de plus en plus large ; il touche exactement ce qu'il dessine. */
export class FlameAttack extends Attack {
  private activeUntil = 0;
  private startedAt = 0;
  private dir = 0;
  private jet: Phaser.GameObjects.Sprite | null = null;
  private heat: Phaser.GameObjects.Image[] = [];
  private embers: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  protected trigger(): boolean {
    // recharge plus courte que la durée (cadence très haute) : le jet continue sans se rallumer
    if (this.game.clock >= this.activeUntil) {
      this.startedAt = this.game.clock;
      this.dir = this.aim(this.length + 60);
    }
    this.activeUntil = this.game.clock + this.stats.duration;
    return true;
  }

  protected nextDelay(): number {
    return this.stats.duration + this.stats.cooldown;
  }

  /** Longueur du jet : la zone d'effet l'allonge à moitié, elle l'élargit surtout. */
  private get length(): number {
    return (this.params.range ?? 300) * (1 + (this.stats.area - 1) * 0.5);
  }

  protected tick(dt: number): void {
    const now = this.game.clock;
    const left = this.activeUntil - now;
    if (left <= 0) {
      this.show(false);
      return;
    }
    const p = this.game.player;
    const target = this.aim(this.length + 60);
    this.dir += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(target - this.dir), -TURN * dt, TURN * dt);

    // le jet s'allonge à l'allumage, s'amincit à la fin
    const grow = Phaser.Math.Easing.Cubic.Out(Math.min(1, (now - this.startedAt) / IGNITE));
    const thin = Math.min(1, left / FADE);
    const len = this.length * grow;
    const scaleY = 1.9 * this.stats.area * (0.45 + 0.55 * thin);
    const ux = Math.cos(this.dir);
    const uy = Math.sin(this.dir);
    // il sort devant le Pokémon, pas de son ventre
    const x = p.x + ux * p.radius * 0.7;
    const y = p.y + uy * p.radius * 0.7;
    this.draw(x, y, ux, uy, len, scaleY, thin);

    const tick = this.params.tickMs ?? 150;
    this.game.forEachEnemyNear(x + (ux * len) / 2, y + (uy * len) / 2, len / 2 + JET.half * scaleY + 30, (e) => {
      const rx = e.x - x;
      const ry = e.y - y;
      const along = rx * ux + ry * uy;
      if (along < -e.radius || along > len + e.radius * 0.5) return;
      const perp = Math.abs(rx * uy - ry * ux);
      // même profil que le dessin : étroit au départ, pleine largeur aux deux tiers
      const half = scaleY * (3 + (JET.half - 3) * Phaser.Math.Clamp(along / (len * 0.65), 0, 1));
      if (perp > half + e.radius || !this.ready(e, tick)) return;
      this.hit(e, this.dir, { knockMult: 0.6 });
      if (Math.random() < 0.35) this.game.vfx.impact(e.x - ux * e.radius * 0.5, e.y - uy * e.radius * 0.5, 0xffa030, 0.6);
    });
  }

  private draw(x: number, y: number, ux: number, uy: number, len: number, scaleY: number, alpha: number): void {
    if (!this.jet) {
      this.heat = [this.game.vfx.halo(0xff7a1c, 1, 0.5), this.game.vfx.halo(0xffb52e, 1, 0.5), this.game.vfx.halo(0xffe9a0, 1, 0.8)];
      this.heat.forEach((g, i) => g.setDepth(1e7 - (i === 2 ? 18 : 21)));
      this.jet = loopFx(this.game, 'fx_firejet', x, y, { originX: 0.01, depth: 1e7 - 20 });
      this.embers = this.game.add.particles(0, 0, 'px', {
        lifespan: { min: 260, max: 560 },
        speed: { min: 60, max: 190 },
        angle: { onEmit: () => Phaser.Math.RadToDeg(this.dir) + Phaser.Math.Between(-38, 38) },
        scale: { start: 1.7, end: 0 },
        tint: [0xffe066, 0xffb52e, 0xff7a1c],
        blendMode: Phaser.BlendModes.ADD,
        frequency: 45,
        emitting: false,
      });
      this.embers.setDepth(1e7 - 19);
    }
    this.show(true);
    const flicker = 1 + 0.05 * Math.sin(this.game.clock / 38);
    this.jet
      .setPosition(x, y)
      .setRotation(this.dir)
      .setScale(Math.max(0.05, len / JET.w), scaleY * flicker)
      .setAlpha(0.35 + 0.65 * alpha);
    // lueur chaude : large sous le bout du jet, vive à la sortie
    const wide = (JET.half * scaleY * 2) / 48;
    this.heat[0].setPosition(x + ux * len * 0.68, y + uy * len * 0.68).setScale(wide * 2.7 * flicker).setAlpha(0.42 * alpha);
    this.heat[1].setPosition(x + ux * len * 0.32, y + uy * len * 0.32).setScale(wide * 1.7 * flicker).setAlpha(0.4 * alpha);
    this.heat[2].setPosition(x + ux * 6, y + uy * 6).setScale(0.62 * flicker * this.stats.area).setAlpha(0.85 * alpha);
    this.embers!.setPosition(x + ux * len * 0.72, y + uy * len * 0.72);
  }

  private show(on: boolean): void {
    if (!this.jet || this.jet.visible === on) return;
    this.jet.setVisible(on);
    for (const g of this.heat) g.setVisible(on);
    if (on) this.embers!.start();
    else this.embers!.stop();
  }

  destroy(): void {
    this.jet?.destroy();
    this.jet = null;
    for (const g of this.heat) g.destroy();
    this.heat = [];
    this.embers?.destroy();
    this.embers = null;
  }
}
