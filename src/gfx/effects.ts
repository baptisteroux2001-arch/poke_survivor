import Phaser from 'phaser';
import { GAME } from '../config/game.config';
import { FONT } from '../ui/text';
import { RES } from '../ui/view';
import { NUMBER_STYLES, isNumberText, numberFontKey, type NumberKind } from './numberFont';
import { RingLayer } from './rings';

export type { NumberKind };

const TOP = 1e7;

interface FloatingNumber {
  text: Phaser.GameObjects.BitmapText;
  life: number;
  vy: number;
}

/** Particules, nombres de dégâts flottants, secousses d'écran. */
export class Effects {
  private emitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private numbers: FloatingNumber[] = [];
  private next = 0;
  private rings: RingLayer;

  constructor(private scene: Phaser.Scene) {
    this.emitter = scene.add.particles(0, 0, 'px', {
      speed: { min: 50, max: 190 },
      lifespan: { min: 220, max: 480 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0.2 },
      emitting: false,
    });
    this.emitter.setDepth(TOP - 1);
    this.rings = new RingLayer(scene, TOP - 2);
    for (let i = 0; i < 70; i++) {
      const text = scene.add
        .bitmapText(0, 0, numberFontKey('normal'), '', NUMBER_STYLES.normal.size)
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
    const str = kind === 'crit' ? `${value}!` : `${value}`;
    if (!isNumberText(str)) return this.word(x, y, str, kind);
    const n = this.numbers[this.next];
    this.next = (this.next + 1) % this.numbers.length;
    const style = NUMBER_STYLES[kind];
    n.text
      .setFont(numberFontKey(kind), style.size)
      .setText(str)
      .setPosition(x + Phaser.Math.Between(-6, 6), y)
      .setAlpha(1)
      .setScale(kind === 'crit' ? 1.4 : kind === 'dot' ? 1 : 1.15)
      .setVisible(true);
    n.life = 0.65;
    n.vy = -55;
  }

  /** Petit mot qui monte et s'efface (« ✦ SHINY ») : rare, un texte normal suffit. */
  private word(x: number, y: number, str: string, kind: NumberKind): void {
    const s = NUMBER_STYLES[kind];
    const t = this.scene.add
      .text(x, y, str, { fontFamily: FONT, fontStyle: 'bold', fontSize: `${s.size}px`, color: s.color, stroke: '#10121a', strokeThickness: 3, resolution: RES })
      .setOrigin(0.5)
      .setDepth(TOP);
    this.scene.tweens.add({ targets: t, y: y - 30, duration: 900, ease: 'Cubic.easeOut' });
    this.scene.tweens.add({ targets: t, alpha: 0, delay: 600, duration: 300, onComplete: () => t.destroy() });
  }

  shake(intensity = 0.004, duration = 110): void {
    if (GAME.effects.screenShake) this.scene.cameras.main.shake(duration, intensity);
  }

  /** Onde de choc + étincelles autour d'un point (level-up). */
  ring(x: number, y: number, color: number, radius: number, withBurst = true): void {
    this.rings.add(x, y, 8, radius, 420, [
      { color, width: 6 },
      { color: 0xffffff, width: 2, mult: 0.85 },
    ]);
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
