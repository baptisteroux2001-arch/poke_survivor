import Phaser from 'phaser';
import { loopFx, playFx, fxPalette } from '../../../gfx/fx';
import { Attack } from '../Attack';

interface Strike {
  x: number;
  y: number;
  r: number;
  /** Début de l'avertissement et instant de l'impact (horloge ms). */
  start: number;
  at: number;
  marker: Phaser.GameObjects.Sprite | null;
  meteor: Phaser.GameObjects.Sprite | null;
}

/** strike : frappes du ciel, annoncées par une cible au sol. */
export class StrikeAttack extends Attack {
  private pending: Strike[] = [];

  private get isMeteor(): boolean {
    return this.params.sprite === 'meteor';
  }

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

    const before = this.pending.length;
    for (let i = 0; i < s.count; i++) {
      let x: number;
      let y: number;
      if (pr.randomTargets) {
        // un ennemi au hasard parmi ceux à l'écran ; aucun ennemi : pas de frappe dans le vide
        const e = this.game.randomEnemyNear(p.x, p.y, 430);
        if (!e) continue;
        x = e.x;
        y = e.y;
      } else {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * scatter;
        x = center!.x + Math.cos(a) * d;
        y = center!.y + Math.sin(a) * d;
      }
      const start = now + i * stagger;
      this.pending.push({ x, y, r, start, at: start + delay, marker: null, meteor: null });
    }
    // aucune cible : on réessaie bientôt (pas de recharge perdue)
    return this.pending.length > before;
  }

  protected tick(): void {
    const now = this.game.clock;
    for (const st of this.pending) {
      if (st.start > now) continue;
      const k = Math.min(1, (now - st.start) / (st.at - st.start));
      // cible au sol qui se resserre
      st.marker ??= loopFx(this.game, 'fx_target', st.x, st.y, { tint: this.color, depth: -5e5, alpha: 0.9 });
      st.marker.setScale((st.r / 14.5) * (1.3 - 0.3 * k));
      if (this.isMeteor) {
        st.meteor ??= loopFx(this.game, 'fx_meteor', st.x, st.y, { tint: this.color, scale: 1 + st.r / 60, glow: true });
        const h = (1 - k) * 260;
        st.meteor.setPosition(st.x - h * 0.5, st.y - h);
        this.game.vfx.trail(st.meteor.x, st.meteor.y, this.color, 2);
      }
      if (now >= st.at) this.impact(st);
    }
    this.pending = this.pending.filter((st) => now < st.at);
  }

  private impact(st: Strike): void {
    st.marker?.destroy();
    st.meteor?.destroy();
    this.game.forEachEnemyNear(st.x, st.y, st.r + 24, (e) => {
      const rr = st.r + e.radius;
      if ((e.x - st.x) ** 2 + (e.y - st.y) ** 2 <= rr * rr) this.hit(e, Math.atan2(e.y - st.y, e.x - st.x));
    });
    if (!this.isMeteor) {
      // éclair qui tombe du haut de l'écran
      const top = this.game.viewRect.top - 20;
      const b = this.game.add.image(st.x, st.y, fxPalette(this.game, 'fx_bolt', this.color), Phaser.Math.Between(0, 2)).setOrigin(0.5, 1);
      b.setScale(2, (st.y - top) / 64).setDepth(1e7 - 20);
      this.game.tweens.add({ targets: b, alpha: 0, duration: 200, onComplete: () => b.destroy() });
      const core = this.game.add.image(st.x, st.y, 'fx_bolt', Phaser.Math.Between(0, 2)).setOrigin(0.5, 1);
      core.setScale(0.6, (st.y - top) / 64).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 19);
      this.game.tweens.add({ targets: core, alpha: 0, duration: 140, onComplete: () => core.destroy() });
    }
    this.game.vfx.flash(st.x, st.y, this.color, st.r * 1.2);
    this.game.vfx.ring(st.x, st.y, this.color, st.r * 1.3);
    playFx(this.game, 'fx_explosion', st.x, st.y, { tint: this.color, scale: (st.r / 14) * 0.85, depth: -4e5, alpha: 0.9 }); // sous les Pokémon : ils restent toujours visibles
    this.game.effects.burst(st.x, st.y, this.color, 8);
    // pas de tremblement : avec beaucoup de frappes (Draco-Météore, Colère…), l'écran devenait illisible
  }

  destroy(): void {
    for (const st of this.pending) {
      st.marker?.destroy();
      st.meteor?.destroy();
    }
    this.pending = [];
  }
}
