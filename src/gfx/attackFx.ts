import Phaser from 'phaser';
import { toCss } from './color';

/**
 * Effets visuels des attaques en jeu :
 *  - projectiles en pixel art 12×12 colorés à la couleur du type (contour, ombre, reflet, cœur clair),
 *    générés à la demande (`pj_<forme>_<couleur>`) ;
 *  - halo lumineux, traînées, éclats d'impact et flashs (fusion additive).
 */
const N = 12;
const GLOW = 'vfx_glow';

function mix(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function shade(c: number, f: number): number {
  return mix(0, c, Math.min(1, f));
}

type Mask = (x: number, y: number) => boolean;
type Tone = 'o' | 'd' | 'm' | 'l' | 'w';

const circle = (cx: number, cy: number, r: number): Mask => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const or = (...ms: Mask[]): Mask => (x, y) => ms.some((m) => m(x, y));

function polygon(pts: number[][]): Mask {
  return (x, y) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
}

function star(cx: number, cy: number, R: number, r: number): Mask {
  const pts: number[][] = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r : R;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return polygon(pts);
}

/** Forme + façon d'ombrer : `light` = point le plus clair, `core` = cœur lumineux au centre de la lumière. */
interface Shape {
  mask: Mask;
  light: [number, number];
  size: number;
  core?: boolean;
  /** Tons forcés pour certains pixels (veines, reflets…). */
  extra?: (x: number, y: number) => Tone | null;
  /** Intérieur translucide (bulle). */
  hollow?: boolean;
}

const SHAPES: Record<string, Shape> = {
  // boule d'énergie avec traînée (orientée vers la droite)
  orb: {
    mask: or(circle(7.2, 5.5, 3.9), polygon([[1, 5.5], [5, 3], [5, 8]])),
    light: [7.8, 4.8],
    size: 5,
    core: true,
  },
  bubble: { mask: circle(5.5, 5.5, 4.9), light: [3.5, 3.5], size: 6, hollow: true },
  leaf: {
    mask: polygon([[11, 0.5], [7, 1.5], [3, 5], [1, 10.5], [5, 9], [9, 6]]),
    light: [8, 2],
    size: 9,
    extra: (x, y) => (Math.abs(x + y - 11.5) < 0.6 && x > 2 && x < 10 ? 'd' : null),
  },
  // croissant tranchant
  blade: {
    mask: (x, y) => circle(5.5, 6, 5.3)(x, y) && !circle(5.5, 9.2, 4.6)(x, y),
    light: [5.5, 1],
    size: 6,
    extra: (x, y) => (circle(5.5, 6, 5.3)(x, y) && !circle(5.5, 7.5, 4.6)(x, y) && y < 4 ? 'w' : null),
  },
  star: { mask: star(5.5, 6, 5.8, 2.5), light: [5.5, 5.5], size: 6, core: true },
  // croissant de lune fin et pointu (lame d'ombre), tranchant vers la droite
  crescent: {
    mask: (x, y) => circle(5, 5.5, 5.4)(x, y) && !circle(2.6, 5.5, 4.6)(x, y),
    light: [9.5, 5.5],
    size: 6,
    extra: (x, y) => (circle(5, 5.5, 5.4)(x, y) && !circle(3.6, 5.5, 4.9)(x, y) && x >= 8 ? 'w' : null),
  },
  bone: {
    mask: or(circle(1.8, 3.6, 1.6), circle(1.8, 7.4, 1.6), circle(9.2, 3.6, 1.6), circle(9.2, 7.4, 1.6), (x, y) => x >= 2 && x <= 9 && y >= 5 && y <= 6),
    light: [3, 3],
    size: 10,
  },
  rock: {
    mask: polygon([[3, 1], [8, 0.5], [11, 4], [10.5, 9], [6, 11], [1.5, 9.5], [0.5, 5]]),
    light: [4, 3],
    size: 10,
    extra: (x, y) => ((x === 6 && y === 5) || (x === 7 && y === 6) || (x === 4 && y === 8) ? 'd' : null),
  },
  // flamme spectrale (orientée vers la droite)
  wisp: {
    mask: or(circle(7.5, 5.5, 3.6), polygon([[0.5, 2], [6, 2.5], [7, 8.5], [1.5, 7.5], [3.5, 5.5]])),
    light: [8, 5.5],
    size: 6,
    core: true,
  },
  dart: {
    mask: or((x, y) => x >= 1 && x <= 8 && y >= 5 && y <= 6, polygon([[7.5, 2.5], [11.5, 5.5], [7.5, 8.5]]), polygon([[0, 2.5], [3, 5], [0, 5]]), polygon([[0, 6], [3, 6], [0, 8.5]])),
    light: [10, 4],
    size: 10,
  },
  // tourbillon (spirale)
  gust: {
    mask: (x, y) => {
      const dx = x - 5.5;
      const dy = y - 5.5;
      const r = Math.hypot(dx, dy);
      if (r > 5.6) return false;
      const a = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2);
      for (let k = 0; k < 3; k++) if (Math.abs(r - (0.6 + (a + k * Math.PI * 2) * 0.62)) < 0.75) return true;
      return r < 1.2;
    },
    light: [5.5, 5.5],
    size: 6,
    core: true,
  },
  seed: {
    mask: or((x, y) => ((x - 5.5) / 3.4) ** 2 + ((y - 6.5) / 4.3) ** 2 <= 1, polygon([[5.5, 0.5], [8.5, 1], [6.5, 3]])),
    light: [4.5, 4.5],
    size: 6,
    extra: (x, y) => (y <= 2 && x >= 5 ? 'l' : null),
  },
};

/** Texture colorée d'un projectile (créée une fois par forme et par couleur). */
export function projectileTexture(scene: Phaser.Scene, name: string, color: number): string {
  const shape = SHAPES[name] ?? SHAPES.orb;
  const key = `pj_${name in SHAPES ? name : 'orb'}_${color.toString(16)}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, N, N);
  if (!tex) return key;
  const ctx = tex.getContext();
  const pal: Record<Tone, number> = {
    o: shade(color, 0.28),
    d: shade(color, 0.62),
    m: color,
    l: mix(color, 0xffffff, 0.45),
    w: mix(color, 0xffffff, 0.88),
  };
  const m = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && shape.mask(x, y);
  const put = (c: number, x: number, y: number, a = 1) => {
    ctx.globalAlpha = a;
    ctx.fillStyle = toCss(c);
    ctx.fillRect(x, y, 1, 1);
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (!m(x, y)) {
        if (m(x - 1, y) || m(x + 1, y) || m(x, y - 1) || m(x, y + 1)) put(pal.o, x, y, shape.hollow ? 0.7 : 1);
        continue;
      }
      const edge = !m(x - 1, y) || !m(x + 1, y) || !m(x, y - 1) || !m(x, y + 1);
      const forced = shape.extra?.(x, y);
      if (forced) {
        put(pal[forced], x, y);
        continue;
      }
      if (shape.hollow) {
        // bulle : bord clair, reflet blanc, intérieur translucide
        const t = Math.hypot(x - shape.light[0], y - shape.light[1]);
        if (t < 1.3) put(pal.w, x, y);
        else if (edge) put(x + y > 11 ? pal.m : pal.l, x, y, 0.95);
        else put(pal.l, x, y, 0.28);
        continue;
      }
      const t = Math.hypot(x - shape.light[0], y - shape.light[1]) / shape.size;
      let tone: Tone = shape.core ? (t < 0.3 ? 'w' : t < 0.55 ? 'l' : t < 0.85 ? 'm' : 'd') : t < 0.18 ? 'w' : t < 0.45 ? 'l' : t < 0.8 ? 'm' : 'd';
      if (edge && tone === 'm' && x + y > N) tone = 'd';
      put(pal[tone], x, y);
    }
  }
  ctx.globalAlpha = 1;
  tex.refresh();
  return key;
}

/** Halo doux (dégradé radial blanc), teinté à l'affichage. */
export function ensureGlowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(GLOW)) return;
  const S = 48;
  const tex = scene.textures.createCanvas(GLOW, S, S);
  if (!tex) return;
  const ctx = tex.getContext();
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  tex.refresh();
}

/** Halo, traînées et éclats des attaques (un émetteur partagé par type d'effet). */
export class AttackFx {
  private trails: Phaser.GameObjects.Particles.ParticleEmitter;
  private flashes: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(private readonly scene: Phaser.Scene) {
    ensureGlowTexture(scene);
    this.trails = scene.add.particles(0, 0, GLOW, {
      lifespan: 300,
      scale: { start: 0.42, end: 0 },
      alpha: { start: 0.55, end: 0 },
      speed: { min: 0, max: 14 },
      emitting: false,
    });
    this.trails.setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 30);
    this.flashes = scene.add.particles(0, 0, GLOW, {
      lifespan: 180,
      scale: { start: 0.35, end: 1.3 },
      alpha: { start: 0.85, end: 0 },
      emitting: false,
    });
    this.flashes.setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 19);
    this.sparks = scene.add.particles(0, 0, 'px', {
      lifespan: { min: 180, max: 380 },
      speed: { min: 60, max: 210 },
      scale: { start: 1.5, end: 0 },
      alpha: { start: 1, end: 0 },
      emitting: false,
    });
    this.sparks.setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 18);
  }

  /** Halo lumineux à placer sous un projectile ou un objet. */
  halo(color: number, scale = 1, alpha = 0.5): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, GLOW).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setAlpha(alpha);
  }

  /** Petite lueur qui s'efface derrière un objet en mouvement. */
  trail(x: number, y: number, color: number, n = 1): void {
    this.trails.setParticleTint(color);
    this.trails.emitParticleAt(x, y, n);
  }

  /** Éclat d'impact : flash + étincelles (blanches et colorées). */
  impact(x: number, y: number, color: number, size = 1): void {
    this.flashes.setParticleTint(color);
    this.flashes.emitParticleAt(x, y, 1);
    this.sparks.setParticleTint(mix(color, 0xffffff, 0.5));
    this.sparks.emitParticleAt(x, y, Math.round(3 * size));
  }

  /** Gros flash (explosion, impact d'éclair). */
  flash(x: number, y: number, color: number, radius: number, duration = 220): void {
    const g = this.scene.add.image(x, y, GLOW).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 19);
    g.setScale((radius * 2.4) / 48 * 0.4).setAlpha(0.95);
    this.scene.tweens.add({ targets: g, scale: (radius * 2.4) / 48, alpha: 0, duration, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
    const w = this.scene.add.image(x, y, GLOW).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 18).setScale((radius * 0.8) / 48).setAlpha(0.9);
    this.scene.tweens.add({ targets: w, alpha: 0, duration: duration * 0.6, onComplete: () => w.destroy() });
    this.sparks.setParticleTint(mix(color, 0xffffff, 0.4));
    this.sparks.emitParticleAt(x, y, 8);
  }

  /** Anneau d'ombre opaque qui s'élargit (ténèbres : assombrit au lieu d'éclairer). */
  shadowRing(x: number, y: number, radius: number, duration = 400): void {
    const g = this.scene.add.graphics().setDepth(1e7 - 21);
    const st = { r: radius * 0.2, a: 0.55 };
    this.scene.tweens.add({
      targets: st,
      r: radius * 1.05,
      a: 0,
      duration,
      ease: 'Sine.easeOut',
      onUpdate: () => {
        g.clear();
        g.lineStyle(10, 0x140a1e, st.a).strokeCircle(x, y, st.r);
        g.lineStyle(4, 0x2a1240, st.a).strokeCircle(x, y, st.r - 7);
      },
      onComplete: () => g.destroy(),
    });
  }

  /** Anneau de choc qui s'élargit (impacts, ondes). */
  ring(x: number, y: number, color: number, radius: number, duration = 300, width = 3): void {
    const g = this.scene.add.graphics().setDepth(1e7 - 19).setBlendMode(Phaser.BlendModes.ADD);
    const st = { r: radius * 0.3, a: 1 };
    this.scene.tweens.add({
      targets: st,
      r: radius,
      a: 0,
      duration,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        g.clear();
        g.lineStyle(width, color, st.a).strokeCircle(x, y, st.r);
        g.lineStyle(1, 0xffffff, st.a * 0.8).strokeCircle(x, y, st.r - width * 0.5);
      },
      onComplete: () => g.destroy(),
    });
  }
}
