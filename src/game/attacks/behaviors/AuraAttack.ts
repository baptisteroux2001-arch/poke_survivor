import Phaser from 'phaser';
import { attackSound } from '../../../audio/attackSfx';
import { isEvolvedAttack } from '../../upgrades';
import { loopFx } from '../../../gfx/fx';
import { Attack } from '../Attack';

interface Ring {
  start: number;
  hits: Set<number>;
  sprite: Phaser.GameObjects.Sprite;
}

const PULSE_MS = 340;
/** Délai entre deux échos d'une onde (`echoes`). */
const ECHO_MS = 180;

/** aura : zone autour du joueur, permanente (coups réguliers) ou pulsée (onde à chaque recharge). */
export class AuraAttack extends Attack {
  private rings: Ring[] = [];
  private field: Phaser.GameObjects.Sprite | null = null;

  private get radius(): number {
    return (this.params.radius ?? 70) * this.stats.area;
  }

  protected trigger(): boolean {
    if (!this.params.pulse) return true;
    const p = this.game.player;
    const echoes = this.params.echoes ?? 1;
    for (let k = 0; k < echoes; k++) {
      // échos : ondes suivantes un peu plus tard, chacune touche à nouveau
      const sprite = loopFx(this.game, 'fx_ring', p.x, p.y, { tint: this.color, glow: true, scale: 0.05 }).setVisible(k === 0);
      this.rings.push({ start: this.game.clock + k * ECHO_MS, hits: new Set(), sprite });
    }
    this.game.vfx.flash(p.x, p.y, this.color, 30, 260);
    this.game.vfx.ring(p.x, p.y, this.color, this.radius, PULSE_MS + 80, 4);
    if (echoes > 1) {
      this.game.vfx.shadowRing(p.x, p.y, this.radius, PULSE_MS + 160);
      for (let k = 1; k < echoes; k++) this.game.time.delayedCall(k * ECHO_MS, () => this.game.vfx.ring(this.game.player.x, this.game.player.y, this.color, this.radius, PULSE_MS + 80, 3));
    }
    const heal = this.params.heal ?? 0;
    if (heal > 0) this.game.healPlayer(this.game.player.stats.maxHp * heal);
    return true;
  }

  protected tick(dt: number): void {
    const p = this.game.player;
    const R = this.radius;
    const now = this.game.clock;
    const pull = this.params.pull ?? 0;

    if (!this.params.pulse) {
      // zone permanente : motif tramé qui tourne doucement
      this.field ??= loopFx(this.game, 'fx_aura', p.x, p.y, { tint: this.color, depth: -5e5, alpha: 0.55 });
      this.field.setPosition(p.x, p.y).setScale(R / 31).setRotation(now / 2500).setAlpha(0.45 + 0.1 * Math.sin(now / 180));
      const tick = this.params.tickMs ?? 500;
      let touched = false;
      this.game.forEachEnemyNear(p.x, p.y, R + 24, (e) => {
        const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        if (d2 > (R + e.radius) ** 2) return;
        if (pull > 0) {
          const d = Math.sqrt(d2) || 1;
          e.x -= ((e.x - p.x) / d) * pull * dt;
          e.y -= ((e.y - p.y) / d) * pull * dt;
        }
        if (this.ready(e, tick)) {
          this.hit(e, null, { knockMult: 0.4 });
          touched = true;
        }
      });
      // zone permanente : un son discret quand elle brûle des ennemis, espacé
      if (touched) attackSound(this.id, this.def.type, 'aura', isEvolvedAttack(this.id), 1100);
      return;
    }

    for (const ring of this.rings) {
      if (now < ring.start) continue;
      const k = Math.min(1, (now - ring.start) / PULSE_MS);
      const r = R * k;
      ring.sprite.setVisible(true);
      ring.sprite.setPosition(p.x, p.y).setScale(Math.max(0.05, r / 31)).setAlpha(1 - k * 0.8);
      this.game.forEachEnemyNear(p.x, p.y, r + 24, (e) => {
        if (ring.hits.has(e.uid)) return;
        if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > (r + e.radius) ** 2) return;
        ring.hits.add(e.uid);
        this.hit(e, null);
      });
    }
    this.rings = this.rings.filter((r) => {
      if (now - r.start < PULSE_MS) return true;
      r.sprite.destroy();
      return false;
    });
  }

  destroy(): void {
    this.field?.destroy();
    this.field = null;
    for (const r of this.rings) r.sprite.destroy();
    this.rings = [];
  }
}
