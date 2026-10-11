import Phaser from 'phaser';
import type { MapId } from '../config/maps.config';
import { seededRng } from '../utils/random';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Îles de la carte de la région, une par monde, en pixel art (gros pixels de P×P) : `isl_<carte>`.
 * Chaque île : hauts-fonds et écume, falaise en relief, sol tramé du biome, quelques décors bien espacés
 * et un grand monument à l'arrière. Contour sombre commun pour un rendu net et lisible.
 */
export const ISLAND_W = 96;
export const ISLAND_H = 76;
/** Centre de la surface de l'île dans la texture (en gros pixels). */
export const ISLAND_CX = 48;
export const ISLAND_CY = 46;
const RX = 39;
const RY = 19;
const ISLAND_CLIFF = 7;
const OUTLINE = 0x16202e;

type Put = (c: number, x: number, y: number) => void;

interface Biome {
  ground: [number, number, number];
  rim: number;
  cliff: [number, number, number];
  seed: number;
  /** Forme personnalisée (archipel de l'Océan) ; sinon une grande île irrégulière. */
  shape?: (x: number, y: number, grow: number) => boolean;
  /** Hauteur de la falaise (gros pixels). */
  cliffH?: number;
  /** Détails du sol (dessinés avant le contour, sur la surface seulement). */
  floor?: (put: Put, on: (x: number, y: number) => boolean, rng: () => number) => void;
  /** Décors et monument (coordonnées absolues dans la texture). */
  decor: (d: Decor, rng: () => number) => void;
}

/** Union d'îlots elliptiques [cx, cy, rayon] (aplatis verticalement). */
function islets(list: [number, number, number][], flat = 0.6): (x: number, y: number, grow?: number) => boolean {
  return (x, y, grow = 0) =>
    list.some(([cx, cy, r]) => {
      const rr = r + grow;
      return rr > 0 && ((x + 0.5 - cx) / rr) ** 2 + ((y + 0.5 - cy) / (rr * flat)) ** 2 <= 1;
    });
}

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (x: number, y: number) => (BAYER[y & 3][x & 3] + 0.5) / 16;

/** Petits dessins réutilisables, posés par leur base (pied au sol). */
class Decor {
  constructor(private readonly put: Put) {}

  rect(c: number, x: number, y: number, w: number, h: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(c, x + i, y + j);
  }

  disc(c: number, cx: number, cy: number, r: number, sy = 1): void {
    for (let y = Math.floor(cy - r * sy); y <= Math.ceil(cy + r * sy); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + ((y - cy) / sy) ** 2 <= r * r) this.put(c, x, y);
  }

  tree(x: number, y: number, pal = [0x1f5e2a, 0x2e8b3a, 0x4fb04a, 0x8ad46a]): void {
    this.rect(0x5a3a22, x, y - 3, 2, 3);
    this.disc(pal[0], x + 1, y - 7, 4.6);
    this.disc(pal[1], x + 0.5, y - 7.5, 4);
    this.disc(pal[2], x, y - 8.5, 2.8);
    this.put(pal[3], x - 1, y - 10);
    this.put(pal[3], x, y - 10);
  }

  pine(x: number, y: number, h = 11, pal = [0x173e24, 0x23603a, 0x3c8a4c]): void {
    this.rect(0x4a2e1a, x, y - 2, 1, 2);
    for (let j = 0; j < h; j++) {
      const half = Math.floor(((j % 4) + j * 0.6) / 1.6);
      for (let i = -half; i <= half; i++) this.put(i < 0 ? pal[2] : i === 0 ? pal[1] : pal[0], x + i, y - 2 - h + j);
    }
  }

  palm(x: number, y: number, lean = 1): void {
    for (let j = 0; j < 9; j++) this.put(j % 2 ? 0x8a5a2a : 0xa8743a, x + Math.round((lean * j * j) / 40), y - j);
    const tx = x + Math.round((lean * 64) / 40);
    const ty = y - 9;
    for (const [dx, dy] of [[-4, 1], [-3, 0], [-2, -1], [-1, -1], [1, -1], [2, -1], [3, 0], [4, 1], [-2, 1], [2, 1], [0, -2], [-5, 2], [5, 2]]) this.put(dy < 0 ? 0x5cc04a : 0x2e8b3a, tx + dx, ty + dy);
    this.put(0x6a3a1a, tx - 1, ty + 1);
    this.put(0x6a3a1a, tx + 1, ty + 1);
  }

  cactus(x: number, y: number, h = 8): void {
    this.rect(0x2e7d32, x, y - h, 3, h);
    this.rect(0x66bb6a, x, y - h, 1, h);
    this.rect(0x2e7d32, x - 2, y - h + 3, 2, 1);
    this.rect(0x2e7d32, x - 2, y - h + 1, 1, 3);
    this.rect(0x2e7d32, x + 3, y - h + 4, 2, 1);
    this.rect(0x2e7d32, x + 4, y - h + 2, 1, 3);
    this.put(0xffe066, x + 1, y - h - 1);
  }

  rock(x: number, y: number, r = 3, pal = [0x5e5a58, 0x8a8682, 0xb8b4ae]): void {
    this.disc(pal[0], x, y - r * 0.6, r, 0.7);
    this.disc(pal[1], x - 0.5, y - r * 0.7, r * 0.75, 0.7);
    this.put(pal[2], Math.round(x - r * 0.4), Math.round(y - r));
  }

  flowers(x: number, y: number, rng: () => number, n = 6, cols = [0xff8ab0, 0xffe066, 0xffffff]): void {
    for (let k = 0; k < n; k++) this.put(cols[k % cols.length], x + Math.round((rng() - 0.5) * 10), y + Math.round((rng() - 0.5) * 4));
  }

  house(x: number, y: number, roof = 0xd84a3a): void {
    this.rect(0xf4ead8, x - 4, y - 6, 9, 6);
    this.rect(0xd8c8b0, x + 3, y - 6, 2, 6);
    this.rect(0x6a3a1a, x, y - 3, 2, 3);
    this.rect(0x6ab8f0, x - 3, y - 5, 2, 2);
    for (let j = 0; j < 4; j++) for (let i = -5 + j; i <= 5 - j; i++) this.put(i < 0 ? roof : shade(roof, 0.78), x + i, y - 7 - j);
    this.rect(shade(roof, 1.3), x - 5, y - 7, 11, 1);
  }

  boat(x: number, y: number, dir = 1): void {
    // coque, mât et voile blanche
    for (let i = -4; i <= 4; i++) this.put(i * dir > 2 ? 0x6a3a1a : 0x8a5a2a, x + i, y);
    for (let i = -3; i <= 3; i++) this.put(0x5a3018, x + i, y + 1);
    for (let j = 1; j <= 7; j++) this.put(0x4a2a10, x, y - j);
    for (let j = 1; j <= 6; j++) for (let i = 1; i <= Math.floor(j * 0.7); i++) this.put(i === 1 ? 0xd8e4f0 : 0xffffff, x + i * dir, y - 8 + j);
    this.put(0xe53935, x, y - 8);
    for (const i of [-6, -5, 5, 6]) this.put(0xeafcff, x + i, y + 1);
  }

  lighthouse(x: number, y: number): void {
    for (let j = 0; j < 16; j++) {
      const half = 2 + (j > 10 ? 1 : 0);
      const c = Math.floor(j / 3) % 2 ? 0xe53935 : 0xf5f5f5;
      for (let i = -half + (j < 4 ? 0 : 0); i <= half; i++) this.put(i > 1 ? shade(c, 0.8) : c, x + i, y - 16 + j);
    }
    this.rect(0x3a3a48, x - 3, y - 20, 7, 4);
    this.rect(0xfff176, x - 2, y - 19, 5, 2);
    this.rect(0xe53935, x - 2, y - 22, 5, 2);
    this.put(0x3a3a48, x, y - 23);
  }

  pyramid(x: number, y: number, w = 13): void {
    for (let j = 0; j < w; j++) for (let i = -j; i <= j; i++) this.put(i <= 0 ? (j % 3 === 2 ? 0xd8b060 : 0xf0cc78) : j % 3 === 2 ? 0xa87830 : 0xc89040, x + i, y - w + j);
    this.rect(0x5a3a1a, x - 1, y - 3, 3, 3);
  }

  plant(x: number, y: number): void {
    // centrale électrique : murs jaunes, toit rouge, grandes vitres, cheminée et éclair
    this.rect(0xf2c230, x - 10, y - 10, 20, 10);
    this.rect(0xc8981a, x + 6, y - 10, 4, 10);
    this.rect(0xd8483a, x - 11, y - 12, 22, 2);
    this.rect(0xff7a6a, x - 11, y - 12, 22, 1);
    for (let i = 0; i < 4; i++) this.rect(0x4ab0f0, x - 8 + i * 4, y - 8, 2, 3);
    this.rect(0x3a3a48, x - 2, y - 4, 4, 4);
    this.rect(0x5a6070, x + 4, y - 19, 3, 7);
    this.rect(0xe0e4ec, x + 4, y - 19, 3, 1);
    this.disc(0xb0b4c0, x + 6, y - 22, 1.6);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 2], [0, 2], [1, 2], [0, 3], [-1, 4]]) this.put(0x2a2a38, x - 6 + dx, y - 20 + dy);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 2], [0, 2], [1, 2], [0, 3], [-1, 4]]) this.put(0xffe600, x - 7 + dx, y - 21 + dy);
  }

  pylon(x: number, y: number): void {
    for (let j = 0; j < 12; j++) {
      const half = Math.floor((12 - j) / 5);
      this.put(0x2a3040, x - half, y - j);
      this.put(0x2a3040, x + half, y - j);
      if (j % 3 === 0) for (let i = -half; i <= half; i++) this.put(0x4a5468, x + i, y - j);
    }
    this.rect(0x2a3040, x - 3, y - 10, 7, 1);
    this.put(0xffd600, x - 3, y - 11);
    this.put(0xffd600, x + 3, y - 11);
  }

  mountain(x: number, y: number, w: number, h: number, snow = true): void {
    for (let j = 0; j < h; j++) {
      const half = Math.round((j / h) * w);
      for (let i = -half; i <= half; i++) {
        let c = i <= 0 ? 0x9a948c : 0x6e6862;
        if (snow && j < h * 0.32) c = i <= 0 ? 0xffffff : 0xc8d0dc;
        this.put(c, x + i, y - h + j);
      }
    }
  }

  volcano(x: number, y: number): void {
    const h = 21;
    for (let j = 0; j < h; j++) {
      const half = 3 + Math.round((j / h) * 17);
      for (let i = -half; i <= half; i++) {
        const u = (i + half) / (2 * half);
        put3(this, u < 0.35 ? 0xa86a48 : u < 0.7 ? 0x844e36 : 0x5e3626, x + i, y - h + j);
      }
    }
    // cratère et lave
    this.rect(0x3a1e16, x - 3, y - h, 7, 1);
    this.rect(0xff7a1a, x - 2, y - h, 5, 1);
    this.rect(0xffe066, x - 1, y - h, 3, 1);
    for (let j = 1; j < h - 1; j++) {
      const lx = x + Math.round(Math.sin(j * 0.5) * 1.5) + Math.floor(j / 5);
      this.put(j % 3 ? 0xff7a1a : 0xffc02a, lx, y - h + j);
      if (j > 6) this.put(0xd84a1a, lx + 1, y - h + j);
    }
    // fumée
    this.disc(0x6a6070, x - 1, y - h - 3, 2.4);
    this.disc(0x8a8290, x + 2, y - h - 7, 3);
    this.disc(0xb0a8b4, x, y - h - 12, 2.6);
  }

  hauntedTower(x: number, y: number): void {
    this.rect(0x5a4a7a, x - 4, y - 20, 8, 20);
    this.rect(0x46385e, x + 2, y - 20, 2, 20);
    for (let j = 0; j < 7; j++) for (let i = -5 + Math.floor(j * 0.7); i <= 5 - Math.floor(j * 0.7); i++) this.put(i < 0 ? 0x7a52a8 : 0x5a3a86, x + i, y - 21 - j);
    this.put(0xc8a8ff, x, y - 29);
    for (const wy of [16, 10, 4]) this.rect(0xffe066, x - 1, y - wy - 2, 2, 2);
    this.rect(0x2a2038, x - 1, y - 3, 3, 3);
  }

  grave(x: number, y: number): void {
    this.rect(0x9a9aa8, x - 1, y - 4, 3, 4);
    this.rect(0xc8c8d4, x - 1, y - 4, 1, 4);
    this.put(0x9a9aa8, x - 2, y - 3);
    this.put(0x9a9aa8, x + 2, y - 3);
  }

  crystal(x: number, y: number, h: number, pal = [0x1b8a9a, 0x3ad0d8, 0xb8fbff]): void {
    for (let j = 0; j < h; j++) {
      const half = Math.min(2, Math.floor((j + 1) / 2.5));
      for (let i = -half; i <= half; i++) this.put(i < 0 ? pal[2] : i === 0 ? pal[1] : pal[0], x + i, y - h + j);
    }
  }

  cave(x: number, y: number): void {
    this.disc(0x3a4a56, x, y - 3, 9, 0.75);
    this.disc(0x52646e, x - 1, y - 4, 7.5, 0.7);
    this.disc(0x0e1418, x, y - 1, 4, 0.9);
    this.put(0xff5a3a, x - 1, y - 2);
    this.put(0xff5a3a, x + 2, y - 2);
  }
}

function put3(d: Decor, c: number, x: number, y: number): void {
  d.rect(c, x, y, 1, 1);
}

function shade(c: number, f: number): number {
  const ch = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * f));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const BIOMES: Record<MapId, Biome> = {
  prairie: {
    ground: [0x7ccf5a, 0x5cb84a, 0x469a3c],
    rim: 0xb8ec8a,
    cliff: [0x9a6a3e, 0x7a5030, 0x5a3820],
    seed: 11,
    floor: (put, on, rng) => {
      // chemin de terre
      for (let t = 0; t < 1; t += 0.01) {
        const x = Math.round(20 + t * 52);
        const y = Math.round(52 - Math.sin(t * Math.PI) * 8);
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (on(x + dx, y + dy)) put(0xd8b878, x + dx, y + dy);
      }
      for (let k = 0; k < 30; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put([0xff8ab0, 0xffe066, 0xffffff][k % 3], x, y);
      }
    },
    decor: (d) => {
      d.tree(22, 44);
      d.tree(28, 50);
      d.tree(70, 43);
      d.tree(76, 49);
      d.house(50, 38);
      d.tree(40, 40, [0x1f5e2a, 0x2e8b3a, 0x4fb04a, 0x8ad46a]);
    },
  },
  ocean: {
    ground: [0xf4e2a4, 0xe8d090, 0xd8bc78],
    rim: 0xfff6d0,
    cliff: [0xd8b878, 0xb8985a, 0x8a7040],
    seed: 23,
    cliffH: 3,
    // archipel : un îlot principal et des petits îlots dans une grande mer
    shape: islets([[48, 42, 13], [20, 52, 8], [76, 54, 9], [26, 32, 5], [72, 33, 6], [50, 62, 5]]),
    floor: (put, on) => {
      // un peu d'herbe au cœur des îlots
      for (const [cx, cy, r] of [[46, 41, 7], [20, 51, 4], [76, 53, 5]])
        for (let y = cy - r; y <= cy + r; y++)
          for (let x = cx - r * 1.6; x <= cx + r * 1.6; x++) if (on(x, y) && ((x - cx) / (r * 1.6)) ** 2 + ((y - cy) / r) ** 2 <= 0.6 && (x + y) % 3) put((x + y) % 4 ? 0x7ccf5a : 0x5cb84a, x, y);
    },
    decor: (d) => {
      d.lighthouse(52, 38);
      d.palm(40, 44, 1);
      d.palm(18, 51, 1);
      d.palm(78, 53, -1);
      d.palm(72, 34, -1);
      d.rock(26, 33, 2);
      d.boat(34, 62, 1);
      d.boat(66, 24, -1);
    },
  },
  desert: {
    ground: [0xf6d88a, 0xecc470, 0xd8a858],
    rim: 0xfff0c0,
    cliff: [0xd09a50, 0xb07c3a, 0x8a5c26],
    seed: 37,
    floor: (put, on) => {
      // dunes en arcs
      for (const [cx, cy, r] of [[30, 52, 9], [62, 54, 11], [46, 44, 7], [76, 44, 6]])
        for (let a = Math.PI * 1.1; a < Math.PI * 1.9; a += 0.04) {
          const x = Math.round(cx + Math.cos(a) * r);
          const y = Math.round(cy + Math.sin(a) * r * 0.45);
          if (on(x, y)) put(0xc89848, x, y);
          if (on(x, y - 1)) put(0xfff0c0, x, y - 1);
        }
    },
    decor: (d) => {
      d.pyramid(50, 38, 13);
      d.cactus(24, 50);
      d.cactus(73, 52, 7);
      d.rock(32, 42, 2, [0x8a6a4a, 0xb08a5a, 0xd8b080]);
      d.rock(68, 41, 2, [0x8a6a4a, 0xb08a5a, 0xd8b080]);
    },
  },
  centrale: {
    ground: [0x8a94a6, 0x747e92, 0x5e687c],
    rim: 0xc0c8d8,
    cliff: [0x5a6070, 0x464c5c, 0x30343f],
    seed: 41,
    floor: (put, on) => {
      // dalles métalliques et câbles électriques
      for (let y = 0; y < 76; y++)
        for (let x = 0; x < 96; x++) {
          if (!on(x, y)) continue;
          if (x % 8 === 0 || y % 6 === 0) put(0x5a6478, x, y);
          if (y === 52 && x > 16 && x < 80) put(x % 4 < 2 ? 0xffd600 : 0x2a2a2a, x, y);
        }
    },
    decor: (d) => {
      d.plant(48, 41);
      d.pylon(22, 50);
      d.pylon(76, 49);
      d.pylon(30, 42);
    },
  },
  roche: {
    ground: [0xb4ac9c, 0x9a9282, 0x7e766a],
    rim: 0xd8d0c0,
    cliff: [0x7a7268, 0x5e5850, 0x443f3a],
    seed: 53,
    floor: (put, on, rng) => {
      for (let k = 0; k < 7; k++) {
        let x = Math.floor(18 + rng() * 60);
        let y = Math.floor(36 + rng() * 20);
        for (let s = 0; s < 6; s++) {
          if (on(x, y)) put(0x6e665a, x, y);
          x += rng() < 0.5 ? 1 : 0;
          y += rng() < 0.5 ? 1 : -1;
        }
      }
    },
    decor: (d) => {
      d.mountain(40, 42, 11, 17);
      d.mountain(58, 40, 9, 14);
      d.mountain(26, 48, 6, 9, false);
      d.rock(70, 52, 3);
      d.rock(76, 46, 2);
      d.rock(32, 55, 2);
    },
  },
  volcan: {
    ground: [0x6a4e44, 0x543c34, 0x40302a],
    rim: 0x9a7262,
    cliff: [0x3a2a26, 0x2a1e1c, 0x1c1414],
    seed: 67,
    floor: (put, on, rng) => {
      // fissures de lave
      for (let k = 0; k < 6; k++) {
        let x = Math.floor(18 + rng() * 60);
        let y = Math.floor(40 + rng() * 16);
        for (let s = 0; s < 7; s++) {
          if (on(x, y)) put(s % 2 ? 0xff7a1a : 0xffb02a, x, y);
          x += 1;
          y += rng() < 0.5 ? 1 : -1;
        }
      }
    },
    decor: (d) => {
      d.volcano(48, 44);
      d.rock(22, 50, 3, [0x2a1e1c, 0x4a3a34, 0x6a5248]);
      d.rock(76, 52, 3, [0x2a1e1c, 0x4a3a34, 0x6a5248]);
      d.rock(70, 44, 2, [0x2a1e1c, 0x4a3a34, 0x6a5248]);
    },
  },
  tour: {
    ground: [0x7a6a96, 0x645682, 0x4e446a],
    rim: 0xa898c4,
    cliff: [0x4a3e5e, 0x3a3048, 0x281f34],
    seed: 79,
    floor: (put, on, rng) => {
      for (let k = 0; k < 40; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(0x9a8ab8, x, y);
      }
    },
    decor: (d) => {
      d.hauntedTower(50, 42);
      d.grave(26, 48);
      d.grave(33, 53);
      d.grave(66, 52);
      d.grave(73, 47);
      d.pine(20, 54, 8, [0x2a2038, 0x3a2e4e, 0x524468]);
      d.pine(80, 55, 8, [0x2a2038, 0x3a2e4e, 0x524468]);
    },
  },
  antre: {
    ground: [0x4e7a7e, 0x3e6468, 0x2e4e52],
    rim: 0x7aaeb0,
    cliff: [0x2e4448, 0x223438, 0x162426],
    seed: 83,
    floor: (put, on, rng) => {
      for (let k = 0; k < 24; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(0x6ac8c8, x, y);
      }
    },
    decor: (d) => {
      d.cave(48, 42);
      d.crystal(30, 50, 9);
      d.crystal(34, 52, 6);
      d.crystal(68, 50, 10);
      d.crystal(73, 53, 6);
      d.crystal(58, 40, 7, [0x6a2a9a, 0xa860e0, 0xe8c8ff]);
      d.rock(24, 44, 2, [0x223438, 0x3e5a5e, 0x6a9094]);
    },
  },
};

/** Forme de l'île : ellipse aux bords irréguliers (stable pour une graine donnée). */
function islandMask(seed: number): (x: number, y: number, grow?: number) => boolean {
  const rng = seededRng(seed);
  const ph = [rng() * 6, rng() * 6, rng() * 6];
  return (x, y, grow = 0) => {
    const dx = x + 0.5 - ISLAND_CX;
    const dy = (y + 0.5 - ISLAND_CY) * (RX / RY);
    const a = Math.atan2(dy, dx);
    const r = RX * (1 + 0.09 * Math.sin(3 * a + ph[0]) + 0.06 * Math.sin(5 * a + ph[1]) + 0.035 * Math.sin(9 * a + ph[2])) + grow;
    return dx * dx + dy * dy <= r * r;
  };
}

export function generateIslands(scene: Phaser.Scene): void {
  // vaguelette de la mer
  if (!scene.textures.exists('rg_wave')) {
    const t = scene.textures.createCanvas('rg_wave', 7 * P, 3 * P);
    if (t) {
      const ctx = t.getContext();
      ctx.fillStyle = toCss(0xeaffff);
      for (const [x, y, w] of [[0, 2, 1], [1, 1, 2], [3, 0, 1], [4, 1, 2], [6, 2, 1]]) ctx.fillRect(x * P, y * P, w * P, P);
      t.refresh();
    }
  }
  // petit nuage de brume (îles pas encore découvertes)
  if (!scene.textures.exists('rg_cloud')) {
    const t = scene.textures.createCanvas('rg_cloud', 30 * P, 13 * P);
    if (t) {
      const ctx = t.getContext();
      const blobs: [number, number, number][] = [[7, 8, 5], [14, 6, 6.5], [22, 8, 5.5]];
      for (let y = 0; y < 13; y++)
        for (let x = 0; x < 30; x++) {
          const inside = blobs.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r) && y < 12;
          if (!inside) continue;
          ctx.fillStyle = toCss(y < 6 ? 0xffffff : y < 9 ? 0xe4ecf8 : 0xc4d0e4);
          ctx.fillRect(x * P, y * P, P, P);
        }
      t.refresh();
    }
  }
  for (const [map, b] of Object.entries(BIOMES) as [MapId, Biome][]) {
    const key = `isl_${map}`;
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, ISLAND_W * P, ISLAND_H * P);
    if (!tex) continue;
    const ctx = tex.getContext();
    const px: (number | null)[][] = Array.from({ length: ISLAND_H }, () => Array<number | null>(ISLAND_W).fill(null));
    const put: Put = (c, x, y) => {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && y >= 0 && x < ISLAND_W && y < ISLAND_H) px[y][x] = c;
    };
    const mask = b.shape ? (x: number, y: number, g = 0) => b.shape!(x, y, g) : islandMask(b.seed);
    const top = (x: number, y: number) => mask(x, y);
    const CLIFF = b.cliffH ?? ISLAND_CLIFF;
    // falaise : la forme décalée vers le bas, bandes de couleur
    for (let k = CLIFF; k >= 1; k--)
      for (let y = 0; y < ISLAND_H; y++)
        for (let x = 0; x < ISLAND_W; x++) if (mask(x, y - k) && !top(x, y)) put(k > CLIFF - 2 ? b.cliff[2] : (x + k) % 7 === 0 ? b.cliff[2] : k < 3 ? b.cliff[0] : b.cliff[1], x, y);
    // surface tramée (plus claire en haut à gauche), liseré clair au bord arrière
    for (let y = 0; y < ISLAND_H; y++)
      for (let x = 0; x < ISLAND_W; x++) {
        if (!top(x, y)) continue;
        const t = ((x - ISLAND_CX) / RX) * 0.35 + ((y - ISLAND_CY) / RY) * 0.5 + 0.5;
        const p = Phaser.Math.Clamp(t, 0, 1) * 2;
        const i = Math.floor(p);
        let c = b.ground[Math.min(2, p - i > dither(x, y) ? i + 1 : i)];
        if (!top(x, y - 1) || !top(x, y - 2)) c = b.rim;
        put(c, x, y);
      }
    const rng = seededRng(b.seed * 7);
    b.floor?.(put, top, rng);
    b.decor(new Decor(put), rng);
    // contour sombre net autour de tout ce qui est dessiné
    const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < ISLAND_W && y < ISLAND_H && px[y][x] !== null;
    const out: [number, number][] = [];
    for (let y = 0; y < ISLAND_H; y++)
      for (let x = 0; x < ISLAND_W; x++) if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) out.push([x, y]);
    for (const [x, y] of out) px[y][x] = OUTLINE;
    // hauts-fonds et écume autour (sous le contour)
    for (let y = 0; y < ISLAND_H; y++)
      for (let x = 0; x < ISLAND_W; x++) {
        if (px[y][x] !== null) continue;
        const inFoam = mask(x, y - CLIFF + 1, 2.2) || mask(x, y, 2.2);
        const inShallow = mask(x, y - CLIFF / 2, 6) || mask(x, y, 5);
        if (inFoam && (x + y) % 3 !== 0) px[y][x] = 0xeafcff;
        else if (inShallow) px[y][x] = (x + y) % 2 ? 0x6cc4f0 : 0x5ab4e8;
      }
    for (let y = 0; y < ISLAND_H; y++)
      for (let x = 0; x < ISLAND_W; x++) {
        const c = px[y][x];
        if (c === null) continue;
        ctx.fillStyle = toCss(c);
        ctx.fillRect(x * P, y * P, P, P);
      }
    tex.refresh();
  }
}

/** Île volante de la Ligue : `isl_ligue` (palais au sommet d'un rocher suspendu dans les nuages). */
export const LEAGUE_ISL_W = 92;
export const LEAGUE_ISL_H = 74;
/** Point d'ancrage (centre du plateau) dans la texture. */
export const LEAGUE_ISL_CX = 46;
export const LEAGUE_ISL_CY = 42;

export function generateLeagueIsland(scene: Phaser.Scene): void {
  const key = 'isl_ligue';
  if (scene.textures.exists(key)) return;
  const W = LEAGUE_ISL_W;
  const H = LEAGUE_ISL_H;
  const cx = LEAGUE_ISL_CX;
  const tex = scene.textures.createCanvas(key, W * P, H * P);
  if (!tex) return;
  const ctx = tex.getContext();
  const px: (number | null)[][] = Array.from({ length: H }, () => Array<number | null>(W).fill(null));
  const put: Put = (c, x, y) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H) px[y][x] = c;
  };
  const d = new Decor(put);
  const rng = seededRng(99);

  // rocher en pointe, strates
  for (let y = 42; y < 72; y++) {
    const t = (y - 42) / 30;
    const half = 30 * (1 - t) ** 1.25 + 1;
    const wob = Math.sin(y * 0.9) * 1.2;
    for (let x = Math.round(cx - half + wob); x <= Math.round(cx + half + wob); x++) {
      const u = (x - (cx - half)) / (2 * half);
      let c = u < 0.3 ? 0x9a8068 : u < 0.7 ? 0x7a6250 : 0x58463a;
      if (y % 6 === 0 && u > 0.1) c = 0x4a3a30;
      put(c, x, y);
    }
  }
  // cascade qui tombe du plateau
  for (let y = 43; y < 68; y++) {
    put(y % 3 ? 0x8ad8ff : 0xffffff, cx + 14 + Math.floor((y - 43) / 9), y);
    put(0x5ab0f0, cx + 15 + Math.floor((y - 43) / 9), y);
  }
  // plateau herbeux
  d.disc(0x3a7a34, cx, 43, 32, 0.28);
  d.disc(0x6cc05a, cx, 41.5, 31, 0.26);
  for (let x = cx - 28; x <= cx + 28; x++) if (rng() < 0.3) put(0x9ae07a, x, Math.round(41.5 - Math.sqrt(Math.max(0, 1 - ((x - cx) / 31) ** 2)) * 31 * 0.26) + 1);

  // escalier et tapis rouge
  for (let k = 0; k < 4; k++) d.rect(k % 2 ? 0xd8dce8 : 0xf4f6fb, cx - 8 - k * 2, 36 + k, 17 + k * 4, 1);
  d.rect(0xd84a3a, cx - 2, 33, 5, 7);
  // terrasse
  d.rect(0xc8ccda, cx - 24, 33, 49, 3);
  d.rect(0xf4f6fb, cx - 24, 33, 49, 1);
  // corps du palais : marbre et colonnes
  d.rect(0xf4f6fb, cx - 20, 19, 41, 14);
  d.rect(0xd8dcea, cx + 14, 19, 7, 14);
  for (let k = 0; k < 9; k++) {
    const x = cx - 18 + k * 4.5;
    d.rect(0xc4cadc, x, 21, 2, 11);
    d.rect(0xffffff, x, 21, 1, 11);
  }
  d.rect(0xffcb05, cx - 21, 18, 43, 2);
  d.rect(0xb07800, cx - 21, 19, 43, 1);
  // porte en arche lumineuse
  d.rect(0x2a2040, cx - 3, 25, 7, 8);
  d.rect(0x3a2a58, cx - 2, 24, 5, 1);
  d.rect(0xffe9a0, cx - 1, 27, 3, 6);
  // fronton violet en gradins
  for (let j = 0; j < 7; j++) d.rect(j % 2 ? 0x6a46b0 : 0x7e57c2, cx - 22 + j * 3, 17 - j, 45 - j * 6, 1);
  for (let j = 0; j < 7; j++) put(0xb09ae8, cx - 22 + j * 3, 17 - j);
  // dôme doré et Poké Ball
  d.disc(0xb07800, cx, 9, 6, 0.75);
  d.disc(0xffcb05, cx - 0.5, 8.5, 5.2, 0.7);
  d.disc(0xfff3b0, cx - 2, 7, 1.6);
  d.disc(0xf5f5f5, cx, 11.5, 2.4);
  d.rect(0xe53935, cx - 2, 10, 5, 1);
  d.rect(0xe53935, cx - 1, 9, 3, 1);
  put(0x1a1420, cx, 11);
  d.rect(0x3a2a10, cx, 0, 1, 4);
  put(0xffcb05, cx, 0);
  // tours latérales à toit pointu et bannières
  for (const sx of [-1, 1]) {
    const tx = cx + sx * 26;
    d.rect(0xf4f6fb, tx - 3, 14, 7, 21);
    d.rect(0xd8dcea, tx + 2, 14, 2, 21);
    d.rect(0xffcb05, tx - 3, 14, 7, 1);
    for (let j = 0; j < 8; j++) for (let i = -4 + Math.floor(j / 2); i <= 4 - Math.floor(j / 2); i++) put(i < 0 ? 0x7e57c2 : 0x5a3a96, tx + i, 13 - j);
    d.rect(0x3a2a10, tx, 2, 1, 4);
    d.rect(0xe53935, tx + 1, 2, 4, 2);
    put(0xffcb05, tx + 4, 3);
    d.rect(0xffe066, tx - 1, 18, 2, 3);
    d.rect(0xffe066, tx - 1, 25, 2, 3);
    // bannière suspendue
    d.rect(0xe53935, tx - 1, 29, 3, 4);
    put(0xffcb05, tx, 30);
  }

  // contour
  const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && px[y][x] !== null;
  const out: [number, number][] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) out.push([x, y]);
  for (const [x, y] of out) px[y][x] = OUTLINE;

  // nuages autour du rocher (devant, sans contour)
  const cloud = (ccx: number, ccy: number, r: number) => {
    for (let y = Math.floor(ccy - r); y <= ccy + r; y++)
      for (let x = Math.floor(ccx - r * 1.6); x <= ccx + r * 1.6; x++) {
        const k = ((x - ccx) / (r * 1.6)) ** 2 + ((y - ccy) / r) ** 2;
        if (k > 1 || x < 0 || y < 0 || x >= W || y >= H) continue;
        px[y][x] = y < ccy - r * 0.3 ? 0xffffff : k > 0.7 ? 0xb8cce8 : 0xe4eefa;
      }
  };
  for (const [ccx, ccy, r] of [[12, 52, 6], [22, 58, 7], [36, 66, 5], [62, 64, 6], [74, 56, 7], [84, 50, 5], [52, 69, 4]]) cloud(ccx, ccy, r);

  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = px[y][x];
      if (c === null) continue;
      ctx.fillStyle = toCss(c);
      ctx.fillRect(x * P, y * P, P, P);
    }
  tex.refresh();
}

// ====================================================================== carte d'un monde (vue des étapes)

/** Carte d'un monde : 302×227 gros pixels (= 604×454), la grande île du biome au milieu de la mer. */
export const WORLD_W = 302;
export const WORLD_H = 227;
const W_CX = 151;
const W_CY = 116;
const W_RX = 138;
const W_RY = 96;
const W_CLIFF = 9;

interface WorldStyle {
  road: [number, number, number];
  /** Petits détails du sol (taches, fleurs…), tirés au hasard. */
  specks: number[];
  /** Décors posés au hasard (loin de la route) : poids et dessin. */
  decor: [number, (d: Decor, x: number, y: number, rng: () => number) => void][];
  /** Grands monuments : rayon d'encombrement et dessin, posés sur les premiers emplacements libres de LANDMARK_SPOTS. */
  landmarks?: [number, (d: Decor, x: number, y: number) => void][];
}

const DARK_ROCK = [0x2a1e1c, 0x4a3a34, 0x6a5248];
const SAND_ROCK = [0x8a6a4a, 0xb08a5a, 0xd8b080];
const TEAL_ROCK = [0x223438, 0x3e5a5e, 0x6a9094];

const WORLD_STYLES: Record<MapId, WorldStyle> = {
  prairie: {
    road: [0xe8cc8a, 0xd0b070, 0x8a6a3a],
    specks: [0x8ad86a, 0x3e8a36, 0xff8ab0, 0xffe066, 0xffffff],
    decor: [
      [6, (d, x, y) => d.tree(x, y)],
      [2, (d, x, y, r) => d.flowers(x, y, r, 7)],
      [1, (d, x, y) => d.rock(x, y, 2)],
    ],
    landmarks: [
      [10, (d, x, y) => d.house(x, y)],
      [10, (d, x, y) => d.house(x, y, 0x3a7ad8)],
    ],
  },
  ocean: {
    road: [0xfff4d4, 0xe8d8a8, 0xa8885a],
    specks: [0xfff6d0, 0xd8bc78, 0xffffff, 0xf0a0b0],
    decor: [
      [5, (d, x, y, r) => d.palm(x, y, r() < 0.5 ? 1 : -1)],
      [2, (d, x, y) => d.rock(x, y, 2)],
    ],
    landmarks: [[12, (d, x, y) => d.lighthouse(x, y)]],
  },
  desert: {
    road: [0xc89848, 0xb08038, 0x7a5a26],
    specks: [0xfff0c0, 0xd8a858, 0xc89848],
    decor: [
      [4, (d, x, y, r) => d.cactus(x, y, 6 + Math.floor(r() * 4))],
      [2, (d, x, y) => d.rock(x, y, 2, SAND_ROCK)],
      [2, (d, x, y) => {
        for (let a = Math.PI * 1.1; a < Math.PI * 1.9; a += 0.06) {
          d.rect(0xc89848, Math.round(x + Math.cos(a) * 8), Math.round(y + Math.sin(a) * 3.5), 1, 1);
          d.rect(0xfff0c0, Math.round(x + Math.cos(a) * 8), Math.round(y + Math.sin(a) * 3.5) - 1, 1, 1);
        }
      }],
    ],
    landmarks: [
      [14, (d, x, y) => d.pyramid(x, y, 13)],
      [10, (d, x, y) => d.pyramid(x, y, 8)],
    ],
  },
  centrale: {
    road: [0xc0c8d8, 0x9aa4b8, 0x3a4252],
    specks: [0x5a6478, 0xa0aab8],
    decor: [
      [4, (d, x, y) => d.pylon(x, y)],
      [1, (d, x, y) => {
        d.rect(0x3a4256, x - 4, y - 5, 9, 5);
        d.rect(0x5a6478, x - 4, y - 5, 9, 1);
        d.rect(0xffd600, x - 1, y - 3, 3, 1);
      }],
    ],
    landmarks: [
      [14, (d, x, y) => d.plant(x, y)],
      [14, (d, x, y) => d.plant(x, y)],
    ],
  },
  roche: {
    road: [0xd0c8b8, 0xb0a898, 0x5e5850],
    specks: [0x6e665a, 0xc8c0b0, 0x8a8276],
    decor: [
      [3, (d, x, y) => d.rock(x, y, 3)],
      [2, (d, x, y, r) => d.mountain(x, y, 6 + Math.floor(r() * 4), 9 + Math.floor(r() * 5), r() < 0.5)],
    ],
    landmarks: [
      [16, (d, x, y) => d.mountain(x, y, 16, 24)],
      [14, (d, x, y) => d.mountain(x, y, 12, 18)],
    ],
  },
  volcan: {
    road: [0x9a8a86, 0x7a6a66, 0x2a1e1c],
    specks: [0xff7a1a, 0x40302a, 0x6a5248],
    decor: [
      [3, (d, x, y) => d.rock(x, y, 3, DARK_ROCK)],
      [2, (d, x, y) => {
        d.disc(0x2a1e1c, x, y - 1, 5, 0.5);
        d.disc(0xff7a1a, x, y - 1, 4, 0.45);
        d.disc(0xffd24a, x - 1, y - 2, 1.6, 0.6);
      }],
    ],
    landmarks: [
      [18, (d, x, y) => d.volcano(x, y)],
      [16, (d, x, y) => d.volcano(x, y)],
    ],
  },
  tour: {
    road: [0xb8a8c8, 0x9a8ab0, 0x3a3048],
    specks: [0x9a8ab8, 0x4e446a, 0x8a7aa8],
    decor: [
      [4, (d, x, y) => d.grave(x, y)],
      [3, (d, x, y) => d.pine(x, y, 9, [0x2a2038, 0x3a2e4e, 0x524468])],
    ],
    landmarks: [[12, (d, x, y) => d.hauntedTower(x, y)]],
  },
  antre: {
    road: [0x9ac8c8, 0x7aa8a8, 0x223438],
    specks: [0x6ac8c8, 0x2e4e52, 0x5a8a8e],
    decor: [
      [4, (d, x, y, r) => d.crystal(x, y, 5 + Math.floor(r() * 6), r() < 0.25 ? [0x6a2a9a, 0xa860e0, 0xe8c8ff] : undefined)],
      [2, (d, x, y) => d.rock(x, y, 3, TEAL_ROCK)],
    ],
    landmarks: [[14, (d, x, y) => d.cave(x, y)]],
  },
};

/** Emplacements candidats des grands monuments (gros pixels), du plus beau au moins bon. */
const LANDMARK_SPOTS: [number, number][] = [
  [236, 74], [62, 84], [250, 196], [52, 160], [150, 40], [196, 112], [110, 100], [160, 206], [214, 54], [90, 200], [272, 130], [36, 120],
];

/** Distance d'un point à un segment. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/**
 * Grande carte d'un monde : mer, île du biome (falaise, sol tramé, détails), route qui relie les étapes,
 * décors posés loin de la route. `stages` = positions des étapes en pixels de mise en page (0-604, 0-454).
 * Texture `wld_<carte>`.
 */
export function generateWorldMap(scene: Phaser.Scene, map: MapId, stages: [number, number][]): string {
  const key = `wld_${map}`;
  if (scene.textures.exists(key)) return key;
  const b = BIOMES[map];
  const st = WORLD_STYLES[map];
  const W = WORLD_W;
  const H = WORLD_H;
  const tex = scene.textures.createCanvas(key, W * P, H * P);
  if (!tex) return key;
  const ctx = tex.getContext();
  const px: number[][] = Array.from({ length: H }, () => Array<number>(W).fill(0));
  const put: Put = (c, x, y) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H) px[y][x] = c;
  };
  const rng = seededRng(b.seed * 31 + 5);
  const ph = [rng() * 6, rng() * 6, rng() * 6];
  const pts = stages.map(([sx, sy]) => [sx / 2, sy / 2] as [number, number]);
  const laneDist = (x: number, y: number) => {
    let m = Infinity;
    for (let i = 1; i < pts.length; i++) m = Math.min(m, segDist(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
    return m;
  };
  // Océan : un archipel (une petite île par étape, plus grandes pour le mini-boss et l'arène, et des îlots
  // décoratifs) dans une grande mer ; ailleurs, une grande île.
  const archipelago = map === 'ocean';
  let mask: (x: number, y: number, grow?: number) => boolean;
  /** Îlots décoratifs de l'archipel (sans étape). */
  const extras: [number, number, number][] = [];
  if (archipelago) {
    const list: [number, number, number][] = pts.map(([x, y], i) => [x, y + 2, i === pts.length - 1 ? 21 : i === 4 ? 15 : 11]);
    for (let k = 0; k < 200 && list.length < pts.length + 8; k++) {
      const r = 6 + Math.floor(rng() * 6);
      const x = 18 + rng() * (W - 36);
      const y = 16 + rng() * (H - 36);
      if (laneDist(x, y) < r + 9) continue;
      if (list.some(([lx, ly, lr]) => Math.hypot(x - lx, (y - ly) * 1.6) < r + lr + 8)) continue;
      list.push([x, y, r]);
      extras.push([x, y, r]);
    }
    mask = islets(list, 0.62);
  } else
    mask = (x: number, y: number, grow = 0) => {
      const dx = x + 0.5 - W_CX;
      const dy = (y + 0.5 - W_CY) * (W_RX / W_RY);
      const a = Math.atan2(dy, dx);
      const r = W_RX * (1 + 0.06 * Math.sin(3 * a + ph[0]) + 0.04 * Math.sin(5 * a + ph[1]) + 0.025 * Math.sin(11 * a + ph[2])) + grow;
      return dx * dx + dy * dy <= r * r;
    };
  const CL = archipelago ? 4 : W_CLIFF;

  // mer : bleu tramé, vaguelettes, hauts-fonds et écume autour de l'île
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let c = (BAYER[y & 3][x & 3] + ((x * 7 + y * 13) % 5)) % 9 === 0 ? 0x4c9ce2 : 0x3f8fd8;
      if (mask(x, y - CL / 2, archipelago ? 6 : 10) || mask(x, y, archipelago ? 5 : 9)) c = (x + y) % 2 ? 0x6cc4f0 : 0x5ab4e8;
      if ((mask(x, y - CL + 1, 2) || mask(x, y, 2)) && (x + y) % 3 !== 0) c = 0xeafcff;
      put(c, x, y);
    }
  for (let k = 0; k < 60; k++) {
    const x = Math.floor(rng() * W);
    const y = Math.floor(rng() * H);
    if (mask(x, y, 12) || mask(x, y - CL, 12) || (archipelago && laneDist(x, y) < 4)) continue;
    for (const [dx, dy] of [[0, 0], [1, -1], [2, -1], [3, 0]]) put(0xb8e4ff, x + dx, y + dy);
  }
  // falaise
  for (let k = CL; k >= 1; k--)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) if (mask(x, y - k) && !mask(x, y)) put(k > CL - 2 ? b.cliff[2] : (x + k) % 9 === 0 ? b.cliff[2] : k < 4 ? b.cliff[0] : b.cliff[1], x, y);
  // sol tramé + liseré
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!mask(x, y)) continue;
      const t = ((x - W_CX) / W_RX) * 0.3 + ((y - W_CY) / W_RY) * 0.45 + 0.5;
      const p = Phaser.Math.Clamp(t, 0, 1) * 2;
      const i = Math.floor(p);
      let c = b.ground[Math.min(2, p - i > dither(x, y) ? i + 1 : i)];
      if (!mask(x, y - 1) || !mask(x, y - 2)) c = b.rim;
      put(c, x, y);
    }
  for (let k = 0; k < 900; k++) {
    const x = Math.floor(rng() * W);
    const y = Math.floor(rng() * H);
    if (mask(x, y, -3)) put(st.specks[k % st.specks.length], x, y);
  }

  // Océan : routes maritimes en pointillés sur l'eau, d'île en île
  if (archipelago)
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      for (let t = 0; t <= len; t += 0.5) {
        const x = ax + ((bx - ax) * t) / len;
        const y = ay + ((by - ay) * t) / len;
        if (mask(x, y, 1) || Math.floor(t / 3) % 2) continue;
        put(0xffffff, x, y);
        put(0xc8ecff, x, y + 1);
      }
    }

  // route entre les étapes (bord sombre, chemin, bande claire)
  const near = (x: number, y: number, r: number) => {
    for (let i = 1; i < pts.length; i++) if (segDist(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) < r) return true;
    return false;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!mask(x, y)) continue;
      if (near(x, y, 2)) put((x + y) % 7 === 0 ? st.road[1] : st.road[0], x, y);
      else if (near(x, y, 3.6)) put(st.road[2], x, y);
    }

  // grands éléments puis décors au hasard, loin de la route et des étapes (calque à part, pour le contour)
  const deco: (number | null)[][] = Array.from({ length: H }, () => Array<number | null>(W).fill(null));
  const d = new Decor((c, x, y) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H) deco[y][x] = c;
  });
  const taken: [number, number, number][] = pts.map(([x, y]) => [x, y, 12]);
  const free = (x: number, y: number, r: number) => mask(x, y, -6) && !near(x, y, r * 0.6 + 6) && taken.every(([tx, ty, tr]) => Math.hypot(x - tx, y - ty) > tr + r);
  // tout est dessiné de l'arrière vers l'avant (par y croissant)
  const draws: [number, () => void][] = [];
  for (const [r, draw] of st.landmarks ?? []) {
    const spot = LANDMARK_SPOTS.find(([x, y]) => free(x, y, r));
    if (!spot) continue;
    taken.push([spot[0], spot[1], r + 8]);
    draws.push([spot[1], () => draw(d, spot[0], spot[1])]);
  }
  const total = st.decor.reduce((n, [w]) => n + w, 0);
  const placed: [number, number, number][] = [];
  for (let k = 0; k < 400 && placed.length < 46; k++) {
    const x = Math.round(W_CX + (rng() * 2 - 1) * W_RX);
    const y = Math.round(W_CY + (rng() * 2 - 1) * W_RY);
    if (!free(x, y, 5)) continue;
    let pick = rng() * total;
    const idx = st.decor.findIndex(([w]) => (pick -= w) < 0);
    placed.push([x, y, Math.max(0, idx)]);
    taken.push([x, y, 5]);
  }
  for (const [x, y, i] of placed) draws.push([y, () => st.decor[i][1](d, x, y, rng)]);
  if (archipelago) {
    // îlots décoratifs : un phare sur le plus grand, palmiers et rochers sur les autres
    const big = extras.reduce((m, e, i) => (e[2] > extras[m][2] ? i : m), 0);
    extras.forEach(([x, y, r], i) => {
      const cx = Math.round(x);
      const cy = Math.round(y + 2);
      if (i === big) draws.push([cy, () => d.lighthouse(cx, cy)]);
      else {
        draws.push([cy, () => d.palm(cx - 1, cy, i % 2 ? 1 : -1)]);
        if (r >= 8) draws.push([cy + 2, () => d.rock(cx + 5, cy + 2, 2)]);
        if (r >= 10) draws.push([cy - 1, () => d.palm(cx - 6, cy - 1, 1)]);
      }
    });
  }
  if (archipelago)
    for (const i of [2, 5, 8]) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const mx = (ax + bx) / 2 + (by - ay) * 0.12;
      const my = (ay + by) / 2 - (bx - ax) * 0.12;
      if (!mask(mx, my, 3)) draws.push([my, () => d.boat(Math.round(mx), Math.round(my), bx > ax ? 1 : -1)]);
    }
  draws.sort((a, c) => a[0] - c[0]);
  for (const [, draw] of draws) draw();
  const has = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && deco[y][x] !== null;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = deco[y][x];
      if (c !== null) px[y][x] = c;
      else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) px[y][x] = OUTLINE;
    }

  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      ctx.fillStyle = toCss(px[y][x]);
      ctx.fillRect(x * P, y * P, P, P);
    }
  tex.refresh();
  return key;
}

// ====================================================================== arènes (boss du monde, étape 10)

export const GYM_W = 44;
export const GYM_H = 38;
/** Pied de l'arène (centre du seuil) dans la texture. */
export const GYM_BX = 22;
export const GYM_BY = 35;

/** Pignon / toit triangulaire ombré (moitié gauche claire). */
function roof(d: Decor, x: number, y: number, half: number, h: number, light: number, dark: number): void {
  for (let j = 0; j < h; j++) {
    const w = Math.round((j / Math.max(1, h - 1)) * half);
    for (let i = -w; i <= w; i++) d.rect(i <= 0 ? light : dark, x + i, y - h + 1 + j, 1, 1);
  }
}

/** Porte et Poké Ball au fronton, communes à toutes les arènes. */
function gymDoor(d: Decor, x: number, y: number, frame: number, ballY: number): void {
  d.rect(frame, x - 4, y - 9, 9, 9);
  d.rect(0x1a1420, x - 3, y - 8, 7, 8);
  d.rect(0x3a2a48, x - 3, y - 8, 7, 1);
  d.rect(0xffe9a0, x - 1, y - 5, 3, 5);
  d.disc(0x1a1420, x, ballY, 3.3);
  d.disc(0xf5f5f5, x, ballY, 2.6);
  d.rect(0xe53935, x - 2, ballY - 2, 5, 2);
  d.rect(0xe53935, x - 1, ballY - 3, 3, 1);
  d.rect(0x1a1420, x - 3, ballY, 7, 1);
  d.rect(0xffffff, x, ballY, 1, 1);
}

const GYMS: Record<MapId, (d: Decor, x: number, y: number) => void> = {
  // cabane de la forêt : murs de rondins, grand toit de feuillage, fleurs et lierre
  prairie: (d, x, y) => {
    d.rect(0x8a5a2a, x - 14, y - 2, 29, 2);
    d.rect(0xb8824a, x - 12, y - 14, 25, 12);
    for (let j = 0; j < 12; j += 3) d.rect(0x8a5a2a, x - 12, y - 14 + j, 25, 1);
    d.rect(0x6a4220, x + 10, y - 14, 3, 12);
    for (const [cx, cy, r] of [[-10, -17, 6], [0, -20, 8], [10, -17, 6], [-5, -24, 5], [6, -24, 5], [0, -28, 4]])
      [0x1f5e2a, 0x2e8b3a, 0x4fb04a].forEach((c, k) => d.disc(c, x + cx - k * 0.6, y + cy - k * 0.8, r - k * 1.4));
    for (const fx of [-11, -8, 8, 11]) {
      d.rect(0x6a3a1a, x + fx - 1, y - 4, 3, 2);
      d.rect(fx % 2 ? 0xff8ab0 : 0xffe066, x + fx, y - 5, 1, 1);
    }
    for (let j = 0; j < 9; j++) d.rect(0x3c8a3a, x - 12 + (j % 2), y - 14 + j, 1, 1);
    gymDoor(d, x, y - 2, 0x6a4220, y - 18);
  },
  // arène marine : pilotis sur l'eau, murs blancs, grand dôme de verre, vague peinte
  ocean: (d, x, y) => {
    for (const px of [-12, -6, 6, 12]) d.rect(0x6a4a2a, x + px, y - 3, 2, 4);
    d.rect(0xa87a4a, x - 16, y - 4, 33, 2);
    d.rect(0xf4f6fb, x - 13, y - 15, 27, 11);
    d.rect(0xd0d8e8, x + 10, y - 15, 4, 11);
    d.rect(0x2a7ad8, x - 13, y - 15, 27, 2);
    for (let i = -12; i <= 12; i++) d.rect(Math.sin(i * 0.7) > 0 ? 0x4ab0f0 : 0x8ad8ff, x + i, y - 9 + Math.round(Math.sin(i * 0.7)), 1, 1);
    d.disc(0x2a6ab0, x, y - 16, 10, 0.75);
    d.disc(0x6ac8f8, x - 0.5, y - 16.5, 9, 0.7);
    d.disc(0xb8ecff, x - 3, y - 19, 3, 0.7);
    d.rect(0x2a6ab0, x - 10, y - 16, 21, 1);
    gymDoor(d, x, y - 4, 0x2a7ad8, y - 20);
  },
  // temple du soleil : pyramide à degrés en grès, disque solaire doré
  desert: (d, x, y) => {
    const tiers: [number, number, number][] = [[18, 6, 0xe8b860], [14, 6, 0xf0c878], [10, 6, 0xf6d898]];
    let top = y;
    for (const [half, h, c] of tiers) {
      d.rect(c, x - half, top - h, half * 2 + 1, h);
      d.rect(0xb07c3a, x + half - 2, top - h, 3, h);
      d.rect(0xfff0c0, x - half, top - h, half * 2 + 1, 1);
      top -= h;
    }
    d.disc(0xb07800, x, top - 5, 5);
    d.disc(0xffcb05, x, top - 5, 4);
    d.disc(0xfff3b0, x - 1, top - 6, 1.5);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      d.rect(0xffcb05, Math.round(x + Math.cos(a) * 7), Math.round(top - 5 + Math.sin(a) * 7), 1, 1);
    }
    for (const px of [-15, 15]) d.rect(0xc89848, x + px, y - 10, 2, 10);
    gymDoor(d, x, y, 0x8a5a26, y - 15);
  },
  // centrale : bâtiment de métal, bandes de danger, grand éclair, antennes
  centrale: (d, x, y) => {
    d.rect(0x5a6478, x - 15, y - 18, 31, 18);
    d.rect(0x46506a, x + 11, y - 18, 5, 18);
    for (let i = -15; i <= 15; i++) d.rect(Math.floor((i + 15) / 3) % 2 ? 0xffd600 : 0x1a1a1a, x + i, y - 20, 1, 2);
    for (const wx of [-12, -8, 6, 10]) d.rect(0x7fe0ff, x + wx, y - 15, 3, 4);
    const bolt = [[1, 0], [0, 1], [-1, 2], [-2, 3], [-1, 3], [0, 3], [1, 3], [0, 4], [-1, 5], [-2, 6]];
    for (const [bx, by] of bolt) d.rect(0xffe600, x + bx * 1, y - 32 + by * 1.2, 2, 2);
    for (const ax of [-12, 12]) {
      d.rect(0x2a3040, x + ax, y - 28, 1, 8);
      d.rect(0xff3030, x + ax, y - 29, 1, 1);
    }
    gymDoor(d, x, y, 0x3a4256, y - 23);
  },
  // forteresse de pierre : murs de blocs, créneaux, gros rocher au sommet
  roche: (d, x, y) => {
    d.rect(0x8a8276, x - 15, y - 16, 31, 16);
    for (let j = 0; j < 16; j += 4) for (let i = (j / 4) % 2 ? 0 : 3; i < 31; i += 6) d.rect(0x6a6258, x - 15 + i, y - 16 + j, 1, 4);
    for (let j = 0; j < 16; j += 4) d.rect(0x6a6258, x - 15, y - 16 + j, 31, 1);
    d.rect(0x5e584e, x + 12, y - 16, 4, 16);
    for (let i = -15; i <= 13; i += 5) d.rect(0x9a948a, x + i, y - 19, 3, 3);
    d.disc(0x5e5a58, x, y - 25, 6, 0.8);
    d.disc(0x8a8682, x - 1, y - 26, 5, 0.75);
    d.disc(0xb8b4ae, x - 3, y - 28, 1.5);
    gymDoor(d, x, y, 0x5a3a20, y - 17);
  },
  // arène volcanique : obsidienne, toit rouge, braseros, lave au pied
  volcan: (d, x, y) => {
    d.rect(0xff7a1a, x - 17, y - 1, 35, 1);
    d.rect(0xffb02a, x - 15, y, 31, 1);
    d.rect(0x2e2226, x - 14, y - 16, 29, 15);
    d.rect(0x1e161a, x + 11, y - 16, 4, 15);
    for (let j = 0; j < 15; j += 5) d.rect(0x4a3a3e, x - 14, y - 16 + j, 29, 1);
    roof(d, x, y - 16, 17, 10, 0xd84a3a, 0x9a2a1e);
    d.rect(0xffb02a, x - 17, y - 17, 35, 1);
    for (const bx of [-17, 17]) {
      d.rect(0x3a2a20, x + bx - 1, y - 9, 3, 9);
      d.rect(0x5a3a28, x + bx - 2, y - 10, 5, 1);
      for (const [fx, fy, c] of [[0, -11, 0xffb02a], [-1, -12, 0xff7a1a], [1, -12, 0xffe066], [0, -13, 0xff5a1a], [0, -14, 0xffd24a]] as [number, number, number][]) d.rect(c, x + bx + fx, y + fy, 1, 1);
    }
    gymDoor(d, x, y - 1, 0x5a1e14, y - 21);
  },
  // manoir hanté : murs violets, deux flèches tordues, fenêtres jaunes, fantôme au fronton
  tour: (d, x, y) => {
    d.rect(0x5a4a7a, x - 13, y - 17, 27, 17);
    d.rect(0x46385e, x + 10, y - 17, 4, 17);
    roof(d, x, y - 17, 15, 8, 0x7a52a8, 0x5a3a86);
    for (const sx of [-14, 14]) {
      d.rect(0x4a3e68, x + sx - 2, y - 26, 5, 26);
      for (let j = 0; j < 9; j++) d.rect(sx < 0 ? 0x7a52a8 : 0x5a3a86, x + sx - Math.max(0, 2 - Math.floor(j / 3)) + Math.round(sx < 0 ? -j * 0.2 : j * 0.2), y - 34 + j, Math.max(1, 1 + Math.floor(j / 3) * 2 - 1) + 1, 1);
      d.rect(0xffe066, x + sx, y - 22, 1, 2);
    }
    for (const wx of [-9, 8]) d.rect(0xffe066, x + wx, y - 13, 2, 3);
    // petit fantôme
    d.disc(0xf0eaff, x, y - 21, 2.6);
    d.rect(0xf0eaff, x - 2, y - 21, 5, 3);
    d.rect(0x2a2038, x - 1, y - 22, 1, 1);
    d.rect(0x2a2038, x + 1, y - 22, 1, 1);
    gymDoor(d, x, y, 0x2a2038, y - 26);
  },
  // temple du dragon : pagode aux toits recourbés, piliers rouges, cornes
  antre: (d, x, y) => {
    d.rect(0x3e6468, x - 13, y - 15, 27, 15);
    for (const px of [-12, -6, 6, 11]) d.rect(0xc62828, x + px, y - 15, 2, 15);
    const pagoda = (yy: number, half: number) => {
      d.rect(0x1e3a3e, x - half, yy, half * 2 + 1, 2);
      d.rect(0x2e5a5e, x - half + 2, yy - 2, half * 2 - 3, 2);
      d.rect(0x1e3a3e, x - half - 1, yy - 1, 2, 1);
      d.rect(0x1e3a3e, x + half, yy - 1, 2, 1);
      d.rect(0x6ac8c8, x - half, yy, half * 2 + 1, 1);
    };
    pagoda(y - 17, 17);
    d.rect(0x3e6468, x - 8, y - 23, 17, 5);
    pagoda(y - 24, 12);
    d.rect(0xffcb05, x, y - 31, 1, 4);
    for (const hx of [-5, 5]) {
      d.rect(0xe8dcc0, x + hx, y - 29, 1, 3);
      d.rect(0xe8dcc0, x + hx + (hx < 0 ? -1 : 1), y - 31, 1, 2);
    }
    gymDoor(d, x, y, 0x8a1a1a, y - 21);
  },
};

/** Arène de chaque monde (étape 10), en pixel art avec contour : `gym_<carte>`. */
export function generateGyms(scene: Phaser.Scene): void {
  for (const [map, draw] of Object.entries(GYMS) as [MapId, (d: Decor, x: number, y: number) => void][]) {
    const key = `gym_${map}`;
    if (scene.textures.exists(key)) continue;
    const px: (number | null)[][] = Array.from({ length: GYM_H }, () => Array<number | null>(GYM_W).fill(null));
    const d = new Decor((c, x, y) => {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && y >= 0 && x < GYM_W && y < GYM_H) px[y][x] = c;
    });
    // marches de pierre communes
    d.rect(0x8a8a96, GYM_BX - 7, GYM_BY, 15, 1);
    d.rect(0xb8b8c4, GYM_BX - 6, GYM_BY - 1, 13, 1);
    draw(d, GYM_BX, GYM_BY - 1);
    const has = (x: number, y: number) => x >= 0 && y >= 0 && x < GYM_W && y < GYM_H && px[y][x] !== null;
    const tex = scene.textures.createCanvas(key, GYM_W * P, GYM_H * P);
    if (!tex) continue;
    const ctx = tex.getContext();
    for (let y = 0; y < GYM_H; y++)
      for (let x = 0; x < GYM_W; x++) {
        const c = px[y][x] ?? (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1) ? OUTLINE : null);
        if (c === null) continue;
        ctx.fillStyle = toCss(c);
        ctx.fillRect(x * P, y * P, P, P);
      }
    tex.refresh();
  }
}
