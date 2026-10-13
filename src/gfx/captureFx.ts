import Phaser from 'phaser';
import { P } from './uiKit';
import { label } from '../ui/text';
import { VIEW } from '../ui/view';

/** Arc-en-ciel utilisé par les effets « Secret ». */
export const RAINBOW = [0xff3355, 0xff9933, 0xffe14d, 0x5cd65c, 0x3d9bff, 0xb44dff];

/** Couleur de l'arc-en-ciel à la position t (0 → 1, boucle). */
export function hue(t: number): number {
  const c = Phaser.Display.Color.HSVToRGB(((t % 1) + 1) % 1, 0.85, 1) as Phaser.Types.Display.ColorObject;
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}

/** Petites textures pixel art des effets de capture (étincelle en croix, confetti). */
function ensureTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('cfx_star')) {
    const t = scene.textures.createCanvas('cfx_star', 7 * P, 7 * P)!;
    const ctx = t.getContext();
    ctx.fillStyle = '#ffffff';
    const put = (x: number, y: number) => ctx.fillRect(x * P, y * P, P, P);
    for (let k = 0; k < 7; k++) {
      put(3, k);
      put(k, 3);
    }
    put(2, 2);
    put(4, 2);
    put(2, 4);
    put(4, 4);
    t.refresh();
  }
  if (!scene.textures.exists('cfx_bigstar')) {
    // grande étoile à 4 branches effilées, cœur blanc et petites branches en diagonale
    const N = 15;
    const t = scene.textures.createCanvas('cfx_bigstar', N * P, N * P)!;
    const ctx = t.getContext();
    const put = (x: number, y: number, a: number) => {
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(x * P, y * P, P, P);
    };
    const c = 7;
    for (let k = 0; k <= 7; k++) {
      const a = 1 - k / 9;
      for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) put(c + dx, c + dy, a);
      if (k <= 2) for (const [dx, dy] of [[k, 1], [k, -1], [-k, 1], [-k, -1], [1, k], [-1, k], [1, -k], [-1, -k]]) put(c + dx, c + dy, a * 0.75);
    }
    for (let k = 1; k <= 3; k++) for (const [dx, dy] of [[k, k], [-k, k], [k, -k], [-k, -k]]) put(c + dx, c + dy, 0.55 - k * 0.12);
    t.refresh();
  }
  if (!scene.textures.exists('cfx_conf')) {
    const t = scene.textures.createCanvas('cfx_conf', 3 * P, 2 * P)!;
    const ctx = t.getContext();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 3 * P, 2 * P);
    t.refresh();
  }
}

type Colors = number | number[];
const pick = (c: Colors): number => (Array.isArray(c) ? Phaser.Utils.Array.GetRandom(c) : c);

/**
 * Boîte à outils des effets du Centre de Capture : ondes de choc, rayons, flashs,
 * explosions d'étincelles, pluie de confettis, aspiration d'énergie, bannières, parasites.
 * Tout ce qui dure (boucles, émetteurs) est suivi et détruit par `clear()`.
 */
export class CaptureFx {
  private disposers: (() => void)[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    ensureTextures(scene);
  }

  /** Détruit tous les effets persistants. */
  clear(): void {
    for (const d of this.disposers.splice(0)) d();
  }

  /** Enregistre un objet ou une boucle à nettoyer à la fermeture. */
  track<T extends { destroy(): void } | Phaser.Tweens.Tween | Phaser.Time.TimerEvent>(o: T): T {
    this.disposers.push(() => {
      if (o instanceof Phaser.Time.TimerEvent) o.remove();
      else if (o instanceof Phaser.Tweens.Tween) o.remove();
      else o.destroy();
    });
    return o;
  }

  /** Flash plein écran. */
  flash(color: number, alpha: number, duration: number, depth = 90): void {
    const { width, height } = VIEW;
    const r = this.scene.add.rectangle(0, 0, width, height, color, alpha).setOrigin(0).setDepth(depth);
    this.scene.tweens.add({ targets: r, alpha: 0, duration, ease: 'Quad.easeOut', onComplete: () => r.destroy() });
  }

  /** Onde de choc (anneau pixel qui s'agrandit et s'efface). */
  shockwave(x: number, y: number, color: number, scale = 4, duration = 520, delay = 0, depth = 75): void {
    const ring = this.scene.add.image(x, y, 'fx_ring', 0).setTint(color).setScale(0.3).setDepth(depth).setAlpha(0);
    ring.setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ring,
      scale,
      alpha: { from: 1, to: 0 },
      delay,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  /**
   * Rayons de lumière tournants (Graphics). `colors` = une couleur ou une liste (un rayon par couleur, en boucle).
   * Ajoutés au conteneur `parent` (sous la carte) ou à la scène à la profondeur `depth`.
   */
  rays(
    x: number,
    y: number,
    colors: Colors,
    opts: { count?: number; radius?: number; width?: number; alpha?: number; spin?: number; parent?: Phaser.GameObjects.Container; depth?: number } = {},
  ): Phaser.GameObjects.Graphics {
    const { count = 12, radius = 300, width = 0.16, alpha = 0.5, spin = 9000 } = opts;
    const g = this.scene.add.graphics({ x, y });
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const c = Array.isArray(colors) ? colors[k % colors.length] : colors;
      g.fillStyle(c, 1).slice(0, 0, radius, a, a + width, false).fillPath();
    }
    g.setAlpha(alpha).setBlendMode(Phaser.BlendModes.ADD);
    if (opts.parent) opts.parent.addAt(g, 0);
    else g.setDepth(opts.depth ?? 22);
    this.track(this.scene.tweens.add({ targets: g, angle: 360, duration: spin, repeat: -1 }));
    this.track(g);
    return g;
  }

  /**
   * Couronne d'étoiles (autour d'une carte ou de la Poké Ball) : grandes étoiles à 4 branches en cercle,
   * qui tournent et scintillent, avec de petites étoiles entre elles. `colors` : une étoile par couleur, en boucle.
   * Ajoutée au conteneur `parent` (sous la carte) ou à la scène à la profondeur `depth`.
   */
  starRing(
    x: number,
    y: number,
    colors: Colors,
    opts: { count?: number; radius?: number; spin?: number; size?: number; alpha?: number; parent?: Phaser.GameObjects.Container; depth?: number } = {},
  ): Phaser.GameObjects.Container {
    const { count = 10, radius = 120, spin = 7000, size = 1.6, alpha = 1 } = opts;
    const ring = this.scene.add.container(x, y).setAlpha(alpha);
    const color = (k: number) => (Array.isArray(colors) ? colors[k % colors.length] : colors);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const big = this.scene.add.image(Math.cos(a) * radius, Math.sin(a) * radius, 'cfx_bigstar').setTint(color(k)).setBlendMode(Phaser.BlendModes.ADD).setScale(size);
      const a2 = a + Math.PI / count;
      const small = this.scene.add.image(Math.cos(a2) * radius * 0.86, Math.sin(a2) * radius * 0.86, 'cfx_star').setTint(color(k + 1)).setBlendMode(Phaser.BlendModes.ADD).setScale(size * 0.7);
      ring.add([big, small]);
      this.track(this.scene.tweens.add({ targets: big, scale: { from: size * 0.55, to: size * 1.15 }, angle: 45, duration: 420 + (k % 3) * 130, yoyo: true, repeat: -1, delay: k * 70, ease: 'Sine.easeInOut' }));
      this.track(this.scene.tweens.add({ targets: small, alpha: { from: 1, to: 0.15 }, duration: 300 + (k % 4) * 90, yoyo: true, repeat: -1, delay: k * 50 }));
    }
    if (opts.parent) opts.parent.addAt(ring, 0);
    else ring.setDepth(opts.depth ?? 22);
    this.track(this.scene.tweens.add({ targets: ring, angle: 360, duration: spin, repeat: -1 }));
    this.track(ring);
    return ring;
  }

  /**
   * Éclair en zigzag (avec une ou deux ramifications) d'un point à un autre : il claque, vacille et s'efface.
   * Coordonnées de la scène, ou du conteneur `parent`.
   */
  bolt(x1: number, y1: number, x2: number, y2: number, color: number, opts: { width?: number; duration?: number; parent?: Phaser.GameObjects.Container; depth?: number; branches?: number } = {}): void {
    const { width = 4, duration = 280, branches = 1 } = opts;
    const g = this.scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const zigzag = (ax: number, ay: number, bx: number, by: number, jag: number): Phaser.Math.Vector2[] => {
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(3, Math.round(len / 14));
      const nx = -(by - ay) / (len || 1);
      const ny = (bx - ax) / (len || 1);
      const pts = [new Phaser.Math.Vector2(ax, ay)];
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const off = (Math.random() * 2 - 1) * len * jag * Math.sin(t * Math.PI);
        pts.push(new Phaser.Math.Vector2(ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off));
      }
      pts.push(new Phaser.Math.Vector2(bx, by));
      return pts;
    };
    const main = zigzag(x1, y1, x2, y2, 0.13);
    const paths = [main];
    for (let b = 0; b < branches; b++) {
      const from = main[Phaser.Math.Between(1, main.length - 2)];
      const ang = Math.atan2(y2 - y1, x2 - x1) + (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.FloatBetween(0.5, 0.9);
      const l = Math.hypot(x2 - x1, y2 - y1) * Phaser.Math.FloatBetween(0.2, 0.4);
      paths.push(zigzag(from.x, from.y, from.x + Math.cos(ang) * l, from.y + Math.sin(ang) * l, 0.2));
    }
    paths.forEach((pts, i) => {
      const w = i ? width * 0.6 : width;
      g.lineStyle(w * 4, color, 0.28).strokePoints(pts);
      g.lineStyle(w * 2, color, 0.95).strokePoints(pts);
      g.lineStyle(Math.max(2, w * 0.8), 0xffffff, 1).strokePoints(pts);
    });
    if (opts.parent) opts.parent.add(g);
    else g.setDepth(opts.depth ?? 77);
    // claque, vacille, s'efface
    this.scene.tweens.add({ targets: g, alpha: 0, duration, ease: (t: number) => (t < 0.2 ? 0 : t < 0.35 ? 0.75 : t < 0.5 ? 0.1 : t), onComplete: () => g.destroy() });
    this.track(g);
  }

  /**
   * Orage : des éclairs crépitent autour d'un point pendant `duration` ms, toutes les `every` ms.
   * Certains frappent vers le centre, d'autres courent le long du cercle.
   */
  storm(x: number, y: number, radius: number, colors: Colors, opts: { every?: number; duration?: number; width?: number; inward?: number; parent?: Phaser.GameObjects.Container; depth?: number; onBolt?: () => void } = {}): Phaser.Time.TimerEvent {
    const { every = 120, duration = 1000, width = 3.5, inward = 0.5 } = opts;
    const timer = this.scene.time.addEvent({
      delay: every,
      repeat: Math.max(0, Math.floor(duration / every) - 1),
      callback: () => {
        opts.onBolt?.();
        const a = Math.random() * Math.PI * 2;
        const r1 = radius * Phaser.Math.FloatBetween(1, 1.3);
        if (Math.random() < inward) {
          const r2 = radius * Phaser.Math.FloatBetween(0.25, 0.5);
          this.bolt(x + Math.cos(a) * r1, y + Math.sin(a) * r1, x + Math.cos(a) * r2, y + Math.sin(a) * r2, pick(colors), { width, parent: opts.parent, depth: opts.depth });
        } else {
          const b = a + Phaser.Math.FloatBetween(0.5, 1.1);
          this.bolt(x + Math.cos(a) * radius, y + Math.sin(a) * radius, x + Math.cos(b) * radius, y + Math.sin(b) * radius, pick(colors), { width: width * 0.8, parent: opts.parent, depth: opts.depth, branches: 0 });
        }
      },
    });
    return this.track(timer);
  }

  /** Pluie d'étoiles : de grandes étoiles jaillissent dans toutes les directions en tournant. */
  starBurst(x: number, y: number, count: number, colors: Colors, distance = 360, depth = 78): void {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + Math.random() * 0.3;
      const d = distance * Phaser.Math.FloatBetween(0.55, 1);
      const s = this.scene.add.image(x, y, 'cfx_bigstar').setTint(pick(colors)).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setScale(Phaser.Math.FloatBetween(1.4, 2.6));
      this.track(s);
      this.scene.tweens.add({ targets: s, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, angle: Phaser.Math.Between(-180, 180), scale: 0, duration: Phaser.Math.Between(700, 1200), ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
    }
  }

  /** Explosion d'étincelles en croix. */
  burst(x: number, y: number, count: number, colors: Colors, speed = 320, depth = 76): void {
    const e = this.scene.add.particles(x, y, 'cfx_star', {
      speed: { min: speed * 0.3, max: speed },
      lifespan: { min: 500, max: 1100 },
      scale: { start: 1.4, end: 0 },
      rotate: { min: 0, max: 360 },
      gravityY: 160,
      tint: { onEmit: () => pick(colors) },
      emitting: false,
    });
    e.setDepth(depth);
    e.explode(count);
    this.scene.time.delayedCall(1300, () => e.destroy());
  }

  /** Pluie de confettis depuis le haut de l'écran pendant `duration` ms. */
  confetti(colors: Colors, duration: number, density = 1, depth = 74): void {
    const { width } = VIEW;
    const e = this.scene.add.particles(0, -10, 'cfx_conf', {
      x: { min: 0, max: width },
      speedY: { min: 90, max: 220 },
      speedX: { min: -50, max: 50 },
      lifespan: 3200,
      rotate: { start: 0, end: 720 },
      scale: { min: 1, max: 1.8 },
      gravityY: 40,
      frequency: Math.max(8, 30 / density),
      quantity: 2,
      tint: { onEmit: () => pick(colors) },
    });
    e.setDepth(depth);
    this.track(e);
    this.scene.time.delayedCall(duration, () => e.active && e.stop());
  }

  /** Énergie aspirée vers un point (charge avant une grosse ouverture). */
  converge(x: number, y: number, radius: number, colors: Colors, duration: number, depth = 74): void {
    const e = this.scene.add.particles(x, y, 'cfx_star', {
      emitZone: { type: 'random', source: new Phaser.Geom.Circle(0, 0, radius) as Phaser.Types.GameObjects.Particles.RandomZoneSource },
      moveToX: 0,
      moveToY: 0,
      lifespan: 520,
      frequency: 14,
      quantity: 2,
      scale: { start: 0.4, end: 1.3 },
      alpha: { start: 0.2, end: 1 },
      tint: { onEmit: () => pick(colors) },
    });
    e.setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    this.track(e);
    this.scene.time.delayedCall(duration, () => e.active && e.stop());
  }

  /** Étincelles qui scintillent en continu autour d'un rectangle (cartes rares). */
  twinkle(x: number, y: number, w: number, h: number, colors: Colors, depth = 72): void {
    const e = this.scene.add.particles(x, y, 'cfx_star', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h) as Phaser.Types.GameObjects.Particles.RandomZoneSource },
      lifespan: 700,
      frequency: 110,
      scale: { start: 0, end: 1.1, ease: 'Sine.easeOut' },
      alpha: { start: 1, end: 0 },
      tint: { onEmit: () => pick(colors) },
    });
    e.setDepth(depth);
    this.track(e);
  }

  /** Grand titre qui claque au centre (ÉPIQUE !, LÉGENDAIRE !…). `rainbow` colore chaque lettre. */
  banner(text: string, y: number, color: string, size: number, hold: number, rainbow = false, depth = 95, x = VIEW.width / 2): void {
    const box = this.scene.add.container(x, y).setDepth(depth);
    if (rainbow) {
      // une lettre = un texte, qui ondule et change de couleur
      const letters = [...text].map((ch) => label(this.scene, 0, 0, ch, size, '#ffffff', { stroke: '#10121a', strokeThickness: Math.round(size / 6) }).setOrigin(0.5));
      const total = letters.reduce((s, l) => s + l.width - size * 0.08, 0);
      let x = -total / 2;
      letters.forEach((l, i) => {
        l.setX(x + l.width / 2);
        x += l.width - size * 0.08;
        box.add(l);
        this.scene.tweens.add({ targets: l, y: -size * 0.12, duration: 260, yoyo: true, repeat: -1, delay: i * 60, ease: 'Sine.easeInOut' });
      });
      const cycle = this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 900,
        repeat: -1,
        onUpdate: (tw) => letters.forEach((l, i) => l.active && l.setColor(Phaser.Display.Color.IntegerToColor(hue(tw.getValue()! + i / letters.length)).rgba)),
      });
      box.once(Phaser.GameObjects.Events.DESTROY, () => cycle.remove());
    } else {
      box.add(label(this.scene, 0, 0, text, size, color, { stroke: '#2a4fa0', strokeThickness: Math.round(size / 6) }).setOrigin(0.5));
    }
    box.setScale(0);
    this.scene.tweens.chain({
      targets: box,
      tweens: [
        { scale: 1.25, duration: 220, ease: 'Back.easeOut' },
        { scale: 1, duration: 140 },
        { alpha: 0, y: y - 30, delay: hold, duration: 350, ease: 'Quad.easeIn' },
      ],
      onComplete: () => box.destroy(),
    });
    this.track(box);
  }

  /** Parasites : barres colorées qui clignotent sur l'écran pendant `duration` ms. */
  glitch(duration: number, depth = 92): void {
    const { width, height } = VIEW;
    const g = this.scene.add.graphics().setDepth(depth);
    this.track(g);
    const timer = this.scene.time.addEvent({
      delay: 45,
      repeat: Math.ceil(duration / 45),
      callback: () => {
        if (!g.active) return;
        g.clear();
        const n = Phaser.Math.Between(3, 8);
        for (let k = 0; k < n; k++) {
          const h = Phaser.Math.Between(2, 14) * P;
          const y = Phaser.Math.Between(0, height);
          g.fillStyle(Phaser.Utils.Array.GetRandom(RAINBOW), Phaser.Math.FloatBetween(0.25, 0.7));
          g.fillRect(Phaser.Math.Between(-80, 80), y, width, h);
        }
        if (timer.getRepeatCount() === 0) g.clear();
      },
    });
    this.track(timer);
  }
}
