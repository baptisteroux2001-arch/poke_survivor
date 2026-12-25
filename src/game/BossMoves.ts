import Phaser from 'phaser';
import type { Beat, LeagueBossDef, LeaguePower } from '../config/leagueBoss.config';
import { GLOW, mix } from '../gfx/attackFx';
import { bossImpact, BossRay, bossShot, PLATES } from '../gfx/bossFx';
import { loopFx } from '../gfx/fx';
import { sfx } from '../gfx/sfx';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from './Enemy';
import type { EnemyShot } from './EnemyShot';

/** Un geste d'une signature, et son moment. */
type Of<K extends Beat['do']> = Extract<Beat, { do: K }>;

interface Cast {
  e: Enemy;
  uid: number;
  def: LeagueBossDef;
  power: LeaguePower;
  /** Dégâts d'un impact, d'un projectile. */
  hit: number;
  shot: number;
}

interface Lane {
  c: Cast;
  x: number;
  y: number;
  a: number;
  len: number;
  w: number;
  t: number;
  total: number;
  /** Temps de tir écoulé (ms) ; négatif tant qu'il n'a pas tiré. */
  fire: number;
  slash: boolean;
  hurt: boolean;
  ray: BossRay | null;
}

interface Tide {
  c: Cast;
  x: number;
  y: number;
  a: number;
  gap: number;
  half: number;
  warn: number;
  speed: number;
  left: number;
  hurt: boolean;
  spouts: { s: Phaser.GameObjects.Sprite; l: number }[];
}

interface Pool {
  c: Cast;
  x: number;
  y: number;
  r: number;
  warn: number;
  life: number;
  cd: number;
  flames: Phaser.GameObjects.Sprite[];
}

interface Hole {
  c: Cast;
  x: number;
  y: number;
  warn: number;
  life: number;
  cd: number;
}

interface Dive {
  c: Cast;
  beat: Of<'dive'>;
  left: number;
  step: 'up' | 'track' | 'lock';
  t: number;
  r: number;
  scale: number;
}

/** Temps d'annonce des rayons, durée d'un tir et part du tir qui blesse (ms). */
const LANE_WARN = 1000;
const LANE_FIRE = 420;
const LANE_HURT = 260;
const LANE_LEN = 660;
/** Bond céleste : montée, poursuite de l'ombre, chute annoncée (ms). */
const DIVE = { up: 420, track: 650, lock: 780 };
const TIDE = { warn: 1000, speed: 165, travel: 720, half: 430, gap: 62 };
const HOLE = { warn: 800, life: 2700, r: 190, core: 26 };

/**
 * Attaques signatures des boss de la Ligue : joue les gestes décrits dans config/leagueBoss.config.ts.
 * Règle de tous les gestes : ils sont annoncés au sol (en rouge), et on a toujours le temps d'en sortir (`game.reach`).
 */
export class BossMoves {
  private queue: { at: number; c: Cast; run: () => void }[] = [];
  private lanes: Lane[] = [];
  private tides: Tide[] = [];
  private pools: Pool[] = [];
  private holes: Hole[] = [];
  private dives: Dive[] = [];
  private meteors: { s: Phaser.GameObjects.Sprite; h: Phaser.GameObjects.Image; x: number; y: number; t: number; total: number }[] = [];

  constructor(private readonly game: GameScene) {}

  /** Lance la signature d'un boss ; renvoie le temps pendant lequel il reste concentré dessus (ms). */
  start(e: Enemy, def: LeagueBossDef, power: LeaguePower, zoneDamageMult: number): number {
    const c: Cast = { e, uid: e.uid, def, power, hit: e.damage * zoneDamageMult, shot: e.damage * 0.45 };
    let end = 0;
    for (const b of def.beats(power)) {
      end = Math.max(end, b.at + this.busy(b));
      this.later(c, b.at, () => this.play(c, b));
    }
    return end;
  }

  /** Durée pendant laquelle le boss exécute un geste (ce qui reste ensuite au sol ou en l'air continue sans lui). */
  private busy(b: Beat): number {
    switch (b.do) {
      case 'strike':
      case 'rain':
        return (b.n - 1) * b.every + 500;
      case 'lanes':
        return (b.n - 1) * b.every + (b.delay ?? LANE_WARN) + LANE_FIRE;
      case 'spiral':
        return b.shots * b.every;
      case 'nova':
      case 'converge':
      case 'tide':
        return ('waves' in b ? b.waves - 1 : b.n - 1) * b.every + 500;
      case 'waves':
        return (b.n - 1) * 950 + 500;
      case 'cage':
        return 900;
      case 'dive':
        return b.n * (DIVE.up + DIVE.track + DIVE.lock) + 60;
      default:
        return 600;
    }
  }

  private later(c: Cast, ms: number, run: () => void): void {
    this.queue.push({ at: this.game.clock + ms, c, run });
  }

  private alive(c: Cast): boolean {
    return c.e.active && c.e.uid === c.uid && !this.game.over;
  }

  /** Arrête tout (phase 2, fin de partie). */
  clear(): void {
    this.queue = [];
    for (const l of this.lanes) l.ray?.destroy();
    for (const t of this.tides) for (const s of t.spouts) s.s.destroy();
    for (const p of this.pools) for (const f of p.flames) f.destroy();
    for (const m of this.meteors) this.dropMeteor(m);
    for (const d of this.dives) d.c.e.setAlpha(1).setScale(d.scale);
    this.lanes = [];
    this.tides = [];
    this.pools = [];
    this.holes = [];
    this.dives = [];
    this.meteors = [];
  }

  update(dtMs: number): void {
    const now = this.game.clock;
    if (this.queue.length) {
      const due = this.queue.filter((q) => q.at <= now);
      if (due.length) {
        this.queue = this.queue.filter((q) => q.at > now);
        for (const q of due) if (this.alive(q.c)) q.run();
      }
    }
    if (this.meteors.length) this.meteors = this.meteors.filter((m) => this.stepMeteor(m, dtMs));
    if (this.lanes.length) this.lanes = this.lanes.filter((l) => this.stepLane(l, dtMs));
    if (this.tides.length) this.tides = this.tides.filter((t) => this.stepTide(t, dtMs));
    if (this.pools.length) this.pools = this.pools.filter((p) => this.stepPool(p, dtMs));
    if (this.holes.length) this.stepHoles(dtMs);
    if (this.dives.length) this.dives = this.dives.filter((d) => this.stepDive(d, dtMs));
  }

  // ---------------------------------------------------------------- gestes

  private play(c: Cast, b: Beat): void {
    switch (b.do) {
      case 'strike':
        return this.strike(c, b);
      case 'rain':
        return this.rain(c, b);
      case 'burst':
        return this.burst(c, b);
      case 'cage':
        return this.cage(c, b);
      case 'lanes':
        return this.lane(c, b);
      case 'spiral':
        return this.spiral(c, b);
      case 'nova':
        return this.nova(c, b);
      case 'freeze':
        return this.freeze(c, b);
      case 'converge':
        return this.converge(c, b);
      case 'waves':
        return this.game.bossWaves(c.e, b.n, c.hit * 1.05, c.def.color);
      case 'tornado':
        return this.game.bossTornadoes(c.e, b.n, 30 + c.power * 2, 4600, c.hit * 0.6, c.def.color, true);
      case 'orbs':
        return this.game.bossOrbs(c.e, b.n, Math.min(108, this.game.player.stats.moveSpeed * 0.78), c.def.color, bossShot(this.game, c.def));
      case 'tide':
        for (let i = 0; i < b.n; i++) this.later(c, i * b.every, () => this.tide(c));
        return;
      case 'pools':
        return this.pool(c, b);
      case 'holes':
        return this.hole(c, b);
      case 'dive': {
        this.dives.push({ c, beat: b, left: b.n, step: 'up', t: DIVE.up, r: 0, scale: c.e.scaleX });
        sfx.dash();
      }
    }
  }

  /** Impact annoncé par un cercle rouge ; le rayon laisse toujours le temps de sortir. */
  private impact(c: Cast, x: number, y: number, r: number, delay: number, o: { fall?: boolean; color?: number; mult?: number } = {}): void {
    const p = this.game.player;
    const max = Math.max(24, this.game.reach(delay) - p.radius * 0.5 - 4);
    const rr = Math.min(r, max);
    const color = o.color ?? c.def.color;
    this.game.addZone(x, y, rr, delay, c.hit * (o.mult ?? 1), color, c.def.look);
    if (!o.fall) return;
    const s = loopFx(this.game, 'fx_meteor', x, y - 400, { palette: color, scale: 0.9 + rr / 45, depth: 1e7 - 20 });
    const h = this.game.add.image(x, y - 400, GLOW).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(rr / 13).setAlpha(0.6).setDepth(1e7 - 21);
    this.meteors.push({ s, h, x, y, t: Math.min(700, delay), total: Math.min(700, delay) });
    // il n'apparaît qu'à la fin de l'annonce
    const wait = delay - Math.min(700, delay);
    if (wait > 0) this.meteors[this.meteors.length - 1].t += wait;
  }

  private stepMeteor(m: (typeof this.meteors)[number], dtMs: number): boolean {
    m.t -= dtMs;
    if (m.t <= 0) {
      this.dropMeteor(m);
      return false;
    }
    const k = Math.min(1, m.t / m.total);
    const d = k * 330;
    const on = m.t <= m.total;
    m.s.setVisible(on).setPosition(m.x - d * 0.5, m.y - d);
    m.h.setVisible(on).setPosition(m.s.x, m.s.y);
    if (on && Math.random() < 0.6) this.game.vfx.trail(m.s.x, m.s.y, m.h.tintTopLeft);
    return true;
  }

  private dropMeteor(m: { s: Phaser.GameObjects.Sprite; h: Phaser.GameObjects.Image }): void {
    m.s.destroy();
    m.h.destroy();
  }

  private strike(c: Cast, b: Of<'strike'>): void {
    const delay = b.delay ?? 920;
    for (let i = 0; i < b.n; i++) {
      this.later(c, i * b.every, () => {
        const at = b.big ? { x: this.game.player.x, y: this.game.player.y } : this.game.lead(i % 2 ? 0 : 55);
        this.impact(c, at.x, at.y, b.r, b.big ? 1300 : delay, { fall: b.fall, mult: b.big ? 1.25 : 1 });
        if (b.big) {
          // couronne d'éclats autour du dernier coup : on voit de loin qu'il faut s'écarter
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            this.impact(c, at.x + Math.cos(a) * b.r * 2.6, at.y + Math.sin(a) * b.r * 2.6, 24, 1650);
          }
        }
        if (i === 0) sfx.charge(0.6, 700);
      });
    }
  }

  private rain(c: Cast, b: Of<'rain'>): void {
    for (let i = 0; i < b.n; i++) {
      this.later(c, i * b.every, () => {
        const p = this.game.player;
        // un sur quatre vise le joueur, les autres tombent autour
        const a = Math.random() * Math.PI * 2;
        const d = i % 4 === 0 ? 0 : Phaser.Math.FloatBetween(0.35, 1) * b.spread;
        const at = i % 4 === 0 ? this.game.lead(40) : { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
        this.impact(c, at.x, at.y, b.r, 950, { fall: b.fall, color: b.rainbow ? PLATES[i % PLATES.length] : undefined });
      });
    }
    sfx.charge(0.5, 700);
  }

  private burst(c: Cast, b: Of<'burst'>): void {
    const { e } = c;
    const p = this.game.player;
    const base = Math.atan2(p.y - e.y, p.x - e.x) + (b.twist ?? 0);
    const step = b.fan ?? (Math.PI * 2) / b.arms;
    for (let k = 0; k < b.arms; k++) {
      const a = base + (b.fan ? k - (b.arms - 1) / 2 : k) * step;
      for (let i = 1; i <= b.len; i++) {
        const d = e.radius * 0.6 + i * 50;
        this.impact(c, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 25 + i, 880 + i * 95);
      }
    }
    this.game.effects.ring(e.x, e.y, c.def.color, e.radius * 2.6);
    sfx.charge(0.7, 900);
  }

  private cage(c: Cast, b: Of<'cage'>): void {
    const p = this.game.player;
    const gap = Math.random() * Math.PI * 2;
    b.rings.forEach((R, i) => {
      const n = Math.max(6, Math.round((Math.PI * 2 * R) / 58));
      for (let k = 1; k < n - 1; k++) {
        const a = gap + (k / n) * Math.PI * 2;
        this.impact(c, p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, 26, 1250 + i * 420);
      }
    });
    sfx.charge(0.7, 900);
  }

  private spiral(c: Cast, b: Of<'spiral'>): void {
    const base = Math.random() * Math.PI * 2;
    for (let i = 0; i < b.shots; i++) {
      this.later(c, i * b.every, () => {
        for (let k = 0; k < b.arms; k++) {
          const dir = b.both && k % 2 ? -1 : 1;
          const a = base + (k / b.arms) * Math.PI * 2 + dir * i * 0.2;
          this.fire(c, c.e.x, c.e.y, a, b.speed);
        }
        this.game.vfx.trail(c.e.x, c.e.y, c.def.color, 2);
        if (i % 4 === 0) sfx.boom(false);
      });
    }
  }

  private nova(c: Cast, b: Of<'nova'>): void {
    for (let w = 0; w < b.waves; w++) {
      this.later(c, w * b.every, () => {
        const off = Math.random() * Math.PI * 2;
        for (let k = 0; k < b.n; k++) this.fire(c, c.e.x, c.e.y, off + (k / b.n) * Math.PI * 2, b.speed, { turn: (b.curve ?? 0) * (w % 2 ? -1 : 1) });
        this.game.effects.ring(c.e.x, c.e.y, c.def.color, c.e.radius * 2.6, false);
        sfx.boom(false);
      });
    }
  }

  /** Projectiles lancés tout autour, figés en l'air, qui repartent un à un vers le joueur. */
  private freeze(c: Cast, b: Of<'freeze'>): void {
    const { e } = c;
    const off = Math.random() * Math.PI * 2;
    for (let k = 0; k < b.n; k++) {
      const a = off + (k / b.n) * Math.PI * 2;
      // il s'arrête nettement hors du corps du boss (freinage : la moitié de la distance)
      this.fire(c, e.x, e.y, a, (e.radius + (k % 2 ? 55 : 95)) * 4, { halt: 0.5, go: 1.25 + k * 0.1, goSpeed: b.speed });
    }
    this.game.effects.ring(e.x, e.y, 0xffffff, e.radius * 3);
    this.game.vfx.flash(e.x, e.y, c.def.color, 90);
    sfx.charge(0.8, 900);
  }

  /** Cercle de projectiles qui se referme sur le joueur : on passe par la brèche. */
  private converge(c: Cast, b: Of<'converge'>): void {
    for (let w = 0; w < b.waves; w++) {
      this.later(c, w * b.every, () => {
        const p = this.game.player;
        const R = 185;
        const gap = Math.random() * Math.PI * 2;
        const open = 1.15;
        const speed = Math.min(105, p.stats.moveSpeed * 0.85);
        const x = p.x;
        const y = p.y;
        for (let k = 0; k <= b.n; k++) {
          const a = gap + open / 2 + (k / b.n) * (Math.PI * 2 - open);
          const s = this.fire(c, x + Math.cos(a) * R, y + Math.sin(a) * R, a + Math.PI, speed, { hold: 0.75 });
          // ils disparaissent au centre
          if (s) s.life = 0.75 + (R - 8) / speed;
        }
        this.game.effects.ring(x, y, c.def.color, R, false);
        sfx.charge(0.6, 800);
      });
    }
  }

  private fire(c: Cast, x: number, y: number, a: number, speed: number, o: { turn?: number; halt?: number; go?: number; goSpeed?: number; hold?: number } = {}): EnemyShot | null {
    const s = this.game.shots.get() as EnemyShot | null;
    if (!s) return null;
    s.fire(x, y, Math.cos(a) * speed, Math.sin(a) * speed, Math.max(1, Math.round(c.shot)), 0xffffff, bossShot(this.game, c.def));
    s.path(o);
    return s;
  }

  private pool(c: Cast, b: Of<'pools'>): void {
    const p = this.game.player;
    const off = Math.random() * Math.PI * 2;
    for (let k = 0; k < b.n; k++) {
      const at = k === 0 ? this.game.lead(30) : { x: p.x + Math.cos(off + k * 2.1) * 125, y: p.y + Math.sin(off + k * 2.1) * 125 };
      const warn = 1000 + k * 150;
      this.pools.push({ c, x: at.x, y: at.y, r: Math.min(b.r, Math.max(26, this.game.reach(warn) - p.radius)), warn, life: 3400, cd: 0, flames: [] });
    }
  }

  private hole(c: Cast, b: Of<'holes'>): void {
    const p = this.game.player;
    const off = Math.random() * Math.PI * 2;
    for (let k = 0; k < b.n; k++) {
      const a = off + (k / b.n) * Math.PI * 2;
      this.holes.push({ c, x: p.x + Math.cos(a) * 125, y: p.y + Math.sin(a) * 125, warn: HOLE.warn, life: HOLE.life, cd: 0 });
    }
    sfx.charge(0.8, 900);
  }

  // ---------------------------------------------------------------- rayons et entailles

  private lane(c: Cast, b: Of<'lanes'>): void {
    const g = this.game;
    const { e } = c;
    const warn = b.delay ?? LANE_WARN;
    const w = Math.min(b.w, Math.max(24, 2 * (g.reach(warn) - g.player.radius * 0.5 - 6)));
    const add = (x: number, y: number, a: number, delay = warn, len = LANE_LEN, slash = false) =>
      this.lanes.push({ c, x, y, a, len, w, t: delay, total: delay, fire: -1, slash, hurt: false, ray: null });
    const aim = () => Math.atan2(g.player.y - e.y, g.player.x - e.x);
    let first = 0;
    // éventail, étoile, croix : deux salves, la seconde dans les trous de la première
    const salvos = b.kind === 'fan' || b.kind === 'star' ? 2 : b.n;
    for (let i = 0; i < salvos; i++) {
      this.later(c, i * b.every, () => {
        const p = g.player;
        sfx.charge(0.6, warn);
        switch (b.kind) {
          case 'aim':
            add(e.x, e.y, aim());
            break;
          case 'fan':
            if (i === 0) first = aim();
            for (let k = 0; k < b.n - i; k++) add(e.x, e.y, first + (k - (b.n - 1 - i) / 2) * 0.46);
            break;
          case 'star':
            if (i === 0) first = aim();
            for (let k = 0; k < b.n; k++) add(e.x, e.y, first + ((k + i * 0.5) / b.n) * Math.PI * 2);
            break;
          case 'cross': {
            const a = i % 2 ? Math.PI / 4 : 0;
            for (const t of [a, a + Math.PI / 2]) add(p.x - Math.cos(t) * 330, p.y - Math.sin(t) * 330, t);
            break;
          }
          case 'rift': {
            const from = Math.random() * Math.PI * 2;
            const x = p.x + Math.cos(from) * 210;
            const y = p.y + Math.sin(from) * 210;
            add(x, y, from + Math.PI, warn, 520);
            g.effects.ring(x, y, c.def.color, 40);
            break;
          }
          case 'slash': {
            const t = Math.random() * Math.PI * 2;
            const at = g.lead(25);
            add(at.x - Math.cos(t) * 210, at.y - Math.sin(t) * 210, t, warn, 420, true);
            break;
          }
          case 'vee': {
            // V qui encadre le joueur, puis le coup au milieu
            const a = aim();
            for (const s of [-0.34, 0.34]) add(e.x, e.y, a + s);
            this.later(c, 780, () => add(e.x, e.y, a));
          }
        }
      });
    }
  }

  private stepLane(l: Lane, dtMs: number): boolean {
    const g = this.game;
    const { color, accent } = l.c.def;
    const x2 = l.x + Math.cos(l.a) * l.len;
    const y2 = l.y + Math.sin(l.a) * l.len;
    if (l.fire < 0) {
      if (!this.alive(l.c)) return false;
      l.t -= dtMs;
      const k = 1 - Math.max(0, l.t) / l.total;
      // bande rouge, qui se remplit du centre vers les bords jusqu'au tir
      const px = -Math.sin(l.a);
      const py = Math.cos(l.a);
      const band = (half: number, alpha: number) => {
        g.fxBelow.fillStyle(0xff2a2a, alpha);
        g.fxBelow.fillPoints([new Phaser.Math.Vector2(l.x + px * half, l.y + py * half), new Phaser.Math.Vector2(x2 + px * half, y2 + py * half), new Phaser.Math.Vector2(x2 - px * half, y2 - py * half), new Phaser.Math.Vector2(l.x - px * half, l.y - py * half)], true);
      };
      band(l.w / 2, 0.14);
      band((l.w / 2) * k, 0.24);
      g.fxBelow.lineStyle(2, 0xff6a6a, 0.55 + 0.4 * Math.sin(l.t / 55));
      for (const s of [-1, 1]) g.fxBelow.lineBetween(l.x + (px * s * l.w) / 2, l.y + (py * s * l.w) / 2, x2 + (px * s * l.w) / 2, y2 + (py * s * l.w) / 2);
      if (!l.slash) {
        // énergie qui se concentre à la source
        g.fxAbove.fillStyle(color, 0.35 + 0.4 * k).fillCircle(l.x, l.y, l.w * (0.2 + 0.35 * k));
        g.fxAbove.fillStyle(0xffffff, 0.8 * k).fillCircle(l.x, l.y, l.w * 0.22 * k);
      }
      if (l.t > 0) return true;
      l.fire = 0;
      if (!l.slash) l.ray = new BossRay(g, l.x, l.y, l.a, l.len, l.w, color);
      else g.vfx.flash((l.x + x2) / 2, (l.y + y2) / 2, color, 60);
      g.effects.shake(0.0025, 110);
      sfx.boom(!l.slash);
    }
    l.fire += dtMs;
    const u = Math.min(1, l.fire / LANE_FIRE);
    if (l.ray) l.ray.open(u < 0.15 ? 0.5 + u * 4 : u < 0.6 ? 1.05 : 1.05 * (1 - (u - 0.6) / 0.4));
    else this.drawSlash(l, u, color, accent);
    if (!l.hurt && l.fire < LANE_HURT) {
      const p = g.player;
      const rx = p.x - l.x;
      const ry = p.y - l.y;
      const along = rx * Math.cos(l.a) + ry * Math.sin(l.a);
      const perp = Math.abs(rx * Math.sin(l.a) - ry * Math.cos(l.a));
      if (along > 0 && along < l.len && perp < l.w / 2 + p.radius * 0.5 && p.invuln <= 0) {
        l.hurt = true;
        g.hurtPlayer(l.c.hit);
      }
    }
    if (u < 1) return true;
    l.ray?.destroy();
    return false;
  }

  /** Entaille : lame de lumière effilée qui traverse d'un bout à l'autre puis s'affine. */
  private drawSlash(l: Lane, u: number, color: number, accent: number): void {
    const g = this.game.fxAbove;
    const head = Math.min(1, u / 0.3);
    const tail = Math.max(0, (u - 0.45) / 0.55);
    const ux = Math.cos(l.a);
    const uy = Math.sin(l.a);
    const blade = (half: number, c: number, alpha: number) => {
      const s = l.len * tail * 0.5;
      const f = l.len * head;
      const m = (s + f) / 2;
      g.fillStyle(c, alpha).fillPoints(
        [new Phaser.Math.Vector2(l.x + ux * s, l.y + uy * s), new Phaser.Math.Vector2(l.x + ux * m - uy * half, l.y + uy * m + ux * half), new Phaser.Math.Vector2(l.x + ux * f, l.y + uy * f), new Phaser.Math.Vector2(l.x + ux * m + uy * half, l.y + uy * m - ux * half)],
        true,
      );
    };
    const w = (l.w / 2) * (1 - tail);
    blade(w, color, 0.55);
    blade(w * 0.62, mix(accent, 0xffffff, 0.4), 0.7);
    blade(w * 0.3, 0xffffff, 1);
    if (Math.random() < 0.7) this.game.effects.spark(l.x + ux * l.len * head, l.y + uy * l.len * head, accent, 2);
  }

  // ---------------------------------------------------------------- raz-de-marée

  private tide(c: Cast): void {
    const g = this.game;
    const p = g.player;
    // il arrive du côté du boss
    const a = Math.atan2(p.y - c.e.y, p.x - c.e.x);
    const start = 300;
    // passage : à côté du joueur, jamais plus loin que ce qu'il a le temps de parcourir
    const time = TIDE.warn + (start / TIDE.speed) * 1000;
    const side = Math.random() < 0.5 ? -1 : 1;
    const gap = side * Math.min(150, 40 + g.reach(time) * 0.6);
    const t: Tide = { c, x: p.x - Math.cos(a) * start, y: p.y - Math.sin(a) * start, a, gap, half: TIDE.half, warn: TIDE.warn, speed: TIDE.speed, left: TIDE.travel, hurt: false, spouts: [] };
    for (let l = -TIDE.half; l <= TIDE.half; l += 38) {
      if (Math.abs(l - gap) < TIDE.gap + 14) continue;
      const s = loopFx(g, 'fx_geyser', 0, 0, { palette: c.def.color, scale: 1.7, originY: 0.86 });
      s.anims.stop();
      this.placeSpout(t, s, l, 0);
      t.spouts.push({ s, l });
    }
    this.tides.push(t);
    sfx.charge(1, 1300);
  }

  private placeSpout(t: Tide, s: Phaser.GameObjects.Sprite, l: number, k: number): void {
    const bob = Math.sin(this.game.clock / 130 + l * 0.05);
    const x = t.x - Math.sin(t.a) * l;
    const y = t.y + Math.cos(t.a) * l;
    s.setPosition(x, y + 6)
      .setFrame(bob > 0 ? 2 : 3)
      .setScale(1.75, (1.25 + 0.18 * bob) * (0.25 + 0.75 * k))
      .setAlpha(0.35 + 0.65 * k)
      .setDepth(y + 6);
  }

  private stepTide(t: Tide, dtMs: number): boolean {
    const g = this.game;
    const ux = Math.cos(t.a);
    const uy = Math.sin(t.a);
    const at = (d: number, l: number) => new Phaser.Math.Vector2(t.x + ux * d - uy * l, t.y + uy * d + ux * l);
    const color = t.c.def.color;
    let k = 1;
    if (t.warn > 0) {
      if (!this.alive(t.c)) {
        for (const s of t.spouts) s.s.destroy();
        return false;
      }
      t.warn -= dtMs;
      k = 1 - Math.max(0, t.warn) / TIDE.warn;
    } else {
      t.left -= (t.speed * dtMs) / 1000;
      t.x += (ux * t.speed * dtMs) / 1000;
      t.y += (uy * t.speed * dtMs) / 1000;
      k = Math.min(1, t.left / 90);
    }
    // zone qui va être balayée : tout sauf le passage
    const far = Math.min(t.left, 520);
    for (const [l0, l1] of [
      [-t.half, t.gap - TIDE.gap],
      [t.gap + TIDE.gap, t.half],
    ]) {
      g.fxBelow.fillStyle(0xff2a2a, t.warn > 0 ? 0.13 : 0.07).fillPoints([at(0, l0), at(far, l0), at(far, l1), at(0, l1)], true);
      g.fxBelow.lineStyle(26, color, 0.4 * k).lineBetween(at(-6, l0).x, at(-6, l0).y, at(-6, l1).x, at(-6, l1).y);
      g.fxBelow.lineStyle(5, 0xffffff, 0.7 * k).lineBetween(at(9, l0).x, at(9, l0).y, at(9, l1).x, at(9, l1).y);
    }
    // bords du passage
    g.fxBelow.lineStyle(3, 0xffffff, 0.55);
    for (const l of [t.gap - TIDE.gap, t.gap + TIDE.gap]) g.fxBelow.lineBetween(at(0, l).x, at(0, l).y, at(far, l).x, at(far, l).y);
    for (const s of t.spouts) this.placeSpout(t, s.s, s.l, k);
    if (t.warn <= 0 && !t.hurt) {
      const p = g.player;
      const rx = p.x - t.x;
      const ry = p.y - t.y;
      const along = rx * ux + ry * uy;
      const lat = -rx * uy + ry * ux;
      if (Math.abs(along) < 15 + p.radius * 0.5 && Math.abs(lat) < t.half && Math.abs(lat - t.gap) > TIDE.gap && p.invuln <= 0) {
        t.hurt = true;
        g.hurtPlayer(t.c.hit * 1.1);
      }
    }
    if (t.left > 0) return true;
    for (const s of t.spouts) s.s.destroy();
    return false;
  }

  // ---------------------------------------------------------------- flaques, trous noirs

  private stepPool(o: Pool, dtMs: number): boolean {
    const g = this.game;
    const color = o.c.def.color;
    if (o.warn > 0) {
      if (!this.alive(o.c)) return false;
      const total = 1000;
      o.warn -= dtMs;
      const k = 1 - Math.min(1, Math.max(0, o.warn) / total);
      g.fxBelow.fillStyle(0xff2a2a, 0.13).fillCircle(o.x, o.y, o.r);
      g.fxBelow.fillStyle(0xff2a2a, 0.25).fillCircle(o.x, o.y, o.r * k);
      g.fxBelow.lineStyle(2, 0xff6a6a, 0.8).strokeCircle(o.x, o.y, o.r);
      if (o.warn > 0) return true;
      bossImpact(g, o.c.def.look, o.x, o.y, o.r, color);
      sfx.boom(false);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const d = o.r * (i % 2 ? 0.72 : 0.38);
        const y = o.y + Math.sin(a) * d * 0.9;
        o.flames.push(loopFx(g, 'fx_flame', o.x + Math.cos(a) * d, y, { palette: color, scale: 1.5, originY: 0.9, depth: y }));
      }
    }
    o.life -= dtMs;
    const fade = Math.min(1, o.life / 450);
    const wave = 1 + 0.03 * Math.sin(g.clock / 110);
    g.fxBelow.fillStyle(color, 0.4 * fade).fillCircle(o.x, o.y, o.r * wave);
    g.fxBelow.fillStyle(mix(color, 0xffffff, 0.45), 0.35 * fade).fillCircle(o.x, o.y, o.r * 0.6 * wave);
    g.fxBelow.lineStyle(2, 0xff6a6a, 0.85 * fade).strokeCircle(o.x, o.y, o.r);
    for (const f of o.flames) f.setAlpha(fade);
    const p = g.player;
    if (o.life > 250 && p.invuln <= 0 && Math.hypot(p.x - o.x, p.y - o.y) < o.r) g.hurtPlayer(o.c.hit * 0.45);
    if (o.life > 0) return true;
    for (const f of o.flames) f.destroy();
    return false;
  }

  private stepHoles(dtMs: number): void {
    const g = this.game;
    const p = g.player;
    let px = 0;
    let py = 0;
    this.holes = this.holes.filter((h) => {
      const { color } = h.c.def;
      if (h.warn > 0) {
        h.warn -= dtMs;
        const k = 1 - Math.max(0, h.warn) / HOLE.warn;
        g.fxBelow.fillStyle(0xff2a2a, 0.22).fillCircle(h.x, h.y, HOLE.core);
        g.fxBelow.lineStyle(2, 0xff6a6a, 0.8).strokeCircle(h.x, h.y, HOLE.core);
        g.fxBelow.lineStyle(3, color, 0.7 * k).strokeCircle(h.x, h.y, HOLE.r * (1 - 0.7 * k));
        return this.alive(h.c);
      }
      h.life -= dtMs;
      const s = Math.min(1, h.life / 350, (HOLE.life - h.life) / 250);
      const t = g.clock / 1000;
      // disque noir, anneau de lumière, bras en spirale qui tombent dedans
      g.fxBelow.fillStyle(0x0a0614, 0.35 * s).fillCircle(h.x, h.y, HOLE.core * 2.1 * s);
      for (let k = 0; k < 3; k++) {
        const pts: Phaser.Math.Vector2[] = [];
        for (let i = 0; i <= 14; i++) {
          const u = i / 14;
          const a = (k / 3) * Math.PI * 2 + t * 4 + u * 3.4;
          const r = HOLE.core * 0.9 + u * u * 95;
          pts.push(new Phaser.Math.Vector2(h.x + Math.cos(a) * r * s, h.y + Math.sin(a) * r * s));
        }
        g.fxBelow.lineStyle(5, color, 0.5 * s).strokePoints(pts);
        g.fxBelow.lineStyle(2, mix(color, 0xffffff, 0.6), 0.7 * s).strokePoints(pts);
      }
      g.fxBelow.fillStyle(0x05030a, 1).fillCircle(h.x, h.y, HOLE.core * s);
      g.fxBelow.lineStyle(4, color, s).strokeCircle(h.x, h.y, HOLE.core * s);
      g.fxBelow.lineStyle(2, 0xffffff, 0.8 * s).strokeCircle(h.x, h.y, HOLE.core * s + 3);
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < HOLE.r && d > 1) {
        const f = (1 - (d / HOLE.r) * 0.6) * s;
        px += (dx / d) * f;
        py += (dy / d) * f;
      }
      h.cd -= dtMs;
      if (h.cd <= 0 && d < HOLE.core + p.radius * 0.4 && p.invuln <= 0) {
        h.cd = 500;
        g.hurtPlayer(h.c.hit * 0.6);
      }
      return h.life > 0;
    });
    // aspiration totale : jamais plus de la moitié de la vitesse du joueur, on s'en sort toujours en courant
    const f = Math.hypot(px, py);
    if (f > 0) {
      const pull = (Math.min(1, f) * Math.min(90, p.stats.moveSpeed * 0.45) * dtMs) / 1000;
      p.x += (px / f) * pull;
      p.y += (py / f) * pull;
    }
  }

  // ---------------------------------------------------------------- plongeon

  /** Le boss est en l'air (ou disparu) : il ne blesse pas au contact. */
  airborne(e: Enemy): boolean {
    return this.dives.some((d) => d.c.e === e && d.c.uid === e.uid);
  }

  private stepDive(d: Dive, dtMs: number): boolean {
    const g = this.game;
    const { e, def } = d.c;
    if (!this.alive(d.c)) return false;
    const p = g.player;
    d.t -= dtMs;
    e.kbx = e.kby = 0;
    const shadow = (k: number) => g.fxBelow.fillStyle(0x000000, 0.35 * k).fillEllipse(e.x, e.y + e.radius * 0.7, e.radius * 2.2 * k, e.radius * 0.9 * k);
    if (d.step === 'up') {
      const k = 1 - Math.max(0, d.t) / DIVE.up;
      e.setAlpha(1 - k).setScale(d.scale * (d.beat.ghost ? 1 - 0.3 * k : 1 + 0.35 * k));
      shadow(1 - 0.4 * k);
      if (Math.random() < 0.7) g.effects.spark(e.x + Phaser.Math.Between(-20, 20), e.y, def.color, 2);
      if (d.t <= 0) {
        d.step = 'track';
        d.t = DIVE.track;
      }
      return true;
    }
    if (d.step === 'track') {
      // l'ombre rejoint le joueur
      const k = Math.min(1, (dtMs / 1000) * 7);
      e.x += (p.x - e.x) * k;
      e.y += (p.y - e.y) * k;
      e.setAlpha(0);
      shadow(0.7 + 0.1 * Math.sin(g.clock / 60));
      g.fxBelow.lineStyle(3, def.color, 0.8).strokeEllipse(e.x, e.y + e.radius * 0.7, e.radius * 2.6, e.radius * 1.1);
      if (d.t <= 0) {
        d.step = 'lock';
        d.t = DIVE.lock;
        d.r = Math.max(e.radius + 4, Math.min(e.radius * 2.4, g.reach(DIVE.lock) - p.radius));
      }
      return true;
    }
    const k = 1 - Math.max(0, d.t) / DIVE.lock;
    g.fxBelow.fillStyle(0xff2a2a, 0.15).fillCircle(e.x, e.y, d.r);
    g.fxBelow.fillStyle(0xff2a2a, 0.26).fillCircle(e.x, e.y, d.r * k);
    g.fxBelow.lineStyle(2, 0xff6a6a, 0.9).strokeCircle(e.x, e.y, d.r);
    shadow(0.6 + 0.4 * k);
    // il réapparaît dans la dernière partie de la chute
    const fall = Math.max(0, (k - 0.72) / 0.28);
    e.setAlpha(fall).setScale(d.scale * (d.beat.ghost ? 0.7 + 0.3 * fall : 1.7 - 0.7 * fall));
    if (d.t > 0) return true;
    e.setAlpha(1).setScale(d.scale);
    g.bossSlam(e, d.r, 1);
    bossImpact(g, def.look, e.x, e.y, d.r, def.color);
    if (d.beat.nova) {
      const off = Math.random() * Math.PI * 2;
      for (let i = 0; i < d.beat.nova; i++) this.fire(d.c, e.x, e.y, off + (i / d.beat.nova) * Math.PI * 2, 165);
    }
    if (--d.left <= 0) return false;
    d.step = 'up';
    d.t = DIVE.up;
    return true;
  }

  // ---------------------------------------------------------------- charge du boss

  /** Sceau au sol sous un boss qui prépare ou exécute sa signature ; `k` : charge (0 à 1). */
  seal(e: Enemy, def: LeagueBossDef, power: LeaguePower, k: number): void {
    if (this.airborne(e)) return;
    const g = this.game.fxBelow;
    const t = this.game.clock / 1000;
    const y = e.y + e.radius * 0.45;
    const R = e.radius * (1.75 + 0.12 * Math.sin(t * 6)) * Math.min(1, 0.3 + k);
    const sides = power === 1 ? 3 : power === 2 ? 4 : 5;
    const flat = 0.55;
    const pts = (n: number, r: number, rot: number, skip = 1) => Array.from({ length: n }, (_, i) => new Phaser.Math.Vector2(e.x + Math.cos(rot + (i * skip * Math.PI * 2) / n) * r, y + Math.sin(rot + (i * skip * Math.PI * 2) / n) * r * flat));
    g.fillStyle(def.color, 0.16 * k).fillEllipse(e.x, y, R * 2, R * 2 * flat);
    g.lineStyle(3, def.color, 0.9 * k).strokeEllipse(e.x, y, R * 2, R * 2 * flat);
    g.lineStyle(2, def.accent, 0.7 * k).strokeEllipse(e.x, y, R * 1.62, R * 1.62 * flat);
    // étoile à autant de branches que la puissance du boss, qui tourne
    g.lineStyle(2, 0xffffff, 0.75 * k);
    if (sides === 5) g.strokePoints(pts(5, R * 0.8, t * 1.4, 2), true);
    else for (const s of [0, Math.PI / sides]) g.strokePoints(pts(sides, R * 0.8, t * 1.4 + s), true);
    // points de lumière sur le cercle
    for (const v of pts(sides * 2, R, -t * 2)) g.fillStyle(0xffffff, 0.9 * k).fillRect(v.x - 2, v.y - 2, 4, 4);
  }
}
