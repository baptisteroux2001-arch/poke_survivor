import Phaser from 'phaser';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Salles de la Ligue en pixel art (gros pixels de P×P), une par combat : `room_1` … `room_21`
 * (1-5 : Kanto ; 6 : Maître de Johto ; 7 : sommet du Pilier Céleste ; 8 : Maître de Hoenn ;
 * 9 : abysses de Lugia ; 10 : chambre des Golems ; 11 : Île du Sud ; 12-16 : Ligue de Sinnoh ; 17-21 : Ligue d'Unys).
 * Mur du fond décoré, sol à dalles, tapis qui mène de la porte (en bas) à l'estrade du boss (au fond),
 * décors à la thématique du conseil. Les salles des Maîtres (au sommet de la tour) sont plus hautes.
 */
export const ROOM_W = 143;
export const ROOM_H = 66;
export const MASTER_W = 143;
export const MASTER_H = 80;
/** Hauteur du mur du fond ; l'estrade du boss est juste devant. */
export const ROOM_WALL = 24;
export const ROOM_DAIS_DY = 6;

type Put = (c: number, x: number, y: number) => void;

interface Theme {
  wall: [number, number, number];
  wallLine: number;
  trim: number;
  floor: [number, number];
  grout: number;
  carpet: number;
  carpetTrim: number;
  dais: [number, number, number];
  /** Motif du mur (briques, panneaux, étoiles…). */
  wallPattern: (put: Put, x: number, y: number, w: number) => boolean;
  /** Décors posés après le sol (coordonnées absolues). */
  decor: (r: Room) => void;
  /** Détails du sol (canaux de lave, cercle magique…). */
  floorDetail?: (r: Room) => void;
  /** Couleur d'une case du sol à la place des dalles classiques (null : dalle classique). */
  floorTile?: (x: number, y: number) => number | null;
  /** Salle d'un Maître de la Ligue : plus haute (MASTER_W×MASTER_H). */
  master?: boolean;
}

/** Nuages du ciel du Pilier Céleste : [x, y, rayon x, rayon y, orage]. */
const SKY_CLOUDS: [number, number, number, number, boolean][] = [
  [12, 2, 16, 5, true], [40, 1, 14, 4, true], [62, 11, 10, 3.5, false], [74, 9, 12, 4, false], [108, 13, 14, 4, false],
  [126, 10, 10, 3.5, false], [4, 16, 9, 3, false], [96, 3, 8, 2.5, false],
];

/** Bruit déterministe entre 0 et 1 pour un pixel. */
const hash = (x: number, y: number, k = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (x: number, y: number) => (BAYER[y & 3][x & 3] + 0.5) / 16;

function shade(c: number, f: number): number {
  const ch = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * f));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

class Room {
  constructor(
    readonly put: Put,
    readonly w: number,
    readonly h: number,
  ) {}

  get cx(): number {
    return Math.floor(this.w / 2);
  }

  rect(c: number, x: number, y: number, w: number, h: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(c, x + i, y + j);
  }

  disc(c: number, cx: number, cy: number, r: number, sy = 1): void {
    for (let y = Math.floor(cy - r * sy); y <= Math.ceil(cy + r * sy); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + ((y - cy) / sy) ** 2 <= r * r) this.put(c, x, y);
  }

  ring(c: number, cx: number, cy: number, r: number, sy: number): void {
    for (let a = 0; a < 200; a++) {
      const t = (a / 200) * Math.PI * 2;
      this.put(c, Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r * sy));
    }
  }

  crystal(x: number, y: number, h: number, pal = [0x5ab0e0, 0xa8e4ff, 0xffffff]): void {
    for (let j = 0; j < h; j++) {
      const half = Math.min(2, Math.floor((j + 1) / 2.5));
      for (let i = -half; i <= half; i++) this.put(i < 0 ? pal[2] : i === 0 ? pal[1] : pal[0], x + i, y - h + j);
    }
  }

  icicles(y: number, from: number, to: number): void {
    for (let x = from; x < to; x += 3) {
      const len = 1 + ((x * 7) % 4);
      for (let j = 0; j < len; j++) this.put(j === len - 1 ? 0xffffff : 0xc8ecff, x, y + j);
    }
  }

  tesla(x: number, y: number): void {
    this.rect(0x2a2e38, x - 3, y - 2, 7, 2);
    for (let j = 0; j < 12; j++) this.rect(j % 3 === 0 ? 0xd88a2a : 0x8a8e9a, x - 1, y - 3 - j, 3, 1);
    this.disc(0xc8ccd8, x, y - 17, 2.5);
    this.disc(0xffffff, x - 1, y - 18, 1);
    for (const [dx, dy] of [[-3, -19], [-4, -21], [3, -18], [4, -20], [0, -21]]) this.put(0xffe600, x + dx, y + dy);
  }

  brazier(x: number, y: number): void {
    this.rect(0x2a1a14, x - 1, y - 6, 3, 6);
    this.rect(0x3a2a20, x - 4, y - 8, 9, 2);
    this.rect(0x5a3a28, x - 3, y - 9, 7, 1);
    for (const [dx, dy, c] of [[0, -10, 0xffb02a], [-1, -11, 0xff7a1a], [1, -11, 0xffe066], [0, -12, 0xff7a1a], [-2, -10, 0xff5a1a], [2, -10, 0xff5a1a], [0, -13, 0xffd24a], [1, -14, 0xff7a1a]] as [number, number, number][])
      this.put(c, x + dx, y + dy);
  }

  orb(x: number, y: number, c = 0xe080ff): void {
    this.disc(shade(c, 0.6), x, y, 2.6);
    this.disc(c, x - 0.4, y - 0.4, 2);
    this.put(0xffffff, x - 1, y - 1);
  }

  candle(x: number, y: number): void {
    this.rect(0x8a6a3a, x - 2, y - 1, 5, 1);
    this.rect(0xf4ecd8, x, y - 5, 1, 4);
    this.put(0xffd24a, x, y - 6);
    this.put(0xff8a2a, x, y - 7);
  }

  pillar(x: number, y0: number, y1: number, pal = [0xfff3b0, 0xffcb05, 0xb07800]): void {
    this.rect(pal[2], x - 3, y0, 7, 2);
    this.rect(pal[2], x - 3, y1 - 2, 7, 2);
    for (let y = y0 + 2; y < y1 - 2; y++) {
      this.put(pal[0], x - 2, y);
      this.rect(pal[1], x - 1, y, 3, 1);
      this.put(pal[2], x + 2, y);
    }
  }

  curtain(x: number, y0: number, h: number, w: number, c: number): void {
    for (let j = 0; j < h; j++) {
      const ww = Math.max(1, Math.round(w * (1 - (j / h) * 0.5)));
      for (let i = 0; i < ww; i++) this.put(i % 3 === 0 ? shade(c, 0.7) : c, x + (w > 0 ? i : -i), y0 + j);
    }
  }

  // ------------------------------------------------------------------ Johto et Hoenn

  /** Vieil arbre géant sur le côté : tronc du sol jusqu'en haut, racines étalées, feuillage dans le coin. */
  oldTree(x: number, base: number, dir: 1 | -1): void {
    for (let y = 0; y < base; y++) {
      const half = 4 + Math.round(Math.max(0, y - base + 10) * 0.5);
      for (let i = -half; i <= half; i++) {
        const u = (i + half) / (2 * half);
        let c = u < 0.25 ? 0x7a5a3a : u < 0.7 ? 0x5a3e26 : 0x3a2616;
        if ((y * 3 + i * 7) % 11 === 0) c = 0x2e1e10; // écorce
        if (hash(x + i, y, 3) < 0.05) c = 0x4a7a3a; // mousse
        this.put(c, x + i, y);
      }
    }
    // racines qui rampent sur le sol
    for (const [len, a] of [[12, 0.15], [9, 0.55], [7, -0.1]]) {
      for (let k = 0; k < len; k++) {
        const rx = x + dir * (4 + k);
        const ry = base - 3 + Math.round(k * a + Math.sin(k * 0.8) * 0.8);
        this.put(0x3a2616, rx, ry + 1);
        this.put(k % 3 ? 0x5a3e26 : 0x7a5a3a, rx, ry);
      }
    }
    // feuillage dans le coin du haut
    for (const [dx, dy, r] of [[0, 2, 9], [dir * 8, 0, 7], [dir * -4, 7, 6], [dir * 12, 6, 5]]) {
      this.disc(0x1e4a24, x + dx, dy, r, 0.8);
      this.disc(0x2e6a32, x + dx - 1, dy - 1, r - 2, 0.75);
      this.disc(0x4a8a3a, x + dx - 2, dy - 2, Math.max(1, r - 5), 0.7);
    }
  }

  /** Petit sanctuaire de bois (hokora) : socle de pierre, coffre, toit à deux pentes. */
  hokora(x: number, y: number): void {
    this.rect(0x6a6a58, x - 8, y - 3, 17, 3);
    this.rect(0x9a9a84, x - 8, y - 3, 17, 1);
    this.rect(0x6a4422, x - 6, y - 12, 13, 9);
    this.rect(0x4a2e18, x + 4, y - 12, 3, 9);
    this.rect(0x1a1008, x - 2, y - 10, 5, 7);
    this.rect(0xe8b830, x - 2, y - 10, 5, 1);
    this.put(0x8ad85a, x, y - 7);
    for (let j = 0; j < 6; j++) this.rect(j % 2 ? 0x3a2414 : 0x5a3a20, x - 9 + j, y - 13 - j, 19 - j * 2, 1);
    this.rect(0x8a5a32, x - 10, y - 13, 21, 1);
    this.put(0x3a2414, x - 11, y - 14);
    this.put(0x3a2414, x + 11, y - 14);
    this.rect(0xe8b830, x, y - 20, 1, 2);
  }

  /** Corde sacrée tendue entre deux points, avec ses papiers en zigzag. */
  rope(x0: number, x1: number, y: number): void {
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0);
      const yy = y + Math.round(Math.sin(t * Math.PI) * 3);
      this.put(0xd8c890, x, yy);
      this.put(0xa89860, x, yy + 1);
      if ((x - x0) % 12 === 6) for (let j = 0; j < 4; j++) this.put(0xffffff, x + (j % 2), yy + 2 + j);
    }
  }

  /** Liane qui pend du haut du mur. */
  vine(x: number, len: number): void {
    for (let j = 0; j < len; j++) {
      const vx = x + Math.round(Math.sin(j * 0.5) * 0.8);
      this.put(0x2e6a32, vx, j);
      if (j % 3 === 1) this.put(0x5aaa4a, vx + (j % 2 ? 1 : -1), j);
    }
  }

  /** Plume arc-en-ciel (Ho-Oh) posée en diagonale. */
  feather(x: number, y: number): void {
    const cols = [0xc8302a, 0xf07a1a, 0xffcb05, 0x4ab048, 0x3a8ae0];
    for (let i = 0; i < 7; i++) {
      this.put(0x6a4a2a, x + i, y - Math.floor(i / 2));
      if (i > 0) this.put(cols[Math.min(4, i - 1)], x + i, y - Math.floor(i / 2) - 1);
    }
  }

  /** Lanterne de pierre (tōrō). */
  toro(x: number, y: number): void {
    this.rect(0x6a645c, x - 3, y - 2, 7, 2);
    this.rect(0x8a847a, x - 1, y - 8, 3, 6);
    this.rect(0x9a948a, x - 3, y - 10, 7, 2);
    this.rect(0x5a544c, x - 2, y - 14, 5, 4);
    this.rect(0xffd24a, x - 1, y - 13, 3, 2);
    this.rect(0x9a948a, x - 4, y - 15, 9, 1);
    this.rect(0x8a847a, x - 2, y - 16, 5, 1);
    this.put(0x9a948a, x, y - 17);
  }

  /** Pilier antique brisé (Pilier Céleste), base posée sur `base`. */
  brokenPillar(x: number, base: number, h: number): void {
    this.rect(0x4a5856, x - 4, base - 2, 9, 2);
    this.rect(0xa4b2ae, x - 4, base - 2, 9, 1);
    for (let j = 0; j < h; j++) {
      const jag = j < 3 ? [2, 1, 0][j] : 0;
      for (let i = -3 + jag; i <= 3 - (j === 0 ? 1 : 0); i++) {
        let c = i < -1 ? 0xc8d4d0 : i > 1 ? 0x5e6c6a : 0x8a9a96;
        if ((base - h + j) % 7 === 0) c = shade(c, 0.85);
        if (hash(x + i, j, 5) < 0.06) c = 0x5a7a5a;
        this.put(c, x + i, base - 2 - h + j);
      }
    }
  }

  /** Petit nuage. */
  cloud(x: number, y: number, r: number): void {
    this.disc(0xc4d4e8, x, y, r * 1.5, 0.5);
    this.disc(0xe8f0fa, x - r * 0.3, y - r * 0.25, r * 1.15, 0.5);
    this.disc(0xffffff, x - r * 0.5, y - r * 0.45, r * 0.7, 0.5);
  }

  /** Étoile à cinq branches pleine. */
  star(cx: number, cy: number, r: number, c: number, light: number): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const a = Math.atan2(y - cy, x - cx) + Math.PI / 2;
        const k = ((a / ((Math.PI * 2) / 5)) % 1 + 1) % 1;
        const rr = r * (0.45 + 0.55 * Math.abs(k - 0.5) * 2);
        const d = Math.hypot(x - cx, y - cy);
        if (d <= rr) this.put(d < rr * 0.45 && x <= cx ? light : c, x, y);
      }
  }

  /** Météorite sombre aux fissures lumineuses. */
  meteor(x: number, y: number, r: number): void {
    this.disc(0x14101e, x, y, r + 1, 0.75);
    this.disc(0x2e2840, x, y, r, 0.72);
    this.disc(0x4a4260, x - r * 0.3, y - r * 0.3, r * 0.55, 0.65);
    for (let i = -r + 1; i < r - 1; i++) {
      this.put(i % 2 ? 0xb070f0 : 0xe0c0ff, x + i, y + Math.round(Math.sin(i * 0.9) * 1.2));
      if (i % 3 === 0) this.put(0xff8a3a, x + Math.round(i * 0.5), y - Math.round(r * 0.4) + (i % 2));
    }
  }


  /** Plume argentée de Lugia, bout bleu. */
  silverFeather(x: number, y: number): void {
    for (let i = 0; i < 10; i++) {
      this.put(0x8a9aaa, x + i, y - Math.floor(i / 2));
      if (i > 0 && i < 9) {
        this.put(i > 6 ? 0x3a5aa8 : 0xffffff, x + i, y - Math.floor(i / 2) - 1);
        this.put(i > 6 ? 0x2a4a8a : 0xd8e4f0, x + i, y - Math.floor(i / 2) + 1);
      }
    }
  }

  /** Coquillage ouvert et sa perle qui luit. */
  shell(x: number, y: number): void {
    this.disc(0x8a6a7a, x, y - 1, 4, 0.6);
    this.disc(0xf0c8d0, x, y - 1.5, 3.4, 0.55);
    for (const i of [-2, 0, 2]) this.put(0xc898a8, x + i, y - 1);
    this.disc(0x4ab8d0, x, y - 4, 1.8);
    this.disc(0xd8fbff, x - 0.4, y - 4.4, 1.1);
    this.put(0xffffff, x - 1, y - 5);
  }

  /** Sceau d'un Golem : dalle ronde gravée de sept points (motif propre à chacun). */
  regi(x: number, y: number, dark: number, light: number, kind: 0 | 1 | 2): void {
    this.disc(0x4a3a24, x, y, 8);
    this.disc(dark, x, y, 7);
    this.disc(shade(dark, 1.25), x - 1, y - 1, 5);
    const dots = [
      // roche : deux colonnes et un point central
      [[-3, -3], [3, -3], [-3, 0], [0, 0], [3, 0], [-3, 3], [3, 3]],
      // glace : un hexagone et son centre
      [[0, -3], [3, -1], [3, 2], [0, 4], [-3, 2], [-3, -1], [0, 0]],
      // acier : deux rangées décalées
      [[-3, -2], [-1, -2], [1, -2], [3, -2], [-2, 2], [0, 2], [2, 2]],
    ][kind];
    for (const [dx, dy] of dots) {
      this.rect(shade(dark, 0.55), x + dx, y + dy, 2, 2);
      this.put(light, x + dx, y + dy);
    }
  }

  /** Palmier vu de côté (tronc courbé, palmes). */
  palm(x: number, y: number, lean: 1 | -1): void {
    for (let j = 0; j < 16; j++) {
      const px = x + Math.round((lean * j * j) / 60);
      this.put(j % 3 ? 0x8a5a2a : 0x6a4220, px, y - j);
      this.put(0xa8743a, px + 1, y - j);
    }
    const tx = x + Math.round((lean * 225) / 60);
    const ty = y - 16;
    const fronds = [[-7, 2], [-6, 1], [-5, 0], [-4, -1], [-3, -1], [-2, -2], [-1, -2], [1, -2], [2, -2], [3, -1], [4, -1], [5, 0], [6, 1], [7, 2], [-4, 1], [4, 1], [-2, 0], [2, 0], [0, -3], [-8, 3], [8, 3]];
    for (const [dx, dy] of fronds) this.put(0x1a4a1e, tx + dx, ty + dy + 1);
    for (const [dx, dy] of fronds) this.put(dy < -1 ? 0x9af07a : dy < 1 ? 0x6ad05a : 0x3aa040, tx + dx, ty + dy);
    this.put(0x6a3a1a, tx - 1, ty + 1);
    this.put(0x6a3a1a, tx + 1, ty + 1);
  }

  /** Fleur d'hibiscus et ses feuilles. */
  hibiscus(x: number, y: number): void {
    this.rect(0x2e8034, x - 3, y - 1, 7, 1);
    this.put(0x3aa040, x - 2, y - 2);
    this.put(0x3aa040, x + 2, y - 2);
    for (const [dx, dy] of [[0, -4], [-1, -3], [1, -3], [-2, -3], [2, -3], [-1, -2], [1, -2], [0, -2]]) this.put(0xe8304a, x + dx, y + dy);
    this.put(0xffe066, x, y - 3);
  }


  /** Vrille sombre du Monde Distorsion, partant d'un coin (`dx`, `dy` : direction). */
  tendril(x: number, y: number, dx: 1 | -1, dy: 1 | -1 = 1): void {
    for (const [len, ph, spread] of [[22, 0, 0.5], [16, 2, 1.1], [12, 4, 0.2]]) {
      for (let i = 0; i < len; i++) {
        const px = x + dx * Math.round(i * spread + Math.sin(i * 0.5 + ph) * 2);
        const py = y + dy * Math.round(i * (1 - spread * 0.3));
        const w = i < len * 0.4 ? 3 : i < len * 0.75 ? 2 : 1;
        for (let k = 0; k < w; k++) this.put(0x14060e, px + dx * k, py);
        if (i % 5 === 2) this.put(0xc8282a, px, py);
      }
    }
  }

  banner(x: number, y: number, c: number, emblem: number): void {
    this.rect(0x3a2a10, x - 4, y - 1, 9, 1);
    this.rect(c, x - 3, y, 7, 9);
    this.rect(shade(c, 0.75), x + 2, y, 1, 9);
    this.put(c, x - 3, y + 9);
    this.put(c, x + 3, y + 9);
    this.put(c, x - 2, y + 10);
    this.put(c, x + 2, y + 10);
    this.rect(c, x - 1, y + 9, 3, 2);
    this.disc(emblem, x, y + 4, 1.6);
  }
}

const THEMES: Theme[] = [
  // 1 — Glace (Artikodin)
  {
    wall: [0x9ad0ee, 0x7ab8e2, 0x5a9cd0],
    wallLine: 0x4a86bc,
    trim: 0xffffff,
    floor: [0xe4f6fe, 0xc4e6f8],
    grout: 0x9ccce8,
    carpet: 0x4a90d0,
    carpetTrim: 0xe8f8ff,
    dais: [0xffffff, 0xd0ecfa, 0x8ac0e0],
    wallPattern: (_p, x, y) => y % 6 === 5 || (x + (Math.floor(y / 6) % 2) * 6) % 12 === 0,
    decor: (r) => {
      r.icicles(ROOM_WALL - 22, 4, r.w - 4);
      for (const x of [10, 20, r.w - 11, r.w - 21]) r.crystal(x, ROOM_WALL + 10 + ((x * 3) % 7), 8 + (x % 5));
      r.crystal(16, r.h - 8, 6);
      r.crystal(r.w - 16, r.h - 9, 7);
      r.banner(r.cx - 26, 4, 0x4a90d0, 0xffffff);
      r.banner(r.cx + 26, 4, 0x4a90d0, 0xffffff);
    },
  },
  // 2 — Foudre (Électhor)
  {
    wall: [0x4a5162, 0x3a404f, 0x2c313d],
    wallLine: 0x22262f,
    trim: 0xffd600,
    floor: [0x4e5566, 0x434957],
    grout: 0x30353f,
    carpet: 0x262a33,
    carpetTrim: 0xffd600,
    dais: [0x8a90a0, 0x6a7080, 0x484e5c],
    wallPattern: (put, x, y) => {
      if ((x % 16 === 3 || x % 16 === 12) && (y % 8 === 2 || y % 8 === 6)) put(0x9aa0b0, x, y);
      return x % 16 === 0 || y % 8 === 0;
    },
    floorDetail: (r) => {
      // pistes de circuit jaunes
      for (const [x0, y0] of [[8, 34], [r.w - 40, 40], [14, 52], [r.w - 34, 56]]) {
        for (let i = 0; i < 20; i++) r.put(0xffd600, x0 + i, y0);
        for (let j = 0; j < 5; j++) r.put(0xffd600, x0 + 19, y0 + j);
        r.put(0xfff3a0, x0, y0);
      }
    },
    decor: (r) => {
      for (let x = 0; x < r.w; x++) r.put(Math.floor(x / 3) % 2 ? 0xffd600 : 0x1a1a1a, x, ROOM_WALL - 1);
      r.tesla(14, ROOM_WALL + 14);
      r.tesla(r.w - 15, ROOM_WALL + 14);
      r.tesla(26, r.h - 6);
      r.tesla(r.w - 27, r.h - 6);
      r.banner(r.cx - 26, 4, 0xffc400, 0x2a2a38);
      r.banner(r.cx + 26, 4, 0xffc400, 0x2a2a38);
    },
  },
  // 3 — Feu (Sulfura)
  {
    wall: [0x7a3424, 0x642a1c, 0x4e2014],
    wallLine: 0x2e100a,
    trim: 0xff8a2a,
    floor: [0x4a3630, 0x3c2c27],
    grout: 0x2a1e1a,
    carpet: 0xb8281e,
    carpetTrim: 0xffb02a,
    dais: [0x5a4a44, 0x3e302c, 0x2a201c],
    wallPattern: (_p, x, y) => y % 5 === 4 || (x + (Math.floor(y / 5) % 2) * 5) % 10 === 0,
    floorDetail: (r) => {
      // canaux de lave de chaque côté du tapis
      for (const x0 of [r.cx - 20, r.cx + 18])
        for (let y = ROOM_WALL + 10; y < r.h - 2; y++) {
          r.put(0xff7a1a, x0, y);
          r.put(y % 4 ? 0xffb02a : 0xffe066, x0 + 1, y);
          r.put(0xd84a1a, x0 + 2, y);
        }
    },
    decor: (r) => {
      r.brazier(12, ROOM_WALL + 14);
      r.brazier(r.w - 13, ROOM_WALL + 14);
      r.brazier(14, r.h - 6);
      r.brazier(r.w - 15, r.h - 6);
      // torches murales
      for (const x of [8, 40, r.w - 41, r.w - 9]) {
        r.rect(0x3a2a20, x, 10, 1, 4);
        r.put(0xffb02a, x, 9);
        r.put(0xff5a1a, x, 8);
      }
      r.banner(r.cx - 26, 4, 0xd84a1a, 0xffcb05);
      r.banner(r.cx + 26, 4, 0xd84a1a, 0xffcb05);
    },
  },
  // 4 — Psy (Mewtwo)
  {
    wall: [0x54307a, 0x46286a, 0x381e58],
    wallLine: 0x2a1444,
    trim: 0xe0a0ff,
    floor: [0x5e3e82, 0x523674],
    grout: 0x3e2860,
    carpet: 0x9a3ab0,
    carpetTrim: 0xf0c0ff,
    dais: [0xd8b8f0, 0xa880d0, 0x6a4a98],
    wallPattern: (put, x, y) => {
      if ((x * 7 + y * 13) % 37 === 0) put(0xf0c8ff, x, y);
      return false;
    },
    floorDetail: (r) => {
      // cercle magique autour de l'estrade
      r.ring(0xd88aff, r.cx, ROOM_WALL + ROOM_DAIS_DY + 2, 30, 0.42);
      r.ring(0xb060e0, r.cx, ROOM_WALL + ROOM_DAIS_DY + 2, 25, 0.42);
    },
    decor: (r) => {
      r.orb(12, ROOM_WALL + 6, 0xf080d0);
      r.orb(r.w - 13, ROOM_WALL + 8, 0x8ab0ff);
      r.orb(20, r.h - 16, 0xb080ff);
      r.orb(r.w - 21, r.h - 14, 0xf080d0);
      r.candle(30, ROOM_WALL + 12);
      r.candle(r.w - 31, ROOM_WALL + 12);
      r.candle(10, r.h - 4);
      r.candle(r.w - 11, r.h - 4);
      r.banner(r.cx - 26, 4, 0x8a2aa8, 0xffe9ff);
      r.banner(r.cx + 26, 4, 0x8a2aa8, 0xffe9ff);
    },
  },
  // 5 — Maître de la Ligue (Mew)
  {
    wall: [0xf6eedc, 0xeadcc2, 0xdac8a6],
    wallLine: 0xc8b490,
    trim: 0xffcb05,
    floor: [0xfaf4e6, 0xe2d6be],
    grout: 0xc8b8a0,
    carpet: 0xc62828,
    carpetTrim: 0xffcb05,
    dais: [0xfff3b0, 0xffcb05, 0xb07800],
    master: true,
    wallPattern: (_p, x, y) => y % 8 === 7 || x % 24 === 0,
    decor: (r) => {
      for (const x of [8, 30, r.w - 31, r.w - 9]) r.pillar(x, 2, ROOM_WALL + 2);
      for (const x of [14, 34, r.w - 35, r.w - 15]) r.pillar(x, ROOM_WALL + 14, r.h - 4);
      r.curtain(2, 0, 20, 6, 0xc62828);
      r.curtain(r.w - 3, 0, 20, -6, 0xc62828);
      // grande Poké Ball dorée au fond
      r.disc(0xb07800, r.cx, 9, 6.5);
      r.disc(0xffcb05, r.cx, 9, 5.5);
      r.disc(0xffffff, r.cx, 9, 2.2);
      r.rect(0xb07800, r.cx - 6, 9, 13, 1);
      r.banner(r.cx - 22, 4, 0xc62828, 0xffcb05);
      r.banner(r.cx + 22, 4, 0xc62828, 0xffcb05);
    },
  },
  // 6 — Maître de Johto (Celebi, gardé par Ho-Oh) : Sanctuaire de Celebi, sanctuaire de la forêt
  {
    wall: [0x6a5236, 0x584430, 0x463424],
    wallLine: 0x2e2216,
    trim: 0xe8b830,
    floor: [0x8a947a, 0x7e886e],
    grout: 0x5a6a4a,
    carpet: 0x2e6e3a,
    carpetTrim: 0xe8b830,
    dais: [0xc8c8b0, 0x9a9a84, 0x6a6a58],
    master: true,
    wallPattern: (put, x, y) => {
      // mousse qui monte du bas du mur
      if (y > 15 && hash(x, y, 1) < (y - 15) / 10) {
        put(hash(x, y, 2) < 0.5 ? 0x4a7a3a : 0x3a6a32, x, y);
        return false;
      }
      return y === 6 || y === 7 || (y > 7 && x % 7 === 0) || (y < 6 && x % 14 === 0);
    },
    floorTile: (x, y) => {
      // plaques de mousse et touffes d'herbe sur les dalles
      const v = Math.sin(x * 0.21 + Math.sin(y * 0.33) * 1.7) + Math.sin(y * 0.27 + x * 0.05);
      if (v > 1.15) return dither(x, y) < (v - 1.15) * 3 ? 0x5a8a4a : 0x6a9a52;
      if (hash(x, y) < 0.025) return 0x7ab85a;
      return null;
    },
    decor: (r) => {
      r.oldTree(6, ROOM_WALL + 18, 1);
      r.oldTree(r.w - 7, ROOM_WALL + 18, -1);
      for (const x of [26, 38, r.w - 39, r.w - 27]) r.vine(x, 9 + (x % 5));
      r.rope(22, r.w - 23, 2);
      r.hokora(r.cx, ROOM_WALL - 1);
      // bannières aux couleurs de Ho-Oh
      r.banner(r.cx - 30, 4, 0xc8302a, 0xffcb05);
      r.banner(r.cx + 30, 4, 0x2e8a3a, 0xffcb05);
      r.toro(26, ROOM_WALL + 16);
      r.toro(r.w - 27, ROOM_WALL + 16);
      r.toro(24, r.h - 5);
      r.toro(r.w - 25, r.h - 5);
      r.feather(36, ROOM_WALL + 30);
      r.feather(r.w - 44, ROOM_WALL + 36);
      r.feather(44, r.h - 10);
      // champignons au pied des arbres
      for (const [x, y] of [[16, ROOM_WALL + 22], [r.w - 18, ROOM_WALL + 24], [14, r.h - 12]]) {
        r.rect(0xe8dcc0, x, y - 2, 1, 2);
        r.rect(0xd84a3a, x - 1, y - 3, 3, 1);
        r.put(0xffffff, x, y - 3);
      }
    },
  },
  // 7 — Conseil 4 de Hoenn (Rayquaza, gardé par Kyogre) : sommet du Pilier Céleste, ouvert sur le ciel
  {
    wall: [0x3a78d0, 0x6aaae8, 0xa8d8f8],
    wallLine: 0x3a78d0,
    trim: 0x2a5aa8,
    floor: [0x9aaaa6, 0x8e9e9a],
    grout: 0x5e6c6a,
    carpet: 0x2e8a5a,
    carpetTrim: 0xf0d040,
    dais: [0xc8d8d4, 0x8a9a96, 0x5e6c6a],
    wallPattern: (put, x, y) => {
      // ciel en bandes, gros nuages ronds (gris d'orage en haut à gauche)
      put(y < 7 ? 0x4a88d8 : y < 14 ? 0x6aaae8 : 0x9ad0f6, x, y);
      for (const [cx, cy, rx, ry, storm] of SKY_CLOUDS) {
        const k = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (k > 1) continue;
        const low = y > cy + ry * 0.3;
        put(storm ? (low ? 0x4a5670 : 0x6a7690) : low ? 0xc8dcf0 : 0xffffff, x, y);
      }
      return false;
    },
    floorTile: (x, y) => {
      // grandes dalles carrées antiques, fissurées, un peu de mousse
      const ly = y - ROOM_WALL;
      const lx = x % 12;
      if (lx === 0 || ly % 9 === 0) return 0x6a7a76;
      const tx = Math.floor(x / 12);
      const ty = Math.floor(ly / 9);
      if (hash(tx, ty, 4) < 0.3 && Math.abs(lx - (ly % 9) * 1.2 - 1) < 0.6) return 0x6a7a76;
      if (hash(x, y, 6) < 0.015) return 0x5a7a5a;
      if (lx === 1 || ly % 9 === 1) return 0xb8c8c4;
      return (tx + ty) % 2 ? 0xa4b4b0 : 0x9aaaa6;
    },
    floorDetail: (r) => {
      // anneau de jade autour de l'estrade
      r.ring(0x3ac08a, r.cx, ROOM_WALL + ROOM_DAIS_DY + 2, 27, 0.42);
      r.ring(0xf0d040, r.cx, ROOM_WALL + ROOM_DAIS_DY + 2, 25, 0.42);
    },
    decor: (r) => {
      // éclair lointain dans l'orage
      for (const [dx, dy] of [[0, 0], [1, 1], [0, 2], [-1, 3], [0, 4], [1, 5], [2, 6], [1, 7]]) r.put(0xfff3a0, 30 + dx, 1 + dy);
      // parapet de pierre éboulé au bord de la terrasse
      for (let x = 0; x < r.w; x++) {
        const gap = Math.abs(x - r.cx) < 16 || (x > 44 && x < 52) || (x > r.w - 52 && x < r.w - 44);
        const hh = gap ? 1 : 3 + Math.round(hash(Math.floor(x / 5), 0, 8) * 2);
        for (let j = 0; j < hh; j++) r.put(j === hh - 1 ? 0xb8c8c4 : x % 5 === 0 ? 0x5e6c6a : 0x8a9a96, x, ROOM_WALL - 1 - j);
      }
      r.brokenPillar(10, ROOM_WALL + 12, 26);
      r.brokenPillar(28, ROOM_WALL + 6, 14);
      r.brokenPillar(r.w - 11, ROOM_WALL + 12, 22);
      r.brokenPillar(r.w - 29, ROOM_WALL + 6, 17);
      // éboulis
      for (const [x, y] of [[20, r.h - 8], [r.w - 22, r.h - 10], [40, ROOM_WALL + 18]]) {
        r.rect(0x4a5856, x - 3, y - 2, 7, 3);
        r.rect(0x9aaaa6, x - 3, y - 2, 6, 2);
        r.rect(0xc8d4d0, x - 3, y - 2, 6, 1);
      }
      // emblèmes de jade
      for (const x of [r.cx - 30, r.cx + 30]) {
        r.disc(0x1e6a4a, x, ROOM_WALL + 4, 3.4, 0.6);
        r.disc(0x3ac08a, x, ROOM_WALL + 4, 2.4, 0.55);
        r.put(0xf0d040, x, ROOM_WALL + 4);
      }
      // voiles de nuages qui débordent sur la terrasse
      r.cloud(6, r.h - 4, 5);
      r.cloud(r.w - 7, r.h - 3, 5);
      r.cloud(r.w - 5, ROOM_WALL + 26, 3);
    },
  },
  // 8 — Maître de Hoenn (Deoxys, gardé par Jirachi) : salle cosmique, météorites et étoiles
  {
    wall: [0x2a1848, 0x1e1238, 0x160c2a],
    wallLine: 0x160c2a,
    trim: 0xff8a3a,
    floor: [0x3a3448, 0x342e42],
    grout: 0x1e1a2a,
    carpet: 0xc8501e,
    carpetTrim: 0x3ad8c8,
    dais: [0x8a7aaa, 0x5a4e7a, 0x3a3054],
    master: true,
    wallPattern: (put, x, y) => {
      // nébuleuse rose et turquoise, étoiles
      const v = Math.sin(x * 0.07 + Math.sin(y * 0.3) * 2) + Math.sin(y * 0.2 + x * 0.03);
      const h = hash(x, y, 9);
      if (h < 0.012) put(h < 0.004 ? 0xfff3a0 : h < 0.008 ? 0xffffff : 0x9ae8ff, x, y);
      else if (v > 1.25) put(dither(x, y) < (v - 1.25) * 2.5 ? 0x8a3a8a : 0x5a2470, x, y);
      else if (v < -1.35) put(dither(x, y) < (-1.35 - v) * 2.5 ? 0x1a5a7a : 0x1a3458, x, y);
      return false;
    },
    floorTile: (x, y) => {
      // dalles de météorite : grain sombre, quelques éclats
      const lx = x % 10;
      const ly = (y - ROOM_WALL) % 7;
      if (lx === 0 || ly === 0) return 0x1e1a2a;
      const h = hash(x, y, 10);
      if (h < 0.03) return 0x5a5070;
      if (lx === 1 || ly === 1) return 0x463e58;
      return (Math.floor(x / 10) + Math.floor((y - ROOM_WALL) / 7)) % 2 ? 0x3a3448 : 0x342e42;
    },
    floorDetail: (r) => {
      // fissures lumineuses violettes et orange
      let seed = 7;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (let k = 0; k < 9; k++) {
        let x = Math.floor(rnd() * r.w);
        let y = ROOM_WALL + 4 + Math.floor(rnd() * (r.h - ROOM_WALL - 6));
        let dir = rnd() * Math.PI * 2;
        const c = k % 3 ? 0xb070f0 : 0xff8a3a;
        for (let i = 0; i < 14 + Math.floor(rnd() * 10); i++) {
          dir += (rnd() - 0.5) * 0.9;
          x += Math.round(Math.cos(dir));
          y += Math.round(Math.sin(dir));
          if (y <= ROOM_WALL || Math.abs(x - r.cx) < 9) continue;
          r.put(shade(c, 0.45), x, y + 1);
          r.put(i % 4 === 0 ? 0xffffff : c, x, y);
        }
      }
      r.ring(0x3ad8c8, r.cx, ROOM_WALL + ROOM_DAIS_DY + 2, 26, 0.42);
    },
    decor: (r) => {
      // étoile de Jirachi et ses vœux, derrière l'estrade
      r.star(r.cx, 11, 9, 0xffcb05, 0xfff3b0);
      for (const dx of [-4, 0, 4]) {
        r.rect(0x3a8ae0, r.cx + dx - 1, 19, 3, 4);
        r.put(0xb8e0ff, r.cx + dx, 20);
      }
      // astéroïdes au loin
      for (const [x, y, rr] of [[18, 6, 3], [40, 14, 2], [r.w - 20, 9, 4], [r.w - 44, 4, 2]]) r.meteor(x, y, rr);
      // météorites et cristaux aux couleurs de Deoxys
      r.meteor(14, ROOM_WALL + 14, 7);
      r.meteor(r.w - 15, ROOM_WALL + 16, 6);
      r.meteor(18, r.h - 8, 5);
      r.meteor(r.w - 19, r.h - 7, 6);
      for (const [x, y, h, teal] of [[28, ROOM_WALL + 14, 9, 0], [32, ROOM_WALL + 16, 6, 1], [r.w - 29, ROOM_WALL + 15, 10, 1], [r.w - 33, ROOM_WALL + 17, 6, 0], [30, r.h - 4, 7, 1], [r.w - 31, r.h - 4, 8, 0]] as const)
        r.crystal(x, y, h, teal ? [0x1a8a8a, 0x3ad8c8, 0xd8fff8] : [0xc8501e, 0xff8a3a, 0xffe0b0]);
      r.banner(r.cx - 30, 4, 0xc8501e, 0x3ad8c8);
      r.banner(r.cx + 30, 4, 0x1a8a8a, 0xff8a3a);
    },
  },  // 9 — Conseil 4 de Johto (Lugia, gardé par Hyporoi) : abysses sous les Îles Tourbillon
  {
    wall: [0x14304a, 0x1a3c58, 0x224a68],
    wallLine: 0x0c2034,
    trim: 0x6ad8e8,
    floor: [0x3a5468, 0x344c60],
    grout: 0x1e3044,
    carpet: 0x2a4a8a,
    carpetTrim: 0xd8e4f0,
    dais: [0x8ab0c8, 0x5a7e98, 0x34546e],
    wallPattern: (put, x, y) => {
      // roche sombre en strates, reflets d'eau ondulants
      const v = Math.sin(x * 0.18 + Math.sin(y * 0.6) * 1.4) + Math.sin(x * 0.07 - y * 0.35);
      if (Math.abs(Math.sin(x * 0.11 + y * 0.9 + Math.sin(x * 0.3) * 0.8)) < 0.06 && hash(x, y, 11) < 0.7) put(0x4aa8c8, x, y);
      else if (v > 1.3) put(0x2a5a78, x, y);
      else if (v < -1.4) put(0x0c2034, x, y);
      return y % 7 === 6 && hash(Math.floor(x / 9), y, 12) < 0.5;
    },
    floorTile: (x, y) => {
      // pierre mouillée : reflets clairs et flaques
      const v = Math.sin(x * 0.17 + Math.sin(y * 0.4) * 2) + Math.sin(y * 0.31 - x * 0.04);
      if (v > 1.25) return v > 1.55 ? 0x5a9ac0 : 0x2e6a90;
      if (hash(x, y, 13) < 0.006) return 0x6ad8e8;
      return null;
    },
    floorDetail: (r) => {
      // tourbillon gravé autour de l'estrade
      const cy = ROOM_WALL + ROOM_DAIS_DY + 2;
      for (let a = 0; a < Math.PI * 6; a += 0.03) {
        const rr = 30 - a * 1.2;
        if (rr < 18) break;
        r.put(Math.floor(a * 4) % 3 ? 0x6ad8e8 : 0xd8f8ff, Math.round(r.cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr * 0.42));
      }
    },
    decor: (r) => {
      // rideau d'eau derrière l'estrade
      for (let y = 1; y < ROOM_WALL; y++)
        for (let x = r.cx - 14; x <= r.cx + 14; x++) {
          const edge = Math.abs(x - r.cx) > 12;
          r.put(edge ? 0x2a6a90 : (x * 3 + y * 2) % 7 === 0 ? 0xffffff : (x + Math.floor(y / 2)) % 3 ? 0x5ab8e0 : 0x8ad8f8, x, y);
        }
      for (let x = r.cx - 15; x <= r.cx + 15; x++) r.put(x % 2 ? 0xffffff : 0xd8f8ff, x, ROOM_WALL - 1);
      // stalactites
      for (let x = 3; x < r.w - 3; x += 5) {
        if (Math.abs(x - r.cx) < 16) continue;
        const len = 2 + Math.floor(hash(x, 0, 14) * 4);
        for (let j = 0; j < len; j++) r.put(j === len - 1 ? 0x4a7a98 : 0x0c2034, x, 1 + j);
      }
      // plumes argentées de Lugia
      for (const [x, y] of [[20, ROOM_WALL + 20], [r.w - 30, ROOM_WALL + 30], [40, r.h - 8]]) r.silverFeather(x, y);
      // coquillages et perles qui luisent
      for (const [x, y] of [[12, ROOM_WALL + 12], [r.w - 13, ROOM_WALL + 14], [26, r.h - 6], [r.w - 27, r.h - 6]]) r.shell(x, y);
      r.banner(r.cx - 26, 4, 0xd8e4f0, 0x2a4a8a);
      r.banner(r.cx + 26, 4, 0xd8e4f0, 0x2a4a8a);
    },
  },
  // 10 — Conseil 4 de Hoenn (Registeel, gardé par Regice) : chambre scellée des Golems
  {
    wall: [0xa88a62, 0x947852, 0x7e6444],
    wallLine: 0x5e4a30,
    trim: 0xd8c08a,
    floor: [0xa89878, 0x9a8a6c],
    grout: 0x6a5a42,
    carpet: 0x6a5a8a,
    carpetTrim: 0xd8c08a,
    dais: [0xc8b898, 0x9a8a6c, 0x6a5a42],
    wallPattern: (put, x, y) => {
      // gros blocs et inscriptions en points (écriture des Golems)
      if (y % 8 >= 2 && y % 8 <= 5 && x % 4 === 1 && hash(Math.floor(x / 4), Math.floor(y / 8), 15) < 0.45 && (y % 8 === 2 || y % 8 === 4)) put(0x5e4a30, x, y);
      return y % 8 === 7 || (x + (Math.floor(y / 8) % 2) * 12) % 24 === 0;
    },
    floorTile: (x, y) => {
      const ly = y - ROOM_WALL;
      const lx = x % 12;
      if (lx === 0 || ly % 8 === 0) return 0x6a5a42;
      if ((Math.floor(x / 12) + Math.floor(ly / 8)) % 2 && hash(x, y, 21) < 0.5) return 0x9a8a6c;
      if (hash(x, y, 16) < 0.03) return 0x8a7a5c;
      if (lx === 1 || ly % 8 === 1) return 0xc0b090;
      return null;
    },
    decor: (r) => {
      // les trois sceaux des Golems : roche, glace, acier
      r.regi(r.cx - 30, 11, 0x9a6a3a, 0xc89a5a, 0);
      r.regi(r.cx, 10, 0x5a9ac8, 0xb8e8ff, 1);
      r.regi(r.cx + 30, 11, 0x6a7080, 0xb8c0cc, 2);
      for (const x of [8, r.w - 9]) r.pillar(x, 2, ROOM_WALL + 2, [0xc8b090, 0xa89070, 0x6a5a42]);
      for (const x of [14, 34, r.w - 35, r.w - 15]) r.pillar(x, ROOM_WALL + 14, r.h - 4, [0xc8b090, 0xa89070, 0x6a5a42]);
      // fissures des piliers et éboulis
      for (const x of [14, r.w - 35]) for (let j = 0; j < 8; j++) r.put(0x4a3a24, x + (j % 2), ROOM_WALL + 20 + j);
      for (const [x, y] of [[24, r.h - 6], [r.w - 25, ROOM_WALL + 18]]) {
        r.rect(0x6a5a42, x - 3, y - 2, 7, 3);
        r.rect(0xb0a080, x - 3, y - 2, 6, 2);
      }
    },
  },
  // 11 — Conseil 4 de Hoenn (Latias, gardée par Latios) : l'Île du Sud au coucher du soleil
  {
    wall: [0xd8709a, 0xf09a6a, 0xffc87a],
    wallLine: 0xd8709a,
    trim: 0xb04a7a,
    floor: [0xf0dca0, 0xe8d090],
    grout: 0xd0b878,
    carpet: 0xd84a5a,
    carpetTrim: 0x4a8ae8,
    dais: [0xfff0d0, 0xe8d0a0, 0xb89a68],
    wallPattern: (put, x, y) => {
      // ciel du couchant en bandes, soleil sur l'horizon, mer qui le reflète
      const sun = Math.hypot(x - 71, (y - 17) * 1.2);
      if (y >= 17) put(sun < 10 && x % 2 === y % 2 ? 0xffe0a0 : (x + y * 3) % 9 === 0 ? 0x8ab8e8 : y > 19 ? 0x3a6ab0 : 0x4a7ac0, x, y);
      else if (sun < 8) put(sun < 6 ? 0xfff0c0 : 0xffd890, x, y);
      else put(y < 5 ? 0xb85a9a : y < 10 ? 0xe8789a : y < 14 ? 0xf89a7a : 0xffc080, x, y);
      if (y < 15 && Math.abs(y - 6 - Math.sin(x * 0.08) * 2) < 0.6 && hash(Math.floor(x / 6), 0, 17) < 0.6) put(0xffd0b0, x, y);
      return false;
    },
    floorTile: (x, y) => {
      // sable doré bordé d'herbe, petites fleurs
      const grass = Math.sin(y * 0.4) * 2 + (y - ROOM_WALL) * 0.25;
      if (Math.abs(x - 71) > 56 - grass || hash(x, y, 18) < 0.01) {
        const h = hash(x, y, 19);
        if (h < 0.03) return [0xff6a8a, 0xffe066, 0xffffff][Math.floor(h * 100) % 3];
        return h < 0.5 ? 0x5ac04a : 0x4aa83e;
      }
      const h = hash(x, y, 20);
      return h < 0.08 ? 0xf8e8b8 : h < 0.14 ? 0xd8c088 : (x + y) % 2 ? 0xf0dca0 : 0xead496;
    },
    decor: (r) => {
      // la Rosée Âme sur son petit socle, derrière l'estrade
      r.rect(0xb89a68, r.cx - 4, 16, 9, 2);
      r.rect(0xe8d0a0, r.cx - 3, 12, 7, 4);
      r.rect(0xfff0d0, r.cx - 3, 12, 7, 1);
      r.disc(0x2a3a8a, r.cx, 8, 3.6);
      r.disc(0x4a8ae8, r.cx - 0.4, 7.6, 3);
      r.disc(0xe84a6a, r.cx + 1, 9, 1.6);
      r.put(0xffffff, r.cx - 1, 6);
      r.palm(9, ROOM_WALL + 16, 1);
      r.palm(r.w - 10, ROOM_WALL + 16, -1);
      r.palm(20, r.h - 4, 1);
      r.palm(r.w - 21, r.h - 4, -1);
      r.banner(r.cx - 26, 4, 0xd84a5a, 0xffffff);
      r.banner(r.cx + 26, 4, 0x3a6ad8, 0xffffff);
      for (const [x, y] of [[32, ROOM_WALL + 16], [r.w - 33, ROOM_WALL + 14], [34, r.h - 10], [r.w - 36, r.h - 8]]) r.hibiscus(x, y);
    },
  },
  // 12 — Conseil 4 de Sinnoh (Créfollet, gardé par Créhelf) : lac souterrain des trois gardiens
  {
    wall: [0x22283a, 0x2a3246, 0x323c54],
    wallLine: 0x161a28,
    trim: 0x8ad8f0,
    floor: [0x5a6478, 0x525c70],
    grout: 0x363e50,
    carpet: 0x3a5aa8,
    carpetTrim: 0xd8e8ff,
    dais: [0xd8e4f0, 0xa8b8d0, 0x6a7a98],
    wallPattern: (put, x, y) => {
      // roche de caverne et brume claire en bas du mur
      const v = Math.sin(x * 0.15 + Math.sin(y * 0.5) * 1.6) + Math.sin(x * 0.05 - y * 0.3);
      if (y > 15 && dither(x, y) < (y - 15) / 12 && Math.sin(x * 0.12 + y) > -0.2) put(0x6a7a98, x, y);
      else if (v > 1.3) put(0x3e4a64, x, y);
      else if (v < -1.4) put(0x161a28, x, y);
      return false;
    },
    floorTile: (x, y) => {
      // lac cristallin de part et d'autre de l'allée, galets au fond
      const ly = y - ROOM_WALL;
      for (const cx of [26, 116]) {
        const k = ((x - cx) / 24) ** 2 + ((ly - 22) / 15) ** 2;
        if (k < 1) {
          if (k > 0.82) return 0x8ad8f0;
          const h = hash(x, y, 22);
          return h < 0.06 ? 0x6aa8b8 : h < 0.09 ? 0xd8f8ff : k < 0.5 ? 0x3a98c0 : 0x4ab0d0;
        }
      }
      return null;
    },
    decor: (r) => {
      // stalactites
      for (let x = 4; x < r.w - 4; x += 4) {
        const len = 2 + Math.floor(hash(x, 1, 23) * 5);
        for (let j = 0; j < len; j++) r.put(j === len - 1 ? 0x6a7a98 : 0x161a28, x, 1 + j);
      }
      // les trois gemmes des gardiens des lacs, sur leurs socles
      for (const [dx, c, l] of [[-34, 0xe8b820, 0xfff3a0], [0, 0xd85aa0, 0xffd0ec], [34, 0x3a7ae0, 0xd0e8ff]] as const) {
        const gx = r.cx + dx;
        r.rect(0x6a7a98, gx - 4, 17, 9, 5);
        r.rect(0xa8b8d0, gx - 4, 17, 9, 1);
        r.disc(shade(c, 0.5), gx, 11, 5, 0.9);
        r.disc(c, gx, 11, 3.6, 1.2);
        r.disc(l, gx - 1, 10, 1.4, 1.2);
        r.put(0xffffff, gx - 1, 9);
      }
      // rochers et brume au bord de l'eau
      for (const [x, y] of [[10, ROOM_WALL + 8], [r.w - 11, ROOM_WALL + 9], [44, r.h - 4], [r.w - 45, r.h - 4]]) {
        r.disc(0x22283a, x, y, 5, 0.6);
        r.disc(0x5a6478, x - 1, y - 1, 4, 0.55);
      }
      for (const [x, y, w] of [[26, ROOM_WALL + 10, 20], [r.w - 27, ROOM_WALL + 14, 18], [26, r.h - 9, 14]])
        for (let i = -w; i <= w; i++) if ((i + y) % 3) r.put(0xd8eef8, x + i, y + Math.round(Math.sin(i * 0.3)));
    },
  },
  // 13 — Conseil 4 de Sinnoh (Darkrai, gardé par Cresselia) : l'Île Nouvelle Lune, nuit de cauchemar
  {
    wall: [0x0e0818, 0x160e24, 0x221634],
    wallLine: 0x0e0818,
    trim: 0xd8b8f8,
    floor: [0x241c30, 0x1e1828],
    grout: 0x120e1a,
    carpet: 0x3a2a6a,
    carpetTrim: 0xd8b8f8,
    dais: [0x6a5a8a, 0x44386a, 0x261e3e],
    wallPattern: (put, x, y) => {
      // étoiles, grand croissant de lune, rubans pâles de Cresselia
      const h = hash(x, y, 24);
      if (h < 0.015) put(h < 0.006 ? 0xfff3c0 : 0xd8d0f0, x, y);
      const mx = 122;
      const my = 10;
      if ((x - mx) ** 2 + (y - my) ** 2 <= 81 && (x - mx - 4) ** 2 + (y - my + 2) ** 2 > 52) put(x - mx < -4 ? 0xfff8d8 : 0xf0dc90, x, y);
      else if ((x - mx) ** 2 + (y - my) ** 2 <= 121 && (x - mx - 4) ** 2 + (y - my + 2) ** 2 > 52 && dither(x, y) < 0.3) put(0x4a3a6a, x, y);
      if (Math.abs(y - 8 - Math.sin(x * 0.09) * 4) < 0.7 && x < 90 && hash(Math.floor(x / 7), 0, 25) < 0.75) put(0xd8b8f8, x, y);
      if (Math.abs(y - 13 - Math.sin(x * 0.07 + 2) * 3) < 0.6 && x > 20 && x < 120 && hash(Math.floor(x / 5), 1, 25) < 0.6) put(0x9a7ad0, x, y);
      return false;
    },
    floorTile: (x, y) => {
      // terre sombre de l'île, herbe noire-bleutée
      const h = hash(x, y, 26);
      if (h < 0.05) return 0x2a3a3a;
      if (h < 0.08) return 0x3a2e4e;
      return (Math.floor(x / 9) + Math.floor((y - ROOM_WALL) / 7)) % 2 && h < 0.5 ? 0x221a2e : 0x1e1828;
    },
    decor: (r) => {
      // fumée noire du cauchemar qui monte des bords
      for (const [x, y, s] of [[10, ROOM_WALL + 4, 1], [r.w - 11, ROOM_WALL + 6, 1], [16, r.h - 6, 0.8], [r.w - 17, r.h - 5, 0.8]]) {
        for (const [dx, dy, rr] of [[-4, 0, 5], [2, -4, 5], [-1, -9, 4], [3, -13, 3]]) r.disc(0x05030a, x + dx * s, y + dy * s, rr * s, 0.8);
        for (const [dx, dy, rr] of [[-4, 0, 5], [2, -4, 5], [-1, -9, 4]]) r.ring(0x3a1e4a, x + dx * s, y + dy * s, rr * s, 0.8);
        r.put(0xff3a5a, x - 1, y - 5);
        r.put(0x40e0ff, x + 2, y - 5);
      }
      // arbres morts
      for (const [x, dir] of [[30, 1], [r.w - 31, -1]] as const) {
        r.rect(0x0a0610, x, ROOM_WALL - 6, 2, 22);
        for (let i = 0; i < 9; i++) {
          r.put(0x0a0610, x + dir * i, ROOM_WALL - 6 - Math.floor(i * 0.7));
          r.put(0x0a0610, x - dir * Math.floor(i * 0.6), ROOM_WALL - 2 - i);
        }
      }
      // rubans lavande sur le sol
      for (const [x0, y0] of [[36, r.h - 12], [r.w - 56, ROOM_WALL + 18]])
        for (let i = 0; i < 20; i++) r.put(i % 5 === 0 ? 0xffffff : 0xd8b8f8, x0 + i, y0 + Math.round(Math.sin(i * 0.5) * 1.5));
      r.banner(r.cx - 26, 4, 0x3a2a6a, 0xf0dc90);
      r.banner(r.cx + 26, 4, 0x3a2a6a, 0xf0dc90);
    },
  },
  // 14 — Conseil 4 de Sinnoh (Heatran, gardé par Regigigas) : chambre de magma du Mont Abrupt
  {
    wall: [0x3a2a26, 0x2e2220, 0x221816],
    wallLine: 0x160e0c,
    trim: 0xff8a3a,
    floor: [0x50525c, 0x484a54],
    grout: 0x2a2a30,
    carpet: 0x3a3e4a,
    carpetTrim: 0xff8a3a,
    dais: [0x9a9eaa, 0x6a6e78, 0x40424c],
    wallPattern: (put, x, y) => {
      // roche sombre parcourue de veines de lave
      const v = Math.abs(Math.sin(x * 0.11 + Math.sin(y * 0.4) * 2.2 + y * 0.05));
      if (v < 0.05) put(0xffb02a, x, y);
      else if (v < 0.12) put(0xd8501c, x, y);
      else if (v < 0.2 && dither(x, y) < 0.5) put(0x6a2a18, x, y);
      return false;
    },
    floorTile: (x, y) => {
      // bassins de lave sur les côtés
      const ly = y - ROOM_WALL;
      for (const [cx, cy, rx] of [[20, 26, 14], [123, 22, 13]]) {
        const k = ((x - cx) / rx) ** 2 + ((ly - cy) / (rx * 0.45)) ** 2;
        if (k < 1) return k > 0.75 ? 0x9a321c : k > 0.4 ? 0xff7a1a : hash(x, y, 27) < 0.2 ? 0xfff1b0 : 0xffc04a;
        if (k < 1.3) return 0x2a2224;
      }
      return null;
    },
    decor: (r) => {
      // sceau de Regigigas : deux rangées de points sur le mur
      r.disc(0x160e0c, r.cx, 11, 10, 0.75);
      r.disc(0x5a5e6a, r.cx, 11, 9, 0.7);
      r.disc(0x7a7e8a, r.cx - 1, 10, 7, 0.65);
      for (const [dx, dy] of [[-6, -2], [-3, -2], [0, -2], [3, -2], [6, -2], [-4, 2], [0, 2], [4, 2]]) {
        r.rect(0x2a2a30, r.cx + dx, 11 + dy, 2, 2);
        r.put(0xff9a4a, r.cx + dx, 11 + dy);
      }
      // pics de roche d'acier et cheminées de magma
      for (const [x, y, h] of [[8, ROOM_WALL + 12, 12], [r.w - 9, ROOM_WALL + 14, 10], [44, r.h - 3, 8], [r.w - 45, r.h - 3, 9]]) {
        for (let j = 0; j < h; j++) {
          const half = Math.round(((h - j) / h) * 4);
          for (let i = -half; i <= half; i++) r.put(i < -1 ? 0x9a9eaa : i > 1 ? 0x2a2a30 : 0x6a6e78, x + i, y - j);
        }
        r.put(0xff7a1a, x, y - h);
      }
      r.brazier(32, ROOM_WALL + 14);
      r.brazier(r.w - 33, ROOM_WALL + 14);
    },
  },
  // 15 — Conseil 4 de Sinnoh (Dialga, gardé par Palkia) : les Colonnes Lances sous un ciel cosmique
  {
    wall: [0x14103a, 0x1e1850, 0x2a2266],
    wallLine: 0x14103a,
    trim: 0xc8d0ff,
    floor: [0xe2e0ea, 0xd8d6e2],
    grout: 0x9a96a8,
    carpet: 0x4a5ac8,
    carpetTrim: 0xf0a8d8,
    dais: [0xffffff, 0xd8d6e2, 0x9a96a8],
    wallPattern: (put, x, y) => {
      // étoiles, et deux failles : bleue (le temps) et rose (l'espace)
      const h = hash(x, y, 28);
      if (h < 0.02) put(h < 0.008 ? 0xffffff : 0xb8c0ff, x, y);
      for (const [cx, c, l] of [[38, 0x3a6ae0, 0xc8dcff], [104, 0xd85aa8, 0xffd0ec]] as const) {
        const off = Math.sin(y * 1.3 + cx) * 2 + Math.sin(y * 0.5) * 2;
        const wdt = 3.2 - Math.abs(y - 11) * 0.22;
        const dx = Math.abs(x - cx - off);
        if (wdt > 0 && dx < wdt) put(dx < wdt * 0.4 ? 0xffffff : dx < wdt * 0.75 ? l : c, x, y);
        else if (wdt > 0 && dx < wdt + 2 && dither(x, y) < 0.5) put(shade(c, 0.55), x, y);
      }
      return false;
    },
    floorTile: (x, y) => {
      const ly = y - ROOM_WALL;
      if (x % 12 === 0 || ly % 8 === 0) return 0x9a96a8;
      if (x % 12 === 1 || ly % 8 === 1) return 0xffffff;
      const tx = Math.floor(x / 12);
      const ty = Math.floor(ly / 8);
      if (hash(tx, ty, 29) < 0.3 && Math.abs((x % 12) - (ly % 8) * 1.2 - 2) < 0.6) return 0xa8a4b8;
      return (tx + ty) % 2 ? 0xe2e0ea : 0xd8d6e2;
    },
    decor: (r) => {
      // colonnes brisées dressées sur le ciel
      for (const [x, h] of [[8, 30], [22, 22], [r.w - 9, 28], [r.w - 23, 20], [52, 12], [r.w - 53, 14]]) {
        const base = ROOM_WALL + (x < 30 || x > r.w - 30 ? 10 : 2);
        r.rect(0x9a96a8, x - 4, base - 2, 9, 2);
        for (let j = 0; j < h; j++) {
          const jag = j < 3 ? [2, 1, 0][j] : 0;
          for (let i = -3 + jag; i <= 3; i++) r.put(i < -1 ? 0xffffff : i > 1 ? 0xa8a4b8 : 0xe2e0ea, x + i, base - 2 - h + j);
        }
      }
      // éclats de temps et d'espace au sol
      for (const [x, y, c, l] of [[36, ROOM_WALL + 20, 0x3a6ae0, 0xc8dcff], [r.w - 37, ROOM_WALL + 24, 0xd85aa8, 0xffd0ec], [30, r.h - 6, 0xd85aa8, 0xffd0ec], [r.w - 31, r.h - 5, 0x3a6ae0, 0xc8dcff]] as const)
        r.crystal(x, y, 7, [c, l, 0xffffff]);
    },
  },
  // 16 — Maître de Sinnoh (Arceus, gardé par Giratina) : la Salle de l'Origine
  {
    wall: [0xfff8e8, 0xf4ead0, 0xe8dcb8],
    wallLine: 0xd8b860,
    trim: 0xffcb05,
    floor: [0xfaf4e6, 0xeee4d0],
    grout: 0xc9a227,
    carpet: 0x2a8a5a,
    carpetTrim: 0xffcb05,
    dais: [0xfff3b0, 0xffcb05, 0xb07800],
    master: true,
    wallPattern: (_p, x, y) => y % 8 === 7 || (x % 20 === 0 && y % 8 > 1),
    floorDetail: (r) => {
      // anneau doré incrusté autour de l'estrade
      r.ring(0xffcb05, r.cx, ROOM_WALL + ROOM_DAIS_DY + 2, 30, 0.42);
      r.ring(0xb07800, r.cx, ROOM_WALL + ROOM_DAIS_DY + 3, 30, 0.42);
    },
    decor: (r) => {
      // la roue dorée d'Arceus derrière l'estrade, ses joyaux verts
      r.disc(0xb07800, r.cx, 11, 11, 0.95);
      r.disc(0xffcb05, r.cx, 11, 10, 0.92);
      r.disc(0xfff8e8, r.cx, 11, 7.5, 0.9);
      r.disc(0xffcb05, r.cx, 11, 3, 1);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        for (let i = 3; i < 8; i++) r.put(0xd8a820, r.cx + Math.round(Math.cos(a) * i), 11 + Math.round(Math.sin(a) * i * 0.9));
        r.disc(0x1a6a3a, r.cx + Math.cos(a) * 10, 11 + Math.sin(a) * 9.2, 1.8);
        r.put(0x5ae890, r.cx + Math.round(Math.cos(a) * 10), 11 + Math.round(Math.sin(a) * 9.2));
      }
      for (const x of [8, 28, r.w - 29, r.w - 9]) r.pillar(x, 2, ROOM_WALL + 2, [0xffffff, 0xf4ead0, 0xc9a227]);
      for (const x of [16, 36, r.w - 37, r.w - 17]) r.pillar(x, ROOM_WALL + 14, r.h - 4, [0xffffff, 0xf4ead0, 0xc9a227]);
      r.banner(r.cx - 22, 4, 0x2a8a5a, 0xffcb05);
      r.banner(r.cx + 22, 4, 0x2a8a5a, 0xffcb05);
      // vrilles du Monde Distorsion qui s'infiltrent par les coins
      r.tendril(2, 1, 1);
      r.tendril(r.w - 3, 1, -1);
      r.tendril(2, r.h - 2, 1, -1);
      r.tendril(r.w - 3, r.h - 2, -1, -1);
    },
  },
  // 17 — Conseil 4 d'Unys (Keldeo, gardé par Cobaltium) : le Plateau des Justiciers à l'aube
  {
    wall: [0x7ab0e8, 0xa8cff0, 0xf4d8b0],
    wallLine: 0x5a7aa8,
    trim: 0x7ad8c0,
    floor: [0x5ea04e, 0x58984a],
    grout: 0x3e7a34,
    carpet: 0x2a7a6a,
    carpetTrim: 0xc8f0e0,
    dais: [0xc8c8be, 0x9a9a92, 0x6a6a64],
    wallPattern: (put, x, y) => {
      // montagnes au loin (bleutées puis vertes), soleil qui se lève
      const far = 13 + Math.round(Math.sin(x * 0.07) * 3 + Math.sin(x * 0.19 + 1) * 2);
      const near = 18 + Math.round(Math.sin(x * 0.05 + 2) * 2 + Math.sin(x * 0.23) * 1.5);
      if ((x - 104) ** 2 + (y - 12) ** 2 <= 20 && y < far) put(y < 10 ? 0xfff8d8 : 0xffe0a0, x, y);
      if (y >= near) put(hash(x, y, 40) < 0.1 ? 0x4a8a3a : 0x3e7a34, x, y);
      else if (y >= far) put(y === far ? 0xb8d0e8 : dither(x, y) < 0.5 ? 0x6a8ab0 : 0x7a9ac0, x, y);
      else if (hash(x, y, 41) < 0.004) put(0xffffff, x, y);
      return false;
    },
    floorTile: (x, y) => {
      // herbe rase et dalles plates
      const h = hash(x, y, 42);
      if (h < 0.06) return 0x72b25e;
      if (h < 0.09) return 0x447a38;
      const ly = y - ROOM_WALL;
      for (const [cx, cy] of [[22, 20], [121, 18], [30, 36], [113, 36]]) if (((x - cx) / 5) ** 2 + ((ly - cy) / 2.4) ** 2 <= 1) return ly < cy ? 0xc8c8be : 0x9a9a92;
      return 0x5ea04e;
    },
    decor: (r) => {
      // menhirs et épées plantées des trois Justiciers
      for (const [x, h] of [[10, 18], [r.w - 11, 16], [40, 10], [r.w - 41, 11]]) {
        const base = ROOM_WALL + (x < 30 || x > r.w - 30 ? 12 : 4);
        for (let j = 0; j < h; j++) {
          const half = j > h - 3 ? 1 : 3;
          for (let i = -half; i <= half; i++) r.put(i < -1 ? 0xc8c8be : i > 1 ? 0x5a5a56 : 0x8a8a84, x + i, base - j);
        }
      }
      for (const [x, y, c] of [[28, ROOM_WALL + 22, 0x5ad8a0], [r.w - 29, ROOM_WALL + 20, 0x6ab8ff], [r.cx + 34, r.h - 8, 0xffb04a]] as const) {
        r.rect(0x8a92a0, x, y - 10, 2, 9);
        r.rect(0xe8ecf2, x, y - 10, 1, 9);
        r.rect(0x6a4a2a, x - 3, y - 11, 8, 1);
        r.rect(0x6a4a2a, x, y - 14, 2, 3);
        r.put(c, x, y - 15);
        r.disc(0x6a6a64, x + 0.5, y, 3, 0.4);
      }
      r.banner(r.cx - 26, 4, 0x2a7a6a, 0xc8f0e0);
      r.banner(r.cx + 26, 4, 0x2a7a6a, 0xc8f0e0);
    },
  },
  // 18 — Conseil 4 d'Unys (Démétéros, gardé par Boréas) : le Ciel des Tempêtes
  {
    wall: [0x2a3048, 0x3a4260, 0x4a5474],
    wallLine: 0x1a1e30,
    trim: 0xffe866,
    floor: [0x5a6480, 0x545e7a],
    grout: 0x3a4260,
    carpet: 0x6a4ab0,
    carpetTrim: 0xffe866,
    dais: [0xa8b0c4, 0x7a8098, 0x4a5270],
    wallPattern: (put, x, y) => {
      // nuages d'orage roulés, deux éclairs
      const c = Math.sin(x * 0.12 + Math.sin(y * 0.5) * 1.5) + Math.sin(x * 0.05 - y * 0.3);
      if (c > 1.2) put(0x6a7290, x, y);
      else if (c > 0.8 && dither(x, y) < 0.5) put(0x545c7a, x, y);
      for (const x0 of [34, 110]) {
        const bx = x0 + (Math.floor(y / 3) % 2 ? 2 : -1) + Math.floor(y / 6);
        if (y > 2 && y < 20 && Math.abs(x - bx) < 0.6) put(0xffffff, x, y);
        else if (y > 2 && y < 20 && Math.abs(x - bx) < 1.6) put(0xffe866, x, y);
      }
      return false;
    },
    floorTile: (x, y) => {
      // dalles de pierre flottantes, nuages par les trous
      const ly = y - ROOM_WALL;
      const tx = Math.floor(x / 12);
      const ty = Math.floor(ly / 8);
      if (x % 12 === 0 || ly % 8 === 0) return 0x2a3048;
      if (hash(tx, ty, 43) < 0.12 && Math.abs(tx - 6) > 1) return dither(x, y) < 0.5 ? 0x8a94ae : 0x6a7490;
      return (tx + ty) % 2 ? 0x5a6480 : 0x545e7a;
    },
    decor: (r) => {
      // nuages qui débordent sur la salle
      for (const [x, y, s] of [[8, ROOM_WALL + 6, 7], [r.w - 9, ROOM_WALL + 8, 7], [14, r.h - 4, 6], [r.w - 15, r.h - 4, 6]]) r.cloud(x, y, s);
      // pylônes à éclairs (Fulguris) et tourbillons de vent (Boréas)
      r.tesla(30, ROOM_WALL + 16);
      r.tesla(r.w - 31, ROOM_WALL + 16);
      for (const [x0, y0] of [[44, r.h - 10], [r.w - 60, ROOM_WALL + 18]])
        for (let i = 0; i < 16; i++) r.put(i % 4 === 0 ? 0xffffff : 0xc8d0e4, x0 + i, y0 + Math.round(Math.sin(i * 0.6) * 1.5));
      r.banner(r.cx - 26, 4, 0x6a4ab0, 0xffe866);
      r.banner(r.cx + 26, 4, 0x6a4ab0, 0xffe866);
    },
  },
  // 19 — Conseil 4 d'Unys (Victini, gardé par Meloetta) : l'Île de la Liberté au crépuscule
  {
    wall: [0xf0784a, 0xf8a868, 0x3a7ab8],
    wallLine: 0xb85a3a,
    trim: 0xffe066,
    floor: [0xf4e2c0, 0xeeb070],
    grout: 0xb87a3a,
    carpet: 0xd83a2a,
    carpetTrim: 0xffe066,
    dais: [0xfff4dc, 0xeeb070, 0xb87a3a],
    wallPattern: (put, x, y) => {
      // soleil couchant sur la mer, le phare de l'île
      if ((x - 70) ** 2 + (y - 15) ** 2 <= 36 && y < 16) put(y < 12 ? 0xfff3b0 : 0xffd060, x, y);
      if (y >= 16) put((x + y * 3) % 9 === 0 ? 0xf8c070 : y > 19 ? 0x2a5a98 : 0x3a6aa8, x, y);
      const lx = 118;
      if (y >= 2 && y < 16 && Math.abs(x - lx) <= 2 - (y < 6 ? 1 : 0)) put(Math.floor(y / 3) % 2 ? 0xffffff : 0xe84a3a, x, y);
      if (y === 2 && Math.abs(x - lx) <= 4) put(0xfff3b0, x, y);
      // notes de musique de Meloetta
      for (const [nx, ny] of [[20, 6], [30, 10], [46, 5]]) {
        if ((x - nx) ** 2 + ((y - ny) * 1.4) ** 2 <= 2) put(0x3a2a6a, x, y);
        if (x === nx + 1 && y >= ny - 4 && y <= ny) put(0x3a2a6a, x, y);
      }
      return false;
    },
    decor: (r) => {
      // palmiers, braseros de la victoire, fleurs orange
      r.palm(10, ROOM_WALL + 14, 1);
      r.palm(r.w - 11, ROOM_WALL + 14, -1);
      r.brazier(30, ROOM_WALL + 14);
      r.brazier(r.w - 31, ROOM_WALL + 14);
      for (const [x, y] of [[20, r.h - 6], [r.w - 21, r.h - 7], [44, ROOM_WALL + 22], [r.w - 45, ROOM_WALL + 22]]) r.hibiscus(x, y);
      // grand V de Victini derrière l'estrade
      for (let i = 0; i < 9; i++)
        for (const s of [-1, 1]) {
          r.rect(0xc83a1a, r.cx + s * (5 - Math.floor(i / 2)) - 1, 3 + i, 3, 1);
          r.put(0xffb030, r.cx + s * (5 - Math.floor(i / 2)), 3 + i);
        }
      r.banner(r.cx - 26, 4, 0xd83a2a, 0xffe066);
      r.banner(r.cx + 26, 4, 0xd83a2a, 0xffe066);
    },
  },
  // 20 — Conseil 4 d'Unys (Zekrom, gardé par Reshiram) : la salle du trône du Château de N
  {
    wall: [0x14161e, 0x1e202a, 0x2a2c36],
    wallLine: 0x0a0b10,
    trim: 0x4ac8ff,
    floor: [0xc8ccd8, 0x3a3e4c],
    grout: 0x5a6a9a,
    carpet: 0x3a3e8a,
    carpetTrim: 0x8ae0ff,
    dais: [0xf0f2f8, 0x9aa2b8, 0x3a3e4e],
    wallPattern: (put, x, y) => {
      // moitié gauche : flamme blanche (Reshiram) ; moitié droite : foudre noire (Zekrom)
      if (x < 71) {
        const f = Math.sin(x * 0.3 + y * 0.4) + Math.sin(x * 0.11 - y * 0.2);
        if (f > 1.3) put(0xe8ecf8, x, y);
        else if (f > 0.9 && dither(x, y) < 0.5) put(0x9aa2b8, x, y);
      } else {
        const bx = 104 + (Math.floor(y / 3) % 2 ? 3 : -2);
        if (y > 1 && y < 21 && Math.abs(x - bx) < 1.2) put(0x4ac8ff, x, y);
        else if (y > 1 && y < 21 && Math.abs(x - bx) < 2.4) put(0x1a5a8a, x, y);
      }
      return x % 24 === 0 && y > 2;
    },
    floorTile: (x, y) => {
      // damier de marbre noir et blanc
      const ly = y - ROOM_WALL;
      if (x % 10 === 0 || ly % 7 === 0) return 0x5a6a9a;
      const white = (Math.floor(x / 10) + Math.floor(ly / 7)) % 2 === 0;
      return white ? (hash(x, y, 44) < 0.05 ? 0xb8bcc8 : 0xc8ccd8) : hash(x, y, 44) < 0.05 ? 0x464a58 : 0x3a3e4c;
    },
    decor: (r) => {
      for (const x of [8, 28, r.w - 29, r.w - 9]) r.pillar(x, 2, ROOM_WALL + 2, x < r.cx ? [0xffffff, 0xd8dce8, 0x9aa2b8] : [0x4a4e5e, 0x2a2c36, 0x14161e]);
      // vasques : flamme bleue à gauche, éclairs à droite
      for (const [x, c, l] of [[36, 0x3a8ae8, 0x8ae0ff], [r.w - 37, 0x1a5a8a, 0x4ac8ff]] as const) {
        r.rect(0x2a2c36, x - 1, ROOM_WALL + 8, 3, 8);
        r.rect(0xd8dce8, x - 4, ROOM_WALL + 6, 9, 2);
        r.disc(c, x, ROOM_WALL + 3, 3.2);
        r.disc(l, x - 0.5, ROOM_WALL + 2.5, 1.8);
      }
      r.banner(r.cx - 26, 4, 0xf0f2f8, 0x3a8ae8);
      r.banner(r.cx + 26, 4, 0x2a2c36, 0x4ac8ff);
    },
  },
  // 21 — Maître d'Unys (Kyurem, gardé par Genesect) : le Gouffre Gelé
  {
    wall: [0x1a2a40, 0x24384e, 0x30485e],
    wallLine: 0x101c2c,
    trim: 0x8ae0ff,
    floor: [0x385470, 0x34506a],
    grout: 0x24384e,
    carpet: 0x4a6aa8,
    carpetTrim: 0xc8f4ff,
    dais: [0xe8f8ff, 0x9ad0f0, 0x4a88b8],
    master: true,
    wallPattern: (put, x, y) => {
      // paroi de glace : grandes facettes et reflets cyan
      const f = Math.abs(Math.sin(x * 0.17 + Math.floor(y / 6) * 1.3));
      if (f < 0.06) put(0x8ae0ff, x, y);
      else if (f < 0.14 && dither(x, y) < 0.5) put(0x4a88b8, x, y);
      else if (hash(x, y, 45) < 0.01) put(0xe8f8ff, x, y);
      return false;
    },
    floorTile: (x, y) => {
      const h = hash(x, y, 46);
      const v = Math.abs(Math.sin(x * 0.09 + y * 0.21) + Math.sin(x * 0.05 - y * 0.13));
      if (v < 0.04) return 0xc8f4ff;
      if (h < 0.04) return 0xe8f8ff;
      return (Math.floor(x / 11) + Math.floor((y - ROOM_WALL) / 7)) % 2 ? 0x385470 : 0x34506a;
    },
    decor: (r) => {
      r.icicles(1, 2, r.w - 2);
      // grands cristaux de glace de Kyurem
      for (const [x, y, h] of [[8, ROOM_WALL + 14, 18], [20, ROOM_WALL + 8, 12], [r.w - 9, ROOM_WALL + 14, 20], [r.w - 21, ROOM_WALL + 8, 11], [32, r.h - 4, 10], [r.w - 33, r.h - 4, 9]])
        r.crystal(x, y, h, [0x4a88b8, 0x9ad0f0, 0xffffff]);
      // éclats de Genesect (rouge et violet) pris dans la glace
      for (const [x, y] of [[44, ROOM_WALL + 20], [r.w - 45, ROOM_WALL + 22]]) {
        r.disc(0x9ad0f0, x, y, 3, 0.6);
        r.rect(0x8a3aa8, x - 1, y - 1, 2, 1);
        r.put(0xe84a3a, x + 1, y);
      }
      // congères sur le sol
      for (const [x, y, rr] of [[14, r.h - 6, 9], [r.w - 15, r.h - 6, 9]]) {
        r.disc(0x9ab8d0, x, y + 1, rr, 0.35);
        r.disc(0xffffff, x, y, rr - 1, 0.3);
      }
      r.banner(r.cx - 22, 4, 0x4a6aa8, 0xc8f4ff);
      r.banner(r.cx + 22, 4, 0x4a6aa8, 0xc8f4ff);
    },
  },
];

function paintRoom(r: Room, t: Theme): void {
  const { w, h, cx } = r;
  // mur du fond (dégradé tramé + motif), plinthe
  for (let y = 0; y < ROOM_WALL; y++)
    for (let x = 0; x < w; x++) {
      const p = (y / ROOM_WALL) * 2;
      const i = Math.floor(p);
      let c = t.wall[Math.min(2, p - i > dither(x, y) ? i + 1 : i)];
      let custom: number | null = null;
      if (t.wallPattern((cc) => (custom = cc), x, y, w)) c = t.wallLine;
      r.put(custom ?? c, x, y);
    }
  r.rect(t.trim, 0, 0, w, 1);
  r.rect(shade(t.wall[2], 0.7), 0, ROOM_WALL - 2, w, 2);
  // sol à dalles
  for (let y = ROOM_WALL; y < h; y++)
    for (let x = 0; x < w; x++) {
      const tile = (Math.floor(x / 8) + Math.floor((y - ROOM_WALL) / 6)) % 2;
      r.put(t.floorTile?.(x, y) ?? ((x % 8 === 0 || (y - ROOM_WALL) % 6 === 0) ? t.grout : t.floor[tile]), x, y);
    }
  // ombre du mur sur le sol
  for (let x = 0; x < w; x++) if ((x + ROOM_WALL) % 2) r.put(t.grout, x, ROOM_WALL);
  t.floorDetail?.(r);
  // tapis de la porte à l'estrade
  const dy = ROOM_WALL + ROOM_DAIS_DY;
  for (let y = dy; y < h; y++) {
    r.rect(t.carpetTrim, cx - 7, y, 1, 1);
    r.rect(t.carpet, cx - 6, y, 13, 1);
    r.rect(t.carpetTrim, cx + 7, y, 1, 1);
    if (y % 6 === 0) r.put(t.carpetTrim, cx, y);
  }
  // estrade du boss (deux marches)
  r.disc(t.dais[2], cx, dy + 2, 17, 0.32);
  r.disc(t.dais[1], cx, dy + 1, 16, 0.3);
  r.disc(t.dais[2], cx, dy - 1, 12, 0.3);
  r.disc(t.dais[0], cx, dy - 2, 11, 0.28);
  t.decor(r);
  // cadre sombre et porte en bas
  for (let x = 0; x < w; x++) {
    r.put(0x10121a, x, 0);
    if (Math.abs(x - cx) > 8) r.put(0x10121a, x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    r.put(0x10121a, 0, y);
    r.put(0x10121a, w - 1, y);
  }
}

export function generateLeagueRooms(scene: Phaser.Scene): void {
  THEMES.forEach((t, i) => {
    const key = `room_${i + 1}`;
    if (scene.textures.exists(key)) return;
    const master = !!t.master;
    const w = master ? MASTER_W : ROOM_W;
    const h = master ? MASTER_H : ROOM_H;
    const tex = scene.textures.createCanvas(key, w * P, h * P);
    if (!tex) return;
    const ctx = tex.getContext();
    paintRoom(
      new Room(
        (c, x, y) => {
          x = Math.round(x);
          y = Math.round(y);
          if (x < 0 || y < 0 || x >= w || y >= h) return;
          ctx.fillStyle = toCss(c);
          ctx.fillRect(x * P, y * P, P, P);
        },
        w,
        h,
      ),
      t,
    );
    tex.refresh();
  });
}
