import Phaser from 'phaser';
import { toCss } from './color';
import { hd } from './neo';
import { RingLayer } from './rings';

/**
 * Effets visuels des attaques en jeu :
 *  - projectiles en pixel art 12×12 colorés à la couleur du type (contour, ombre, reflet, cœur clair),
 *    générés à la demande (`pj_<forme>_<couleur>`) ;
 *  - halo lumineux, traînées, éclats d'impact et flashs (fusion additive).
 */
const N = 12;
export const GLOW = 'vfx_glow';

/**
 * Profondeurs des projectiles et de leurs halos : au-dessus des Pokémon sauvages, tous les halos ensemble puis tous
 * les projectiles. Mélanger dessins lumineux et normaux obligerait la carte graphique à changer de mode à chaque objet.
 */
export const SHOT_DEPTH = { halo: 1e7 - 34, shot: 1e7 - 33 };

export function mix(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function shade(c: number, f: number): number {
  return mix(0, c, Math.min(1, f));
}

/** Couleur plus vive et assez claire pour ressortir (attaques ennemies). */
export function vivid(c: number): number {
  const v = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const hi = Math.max(...v);
  const lo = Math.min(...v);
  const sat = hi - lo < 100 && hi > lo ? 100 / (hi - lo) : 1;
  const up = 245 / hi;
  return v.reduce((o, q) => (o << 8) | Math.round(Math.max(0, Math.min(255, (hi - (hi - q) * Math.min(sat, 1.7)) * up))), 0);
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
  drop: { mask: or(circle(7, 5.5, 3.7), polygon([[0.3, 5.5], [5.6, 2.1], [5.6, 8.9]])), light: [8, 4.6], size: 6, core: true },
  shard: { mask: polygon([[0.5, 5.5], [4, 2.6], [9, 3.4], [11.3, 5.5], [9, 7.6], [4, 8.4]]), light: [7, 4], size: 7, extra: (x, y) => (Math.abs(y - 5.5) < 0.6 && x > 2 && x < 10 ? 'w' : null) },
  spark: { mask: polygon([[0.5, 6.5], [4.5, 1], [5.5, 4], [11, 3], [7.4, 10.5], [6, 7]]), light: [6, 5.4], size: 6, core: true },
  toxic: { mask: or(circle(5, 5.8, 3.9), circle(9.4, 3, 1.5), circle(8.8, 9, 1.3)), light: [4, 4.4], size: 6, core: true },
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
  // projectile des boss et ennemis : boule à pointes, cœur blanc, contour sombre (se voit sur tous les sols)
  foe: {
    mask: (x, y) => { const d = Math.hypot(x - 5.5, y - 5.5); return d < 4.1 + 1.3 * Math.abs(Math.cos(Math.atan2(y - 5.5, x - 5.5) * 3)) ** 3; },
    light: [5.2, 5.2],
    size: 6.4,
    core: true,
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
export function projectileTexture(scene: Phaser.Scene, name: string, color: number, foe = false): string {
  const shape = SHAPES[name] ?? SHAPES.orb;
  const key = `${foe ? 'fj' : 'pj'}_${name in SHAPES ? name : 'orb'}_${color.toString(16)}`;
  if (scene.textures.exists(key)) return key;
  // tir ennemi : marge pour le liseré clair ; couleur ravivée (les bruns et les gris se confondaient avec le sol)
  const P = foe ? 3 : 0;
  const N2 = N * 2 + P * 2;
  if (foe) color = vivid(color);
  const tex = scene.textures.createCanvas(key, N2, N2);
  if (!tex) return key;
  const ctx = tex.getContext();
  const pal: Record<Tone, number> = {
    o: mix(color, 0x140820, 0.74),
    d: mix(color, 0x2a1050, 0.34),
    m: color,
    l: mix(color, 0xffffff, 0.45),
    w: mix(color, 0xffffff, 0.88),
  };
  const m = (X: number, Y: number) => X >= 1 && Y >= 1 && X < N2 - 1 && Y < N2 - 1 && shape.mask((X - P - 0.5) / 2, (Y - P - 0.5) / 2);
  const put = (c: number, x: number, y: number, a = 1) => {
    ctx.globalAlpha = a;
    ctx.fillStyle = toCss(c);
    ctx.fillRect(x, y, 1, 1);
  };
  for (let y = 0; y < N2; y++) {
    for (let x = 0; x < N2; x++) {
      if (!m(x, y)) {
        if (m(x - 1, y) || m(x + 1, y) || m(x, y - 1) || m(x, y + 1)) put(pal.o, x, y, shape.hollow ? 0.7 : 1);
        continue;
      }
      const edge = !m(x - 1, y) || !m(x + 1, y) || !m(x, y - 1) || !m(x, y + 1);
      const fx = (x - P - 0.5) / 2;
      const fy = (y - P - 0.5) / 2;
      const forced = shape.extra?.(name === 'rock' ? Math.floor((x - P) / 2) : fx, name === 'rock' ? Math.floor((y - P) / 2) : fy);
      if (forced) {
        put(pal[forced], x, y);
        continue;
      }
      if (shape.hollow) {
        // bulle : bord clair, reflet blanc, intérieur translucide
        const t = Math.hypot(fx - shape.light[0], fy - shape.light[1]);
        if (t < 1.3) put(pal.w, x, y);
        else if (edge) put(fx + fy > 11 ? pal.m : pal.l, x, y, 0.95);
        else put(pal.l, x, y, 0.28);
        continue;
      }
      const t = Math.hypot(fx - shape.light[0], fy - shape.light[1]) / shape.size;
      let tone: Tone = shape.core ? (t < 0.3 ? 'w' : t < 0.55 ? 'l' : t < 0.85 ? 'm' : 'd') : t < 0.18 ? 'w' : t < 0.45 ? 'l' : t < 0.8 ? 'm' : 'd';
      if (edge && tone === 'm' && fx + fy > N) tone = 'd';
      put(pal[tone], x, y);
    }
  }
  if (foe) {
    // deux anneaux autour du dessin : sombre (sols clairs) puis clair (sols sombres) → visible sur tous les terrains
    for (const [c, a] of [[0x12060e, 1], [0xfff0ea, 0.95]] as const) {
      const img = ctx.getImageData(0, 0, N2, N2).data;
      const on = (x: number, y: number) => x >= 0 && y >= 0 && x < N2 && y < N2 && img[(y * N2 + x) * 4 + 3] > 0;
      for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) put(c, x, y, a);
    }
  }
  ctx.globalAlpha = 1;
  tex.refresh();
  hd(scene, key);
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
  private rings: RingLayer;
  private shadows: RingLayer;

  constructor(private readonly scene: Phaser.Scene) {
    ensureGlowTexture(scene);
    this.trails = scene.add.particles(0, 0, GLOW, {
      lifespan: 300,
      scale: { start: 0.42, end: 0 },
      alpha: { start: 0.35, end: 0 },
      speed: { min: 0, max: 14 },
      emitting: false,
    });
    this.trails.setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 30);
    this.flashes = scene.add.particles(0, 0, GLOW, {
      lifespan: 180,
      scale: { start: 0.35, end: 0.9 },
      alpha: { start: 0.5, end: 0 },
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
    this.rings = new RingLayer(scene, 1e7 - 19, Phaser.BlendModes.ADD);
    this.shadows = new RingLayer(scene, 1e7 - 22);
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
    g.setScale((radius * 2.4) / 48 * 0.4).setAlpha(0.4);
    this.scene.tweens.add({ targets: g, scale: (radius * 2.4) / 48, alpha: 0, duration, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
    const w = this.scene.add.image(x, y, GLOW).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 18).setScale((radius * 0.6) / 48).setAlpha(0.35);
    this.scene.tweens.add({ targets: w, alpha: 0, duration: duration * 0.6, onComplete: () => w.destroy() });
    this.sparks.setParticleTint(mix(color, 0xffffff, 0.4));
    this.sparks.emitParticleAt(x, y, 8);
  }

  /** Anneau d'ombre opaque qui s'élargit (ténèbres : assombrit au lieu d'éclairer). */
  shadowRing(x: number, y: number, radius: number, duration = 400): void {
    this.shadows.add(x, y, radius * 0.2, radius * 1.05, duration, [{ color: 0x140a1e, width: 10 }, { color: 0x2a1240, width: 4, add: -7 }], 0.55, Phaser.Math.Easing.Sine.Out);
  }

  /** Anneau de choc qui s'élargit (impacts, ondes). */
  ring(x: number, y: number, color: number, radius: number, duration = 300, width = 3): void {
    this.rings.add(x, y, radius * 0.3, radius, duration, [{ color, width }, { color: 0xffffff, width: 1, add: -width * 0.5, alpha: 0.8 }]);
  }
}
