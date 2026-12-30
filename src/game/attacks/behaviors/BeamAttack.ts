import { fxPalette } from '../../../gfx/fx';
import Phaser from 'phaser';
import { Attack } from '../Attack';

/** beam : rayon pixel art dans la direction du regard, actif pendant `duration`. */
export class BeamAttack extends Attack {
  private activeUntil = 0;
  private startedAt = 0;
  private ray: Phaser.GameObjects.TileSprite | null = null;
  private core: Phaser.GameObjects.TileSprite | null = null;
  private glows: Phaser.GameObjects.Image[] = [];
  private frameTimer = 0;

  protected trigger(): boolean {
    this.startedAt = this.game.clock;
    this.activeUntil = this.game.clock + this.stats.duration;
    return true;
  }

  protected nextDelay(): number {
    return this.stats.duration + this.stats.cooldown;
  }

  protected tick(dt: number): void {
    const now = this.game.clock;
    if (now >= this.activeUntil) {
      this.ray?.setVisible(false);
      this.core?.setVisible(false);
      for (const g of this.glows) g.setVisible(false);
      return;
    }
    const p = this.game.player;
    const s = this.stats;
    const len = this.params.range ?? 320;
    // le rayon suit l'ennemi le plus proche à portée (sinon le regard du joueur)
    const dir = this.aim(len + 40);
    const width = 12 * s.area;
    const grow = Math.min(1, (now - this.startedAt) / 120);
    const end = Math.min(1, (this.activeUntil - now) / 120);
    const w = width * Math.min(grow, end);

    if (!this.ray) {
      this.ray = this.game.add.tileSprite(0, 0, len, 16, fxPalette(this.game, 'fx_beam', this.color), 0).setOrigin(0, 0.5).setTileScale(0.5);
      this.ray.setDepth(1e7 - 20);
      this.core = this.game.add.tileSprite(0, 0, len, 16, 'fx_beam', 0).setOrigin(0, 0.5).setTileScale(0.5);
      this.core.setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 19).setAlpha(0.2);
      this.glows = [this.game.vfx.halo(this.color, 1, 0.8), this.game.vfx.halo(this.color, 1, 0.6)];
      for (const g of this.glows) g.setDepth(1e7 - 21);
    }
    this.frameTimer += dt;
    if (this.frameTimer > 0.06) {
      this.frameTimer = 0;
      this.ray.setFrame((Number(this.ray.frame.name) + 1) % 4);
    }
    this.ray.setVisible(true).setPosition(p.x, p.y).setRotation(dir).setScale(1, Math.max(0.1, w / 8));
    this.ray.tilePositionX -= dt * 500;
    this.core!.setVisible(true).setPosition(p.x, p.y).setRotation(dir).setScale(1, Math.max(0.05, w / 30));
    this.core!.tilePositionX -= dt * 700;
    const pulse = 1 + 0.12 * Math.sin(now / 45);
    this.glows[0].setVisible(true).setPosition(p.x + Math.cos(dir) * 8, p.y + Math.sin(dir) * 8).setScale(((w * 2.6) / 48) * pulse);
    this.glows[1].setVisible(true).setPosition(p.x + Math.cos(dir) * len, p.y + Math.sin(dir) * len).setScale(((w * 2) / 48) * pulse);
    if (Math.random() < 0.6) {
      const t = Math.random() * len;
      this.game.vfx.trail(p.x + Math.cos(dir) * t, p.y + Math.sin(dir) * t, this.color);
    }
    if (this.params.sparkle && Math.random() < 0.45) {
      // gerbes d'étincelles le long du rayon et au bout
      const t = Math.random() < 0.4 ? len : Math.random() * len;
      this.game.vfx.impact(p.x + Math.cos(dir) * t, p.y + Math.sin(dir) * t, 0xffffff, 0.8);
    }

    const ux = Math.cos(dir);
    const uy = Math.sin(dir);
    const tick = this.params.tickMs ?? 250;
    // on parcourt le rayon par tronçons pour interroger la grille
    for (let t = 0; t <= len; t += 60) {
      const cx = p.x + ux * t;
      const cy = p.y + uy * t;
      this.game.forEachEnemyNear(cx, cy, 60 + width, (e) => {
        const rx = e.x - p.x;
        const ry = e.y - p.y;
        const along = rx * ux + ry * uy;
        if (along < 0 || along > len) return;
        const perp = Math.abs(rx * uy - ry * ux);
        if (perp > width / 2 + e.radius) return;
        if (this.ready(e, tick)) this.hit(e, dir, { knockMult: 0.3 });
      });
    }
  }

  destroy(): void {
    this.ray?.destroy();
    this.ray = null;
    this.core?.destroy();
    this.core = null;
    for (const g of this.glows) g.destroy();
    this.glows = [];
  }
}
