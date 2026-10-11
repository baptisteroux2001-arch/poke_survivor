import Phaser from 'phaser';
import { GAME } from '../config/game.config';
import { FONT } from '../ui/text';
import { RES } from '../ui/view';

export type NumberKind = 'normal' | 'fort' | 'faible' | 'crit' | 'player' | 'heal' | 'dot';

const NUMBER_STYLES: Record<NumberKind, { color: string; size: number }> = {
  normal: { color: '#ffffff', size: 14 },
  fort: { color: '#ffa040', size: 17 },
  faible: { color: '#a8a8b0', size: 12 },
  crit: { color: '#ffe94a', size: 20 },
  player: { color: '#ff5252', size: 16 },
  heal: { color: '#69f08a', size: 15 },
  dot: { color: '#d9c2ff', size: 11 },
};

const TOP = 1e7;

interface FloatingNumber {
  text: Phaser.GameObjects.Text;
  life: number;
  vy: number;
}

/** Particules, nombres de dégâts flottants, secousses d'écran. */
export class Effects {
  private emitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private numbers: FloatingNumber[] = [];
  private next = 0;

  constructor(private scene: Phaser.Scene) {
    this.emitter = scene.add.particles(0, 0, 'px', {
      speed: { min: 50, max: 190 },
      lifespan: { min: 220, max: 480 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0.2 },
      emitting: false,
    });
    this.emitter.setDepth(TOP - 1);
    for (let i = 0; i < 70; i++) {
      const text = scene.add
        .text(0, 0, '', { fontFamily: FONT, fontStyle: 'bold', fontSize: '14px', color: '#fff', stroke: '#10121a', strokeThickness: 3, resolution: RES })
        .setOrigin(0.5)
        .setDepth(TOP)
        .setVisible(false);
      this.numbers.push({ text, life: 0, vy: 0 });
    }
  }

  spark(x: number, y: number, color: number, count = 4): void {
    this.emitter.setParticleTint(color);
    this.emitter.explode(count, x, y);
  }

  burst(x: number, y: number, color: number, count = 14): void {
    this.emitter.setParticleTint(color);
    this.emitter.explode(count, x, y);
    this.emitter.setParticleTint(0xffffff);
    this.emitter.explode(Math.ceil(count / 3), x, y);
  }

  number(x: number, y: number, value: number | string, kind: NumberKind = 'normal'): void {
    if (!GAME.effects.damageNumbers) return;
    const n = this.numbers[this.next];
    this.next = (this.next + 1) % this.numbers.length;
    const style = NUMBER_STYLES[kind];
    n.text
      .setText(kind === 'crit' ? `${value}!` : `${value}`)
      .setFontSize(style.size)
      .setColor(style.color)
      .setPosition(x + Phaser.Math.Between(-6, 6), y)
      .setAlpha(1)
      .setScale(kind === 'crit' ? 1.4 : kind === 'dot' ? 1 : 1.15)
      .setVisible(true);
    n.life = 0.65;
    n.vy = -55;
  }

  shake(intensity = 0.004, duration = 110): void {
    if (GAME.effects.screenShake) this.scene.cameras.main.shake(duration, intensity);
  }

  /** Onde de choc + étincelles autour d'un point (level-up). */
  ring(x: number, y: number, color: number, radius: number, withBurst = true): void {
    const g = this.scene.add.graphics().setDepth(TOP - 2);
    const state = { r: 8, a: 1 };
    this.scene.tweens.add({
      targets: state,
      r: radius,
      a: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        g.clear();
        g.lineStyle(6, color, state.a);
        g.strokeCircle(x, y, state.r);
        g.lineStyle(2, 0xffffff, state.a);
        g.strokeCircle(x, y, state.r * 0.85);
      },
      onComplete: () => g.destroy(),
    });
    if (withBurst) this.burst(x, y, color, 30);
    else this.burst(x, y, color, 12);
  }

  update(dt: number): void {
    for (const n of this.numbers) {
      if (n.life <= 0) continue;
      n.life -= dt;
      n.text.y += n.vy * dt;
      n.vy *= 0.92;
      if (n.text.scale > 1) n.text.setScale(Math.max(1, n.text.scale - dt * 2));
      if (n.life < 0.25) n.text.setAlpha(Math.max(0, n.life / 0.25));
      if (n.life <= 0) n.text.setVisible(false);
    }
  }
}
