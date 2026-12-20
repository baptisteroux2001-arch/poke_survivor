import Phaser from 'phaser';
import { REGIONS } from '../config/adventure.config';
import { regionOfMap, type MapId } from '../config/maps.config';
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
  /** Décors et monument (coordonnées absolues dans la texture) ; `on` = surface de l'île. */
  decor: (d: Decor, rng: () => number, on: (x: number, y: number) => boolean) => void;
  /** Détails sur l'eau autour de l'île (tourbillons, récif…), dessinés après les hauts-fonds, sans contour. */
  water?: (put: Put, rng: () => number) => void;
  /** Île flottante : des nuages [x, y, rayon] remplacent les hauts-fonds et l'écume. */
  clouds?: [number, number, number][];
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

  /** Labo du Prof. Chen : grand bâtiment blanc, toit gris-bleu, baies vitrées. */
  lab(x: number, y: number): void {
    this.rect(0xf4f4f0, x - 8, y - 7, 17, 7);
    this.rect(0xd0d0cc, x + 6, y - 7, 3, 7);
    for (const wx of [-6, -3, 3]) this.rect(0x6ab8f0, x + wx, y - 5, 2, 2);
    this.rect(0x5a6a7a, x - 1, y - 3, 2, 3);
    for (let j = 0; j < 3; j++) this.rect(j % 2 ? 0x6a7a8e : 0x8a9aae, x - 9 + j, y - 8 - j, 19 - j * 2, 1);
    this.rect(0xb8c8d8, x - 9, y - 8, 19, 1);
    // antenne sur le toit
    this.rect(0x5a6a7a, x + 5, y - 14, 1, 4);
    this.put(0xe84a3a, x + 5, y - 15);
  }

  /** Entrée du Parc Safari : cabane aux couleurs du Safari, enseigne, clôture. */
  safariGate(x: number, y: number): void {
    this.rect(0xd8b880, x - 7, y - 6, 15, 6);
    this.rect(0xb89860, x + 5, y - 6, 3, 6);
    this.rect(0x3a2414, x - 1, y - 4, 3, 4);
    for (let j = 0; j < 4; j++) for (let i = -8 + j; i <= 8 - j; i++) this.put(Math.floor((i + 8) / 2) % 2 ? 0xf0d040 : 0x3a9a3a, x + i, y - 7 - j);
    this.rect(0x6a4422, x - 3, y - 13, 7, 3);
    this.rect(0xfff3b0, x - 2, y - 12, 5, 1);
    for (const s of [-1, 1]) for (let i = 9; i <= 15; i++) {
      this.put(0x8a5a2a, x + s * i, y - 2);
      if (i % 3 === 0) this.rect(0x6a4422, x + s * i, y - 3, 1, 3);
    }
  }

  /** Pierre Lune : petite pierre ronde et pâle, avec son éclat. */
  moonStone(x: number, y: number): void {
    this.disc(0x6a6a8a, x, y - 2, 2.4, 0.9);
    this.disc(0xd8d8f0, x - 0.4, y - 2.4, 1.8, 0.9);
    this.put(0xffffff, x - 1, y - 3);
    this.put(0xfff3b0, x + 2, y - 5);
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

  mountain(x: number, y: number, w: number, h: number, snow = true, pal = [0x9a948c, 0x6e6862, 0xffffff, 0xc8d0dc]): void {
    for (let j = 0; j < h; j++) {
      const half = Math.round((j / h) * w);
      for (let i = -half; i <= half; i++) {
        let c = i <= 0 ? pal[0] : pal[1];
        if (snow && j < h * 0.32) c = i <= 0 ? pal[2] : pal[3];
        this.put(c, x + i, y - h + j);
      }
    }
  }

  volcano(x: number, y: number, ash = false): void {
    const h = 21;
    for (let j = 0; j < h; j++) {
      const half = 3 + Math.round((j / h) * 17);
      for (let i = -half; i <= half; i++) {
        const u = (i + half) / (2 * half);
        if (ash) put3(this, u < 0.35 ? (j < 6 ? 0xe0dcd8 : 0xb8b4b0) : u < 0.7 ? (j % 5 === 0 && u > 0.5 ? 0x6e6a66 : 0x8e8a86) : 0x5e5a58, x + i, y - h + j);
        else put3(this, u < 0.35 ? 0xa86a48 : u < 0.7 ? 0x844e36 : 0x5e3626, x + i, y - h + j);
      }
    }
    if (ash) {
      // Mont Chimnée : cratère rougeoyant et grosse colonne de fumée grise
      this.rect(0x3a2a26, x - 3, y - h, 7, 1);
      this.rect(0xd8501c, x - 2, y - h, 5, 1);
      this.put(0xffb02a, x, y - h);
      for (const [dx, dy, r, c] of [[0, -3, 2.6, 0x6a6466], [2, -7, 3.2, 0x8a8486], [-1, -12, 3.6, 0xa8a4a6], [3, -17, 3.2, 0xc4c0c2]] as const) this.disc(c, x + dx, y - h + dy, r);
      return;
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

  /** Tour Pokémon de Lavanville : large tour de pierre à étages, avant-toits violets, flèche au sommet (taille × s). */
  hauntedTower(x: number, y: number, s = 1): void {
    const floors = 4;
    const fh = Math.round(7 * s);
    let top = y;
    for (let f = 0; f < floors; f++) {
      const half = Math.round((9 - f * 1.6) * s);
      const y0 = top - fh;
      // mur de l'étage : clair à gauche, ombré à droite
      for (let j = 0; j < fh; j++)
        for (let i = -half; i <= half; i++) this.put(i < -half + 2 ? 0x8a7aa8 : i > half - 3 ? 0x4a3e62 : 0x6a5a8a, x + i, y0 + j);
      // fenêtres éclairées
      const n = f === 0 ? 2 : 1;
      for (let k = -n; k <= n; k++) if (k !== 0 || f > 0) this.rect(f % 2 ? 0xc8a8ff : 0xffe066, x + k * Math.round(3 * s) - (k === 0 ? 0 : 0), y0 + Math.round(2 * s), 1, Math.max(2, Math.round(2 * s)));
      // avant-toit violet qui déborde
      this.rect(0x2a2038, x - half - 2, y0 - 1, half * 2 + 5, 1);
      this.rect(0x7a52a8, x - half - 2, y0 - 2, half * 2 + 5, 1);
      this.rect(0xa880d8, x - half - 2, y0 - 2, half + 2, 1);
      top = y0 - 2;
    }
    // toit pointu et flèche
    for (let j = 0; j < Math.round(6 * s); j++) {
      const half = Math.max(0, Math.round(((Math.round(6 * s) - j) / Math.round(6 * s)) * 4 * s));
      for (let i = -half; i <= half; i++) this.put(i < 0 ? 0x7a52a8 : 0x5a3a86, x + i, top - j);
    }
    const spire = top - Math.round(6 * s);
    this.rect(0x3a2a50, x, spire - 4, 1, 4);
    this.put(0xc8a8ff, x, spire - 5);
    // porte
    this.rect(0x2a2038, x - 1, y - 4, 3, 4);
    this.rect(0x4a3e62, x - 2, y - 5, 5, 1);
  }

  /**
   * Grande montagne aux sommets découpés (Mont Sélénite, Route Victoire) : un profil de crêtes
   * (sommet principal et deux sommets secondaires), versants éclairés à gauche, ombrés à droite,
   * ravines et éboulis. pal : clair, moyen, ombre, contour.
   */
  bigMountain(x: number, y: number, w: number, h: number, pal = [0xc8c0d4, 0x9a92ac, 0x6a6280, 0x3e3850]): void {
    const peaks: [number, number, number][] = [[0, h, w * 1.05], [-w * 0.5, h * 0.74, w * 0.7], [w * 0.55, h * 0.64, w * 0.62]];
    const W = Math.ceil(w * 1.25);
    const H = (i: number) => {
      let best = 0;
      for (const [c, ph, pw] of peaks) {
        const u = Math.abs(i - c) / pw;
        if (u < 1) best = Math.max(best, ph * (1 - u) ** 1.35);
      }
      // crête dentelée
      return best > 0 ? best + Math.sin(i * 1.9) * 0.9 + Math.sin(i * 0.7 + 1) * 0.6 : 0;
    };
    for (let i = -W; i <= W; i++) {
      const top = Math.round(H(i));
      if (top <= 0) continue;
      const slope = H(i + 1) - H(i - 1);
      for (let j = 0; j < top; j++) {
        const py = y - j;
        const depth = j / top; // 0 au pied, 1 au sommet
        let c = slope > 0.6 ? pal[0] : slope < -0.6 ? pal[2] : pal[1];
        if (slope > 0.6 && depth < 0.35) c = pal[1];
        // ravines : traits sombres qui descendent des crêtes
        if (Math.abs(((i * 7 + 3) % 11) - 5) < 0.6 && depth > 0.2 && depth < 0.85) c = pal[2];
        // reflet le long des arêtes, éboulis au pied
        if (j === top - 1) c = slope < -0.6 ? pal[1] : pal[0];
        if (depth < 0.12 && (i + j) % 3 === 0) c = pal[2];
        this.put(c, x + i, py);
      }
      this.put(pal[3], x + i, y - top);
    }
  }

  /** Rocher rond qu'on pousse avec Force (Route Victoire). */
  boulder(x: number, y: number, r = 3): void {
    this.disc(0x3a3430, x, y - r, r + 0.6, 0.9);
    this.disc(0x8a8070, x - 0.3, y - r - 0.3, r, 0.88);
    this.disc(0xb8ae9c, x - r * 0.35, y - r * 1.3, r * 0.4, 0.8);
    this.put(0x5a5248, x + Math.round(r * 0.4), y - Math.round(r * 0.6));
  }

  /** Porte de la Route Victoire : arche de pierre, médaille de badge au sommet, torches. */
  victoryGate(x: number, y: number): void {
    for (const sx of [-7, 5]) {
      this.rect(0x3e3850, x + sx - 1, y - 13, 5, 13);
      this.rect(0xb0a898, x + sx, y - 12, 3, 12);
      this.rect(0xe0d8c8, x + sx, y - 12, 1, 12);
      // torche
      this.rect(0x5a3a1e, x + sx + 1, y - 17, 1, 3);
      this.put(0xff8a2a, x + sx + 1, y - 18);
      this.put(0xffe066, x + sx + 1, y - 19);
    }
    this.rect(0x3e3850, x - 9, y - 16, 19, 4);
    this.rect(0xb0a898, x - 8, y - 15, 17, 2);
    this.rect(0xe0d8c8, x - 8, y - 15, 17, 1);
    this.rect(0x0e0a10, x - 3, y - 11, 7, 11);
    this.disc(0x8a6a10, x + 0.5, y - 17, 2.6);
    this.disc(0xffcb05, x + 0.5, y - 17.3, 2);
    this.put(0xffffff, x, y - 18);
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

  // ------------------------------------------------------------------ Johto et Hoenn

  /** Grand chêne sombre au feuillage étagé. */
  oak(x: number, y: number, s = 1, pal = [0x143018, 0x1f4a24, 0x2e6a32, 0x5a9a4a]): void {
    this.rect(0x3a2414, x - 1, y - 4 * s, 3, 4 * s);
    this.put(0x3a2414, x - 2, y - 1);
    this.put(0x3a2414, x + 2, y - 1);
    for (const [dx, dy, r] of [[-3, -7, 3.6], [3, -7, 3.6], [0, -10, 4.2]]) this.disc(pal[0], x + dx * s, y + dy * s, r * s);
    for (const [dx, dy, r] of [[-3, -7.5, 2.8], [3, -7.5, 2.8], [0, -10.5, 3.4]]) this.disc(pal[1], x + dx * s - 0.4, y + dy * s - 0.4, r * s);
    for (const [dx, dy, r] of [[-3.5, -8.5, 1.4], [2.5, -8.5, 1.4], [-0.5, -12, 1.8]]) this.disc(pal[2], x + dx * s, y + dy * s, r * s);
    this.put(pal[3], x - 1, y - Math.round(13 * s));
  }

  /** Petit sanctuaire de bois (toit à deux pentes, offrande). */
  shrine(x: number, y: number): void {
    this.rect(0x8a8a96, x - 5, y - 2, 11, 2);
    this.rect(0xb8b8c4, x - 5, y - 2, 11, 1);
    this.rect(0x6a4422, x - 3, y - 8, 7, 6);
    this.rect(0x4a2e18, x + 2, y - 8, 2, 6);
    this.rect(0x1a1008, x - 1, y - 6, 3, 4);
    this.put(0x8ad85a, x, y - 5);
    for (let j = 0; j < 4; j++) for (let i = -5 + j; i <= 5 - j; i++) this.put(i < 0 ? 0x5a3a20 : 0x3a2414, x + i, y - 9 - j);
    this.rect(0x8a5a32, x - 6, y - 9, 13, 1);
    this.rect(0xf4ead8, x - 2, y - 8, 5, 1);
  }

  /** Aiguille rocheuse plantée dans la mer. */
  seaStack(x: number, y: number, h = 9, pal = [0x3a424c, 0x5e6670, 0x9aa2ac]): void {
    for (let j = 0; j < h; j++) {
      const half = Math.max(0, Math.round(3.5 * (j / h) ** 0.7));
      for (let i = -half; i <= half; i++) this.put(i < 0 ? pal[2] : i < 2 ? pal[1] : pal[0], x + i + (j < h / 3 ? 1 : 0), y - h + j);
    }
    for (const i of [-5, -4, 4, 5, 6]) this.put(0xeafcff, x + i, y);
  }

  /** Colonne antique (éventuellement brisée). */
  column(x: number, y: number, h = 8, broken = false, pal = [0x8a7e68, 0xc8bca0, 0xf0e4c8]): void {
    this.rect(pal[0], x - 2, y - 1, 5, 1);
    for (let j = 0; j < h; j++) {
      const top = broken && j === 0 ? 1 : 0;
      this.rect(pal[1], x - 1 + top, y - 1 - h + j, 3 - top, 1);
      this.put(pal[2], x - 1, y - 1 - h + j);
    }
    if (!broken) this.rect(pal[0], x - 2, y - 2 - h, 5, 1);
  }

  /** Petit temple antique à degrés, glyphe au-dessus de la porte. */
  temple(x: number, y: number): void {
    const pal = [0x8a7e68, 0xb0a48a, 0xd8ccb0, 0xf0e4c8];
    for (let k = 0; k < 3; k++) {
      const half = 11 - k * 3;
      this.rect(pal[1], x - half, y - 4 - k * 4, half * 2 + 1, 4);
      this.rect(pal[3], x - half, y - 4 - k * 4, half * 2 + 1, 1);
      this.rect(pal[0], x + half - 2, y - 4 - k * 4, 3, 4);
    }
    this.rect(0x2a2018, x - 2, y - 5, 5, 5);
    for (const [dx, dy] of [[-1, -10], [0, -11], [1, -10], [-1, -9], [1, -9], [0, -10]]) this.put(dx === 0 && dy === -10 ? 0x2a2018 : 0xffe9a0, x + dx, y + dy);
  }

  /** Grange rouge au toit brisé, bordures blanches. */
  barn(x: number, y: number): void {
    this.rect(0xc8302a, x - 7, y - 8, 15, 8);
    this.rect(0x9a2420, x + 5, y - 8, 3, 8);
    for (let j = 0; j < 5; j++) {
      const half = j < 2 ? 4 + j * 2 : 8;
      this.rect(j % 2 ? 0x6a3a2a : 0x8a4a34, x - half, y - 13 + j, half * 2 + 1, 1);
    }
    this.rect(0xf4f0e8, x - 8, y - 9, 17, 1);
    this.rect(0xf4f0e8, x - 3, y - 6, 7, 6);
    this.rect(0x7a1a14, x - 2, y - 5, 5, 5);
    this.put(0xf4f0e8, x - 1, y - 4);
    this.put(0xf4f0e8, x + 1, y - 4);
    this.put(0xf4f0e8, x, y - 3);
    this.put(0xf4f0e8, x - 1, y - 2);
    this.put(0xf4f0e8, x + 1, y - 2);
    this.rect(0xf8e080, x - 1, y - 11, 3, 2);
  }

  /** Silo à grain. */
  silo(x: number, y: number): void {
    this.rect(0xb8c0c8, x - 2, y - 11, 5, 11);
    this.rect(0xe8ecf0, x - 2, y - 11, 1, 11);
    this.rect(0x8a929c, x + 2, y - 11, 1, 11);
    this.disc(0xc8302a, x, y - 11, 2.6, 0.7);
    for (let j = 0; j < 11; j += 3) this.rect(0x8a929c, x - 2, y - 10 + j, 5, 1);
  }

  /** Clôture de bois (largeur `w`). */
  fence(x: number, y: number, w: number): void {
    for (let i = 0; i < w; i++) {
      this.put(i % 3 === 0 ? 0x6a4422 : 0xc89060, x + i, y - 2);
      if (i % 3 === 0) this.rect(0x8a5a32, x + i, y - 3, 1, 3);
    }
  }

  /** Botte de foin ronde. */
  hay(x: number, y: number): void {
    this.disc(0xc89a38, x, y - 2, 2.6, 0.9);
    this.disc(0xf0d070, x - 0.5, y - 2.5, 1.8, 0.9);
    this.put(0xa87a2a, x + 1, y - 1);
  }

  /** Écrémeuh au pré (rose et crème). */
  cow(x: number, y: number, dir = 1): void {
    this.rect(0xf8b8c8, x - 2, y - 3, 5, 2);
    this.rect(0xfff0e0, x - 1, y - 3, 2, 1);
    this.put(0x3a2a2a, x - 2, y - 1);
    this.put(0x3a2a2a, x + 2, y - 1);
    this.rect(0xf8b8c8, x + dir * 3, y - 4, 2, 2);
    this.put(0x1a1420, x + dir * 4 - (dir < 0 ? 1 : 0), y - 4);
    this.put(0xfff0e0, x + dir * 3, y - 5);
  }

  /** Pagode à plusieurs toits ; `burned` : toits cassés et murs noircis. */
  pagoda(x: number, y: number, tiers: number, pal: [number, number, number, number], burned = false, half0 = 7): void {
    // pal = [mur, toit clair, toit sombre, liseré]
    let yy = y;
    for (let k = 0; k < tiers; k++) {
      const half = half0 - k * 1.5;
      const wh = k === 0 ? 5 : 3;
      this.rect(pal[0], x - Math.round(half) + 2, yy - wh, Math.round(half) * 2 - 3, wh);
      this.rect(shade(pal[0], 0.7), x + Math.round(half) - 3, yy - wh, 2, wh);
      if (k === 0) this.rect(burned ? 0x120c0a : 0x2a1a10, x - 1, yy - 3, 3, 3);
      else this.rect(burned ? 0x1a110c : 0xffe066, x - 1, yy - wh + 1, 2, 1);
      yy -= wh;
      const rh = Math.round(half);
      for (let i = -rh - 1; i <= rh + 1; i++) {
        if (burned && (i * 7 + k * 5) % 6 === 0) continue; // trous dans le toit
        this.put(i < 0 ? pal[1] : pal[2], x + i, yy - 1);
        if (Math.abs(i) < rh) this.put(i < 0 ? pal[1] : pal[2], x + i, yy - 2);
      }
      this.put(pal[3], x - rh - 2, yy - 2);
      this.put(pal[3], x + rh + 2, yy - 2);
      if (!burned) this.rect(pal[3], x - rh, yy, rh * 2 + 1, 1);
      yy -= 2;
    }
    this.rect(burned ? 0x2a1c16 : pal[3], x, yy - 3, 1, 3);
    if (!burned) this.put(0xfff3b0, x, yy - 4);
  }

  /** Lanterne de pierre. */
  lantern(x: number, y: number): void {
    this.rect(0x7a746c, x - 1, y - 3, 3, 3);
    this.rect(0x9a948a, x - 2, y - 4, 5, 1);
    this.rect(0x5a544c, x - 1, y - 6, 3, 2);
    this.put(0xffd24a, x, y - 6);
    this.rect(0x9a948a, x - 2, y - 7, 5, 1);
    this.put(0x9a948a, x, y - 8);
  }

  /** Mont de glace escarpé creusé d'une grotte en arche, stalactites. */
  iceCave(x: number, y: number): void {
    const pal = [0xc8e4f8, 0x6a98c0, 0xffffff, 0xa8d0ec];
    this.mountain(x - 4, y, 8, 13, true, pal);
    this.mountain(x + 5, y, 7, 10, true, pal);
    this.mountain(x, y, 10, 16, true, pal);
    this.rect(0x0e1a2a, x - 2, y - 5, 5, 5);
    this.rect(0x0e1a2a, x - 1, y - 6, 3, 1);
    for (const i of [-2, 0, 2]) this.put(0xeaf8ff, x + i, y - 5);
  }

  /** Grand arbre de la jungle : tronc élancé, feuillage large. */
  jungleTree(x: number, y: number, h = 8): void {
    this.rect(0x6a4a2a, x, y - h, 2, h);
    this.rect(0x8a6a3a, x, y - h, 1, h);
    this.put(0x3aa040, x - 1, y - Math.floor(h / 2));
    this.disc(0x1e6a2a, x + 1, y - h - 2, 5.2, 0.65);
    this.disc(0x2e9a3a, x + 0.5, y - h - 2.5, 4.4, 0.6);
    this.disc(0x5ad05a, x - 1, y - h - 3.5, 2.4, 0.55);
    this.put(0xff6a8a, x + 3, y - h - 1);
  }

  /** Fougère / buisson tropical. */
  fern(x: number, y: number): void {
    for (const [dx, dy] of [[-3, -1], [-2, -2], [-1, -3], [0, -3], [1, -3], [2, -2], [3, -1], [0, -2], [-1, -1], [1, -1], [0, -1]]) this.put(dy < -2 ? 0x6ad05a : dy < -1 ? 0x3ab048 : 0x2a8034, x + dx, y + dy);
  }

  /** Cascade qui tombe de (x, y) sur `h` pixels, avec écume en bas. */
  waterfall(x: number, y: number, h: number, w = 3): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put((j + i * 2) % 4 === 0 ? 0xffffff : i === 0 ? 0xb8ecff : 0x6ac8f8, x + i, y + j);
    for (let i = -2; i < w + 2; i++) this.put(0xffffff, x + i, y + h);
    this.put(0xeafcff, x - 1, y + h - 1);
    this.put(0xeafcff, x + w, y + h - 1);
  }

  /** Corail branchu. */
  coral(x: number, y: number, c = 0xf06a8a): void {
    const l = shade(c, 1.3);
    for (const [dx, dy] of [[0, -1], [0, -2], [-1, -3], [1, -3], [-2, -4], [2, -4], [0, -4], [-2, -2], [2, -2]]) this.put(dy < -3 ? l : c, x + dx, y + dy);
    this.put(shade(c, 0.7), x, y);
  }

  /** Bouée de plongée (drapeau rouge à bande blanche). */
  buoy(x: number, y: number): void {
    this.disc(0xff7a1a, x, y - 1, 2, 0.8);
    this.put(0xffffff, x - 1, y - 2);
    this.rect(0x3a3a48, x, y - 7, 1, 5);
    this.rect(0xe53935, x + 1, y - 7, 4, 3);
    for (let i = 0; i < 3; i++) this.put(0xffffff, x + 1 + i + 1, y - 7 + i);
    for (const i of [-4, -3, 3, 4]) this.put(0xeafcff, x + i, y + 1);
  }

  /** Arbre mort, branches nues. */
  deadTree(x: number, y: number, c = 0x5a3a24): void {
    this.rect(c, x, y - 7, 1, 7);
    for (const [dx, dy] of [[-1, -4], [-2, -5], [1, -5], [2, -6], [-1, -7], [1, -8], [3, -7], [-3, -6]]) this.put(c, x + dx, y + dy);
  }

  /** Tourbillon de sable (tempête) : arcs de sable clair. */
  sandstorm(x: number, y: number, r: number): void {
    for (let a = 0; a < Math.PI * 5; a += 0.05) {
      const rr = r * (1 - a / (Math.PI * 5.4));
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr * 0.45;
      if (Math.floor(a * 3) % 4 === 3) continue;
      this.put(Math.floor(a * 2) % 3 ? 0xf8d8b0 : 0xe8a878, px, py);
    }
  }

  /** Cuve industrielle ronde. */
  tank(x: number, y: number): void {
    this.rect(0x5a6474, x - 3, y - 7, 7, 7);
    this.rect(0x8a94a4, x - 3, y - 7, 2, 7);
    this.rect(0x3a4250, x + 2, y - 7, 2, 7);
    this.disc(0x9aa4b4, x, y - 7, 3.4, 0.45);
    this.rect(0x3ae0f0, x - 1, y - 4, 3, 1);
  }

  /** Centrale de Lavandia : bâtiment sombre, bandes néon, cheminée. */
  powerStation(x: number, y: number): void {
    this.rect(0x2a323e, x - 9, y - 9, 19, 9);
    this.rect(0x1c222c, x + 6, y - 9, 4, 9);
    this.rect(0x3ae0f0, x - 9, y - 9, 19, 1);
    for (let i = 0; i < 4; i++) this.rect(i % 2 ? 0xe05ae0 : 0x3ae0f0, x - 7 + i * 4, y - 6, 2, 2);
    this.rect(0x10141a, x - 1, y - 3, 3, 3);
    this.rect(0x4a5262, x + 3, y - 17, 3, 8);
    this.rect(0x8a94a4, x + 3, y - 17, 1, 8);
    this.disc(0xc8ccd4, x + 5, y - 19, 1.6);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 2], [0, 2], [1, 2], [0, 3], [-1, 4]]) this.put(0xffe600, x - 5 + dx, y - 16 + dy);
  }

  /** Bassin de source chaude fumant. */
  hotSpring(x: number, y: number): void {
    this.disc(0x6a6466, x, y - 1, 5, 0.5);
    this.disc(0x8ad8e8, x, y - 1, 4, 0.42);
    this.put(0xd8f8ff, x - 2, y - 2);
    for (const [dx, dy] of [[-2, -4], [-1, -5], [1, -4], [2, -6], [0, -7], [-1, -8]]) this.put(0xf0eeec, x + dx, y + dy);
  }

  /** Cratère d'impact et météorite qui luit. */
  crater(x: number, y: number, r = 6): void {
    this.disc(0x2a2c40, x, y - 1, r, 0.5);
    this.disc(0x4a4e66, x - 0.5, y - 1.5, r - 1.2, 0.42);
    this.disc(0x6a6e8a, x - 1, y - 2, r - 2.5, 0.35);
    this.disc(0x3a3648, x, y - 2, 2, 0.8);
    this.put(0xb89aff, x - 1, y - 3);
    this.put(0xe8dcff, x, y - 3);
    this.put(0x9a7af0, x + 1, y - 2);
  }

  /** Bougie allumée. */
  candle(x: number, y: number): void {
    this.rect(0xf2ead8, x, y - 3, 1, 3);
    this.put(0xffb74d, x, y - 4);
    this.put(0xfff59d, x, y - 5);
  }

  /** Voile de brume (bandes claires tramées). */
  mist(x: number, y: number, w: number): void {
    for (let i = -w; i <= w; i++) {
      const yy = y + Math.round(Math.sin(i * 0.3));
      this.put(Math.abs(i) > w - 3 ? 0xc0c0d8 : 0xe4e4f4, x + i, yy);
      if (Math.abs(i) < w - 3) this.put(0xc8c8e0, x + i, yy + 1);
    }
  }

  /** Haute tour du Pilier Céleste : fût cylindrique à étages, toit vert. */
  skyPillar(x: number, y: number, h: number, w = 6): void {
    for (let j = 0; j < h; j++) {
      const ring = j % 7 === 0;
      for (let i = -w; i <= w; i++) {
        const u = (i + w) / (2 * w);
        let c = u < 0.25 ? 0xb8c8c4 : u < 0.7 ? 0x8a9a96 : 0x5e6c6a;
        if (ring) c = shade(c, 0.78);
        if ((j * 3 + i * 5) % 23 === 0) c = 0x5a7a5a; // mousse
        this.put(c, x + i, y - h + j);
      }
    }
    for (let j = 6; j < h - 4; j += 7) this.rect(0x2a3a3a, x - 1, y - h + j + 2, 2, 3);
    this.rect(0x6a7a76, x - w - 1, y - h - 1, 2 * w + 3, 2);
    for (let j = 0; j < 4; j++) this.rect(j % 2 ? 0x2e8a5a : 0x3aa86a, x - w + j, y - h - 2 - j, 2 * (w - j) + 1, 1);
    this.put(0xffe066, x, y - h - 6);
  }

  /** Petit nuage. */
  cloud(x: number, y: number, r: number): void {
    this.disc(0xc4d4e8, x, y, r * 1.5, 0.55);
    this.disc(0xe8f0fa, x - r * 0.4, y - r * 0.3, r * 1.1, 0.55);
    this.disc(0xffffff, x - r * 0.5, y - r * 0.5, r * 0.7, 0.55);
  }

  // ------------------------------------------------------------------ Sinnoh

  /** Arbre à miel : gros feuillage rond, tronc enduit de miel doré. */
  honeyTree(x: number, y: number, s = 1): void {
    this.rect(0x4a2e18, x - 1, y - Math.round(5 * s), 3, Math.round(5 * s));
    this.rect(0xf0b830, x - 1, y - Math.round(4 * s), 2, 2);
    this.disc(0x2e6a2a, x + 0.5, y - 9 * s, 5.4 * s, 0.85);
    this.disc(0x5aac4a, x, y - 9.5 * s, 4.6 * s, 0.8);
    this.disc(0x8ad86a, x - 1.5 * s, y - 11 * s, 2.2 * s, 0.8);
    this.put(0xffc0d8, x + 2, y - Math.round(8 * s));
    this.put(0xffe066, x - 3, y - Math.round(8 * s));
  }

  /** Massettes / roseaux au bord de l'eau. */
  reeds(x: number, y: number): void {
    for (const [dx, h] of [[-2, 5], [0, 7], [2, 6], [3, 4]]) {
      this.rect(0x4a8a3a, x + dx, y - h, 1, h);
      if (h > 4) this.rect(0x6a3e1e, x + dx, y - h, 1, 2);
    }
  }

  /** Entrée de mine : colline creusée, cadre de bois, rails qui en sortent. */
  mineEntrance(x: number, y: number): void {
    this.rect(0x0e0a08, x - 3, y - 6, 7, 6);
    this.rect(0x6a4422, x - 4, y - 7, 9, 1);
    this.rect(0x6a4422, x - 4, y - 7, 1, 7);
    this.rect(0x6a4422, x + 4, y - 7, 1, 7);
    this.rect(0x9a6a3a, x - 4, y - 7, 9, 1);
    for (let j = 0; j < 6; j++) {
      this.put(0x9a9aa8, x - 2 - Math.floor(j / 2), y + j);
      this.put(0x9a9aa8, x + 2 + Math.floor(j / 2), y + j);
      if (j % 2) this.rect(0x5a3a22, x - 2 - Math.floor(j / 2), y + j, 5 + j, 1);
    }
  }

  /** Wagonnet rempli de charbon. */
  minecart(x: number, y: number): void {
    this.rect(0x3a3a44, x - 3, y - 4, 7, 3);
    this.rect(0x6a6a78, x - 3, y - 4, 7, 1);
    this.rect(0x1a1614, x - 2, y - 5, 5, 1);
    this.put(0x22201e, x - 1, y - 6);
    this.put(0x1a1a20, x - 2, y - 1);
    this.put(0x1a1a20, x + 2, y - 1);
  }

  /** Éolienne blanche (mât, nacelle, trois pales). */
  turbine(x: number, y: number, h = 16): void {
    for (let j = 0; j < h; j++) {
      this.put(0xf4f6fa, x, y - j);
      this.put(0xb8bcc8, x + 1, y - j);
    }
    const hy = y - h;
    for (const a of [-Math.PI / 2 + 0.3, Math.PI / 6 + 0.3, (5 * Math.PI) / 6 + 0.3])
      for (let i = 1; i < Math.round(h * 0.45); i++) this.put(i > h * 0.38 ? 0xe84a3a : 0xffffff, x + Math.round(Math.cos(a) * i), hy + Math.round(Math.sin(a) * i));
    this.rect(0xd8dce4, x - 1, hy - 1, 3, 2);
  }

  /** Manoir gothique : toits pointus sombres, fenêtres éclairées. */
  mansion(x: number, y: number): void {
    this.rect(0x4a3e52, x - 11, y - 12, 23, 12);
    this.rect(0x342a3a, x + 8, y - 12, 4, 12);
    for (let j = 0; j < 6; j++) this.rect(j % 2 ? 0x2a1e30 : 0x3a2a42, x - 12 + j * 2, y - 13 - j, 25 - j * 4, 1);
    for (const sx of [-9, 9]) {
      this.rect(0x3e3448, x + sx - 2, y - 18, 5, 18);
      for (let j = 0; j < 7; j++) this.rect(0x2a1e30, x + sx - Math.max(0, 3 - Math.floor(j / 2)), y - 25 + j, Math.max(1, 1 + Math.floor(j / 2) * 2), 1);
      this.rect(0xffe066, x + sx, y - 15, 1, 2);
    }
    for (const wx of [-6, -3, 3, 6]) this.rect(wx === 3 ? 0x2a2030 : 0xffe066, x + wx, y - 9, 1, 2);
    this.rect(0x1a1420, x - 1, y - 4, 3, 4);
    this.rect(0x9a8ab8, x, y - 22, 1, 3);
  }

  /** Ponton de planches (largeur `w`). */
  boardwalk(x: number, y: number, w: number): void {
    for (let i = 0; i < w; i++) {
      this.put(i % 3 === 0 ? 0x6a4a2a : 0xa87a4a, x + i, y);
      this.put(0x5a3a1e, x + i, y + 1);
      if (i % 6 === 0) this.put(0x3a2414, x + i, y + 2);
    }
  }

  /** Mirador sur pilotis du marais. */
  lookout(x: number, y: number): void {
    for (const dx of [-3, 3]) this.rect(0x5a3a1e, x + dx, y - 10, 1, 10);
    for (let j = 0; j < 9; j += 3) this.rect(0x7a5a32, x - 3, y - 9 + j, 7, 1);
    this.rect(0xa87a4a, x - 5, y - 13, 11, 3);
    this.rect(0x6a4a2a, x - 5, y - 11, 11, 1);
    for (let j = 0; j < 4; j++) this.rect(j % 2 ? 0x8a7a3a : 0xb8a04a, x - 5 + j, y - 14 - j, 11 - j * 2, 1);
  }

  /** Colonnes Lances : anneau de colonnes blanches brisées au sommet d'un pic. */
  spearPillar(x: number, y: number): void {
    this.disc(0xb8b2c4, x, y, 7, 0.35);
    this.disc(0xe8e4f0, x - 0.5, y - 0.5, 6, 0.3);
    for (const [dx, dy, h] of [[-6, 0, 5], [-3, -1, 7], [3, -1, 6], [6, 0, 4], [-4, 2, 3], [5, 2, 5]]) {
      this.rect(0xffffff, x + dx, y + dy - h, 1, h);
      this.rect(0xb8b2c4, x + dx + 1, y + dy - h, 1, h);
    }
    this.put(0x9ac8ff, x - 1, y - 2);
    this.put(0xf0a8d8, x + 1, y - 2);
  }

  // ------------------------------------------------------------------ Unys

  /** Pylône blanc d'un pont suspendu et ses haubans (Pont Sagiciel). */
  bridgePylon(x: number, y: number, h = 18): void {
    this.rect(0xf4f6fa, x - 2, y - h, 1, h);
    this.rect(0xb8c0cc, x + 2, y - h, 1, h);
    this.rect(0xf4f6fa, x - 2, y - h, 5, 1);
    this.rect(0xf4f6fa, x - 2, y - Math.round(h * 0.55), 5, 1);
    this.put(0xe84a3a, x, y - h - 1);
    for (const s of [-1, 1]) for (let i = 1; i < 12; i++) this.put(0xc8d0dc, x + s * (2 + i), y - h + 1 + Math.round(i * (h - 3) / 11));
  }

  /** Tablier de pont (largeur `w`), avec garde-corps. */
  bridgeDeck(x: number, y: number, w: number): void {
    for (let i = 0; i < w; i++) {
      this.put(0x6a7280, x + i, y + 1);
      this.put(0xb6bec8, x + i, y);
      this.put(i % 3 ? 0xe8ecf2 : 0x9aa2ae, x + i, y - 1);
    }
  }

  /** Château ensablé : murs de grès, créneaux, porte noire. */
  sandCastle(x: number, y: number): void {
    this.rect(0x5a3a1a, x - 10, y - 12, 21, 12);
    this.rect(0xa06a38, x - 9, y - 9, 19, 9);
    this.rect(0x7a4e26, x + 7, y - 9, 3, 9);
    for (let i = -9; i <= 9; i += 3) this.rect(0xa06a38, x + i, y - 11, 2, 2);
    for (const sx of [-10, 9]) {
      this.rect(0x5a3a1a, x + sx - 1, y - 16, 5, 16);
      this.rect(0xb07840, x + sx, y - 14, 3, 14);
      this.rect(0xe0b070, x + sx, y - 14, 1, 14);
      this.rect(0xb07840, x + sx - 1, y - 15, 5, 1);
    }
    this.rect(0x1a1008, x - 2, y - 5, 5, 5);
    this.disc(0xe0a860, x - 4, y, 7, 0.3);
    this.disc(0xe0a860, x + 6, y, 6, 0.3);
  }

  /** Grande roue (rayon `r`). */
  ferrisWheel(x: number, y: number, r = 8): void {
    for (let j = 0; j < r + 2; j++) {
      this.put(0x4a5260, x - Math.round(j * 0.45), y - j);
      this.put(0x4a5260, x + Math.round(j * 0.45), y - j);
    }
    const cy = y - r - 2;
    for (let a = 0; a < 48; a++) {
      const t = (a / 48) * Math.PI * 2;
      this.put(0xd8dce4, x + Math.round(Math.cos(t) * r), cy + Math.round(Math.sin(t) * r));
    }
    for (let k = 0; k < 8; k++) {
      const t = (k / 8) * Math.PI * 2;
      for (let i = 2; i < r; i += 2) this.put(0xa8aebc, x + Math.round(Math.cos(t) * i), cy + Math.round(Math.sin(t) * i));
      this.rect([0xe84a3a, 0xffcb05, 0x4a9ae8, 0x6ac078][k % 4], x + Math.round(Math.cos(t) * r) - 1, cy + Math.round(Math.sin(t) * r), 2, 2);
    }
    this.put(0xffe066, x, cy);
  }

  /** Tour Céleste : tour de pierre pâle à étages, cloche au sommet. */
  celestialTower(x: number, y: number, h = 26): void {
    for (let j = 0; j < h; j++) {
      const half = 5 - Math.floor((j / h) * 3);
      this.rect(0xb0a8c2, x - half, y - j - 1, half * 2 + 1, 1);
      this.put(0xd8d2e4, x - half, y - j - 1);
      this.put(0x6a6280, x + half, y - j - 1);
      if (j % 7 === 6) this.rect(0x8a82a0, x - half - 1, y - j - 1, half * 2 + 3, 1);
    }
    for (const wy of [6, 13, 20]) this.rect(0x3a3450, x, y - wy, 1, 2);
    this.rect(0x8a82a0, x - 2, y - h - 4, 5, 3);
    this.rect(0xe8c040, x - 1, y - h - 3, 3, 2);
    this.put(0xffe9a0, x - 1, y - h - 3);
    this.rect(0x8a82a0, x, y - h - 6, 1, 2);
  }

  /** Gratte-ciel de Volucité (largeur `w`, hauteur `h`). */
  skyscraper(x: number, y: number, w: number, h: number, c = 0x8a94a8): void {
    this.rect(c, x, y - h, w, h);
    this.rect(shade(c, 0.7), x + w - 2, y - h, 2, h);
    this.rect(shade(c, 1.25), x, y - h, 1, h);
    for (let j = 3; j < h - 1; j += 3) for (let i = 1; i < w - 2; i += 2) this.put((i * 7 + j * 3) % 5 === 0 ? 0xffe9a0 : 0x5a7aa8, x + i, y - h + j);
    this.rect(shade(c, 0.6), x - 1, y - h - 1, w + 2, 1);
  }

  /** Tour Dragospire : tour ronde antique vert-de-gris, sommet effondré. */
  dragonspire(x: number, y: number, h = 30): void {
    for (let j = 0; j < h; j++) {
      const half = 6 - Math.floor(j / 12);
      for (let i = -half; i <= half; i++) this.put(i < -half + 2 ? 0x8aa8a0 : i > half - 2 ? 0x3a524a : (j + Math.abs(i) * 2) % 6 === 0 ? 0x4a6a60 : 0x628278, x + i, y - j - 1);
      if (j % 8 === 7) this.rect(0x2e403a, x - half, y - j - 1, half * 2 + 1, 1);
    }
    // sommet brisé
    for (const [dx, hh] of [[-4, 3], [-2, 1], [1, 4], [3, 2]]) this.rect(0x628278, x + dx, y - h - hh, 2, hh);
    for (const wy of [8, 16, 24]) this.rect(0x14201c, x - 1, y - wy, 2, 3);
    for (let j = 4; j < h; j += 5) this.put(0x4a8a3a, x - 5 + (j % 3), y - j);
  }
}

/** Tourbillon sur l'eau : spirale d'écume à deux bras autour d'un œil sombre (aplati). */
function whirl(put: Put, cx: number, cy: number, r: number): void {
  const ry = r * 0.5;
  for (let y = Math.floor(-ry); y <= Math.ceil(ry); y++)
    for (let x = Math.floor(-r); x <= Math.ceil(r); x++) {
      const d = (x / r) ** 2 + (y / ry) ** 2;
      if (d > 1) continue;
      const rr = Math.sqrt(d) * r;
      const a = Math.atan2(y / 0.5, x);
      const f = (((a - rr * 0.7) / Math.PI) % 1 + 1) % 1;
      let c: number | null = d < 0.3 ? 0x1e568e : d < 0.75 ? 0x2a6aa8 : null;
      if (rr < 1.3) c = 0x0e2c50;
      else if (f < 0.24 * (1.3 - d * 0.6)) c = f < 0.11 ? 0xeefaff : 0xa8daf4;
      if (c !== null) put(c, cx + x, cy + y);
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
      d.lab(50, 38);
      d.house(36, 52, 0x3a7ad8);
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
      d.iceCave(74, 36);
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
      d.safariGate(50, 40);
      d.disc(0x3a8ac0, 34, 47, 4, 0.45);
      d.disc(0x6ac0e8, 33.5, 46.5, 2.6, 0.4);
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
      d.bigMountain(48, 50, 24, 36, [0xa89cc4, 0x7a7098, 0x524a6e, 0x2a2440]);
      d.moonStone(44, 34);
      d.moonStone(66, 54);
      d.moonStone(28, 54);
      d.moonStone(34, 56);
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
      d.house(24, 52, 0xd84a3a);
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
      d.hauntedTower(48, 46, 1.15);
      d.grave(26, 48);
      d.grave(33, 53);
      d.grave(66, 52);
      d.grave(73, 47);
      d.pine(20, 54, 8, [0x2a2038, 0x3a2e4e, 0x524468]);
      d.pine(80, 55, 8, [0x2a2038, 0x3a2e4e, 0x524468]);
    },
  },
  antre: {
    ground: [0xa89a80, 0x8a7c64, 0x6e624e],
    rim: 0xd0c4a8,
    cliff: [0x5e5242, 0x463c30, 0x30281e],
    seed: 83,
    floor: (put, on) => {
      // chemin de pierre qui monte jusqu'à la porte, en lacets
      for (let t = 0; t < 1; t += 0.008) {
        const x = Math.round(48 + Math.sin(t * Math.PI * 3) * 16 * (1 - t));
        const y = Math.round(62 - t * 16);
        for (const dx of [0, 1, 2]) if (on(x + dx, y)) put((x + y) % 4 ? 0xd0c4a8 : 0xb8ac90, x + dx, y);
      }
    },
    decor: (d) => {
      const rock = [0xc0b49c, 0x9a8c74, 0x6a5e4c, 0x3a3228];
      d.bigMountain(48, 44, 20, 26, rock);
      d.victoryGate(48, 46);
      d.boulder(24, 50, 3);
      d.boulder(72, 52, 3.5);
      d.boulder(66, 58, 2.5);
      d.boulder(30, 58, 2.5);
      // fanions de la Ligue sur l'épaule de la montagne
      for (const fx of [36, 62]) {
        d.rect(0x3a2a10, fx, 30, 1, 6);
        d.rect(0x7e57c2, fx + 1, 30, 3, 2);
      }
    },
  },
  // ------------------------------------------------------------------ Johto
  bois_chenes: {
    ground: [0x4a9a42, 0x377f36, 0x28652c],
    rim: 0x7ac45a,
    cliff: [0x6a4a2a, 0x523820, 0x3a2614],
    seed: 101,
    floor: (put, on, rng) => {
      // sous-bois sombre et feuilles mortes ; clairière plus claire au centre
      for (let k = 0; k < 60; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 3 ? 0x24582a : 0xa8742c, x, y);
      }
      for (let y = 40; y < 54; y++) for (let x = 36; x < 62; x++) if (on(x, y) && ((x - 48) / 12) ** 2 + ((y - 47) / 6) ** 2 < 1 && (x + y) % 2) put(0x5aaa4a, x, y);
    },
    decor: (d, rng) => {
      // forêt dense en couronne, clairière au centre avec le petit sanctuaire de Celebi
      const oaks: [number, number][] = [
        [14, 46], [20, 39], [28, 35], [37, 32], [47, 31], [58, 32], [67, 35], [75, 39], [82, 45],
        [19, 52], [27, 57], [37, 61], [60, 61], [70, 57], [78, 52], [30, 44], [66, 44],
      ];
      const items: [number, () => void][] = oaks.map(([x, y]) => [y, () => d.oak(x, y)]);
      items.push([47, () => d.shrine(48, 47)]);
      items.sort((a, b) => a[0] - b[0]);
      for (const [, draw] of items) draw();
      d.flowers(48, 51, rng, 5, [0xff8ab0, 0xffffff, 0x8ad85a]);
    },
  },
  iles_tourbillon: {
    ground: [0xa8aeb8, 0x8a909c, 0x6e7480],
    rim: 0xd0d6de,
    cliff: [0x5e6670, 0x464c56, 0x30343c],
    seed: 113,
    cliffH: 5,
    // îlots rocheux au milieu des tourbillons
    shape: islets([[46, 42, 14], [72, 52, 9], [22, 50, 8], [52, 61, 5], [78, 34, 5]]),
    floor: (put, on, rng) => {
      for (let k = 0; k < 50; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 4 ? 0x5e6670 : 0x6a9a5a, x, y);
      }
    },
    decor: (d) => {
      // entrée de grotte sur le grand îlot, aiguilles rocheuses sur les autres
      d.mountain(46, 42, 11, 12, false, [0x9aa2ac, 0x5e6670, 0, 0]);
      d.mountain(52, 42, 6, 8, false, [0x9aa2ac, 0x5e6670, 0, 0]);
      d.disc(0x0e141c, 46, 39, 2.6, 1);
      d.rect(0x0e141c, 44, 39, 5, 3);
      d.rect(0x3a9ae8, 44, 41, 5, 1);
      d.seaStack(72, 50, 10);
      d.seaStack(77, 53, 6);
      d.seaStack(22, 48, 8);
      d.seaStack(78, 33, 6);
      d.rock(52, 61, 2, [0x3a424c, 0x5e6670, 0x9aa2ac]);
      d.rock(36, 46, 2, [0x3a424c, 0x5e6670, 0x9aa2ac]);
    },
    water: (put) => {
      for (const [x, y, r] of [[11, 34, 9], [87, 46, 8], [32, 69, 9], [72, 69, 7], [62, 25, 7]]) whirl(put, x, y, r);
    },
  },
  ruines_alpha: {
    ground: [0xe4cc8a, 0xd0b070, 0xb89858],
    rim: 0xf8ecc0,
    cliff: [0xb08a50, 0x8a6a3a, 0x6a4e2a],
    seed: 127,
    floor: (put, on, rng) => {
      // esplanade dallée devant le temple
      for (let y = 40; y < 58; y++)
        for (let x = 28; x < 70; x++) {
          if (!on(x, y) || ((x - 48) / 19) ** 2 + ((y - 49) / 7.5) ** 2 > 1) continue;
          put((x + (Math.floor(y / 3) % 2) * 2) % 5 === 0 || y % 3 === 0 ? 0xb4a88c : (x * 3 + y) % 7 === 0 ? 0xd8ccb0 : 0xc8bca0, x, y);
        }
      for (let k = 0; k < 30; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y) && ((x - 48) / 19) ** 2 + ((y - 49) / 7.5) ** 2 > 1) put(k % 2 ? 0x9aa850 : 0xb8945a, x, y);
      }
    },
    decor: (d) => {
      d.temple(48, 41);
      d.column(30, 45, 9);
      d.column(66, 45, 9);
      d.column(24, 53, 5, true);
      d.column(73, 53, 6, true);
      d.column(38, 58, 4, true);
      d.rock(60, 58, 2, SAND_ROCK);
      d.rock(18, 46, 2, SAND_ROCK);
      d.rect(0xc8bca0, 56, 57, 4, 2);
      d.rect(0xf0e4c8, 56, 57, 4, 1);
    },
  },
  ferme: {
    ground: [0x9ad85a, 0x7cc04a, 0x62a83e],
    rim: 0xc8f090,
    cliff: [0x9a6a3e, 0x7a5030, 0x5a3820],
    seed: 131,
    floor: (put, on) => {
      // chemin de terre jusqu'à la grange
      for (let t = 0; t < 1; t += 0.01) {
        const x = Math.round(46 + Math.sin(t * Math.PI * 1.5) * 4);
        const y = Math.round(64 - t * 20);
        for (const [dx, dy] of [[0, 0], [1, 0], [2, 0]]) if (on(x + dx, y + dy)) put(0xd8b878, x + dx, y + dy);
      }
      for (let y = 0; y < 76; y++) for (let x = 0; x < 96; x++) if (on(x, y) && (x + y * 3) % 17 === 0) put(0xffe066, x, y);
    },
    decor: (d, rng) => {
      d.silo(59, 41);
      d.barn(45, 43);
      d.fence(16, 52, 19);
      d.fence(61, 55, 19);
      d.hay(30, 45);
      d.hay(34, 47);
      d.hay(68, 47);
      d.cow(24, 58);
      d.cow(31, 55, -1);
      d.cow(70, 61, -1);
      d.tree(16, 46);
      d.tree(78, 46);
      d.flowers(58, 60, rng, 5);
    },
  },
  tour_cendree: {
    ground: [0x948272, 0x7a6a5c, 0x625448],
    rim: 0xb4a290,
    cliff: [0x5a4636, 0x46362a, 0x30241c],
    seed: 137,
    floor: (put, on, rng) => {
      for (let k = 0; k < 70; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 7 === 0 ? 0xff7a1a : k % 2 ? 0x9a948e : 0x3a2c24, x, y);
      }
    },
    decor: (d) => {
      // pagode calcinée et fumante
      d.pagoda(48, 45, 3, [0x2a1c16, 0x9a948e, 0x5e5852, 0xff7a1a], true, 11);
      d.disc(0x6a625e, 46, 19, 2.6);
      d.disc(0x8a8480, 49, 13, 3.2);
      d.disc(0xa8a29c, 47, 7, 2.8);
      d.deadTree(24, 48, 0x2a1c16);
      d.deadTree(72, 47, 0x2a1c16);
      d.deadTree(66, 57, 0x2a1c16);
      d.rect(0x2a1c16, 30, 52, 1, 5);
      d.rect(0x2a1c16, 34, 55, 1, 4);
      d.rect(0xff7a1a, 30, 52, 1, 1);
      d.pine(18, 56, 7, [0x2a2a1e, 0x3e3a2a, 0x5a5440]);
      d.pine(80, 54, 8, [0x2a2a1e, 0x3e3a2a, 0x5a5440]);
    },
  },
  mont_argente: {
    ground: [0xc8d0dc, 0xa8b0be, 0x8a92a2],
    rim: 0xeef2f8,
    cliff: [0x7a8292, 0x5e6676, 0x444a58],
    seed: 139,
    floor: (put, on, rng) => {
      for (let k = 0; k < 50; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 3 ? 0xffffff : 0x6e7686, x, y);
      }
    },
    decor: (d) => {
      const silver = [0xb8c0cc, 0x7e8696, 0xffffff, 0xd0d8e4];
      d.mountain(30, 48, 9, 15, true, silver);
      d.mountain(66, 47, 10, 17, true, silver);
      d.mountain(48, 46, 17, 34, true, silver);
      d.pine(18, 54, 8, [0x2a4a4a, 0x3a6a6a, 0xe8f2f8]);
      d.pine(24, 58, 7, [0x2a4a4a, 0x3a6a6a, 0xe8f2f8]);
      d.pine(78, 54, 8, [0x2a4a4a, 0x3a6a6a, 0xe8f2f8]);
      d.rock(62, 58, 2, [0x5e6676, 0x9aa2b0, 0xffffff]);
      d.rock(36, 58, 2, [0x5e6676, 0x9aa2b0, 0xffffff]);
    },
  },
  tour_carillon: {
    ground: [0xe8b058, 0xd09440, 0xb07830],
    rim: 0xf8dc98,
    cliff: [0x9a6a3e, 0x7a5030, 0x5a3820],
    seed: 149,
    floor: (put, on, rng) => {
      // feuilles d'érable tombées et allée de pierre
      for (let k = 0; k < 60; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put([0xd8401c, 0xf07a1a, 0xc0301c][k % 3], x, y);
      }
      for (let y = 46; y < 66; y++) for (const x of [47, 48, 49]) if (on(x, y)) put(y % 2 ? 0xc8bca0 : 0xa89c84, x, y);
    },
    decor: (d) => {
      const maple = [0x7a2010, 0xc0301c, 0xf07a1a, 0xffc04a];
      d.tree(20, 46, maple);
      d.tree(28, 52, maple);
      d.tree(70, 44, [0x8a4a10, 0xd87a1a, 0xf0b030, 0xfff080]);
      d.tree(77, 50, maple);
      d.tree(34, 41, [0x8a4a10, 0xd87a1a, 0xf0b030, 0xfff080]);
      d.pagoda(48, 45, 5, [0xd8a040, 0xf0c040, 0xb08020, 0xc8302a], false, 10);
      d.lantern(42, 56);
      d.lantern(55, 56);
      d.lantern(64, 52);
    },
  },
  grotte_glace: {
    ground: [0xd8ecf8, 0xb8d8f0, 0x98c0e0],
    rim: 0xf4fbff,
    cliff: [0x8ab8d8, 0x6a98c0, 0x4a78a0],
    seed: 151,
    floor: (put, on, rng) => {
      // fissures dans la glace bleue
      for (let k = 0; k < 8; k++) {
        let x = Math.floor(18 + rng() * 60);
        let y = Math.floor(38 + rng() * 20);
        for (let s = 0; s < 6; s++) {
          if (on(x, y)) put(0x8ab8d8, x, y);
          x += rng() < 0.5 ? 1 : -1;
          y += rng() < 0.5 ? 1 : 0;
        }
      }
    },
    decor: (d) => {
      const ice = [0x4a8ac0, 0x9ad4f4, 0xeaf8ff];
      d.mountain(36, 46, 9, 12, true, [0xc8e4f8, 0x6a98c0, 0xffffff, 0xa8d0ec]);
      d.mountain(62, 46, 10, 14, true, [0xc8e4f8, 0x6a98c0, 0xffffff, 0xa8d0ec]);
      d.iceCave(48, 47);
      d.crystal(26, 50, 9, ice);
      d.crystal(30, 53, 6, ice);
      d.crystal(70, 50, 10, ice);
      d.crystal(74, 54, 6, ice);
      d.pine(18, 50, 8, [0x2a4a5a, 0x3a6a7a, 0xffffff]);
      d.pine(80, 48, 8, [0x2a4a5a, 0x3a6a7a, 0xffffff]);
      d.rock(60, 58, 2, [0x6a98c0, 0xb0d4ec, 0xffffff]);
    },
  },

  // ------------------------------------------------------------------ Hoenn
  foret_tropicale: {
    ground: [0x5ad05a, 0x3ab048, 0x2a9038],
    rim: 0xa0f080,
    cliff: [0x8a6a3e, 0x6a5030, 0x4a3820],
    seed: 163,
    floor: (put, on) => {
      // rivière qui serpente jusqu'au bord de la falaise
      for (let t = 0; t < 1; t += 0.005) {
        const x = Math.round(54 + t * 12 + Math.sin(t * Math.PI * 3) * 3);
        const y = Math.round(40 + t * 26);
        for (const dx of [0, 1, 2]) if (on(x + dx, y)) put(dx === 1 && Math.round(t * 200) % 5 === 0 ? 0xffffff : 0x4ab0f0, x + dx, y);
      }
    },
    decor: (d, rng, on) => {
      // cascade : là où la rivière quitte l'île
      let fx = 66;
      let fy = 60;
      for (let t = 0; t < 1; t += 0.005) {
        const x = Math.round(54 + t * 12 + Math.sin(t * Math.PI * 3) * 3);
        const y = Math.round(40 + t * 26);
        if (on(x, y)) {
          fx = x;
          fy = y;
        }
      }
      d.waterfall(fx, fy + 1, 7);
      const trees: [number, number, number][] = [[18, 46, 7], [26, 40, 9], [36, 37, 10], [46, 35, 11], [72, 40, 9], [80, 46, 7], [24, 54, 6], [40, 50, 8], [78, 56, 6]];
      for (const [x, y, h] of trees.sort((a, b) => a[1] - b[1])) d.jungleTree(x, y, h);
      d.palm(32, 60, 1);
      d.palm(58, 64, -1);
      d.fern(30, 48);
      d.fern(62, 50);
      d.fern(48, 58);
      d.flowers(38, 56, rng, 5, [0xff4a6a, 0xffa0c8, 0xffe066]);
    },
  },
  fonds_marins: {
    ground: [0xf4e8c0, 0xe8d4a0, 0xd0b880],
    rim: 0xfff8e0,
    cliff: [0xc8a870, 0xa88a58, 0x806840],
    seed: 167,
    cliffH: 2,
    // atoll : bancs de sable en anneau autour d'un lagon où l'on plonge
    shape: islets([[48, 34, 10], [26, 42, 8], [72, 42, 8], [32, 56, 6], [64, 56, 6]], 0.5),
    decor: (d) => {
      d.palm(46, 34, 1);
      d.palm(25, 42, -1);
      d.palm(74, 42, 1);
      d.coral(30, 56, 0xf06a8a);
      d.coral(64, 56, 0xf0a040);
      d.rock(52, 36, 2, [0x8a7a5a, 0xc8b080, 0xf0e0b0]);
    },
    water: (put, rng) => {
      // récif de corail sous l'eau du lagon, et bouée de plongée
      for (let x = 30; x < 68; x++)
        for (let y = 40; y < 58; y++) {
          const k = ((x - 48) / 15) ** 2 + ((y - 48) / 6) ** 2;
          if (k < 1) put(k < 0.45 ? 0x1e5aa8 : (x + y) % 2 ? 0x2a74c0 : 0x3a8ad0, x, y);
        }
      for (const [cx, cy] of [[38, 45], [58, 45], [36, 52], [60, 52], [47, 55]])
        for (let k = 0; k < 7; k++) {
          const c = [0xf06a8a, 0xf0a040, 0xb070e0, 0xff8ab0][(k + cx) % 4];
          const x = cx + Math.round((rng() - 0.5) * 6);
          const y = cy + Math.round((rng() - 0.5) * 3);
          put(c, x, y);
          put(shade(c, 0.7), x, y + 1);
        }
      const d = new Decor(put);
      d.buoy(48, 52);
      d.boat(80, 60, -1);
    },
  },
  desert_tempete: {
    ground: [0xf0a060, 0xd8844a, 0xb86a38],
    rim: 0xffc890,
    cliff: [0xa85a30, 0x8a4424, 0x6a3018],
    seed: 173,
    floor: (put, on) => {
      // traînées de vent
      for (let y = 30; y < 66; y += 3)
        for (let x = 10; x < 88; x++) if (on(x, y) && (x * 5 + y * 7) % 23 < 6) put(0xffc890, x, y + Math.floor((x % 12) / 6));
    },
    decor: (d) => {
      const red = [0xc86a3c, 0x8a3e22, 0xffffff, 0xffffff];
      // butte de grès rouge à sommet plat, prise dans un tourbillon de sable
      for (let j = 0; j < 14; j++) {
        const half = 7 + Math.round(j * 0.55);
        for (let i = -half; i <= half; i++) d.rect(j === 0 ? 0xd8804a : j % 4 === 3 ? 0x6a2a14 : i < -half / 3 ? 0xb05a34 : i > half / 2 ? 0x6a2a14 : 0x8a3e22, 46 + i, 31 + j, 1, 1);
      }
      d.mountain(60, 46, 6, 9, false, red);
      d.sandstorm(48, 40, 26);
      d.cactus(24, 50, 6);
      d.cactus(72, 54, 7);
      d.deadTree(66, 46, 0x6a3018);
      d.rock(30, 56, 2, [0x6a3018, 0xa85a30, 0xe8905a]);
      d.rock(78, 46, 2, [0x6a3018, 0xa85a30, 0xe8905a]);
      d.rect(0xf4ead8, 58, 58, 5, 1);
      d.rect(0xf4ead8, 59, 57, 1, 1);
      d.rect(0xf4ead8, 61, 57, 1, 1);
    },
  },
  lavandia: {
    ground: [0x6a7484, 0x566070, 0x444c5c],
    rim: 0x9aa4b4,
    cliff: [0x4a5262, 0x3a4250, 0x2a303c],
    seed: 179,
    cliffH: 5,
    // plateforme industrielle rectangulaire, à moitié noyée
    shape: (x, y, grow) => {
      const dx = Math.max(0, Math.abs(x + 0.5 - 46) - 30 - grow);
      const dy = Math.max(0, Math.abs(y + 0.5 - 44) - 11 - grow);
      return dx * dx + dy * dy <= 16 + grow * 4;
    },
    floor: (put, on) => {
      for (let y = 0; y < 76; y++)
        for (let x = 0; x < 96; x++) {
          if (!on(x, y)) continue;
          if (x % 10 === 0 || y % 7 === 0) put(0x3a4250, x, y);
          // partie inondée à droite : eau sombre et reflets néon
          if (x > 56 + Math.sin(y * 0.6) * 3 && y > 38) put(y % 4 === 1 && (x * 5 + y) % 9 < 3 ? 0x3ae0f0 : y % 4 === 3 && (x * 3 + y) % 11 < 2 ? 0xe05ae0 : (x + y) % 2 ? 0x1e3a5a : 0x22405e, x, y);
          if (y === 58 && x < 56) put(x % 4 < 2 ? 0xffd600 : 0x1a1a1a, x, y);
        }
    },
    decor: (d) => {
      d.powerStation(36, 46);
      d.tank(56, 40);
      d.tank(64, 38);
      d.pylon(20, 52);
      d.pylon(72, 46);
      d.rect(0x2a303c, 46, 41, 8, 1);
      d.rect(0x8a94a4, 46, 40, 8, 1);
    },
  },
  mont_chimnee: {
    ground: [0xb8b4b0, 0x9a9692, 0x7e7a76],
    rim: 0xe0dcd8,
    cliff: [0x5a5452, 0x46403e, 0x302a2a],
    seed: 181,
    floor: (put, on, rng) => {
      for (let k = 0; k < 60; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 3 ? 0xd8d4d0 : 0x4a4442, x, y);
      }
    },
    decor: (d) => {
      d.volcano(46, 46, true);
      d.hotSpring(70, 54);
      d.deadTree(24, 50, 0x3a3032);
      d.deadTree(76, 46, 0x3a3032);
      d.rock(30, 56, 3, DARK_ROCK);
      d.rock(60, 60, 2, DARK_ROCK);
      d.rock(18, 46, 2, DARK_ROCK);
    },
  },
  chute_meteore: {
    ground: [0x8a8ea8, 0x70748e, 0x585c74],
    rim: 0xb8bcd4,
    cliff: [0x4a4e66, 0x383c52, 0x262a3c],
    seed: 191,
    floor: (put, on, rng) => {
      for (let k = 0; k < 30; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 2 ? 0x9a7af0 : 0x4a4e66, x, y);
      }
      // ruisseau de la cascade
      for (let y = 46; y < 70; y++) for (const dx of [0, 1]) if (on(40 + dx + Math.round(Math.sin(y * 0.4)), y)) put(0x4ab0f0, 40 + dx + Math.round(Math.sin(y * 0.4)), y);
    },
    decor: (d) => {
      d.mountain(42, 44, 14, 20, false, [0x7a7e98, 0x4a4e66, 0, 0]);
      d.disc(0x14141e, 42, 38, 3, 0.9);
      d.waterfall(40, 33, 12, 3);
      d.crater(64, 50, 8);
      d.crystal(24, 50, 8, [0x6a4ad0, 0x9a7af0, 0xe8e0ff]);
      d.crystal(28, 53, 5, [0x6a4ad0, 0x9a7af0, 0xe8e0ff]);
      d.crystal(76, 54, 7, [0x4a6ad8, 0x8ab8ff, 0xe8f0ff]);
      d.rock(54, 60, 2, [0x262a3c, 0x4a4e66, 0x8a8ea8]);
    },
  },
  mont_memoria: {
    ground: [0xa8b498, 0x8a9a7e, 0x707e66],
    rim: 0xd0dcc0,
    cliff: [0x6a6a7a, 0x52525e, 0x3a3a46],
    seed: 193,
    floor: (put, on, rng) => {
      for (let k = 0; k < 40; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 3 ? 0x5e7a52 : 0xd8c8f0, x, y);
      }
    },
    decor: (d) => {
      d.mountain(48, 44, 15, 26, false, [0x9a94a8, 0x6a6478, 0, 0]);
      d.mist(46, 30, 12);
      d.mist(50, 36, 16);
      for (const [x, y] of [[24, 48], [30, 52], [36, 56], [62, 56], [68, 52], [74, 48], [44, 60], [54, 60]]) d.grave(x, y);
      d.candle(27, 50);
      d.candle(71, 50);
      d.candle(49, 61);
      d.pine(16, 52, 8, [0x2a3038, 0x3a4450, 0x52606c]);
      d.pine(82, 50, 8, [0x2a3038, 0x3a4450, 0x52606c]);
      d.mist(30, 58, 8);
      d.mist(70, 60, 9);
    },
  },
  pilier_celeste: {
    ground: [0xa8b8b4, 0x8a9a96, 0x6e7e7a],
    rim: 0xd0dcd8,
    cliff: [0x6a7a76, 0x52605c, 0x3a4644],
    seed: 197,
    cliffH: 10,
    // rocher suspendu au-dessus des nuages, d'où s'élève la tour
    shape: islets([[48, 50, 22]], 0.45),
    decor: (d) => {
      d.skyPillar(48, 52, 40, 6);
      d.column(30, 53, 5, true, [0x52605c, 0x8a9a96, 0xc8d4d0]);
      d.column(66, 53, 6, true, [0x52605c, 0x8a9a96, 0xc8d4d0]);
      d.rock(36, 56, 2, [0x52605c, 0x8a9a96, 0xc8d4d0]);
      d.rock(62, 57, 2, [0x52605c, 0x8a9a96, 0xc8d4d0]);
      d.fern(26, 50);
    },
    clouds: [[16, 62, 5], [26, 68, 6], [42, 72, 5], [58, 71, 6], [72, 66, 6], [82, 58, 5], [10, 54, 4], [88, 50, 4], [20, 30, 3], [80, 24, 3]],
  },

  // ------------------------------------------------------------------ Sinnoh
  pres_floraville: {
    ground: [0x8ad868, 0x70c054, 0x58a844],
    rim: 0xc8f4a0,
    cliff: [0x9a6a3e, 0x7a5030, 0x5a3820],
    seed: 211,
    floor: (put, on, rng) => {
      // tapis de fleurs roses, jaunes et blancs
      for (const [cx, cy, rx, cols] of [[28, 50, 12, [0xf08ab8, 0xffc0d8]], [68, 52, 11, [0xffe066, 0xfff4b0]], [48, 60, 9, [0xffffff, 0xf0e8f8]], [24, 38, 7, [0xffe066, 0xfff4b0]], [74, 40, 7, [0xf08ab8, 0xffc0d8]]] as const)
        for (let y = cy - 6; y <= cy + 6; y++)
          for (let x = cx - rx; x <= cx + rx; x++)
            if (on(x, y) && ((x - cx) / rx) ** 2 + ((y - cy) / (rx * 0.45)) ** 2 <= 1 && rng() < 0.7) put(cols[(x + y) % 2], x, y);
    },
    decor: (d) => {
      d.honeyTree(48, 45, 1.8);
      d.honeyTree(20, 46);
      d.honeyTree(78, 47);
      d.tree(32, 40);
      d.tree(66, 40);
    },
  },
  lac_verite: {
    ground: [0x9ad87a, 0x7cc060, 0x62a84a],
    rim: 0xd0f4b0,
    cliff: [0x8a7a5a, 0x6a5c44, 0x4a4030],
    seed: 223,
    cliffH: 5,
    // rive en anneau autour du lac
    shape: (x, y, grow) => {
      const ox = (x + 0.5 - 48) / (38 + grow);
      const oy = (y + 0.5 - 46) / (18 + grow * 0.6);
      const ix = (x + 0.5 - 48) / Math.max(1, 17 - grow);
      const iy = (y + 0.5 - 45) / Math.max(1, 7.5 - grow * 0.6);
      return ox * ox + oy * oy <= 1 && ix * ix + iy * iy > 1;
    },
    decor: (d) => {
      for (const [x, y] of [[16, 44], [24, 37], [72, 37], [80, 44]]) d.pine(x, y, 9, [0x1e5a3a, 0x2e7a4a, 0x4a9a5a]);
      for (const [x, y] of [[30, 56], [64, 58], [44, 37], [56, 36]]) d.reeds(x, y);
      d.rock(20, 54, 2);
      d.rock(76, 54, 2);
    },
    water: (put) => {
      // lac clair au centre et petit îlot à la grotte du gardien
      for (let y = 36; y < 55; y++)
        for (let x = 30; x < 67; x++) {
          const k = ((x + 0.5 - 48) / 15) ** 2 + ((y + 0.5 - 45) / 6.4) ** 2;
          if (k < 1) put(k < 0.5 ? 0x3a98c0 : (x + y) % 2 ? 0x4ab0d0 : 0x5ab8d8, x, y);
        }
      const d = new Decor(put);
      d.disc(0x16202e, 48, 45, 6.2, 0.55);
      d.disc(0x6a5c44, 48, 45.5, 5.4, 0.5);
      d.disc(0x8a8a7a, 48, 44, 5, 0.6);
      d.disc(0xb0b0a0, 47, 42.6, 3.6, 0.6);
      d.rect(0x0e1418, 47, 43, 3, 3);
      d.rect(0xf0a8d8, 48, 43, 1, 1);
      for (const i of [-7, -6, 6, 7]) d.rect(0xeafcff, 48 + i, 47, 1, 1);
    },
  },
  mine_charbourg: {
    ground: [0xa89478, 0x8e7c62, 0x74644e],
    rim: 0xd0bc9c,
    cliff: [0x6a5844, 0x524434, 0x3a3026],
    seed: 227,
    floor: (put, on, rng) => {
      for (let k = 0; k < 50; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 3 ? 0x2a2420 : 0x5e4e3c, x, y);
      }
      // rails jusqu'au bord de l'île
      for (let x = 50; x < 84; x++)
        if (on(x, 52)) {
          put(0x9a9aa8, x, 52);
          put(0x9a9aa8, x, 55);
          if (x % 3 === 0) for (let j = 52; j <= 55; j++) put(0x5a3a22, x, j);
        }
    },
    decor: (d) => {
      d.mountain(42, 50, 16, 18, false, [0x8a7a62, 0x5e5040, 0, 0]);
      d.mineEntrance(44, 48);
      // tapis roulant vers la tour de chargement
      for (let i = 0; i < 16; i++) {
        d.rect(0x3a3a44, 54 + i, 44 - Math.floor(i * 0.5), 1, 1);
        d.rect(i % 2 ? 0x1a1614 : 0x5a5a6a, 54 + i, 43 - Math.floor(i * 0.5), 1, 1);
      }
      d.rect(0x6a4422, 70, 30, 6, 14);
      d.rect(0x9a6a3a, 70, 30, 6, 1);
      d.rect(0x3a3a44, 69, 28, 8, 3);
      d.minecart(62, 53);
      d.minecart(76, 54);
      d.rock(22, 54, 3, [0x1a1614, 0x3a3430, 0x6a6a7a]);
      d.rock(28, 58, 2, [0x1a1614, 0x3a3430, 0x6a6a7a]);
    },
  },
  eoliennes: {
    ground: [0x8ad868, 0x6ac050, 0x52a040],
    rim: 0xc0f0a0,
    cliff: [0x8a6a3e, 0x6a5030, 0x4a3820],
    seed: 229,
    floor: (put, on) => {
      // herbes couchées par le vent
      for (let y = 30; y < 66; y += 2)
        for (let x = 10; x < 88; x++) if (on(x, y) && (x * 7 + y * 5) % 19 < 3) put(0xb8f08a, x, y);
    },
    decor: (d, rng) => {
      d.mountain(30, 48, 12, 8, false, [0x7acc5c, 0x5aa846, 0, 0]);
      d.mountain(64, 46, 14, 9, false, [0x7acc5c, 0x5aa846, 0, 0]);
      d.turbine(30, 40, 20);
      d.turbine(64, 37, 22);
      d.turbine(48, 46, 18);
      d.rock(20, 56, 2);
      d.flowers(72, 58, rng, 4, [0xffe066]);
    },
  },
  vieux_chateau: {
    ground: [0x6a6a58, 0x56564a, 0x44443a],
    rim: 0x8a8a78,
    cliff: [0x4a4a42, 0x3a3a34, 0x2a2a26],
    seed: 233,
    floor: (put, on, rng) => {
      for (let k = 0; k < 40; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 2 ? 0x3a3a30 : 0x7a6a8a, x, y);
      }
    },
    decor: (d) => {
      for (const [x, y] of [[18, 46], [26, 40], [72, 40], [80, 46], [24, 56], [74, 56]]) d.deadTree(x, y, 0x2a2026);
      d.mansion(48, 45);
      for (let x = 34; x <= 62; x += 2) d.rect(0x2a2026, x, 52, 1, 3);
      d.rect(0x2a2026, 34, 53, 29, 1);
      d.grave(36, 58);
      d.grave(60, 58);
    },
  },
  grand_marais: {
    ground: [0x8a8a52, 0x6e7040, 0x585a34],
    rim: 0xb0b07a,
    cliff: [0x5a4a30, 0x463a26, 0x30281a],
    seed: 239,
    floor: (put, on) => {
      // flaques de boue et d'eau trouble
      for (const [cx, cy, r] of [[30, 52, 8], [62, 56, 7], [70, 42, 5], [40, 42, 5]])
        for (let y = cy - 4; y <= cy + 4; y++)
          for (let x = cx - r; x <= cx + r; x++) {
            const k = ((x - cx) / r) ** 2 + ((y - cy) / (r * 0.45)) ** 2;
            if (on(x, y) && k <= 1) put(k > 0.7 ? 0x4a3e28 : (x + y) % 3 === 0 ? 0x8a8a5a : 0x5a5a3a, x, y);
          }
    },
    decor: (d) => {
      d.boardwalk(22, 47, 22);
      d.boardwalk(44, 47, 1);
      d.boardwalk(50, 50, 24);
      for (let j = 47; j <= 50; j++) d.boardwalk(44, j, 7);
      d.lookout(68, 46);
      for (const [x, y] of [[20, 54], [36, 58], [56, 60], [78, 54], [28, 42], [60, 40]]) d.reeds(x, y);
      d.rect(0x5a4228, 36, 37, 9, 2);
      d.rect(0x8a6a42, 36, 37, 9, 1);
      for (const [x, y] of [[30, 38], [62, 34], [74, 50], [24, 49]]) d.rect(0xe8ff8a, x, y, 1, 1);
    },
  },
  frimapic: {
    ground: [0xf4f8ff, 0xdce8f4, 0xc0d0e4],
    rim: 0xffffff,
    cliff: [0x8a9ab0, 0x6a7a90, 0x4a5870],
    seed: 241,
    floor: (put, on) => {
      // traces de pas dans la neige
      for (let i = 0; i < 18; i++) {
        const x = 24 + i * 3;
        const y = 58 - Math.round(i * 0.6) + (i % 2);
        if (on(x, y)) put(0xa8bad4, x, y);
      }
    },
    decor: (d) => {
      const snowy = [0x1e4a34, 0x2e6a4a, 0xffffff];
      for (const [x, y, h] of [[14, 46, 9], [20, 40, 10], [28, 36, 11], [70, 36, 11], [78, 40, 10], [84, 46, 8], [18, 54, 8], [80, 54, 8], [62, 60, 7]]) d.pine(x, y, h, snowy);
      d.house(40, 46, 0xffffff);
      d.house(52, 44, 0xffffff);
      d.house(60, 50, 0xffffff);
      d.disc(0x8ac0e0, 34, 56, 5, 0.4);
      d.disc(0xc8e8f8, 33.5, 55.5, 4, 0.35);
    },
  },
  mont_couronne: {
    ground: [0xaaa2b8, 0x8a829e, 0x6e6684],
    rim: 0xd4ccdf,
    cliff: [0x5e5672, 0x4a4460, 0x34304a],
    seed: 251,
    floor: (put, on, rng) => {
      for (let k = 0; k < 30; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 2 ? 0xf0a8d8 : 0x9ac8ff, x, y);
      }
    },
    decor: (d) => {
      d.mountain(30, 50, 10, 14, true, [0x9a92b0, 0x6a6284, 0xffffff, 0xd8d4e8]);
      d.mountain(68, 50, 11, 16, true, [0x9a92b0, 0x6a6284, 0xffffff, 0xd8d4e8]);
      d.mountain(48, 50, 17, 38, true, [0x9a92b0, 0x6a6284, 0xffffff, 0xd8d4e8]);
      d.spearPillar(48, 14);
      d.crystal(22, 56, 7, [0xb05aa0, 0xf0a8d8, 0xffe0f4]);
      d.crystal(76, 56, 8, [0x5a7ad8, 0x9ac8ff, 0xe8f0ff]);
      d.crystal(58, 60, 5, [0xb05aa0, 0xf0a8d8, 0xffe0f4]);
    },
  },
  // ------------------------------------------------------------------ Unys
  bois_empoigne: {
    ground: [0x5aa848, 0x46903a, 0x36782e],
    rim: 0x9ad87a,
    cliff: [0x7a5a3a, 0x5a4028, 0x3e2c1a],
    seed: 261,
    floor: (put, on, rng) => {
      for (let k = 0; k < 40; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put([0xc87a2a, 0xd8a040, 0x2e5e26][k % 3], x, y);
      }
    },
    decor: (d) => {
      for (const [x, y, s] of [[18, 46, 1], [28, 40, 1.1], [40, 38, 1.2], [56, 38, 1.2], [68, 40, 1.1], [78, 46, 1], [24, 54, 0.9], [72, 55, 0.9], [48, 46, 1.4]] as const) d.oak(x, y, s, [0x14381a, 0x1e5224, 0x2e7a32, 0x6aaa4a]);
      for (const [x, y] of [[36, 56], [60, 58]]) {
        d.rect(0xe8e0d0, x, y - 2, 1, 2);
        d.rect(0xd83a2a, x - 1, y - 3, 3, 1);
      }
    },
  },
  pont_sagiciel: {
    ground: [0x8ad06a, 0x6ab854, 0x52a040],
    rim: 0xc0f0a0,
    cliff: [0x8a8070, 0x6a6254, 0x4a443a],
    seed: 263,
    // deux rives reliées par le pont
    shape: islets([[22, 46, 20], [76, 46, 18]], 0.62),
    decor: (d) => {
      d.house(16, 44, 0x4a7ad8);
      d.house(24, 48, 0xe84a3a);
      d.skyscraper(80, 46, 6, 14, 0x9aa2b8);
      d.skyscraper(72, 48, 5, 10, 0x8a94a8);
      d.tree(30, 52);
      d.tree(68, 54);
    },
    water: (put) => {
      const d = new Decor(put);
      d.bridgeDeck(34, 45, 32);
      d.bridgePylon(46, 45, 16);
      d.bridgePylon(54, 45, 16);
      for (const i of [36, 37, 62, 63]) d.rect(0xeafcff, i, 48, 1, 1);
    },
  },
  desert_delassant: {
    ground: [0xf0c47a, 0xe0a860, 0xc88a48],
    rim: 0xfff0b8,
    cliff: [0xb07840, 0x8a5a30, 0x6a4020],
    seed: 269,
    floor: (put, on) => {
      for (let y = 30; y < 66; y += 4)
        for (let x = 10; x < 88; x++) if (on(x, y) && (x + y * 3) % 17 < 5) put(0xc88a48, x, y + Math.round(Math.sin(x * 0.3)));
    },
    decor: (d, rng) => {
      d.sandCastle(48, 46);
      d.column(26, 50, 7, true, SAND_ROCK);
      d.column(70, 52, 6, true, SAND_ROCK);
      d.cactus(20, 46);
      d.cactus(76, 44, 7);
      d.sandstorm(34, 40, 5);
      d.flowers(62, 58, rng, 3, [0xf05a8a]);
    },
  },
  meanville: {
    ground: [0x9ad87a, 0x7cc060, 0x62a84a],
    rim: 0xd0f4b0,
    cliff: [0x8a7a6a, 0x6a5c50, 0x4a4038],
    seed: 271,
    floor: (put, on) => {
      // allées pavées de la fête foraine
      for (let x = 14; x < 84; x++) if (on(x, 52)) {
        put(0xd8c8b0, x, 52);
        put(0xcab89e, x, 53);
      }
      for (let y = 36; y < 60; y++) if (on(48, y)) put(0xd8c8b0, 48, y);
    },
    decor: (d) => {
      d.ferrisWheel(66, 50, 9);
      d.pylon(26, 46);
      d.pylon(80, 52);
      d.house(34, 46, 0xffcb05);
      d.house(44, 50, 0xe84a3a);
      for (const [x, y] of [[20, 55], [56, 56], [38, 58]]) {
        d.rect(0x2a2a3a, x, y - 6, 1, 6);
        d.rect(0xfff3b0, x - 1, y - 7, 3, 1);
      }
    },
  },
  tour_celeste: {
    ground: [0x8ac87a, 0x6eae62, 0x58964e],
    rim: 0xc8ecb0,
    cliff: [0x7a7090, 0x5e5674, 0x443e58],
    seed: 277,
    floor: (put, on, rng) => {
      for (let k = 0; k < 30; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 2 ? 0xf0a8c8 : 0xffffff, x, y);
      }
    },
    decor: (d) => {
      d.mountain(48, 50, 16, 10, false, [0x8ac87a, 0x5e9a52, 0, 0]);
      d.celestialTower(48, 44, 24);
      for (const [x, y] of [[28, 48], [34, 54], [62, 54], [68, 48], [24, 56], [72, 56]]) d.grave(x, y);
      for (const [x, y] of [[18, 46], [80, 46]]) d.pine(x, y, 8);
    },
  },
  volucite: {
    ground: [0x8a8e98, 0x72767e, 0x5c6068],
    rim: 0xb8bcc8,
    cliff: [0x5a5e68, 0x464a52, 0x32363c],
    seed: 281,
    floor: (put, on) => {
      for (let x = 10; x < 88; x++) if (on(x, 55)) put(x % 4 < 2 ? 0xe8c040 : 0x5c6068, x, 55);
    },
    decor: (d) => {
      for (const [x, w, h, c] of [[20, 6, 14, 0x9aa2b8], [27, 7, 22, 0x7a849a], [35, 6, 18, 0xa8b0c4], [43, 8, 30, 0x8a94a8], [52, 7, 24, 0x6a7488], [60, 6, 20, 0x9aa2b8], [67, 7, 26, 0x7a849a], [75, 6, 15, 0xa8b0c4]] as const) d.skyscraper(x, 50 + (x % 3), w, h, c);
      d.boat(84, 60, -1);
    },
  },
  mont_fore: {
    ground: [0xe8f4ff, 0xc8dcf0, 0xa8c4e0],
    rim: 0xffffff,
    cliff: [0x6a7a90, 0x52607a, 0x3a465a],
    seed: 283,
    decor: (d) => {
      const snowy = [0x1e4a34, 0x2e6a4a, 0xffffff];
      d.mountain(48, 50, 20, 26, true, [0x8a94a8, 0x5e6a80, 0xffffff, 0xd8e4f0]);
      d.iceCave(48, 50);
      for (const [x, y, h] of [[16, 46, 8], [24, 40, 9], [74, 40, 9], [82, 46, 8], [22, 54, 7], [76, 54, 7]]) d.pine(x, y, h, snowy);
      d.crystal(34, 56, 6, [0x4a88b8, 0x9ad0f0, 0xe8f8ff]);
      d.crystal(62, 57, 7, [0x4a88b8, 0x9ad0f0, 0xe8f8ff]);
    },
  },
  tour_dragospire: {
    ground: [0x7ab89a, 0x5e9e80, 0x4a846a],
    rim: 0xb0e0c8,
    cliff: [0x4a6058, 0x384a44, 0x283632],
    seed: 293,
    floor: (put, on, rng) => {
      for (let k = 0; k < 40; k++) {
        const x = Math.floor(rng() * 96);
        const y = Math.floor(rng() * 76);
        if (on(x, y)) put(k % 3 ? 0x8aa8a0 : 0x3a524a, x, y);
      }
    },
    decor: (d) => {
      d.mountain(30, 50, 12, 14, true, [0x7a8a90, 0x5a6a70, 0xffffff, 0xd8e4f0]);
      d.mountain(68, 50, 13, 16, true, [0x7a8a90, 0x5a6a70, 0xffffff, 0xd8e4f0]);
      d.dragonspire(48, 48, 30);
      d.column(24, 58, 6, true, [0x3a524a, 0x628278, 0x8aa8a0]);
      d.column(74, 58, 7, true, [0x3a524a, 0x628278, 0x8aa8a0]);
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

/**
 * Textures des îles (`isl_<carte>`), vaguelette et nuage. `maps` : seulement ces îles (les autres
 * seront dessinées quand on en aura besoin) ; sans `maps`, toutes.
 */
export function generateIslands(scene: Phaser.Scene, maps?: readonly MapId[]): void {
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
    if (scene.textures.exists(key) || (maps && !maps.includes(map))) continue;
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
    b.decor(new Decor(put), rng, top);
    // contour sombre net autour de tout ce qui est dessiné
    const filled = (x: number, y: number) => x >= 0 && y >= 0 && x < ISLAND_W && y < ISLAND_H && px[y][x] !== null;
    const out: [number, number][] = [];
    for (let y = 0; y < ISLAND_H; y++)
      for (let x = 0; x < ISLAND_W; x++) if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) out.push([x, y]);
    for (const [x, y] of out) px[y][x] = OUTLINE;
    const solid = px.map((row) => row.map((c) => c !== null));
    if (b.clouds) {
      // île flottante : nuages devant et autour du rocher (sans contour)
      for (const [ccx, ccy, r] of b.clouds)
        for (let y = Math.floor(ccy - r); y <= ccy + r; y++)
          for (let x = Math.floor(ccx - r * 1.6); x <= ccx + r * 1.6; x++) {
            const k = ((x - ccx) / (r * 1.6)) ** 2 + ((y - ccy) / r) ** 2;
            if (k > 1 || x < 0 || y < 0 || x >= ISLAND_W || y >= ISLAND_H) continue;
            px[y][x] = y < ccy - r * 0.3 ? 0xffffff : k > 0.7 ? 0xb8cce8 : 0xe4eefa;
          }
    } else
      // hauts-fonds et écume autour (sous le contour)
      for (let y = 0; y < ISLAND_H; y++)
        for (let x = 0; x < ISLAND_W; x++) {
          if (px[y][x] !== null) continue;
          const inFoam = mask(x, y - CLIFF + 1, 2.2) || mask(x, y, 2.2);
          const inShallow = mask(x, y - CLIFF / 2, 6) || mask(x, y, 5);
          if (inFoam && (x + y) % 3 !== 0) px[y][x] = 0xeafcff;
          else if (inShallow) px[y][x] = (x + y) % 2 ? 0x6cc4f0 : 0x5ab4e8;
        }
    b.water?.((c, x, y) => {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && y >= 0 && x < ISLAND_W && y < ISLAND_H && !solid[y][x]) px[y][x] = c;
    }, rng);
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

/** Couleurs du palais de la Ligue (Kanto : violet et or ; variantes de Johto et Hoenn). */
interface LeagueStyle {
  /** Fronton en gradins : deux teintes et liseré clair. */
  front: [number, number, number];
  /** Toits des tours latérales : clair, sombre. */
  tower: [number, number];
  /** Dôme : sombre, clair, reflet. */
  dome: [number, number, number];
  /** Fanions et bannières. */
  flag: number;
  /** Toits recourbés façon pagode (pointes relevées). */
  pagoda?: boolean;
  /** Détails propres à la région, dessinés avant le contour. */
  extra?: (d: Decor, put: Put, cx: number) => void;
}

const LEAGUE_STYLES: Record<'kanto' | 'johto' | 'hoenn' | 'sinnoh' | 'unys', LeagueStyle> = {
  kanto: { front: [0x6a46b0, 0x7e57c2, 0xb09ae8], tower: [0x7e57c2, 0x5a3a96], dome: [0xb07800, 0xffcb05, 0xfff3b0], flag: 0xe53935 },
  // Johto : toits vermillon recourbés et or, érables rouges sur le plateau
  johto: {
    front: [0xa82a1a, 0xd8402a, 0xff8a6a],
    tower: [0xd8402a, 0xa82a1a],
    dome: [0xb07800, 0xffcb05, 0xfff3b0],
    flag: 0x2a6ad8,
    pagoda: true,
    extra: (d, _put, cx) => {
      for (const [x, y] of [[cx - 31, 41], [cx + 31, 41]]) d.tree(x, y, [0x7a2010, 0xc0301c, 0xf07a1a, 0xffc04a]);
      d.lantern(cx - 12, 37);
      d.lantern(cx + 12, 37);
    },
  },
  // Hoenn : toits émeraude, flèche du Pilier Céleste au centre, palmiers
  hoenn: {
    front: [0x1e7a6a, 0x2a9a8a, 0x8ae0c8],
    tower: [0x2a9a8a, 0x1e7a6a],
    dome: [0x1e7a5a, 0x3ac08a, 0xb8f8d8],
    flag: 0xf0b030,
    extra: (d, _put, cx) => {
      d.palm(cx - 31, 41, -1);
      d.palm(cx + 30, 41, 1);
      // flèche de jade au-dessus du dôme
      d.rect(0x5e6c6a, cx - 1, 0, 3, 5);
      d.rect(0xb8c8c4, cx - 1, 0, 1, 5);
      d.rect(0x3ac08a, cx - 1, 1, 3, 1);
      d.rect(0xffe066, cx, 0, 1, 1);
    },
  },
  // Sinnoh : toits bleu roi et indigo, dôme d'argent coiffé d'un diamant, neige sur le plateau
  sinnoh: {
    front: [0x2a3a8a, 0x3a4ab0, 0xa8b4f0],
    tower: [0x3a4ab0, 0x2a3a8a],
    dome: [0x7a8498, 0xc8d0e0, 0xffffff],
    flag: 0x3a4ab0,
    extra: (d, put, cx) => {
      // diamant au sommet
      for (const [dx, dy, c] of [[0, 0, 0xd8f0ff], [-1, 1, 0x9ac8f0], [0, 1, 0xffffff], [1, 1, 0x6a9ad8], [0, 2, 0x9ac8f0]] as const) put(c, cx + dx, dy);
      // plaques de neige sur le plateau et sapins enneigés
      for (const [x, y, w] of [[cx - 30, 42, 9], [cx - 20, 44, 6], [cx - 12, 41, 3], [cx + 19, 42, 9], [cx + 8, 44, 5], [cx + 12, 40, 3], [cx - 3, 45, 4]]) {
        d.rect(0xffffff, x, y, w, 1);
        d.rect(0xd8e4f2, x + 1, y + 1, w - 2, 1);
      }
      d.pine(cx - 31, 42, 8, [0x1e4a34, 0x2e6a4a, 0xffffff]);
      d.pine(cx + 31, 42, 8, [0x1e4a34, 0x2e6a4a, 0xffffff]);
    },
  },
  // Unys : palais noir et blanc (Reshiram et Zekrom), dôme d'ébène, flammes bleues aux tours
  unys: {
    front: [0x2a2c36, 0x3a3e4e, 0xe8ecf8],
    tower: [0xf0f2f8, 0x9aa2b8],
    dome: [0x14161e, 0x3a3e4e, 0x8ae0ff],
    flag: 0x4ac8ff,
    extra: (d, put, cx) => {
      // flèche bicolore au sommet
      for (let j = 0; j < 5; j++) {
        put(0xf0f2f8, cx - 1, j);
        put(0x14161e, cx + 1, j);
      }
      put(0x4ac8ff, cx, 0);
      // vasques à flamme bleue et sapins sombres
      for (const x of [cx - 12, cx + 12]) {
        d.rect(0x2a2c36, x, 36, 1, 4);
        d.rect(0x8ae0ff, x - 1, 34, 3, 2);
        d.rect(0xffffff, x, 34, 1, 1);
      }
      d.pine(cx - 31, 42, 8, [0x1a2a2e, 0x2a3e44, 0x4a6a70]);
      d.pine(cx + 31, 42, 8, [0x1a2a2e, 0x2a3e44, 0x4a6a70]);
    },
  },
};

/** Îles volantes de la Ligue : `isl_ligue` (Kanto), `isl_ligue_johto`, `isl_ligue_hoenn`, `isl_ligue_sinnoh`, `isl_ligue_unys` (même taille, même ancrage). */
export function generateLeagueIsland(scene: Phaser.Scene): void {
  drawLeagueIsland(scene, 'isl_ligue', LEAGUE_STYLES.kanto);
  drawLeagueIsland(scene, 'isl_ligue_johto', LEAGUE_STYLES.johto);
  drawLeagueIsland(scene, 'isl_ligue_hoenn', LEAGUE_STYLES.hoenn);
  drawLeagueIsland(scene, 'isl_ligue_sinnoh', LEAGUE_STYLES.sinnoh);
  drawLeagueIsland(scene, 'isl_ligue_unys', LEAGUE_STYLES.unys);
}

function drawLeagueIsland(scene: Phaser.Scene, key: string, st: LeagueStyle): void {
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
  for (let j = 0; j < 7; j++) d.rect(j % 2 ? st.front[0] : st.front[1], cx - 22 + j * 3, 17 - j, 45 - j * 6, 1);
  for (let j = 0; j < 7; j++) put(st.front[2], cx - 22 + j * 3, 17 - j);
  if (st.pagoda) {
    // pointes relevées et liseré doré du fronton
    for (const sx of [-1, 1]) {
      put(st.front[0], cx + sx * 23, 16);
      put(st.front[0], cx + sx * 24, 15);
      put(0xffcb05, cx + sx * 24, 14);
    }
    d.rect(0xffcb05, cx - 22, 18, 45, 1);
  }
  // dôme et Poké Ball
  d.disc(st.dome[0], cx, 9, 6, 0.75);
  d.disc(st.dome[1], cx - 0.5, 8.5, 5.2, 0.7);
  d.disc(st.dome[2], cx - 2, 7, 1.6);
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
    for (let j = 0; j < 8; j++) for (let i = -4 + Math.floor(j / 2); i <= 4 - Math.floor(j / 2); i++) put(i < 0 ? st.tower[0] : st.tower[1], tx + i, 13 - j);
    if (st.pagoda) {
      // toit de tour à deux étages, pointes relevées
      for (const k of [-1, 1]) {
        put(st.tower[1], tx + k * 5, 13);
        put(0xffcb05, tx + k * 6, 12);
        put(st.tower[1], tx + k * 3, 9);
        put(0xffcb05, tx + k * 4, 8);
      }
      d.rect(0xffcb05, tx - 4, 14, 9, 1);
    }
    d.rect(0x3a2a10, tx, 2, 1, 4);
    d.rect(st.flag, tx + 1, 2, 4, 2);
    put(0xffcb05, tx + 4, 3);
    d.rect(0xffe066, tx - 1, 18, 2, 3);
    d.rect(0xffe066, tx - 1, 25, 2, 3);
    // bannière suspendue
    d.rect(st.flag, tx - 1, 29, 3, 4);
    put(0xffcb05, tx, 30);
  }
  st.extra?.(d, put, cx);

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
  /** Nombre de décors posés au hasard (46 par défaut ; plus pour une forêt dense). */
  density?: number;
  /** Sol de la grande île, s'il diffère de celui de la petite île de la région. */
  land?: { ground: [number, number, number]; rim: number; cliff: [number, number, number] };
  /** Couleurs de la mer : fond, fond tramé, hauts-fonds (×2), écume, vaguelettes (par défaut : la mer de la région). */
  sea?: [number, number, number, number, number, number];
  /** Archipel (une petite île par étape) au lieu d'une grande île, et dessin des îlots décoratifs. */
  islets?: (d: Decor, x: number, y: number, r: number, big: boolean) => void;
  /** Détails sur la mer (tourbillons, nuages…) : nombre et dessin, loin des côtes. */
  seaDecor?: [number, (put: Put, x: number, y: number, rng: () => number) => void];
}

const DARK_ROCK = [0x2a1e1c, 0x4a3a34, 0x6a5248];
const SAND_ROCK = [0x8a6a4a, 0xb08a5a, 0xd8b080];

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
      [12, (d, x, y) => d.lab(x, y)],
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
    landmarks: [
      [12, (d, x, y) => d.lighthouse(x, y)],
      [14, (d, x, y) => d.iceCave(x, y)],
    ],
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
      [16, (d, x, y) => d.safariGate(x, y)],
      [12, (d, x, y) => {
        d.disc(0x2a6a9a, x, y - 1, 9, 0.42);
        d.disc(0x3a8ac0, x, y - 1.4, 8, 0.38);
        d.disc(0x6ac0e8, x - 2, y - 2, 4, 0.3);
        d.rect(0x3a9a3a, x + 6, y - 3, 1, 2);
        d.rect(0x3a9a3a, x - 8, y - 2, 1, 2);
      }],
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
      [1, (d, x, y) => d.moonStone(x, y)],
    ],
    landmarks: [
      [24, (d, x, y) => d.bigMountain(x, y, 26, 42, [0xa89cc4, 0x7a7098, 0x524a6e, 0x2a2440])],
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
      [12, (d, x, y) => {
        d.house(x - 6, y, 0xd84a3a);
        d.house(x + 6, y + 2, 0x8a8aa0);
      }],
    ],
  },
  tour: {
    road: [0xb8a8c8, 0x9a8ab0, 0x3a3048],
    specks: [0x9a8ab8, 0x4e446a, 0x8a7aa8],
    decor: [
      [4, (d, x, y) => d.grave(x, y)],
      [3, (d, x, y) => d.pine(x, y, 9, [0x2a2038, 0x3a2e4e, 0x524468])],
    ],
    landmarks: [[16, (d, x, y) => d.hauntedTower(x, y, 1.4)]],
  },
  antre: {
    road: [0xd0c4a8, 0xb8ac90, 0x3a3228],
    specks: [0x6e624e, 0xd0c4a8, 0x8a7c64],
    decor: [
      [4, (d, x, y, r) => d.boulder(x, y, 2.5 + r() * 1.5)],
      [2, (d, x, y, r) => d.mountain(x, y, 6 + Math.floor(r() * 4), 9 + Math.floor(r() * 5), false, [0xb0a488, 0x7e7260, 0, 0])],
      [1, (d, x, y) => d.rock(x, y, 2, [0x3a3228, 0x6a5e4c, 0xc0b49c])],
    ],
    landmarks: [
      [22, (d, x, y) => {
        d.bigMountain(x, y - 2, 22, 32, [0xc0b49c, 0x9a8c74, 0x6a5e4c, 0x3a3228]);
        d.victoryGate(x, y);
      }],
      [12, (d, x, y) => d.bigMountain(x, y, 12, 18, [0xc0b49c, 0x9a8c74, 0x6a5e4c, 0x3a3228])],
    ],
  },
  // ------------------------------------------------------------------ Johto
  bois_chenes: {
    road: [0xc8a070, 0xa88050, 0x4a3020],
    specks: [0x24582a, 0xa8742c, 0x6ab05a, 0x1e4a24, 0xd84a3a],
    density: 110,
    decor: [
      [9, (d, x, y, r) => d.oak(x, y, r() < 0.3 ? 1.2 : 1)],
      [1, (d, x, y) => {
        d.rect(0xe8dcc0, x, y - 2, 1, 2);
        d.rect(0xd84a3a, x - 1, y - 3, 3, 1);
        d.rect(0xe8dcc0, x + 2, y - 1, 1, 1);
        d.rect(0xa8743a, x + 2, y - 2, 1, 1);
      }],
      [1, (d, x, y, r) => d.flowers(x, y, r, 4, [0xa8742c, 0xc08a34, 0x8ad85a])],
    ],
    landmarks: [
      [12, (d, x, y) => d.shrine(x, y)],
      [10, (d, x, y) => {
        d.rect(0x3a2616, x - 4, y - 3, 9, 3);
        d.rect(0x6a4a2a, x - 3, y - 4, 7, 1);
        d.rect(0xc89a62, x - 2, y - 4, 5, 1);
        d.rect(0x4a7a3a, x - 4, y - 1, 2, 1);
      }],
    ],
  },
  iles_tourbillon: {
    road: [0xd0d6de, 0xb0b6c0, 0x5e6670],
    specks: [0x6e7480, 0xc8ced6, 0x6a9a5a],
    decor: [
      [3, (d, x, y, r) => d.rock(x, y, 2 + Math.floor(r() * 2), [0x3a424c, 0x5e6670, 0x9aa2ac])],
      [1, (d, x, y) => d.fern(x, y)],
    ],
    islets: (d, x, y, r, big) => {
      d.seaStack(x - 1, y, big ? 14 : 7 + Math.floor(r / 2));
      if (r >= 8) d.rock(x + 5, y + 2, 2, [0x3a424c, 0x5e6670, 0x9aa2ac]);
    },
    seaDecor: [9, (put, x, y, r) => whirl(put, x, y, 10 + Math.floor(r() * 6))],
  },
  ruines_alpha: {
    road: [0xf0e4c8, 0xd8ccb0, 0x8a7e68],
    specks: [0xf8ecc0, 0xb89858, 0x9aa850, 0xc4b89c],
    decor: [
      [3, (d, x, y, r) => d.column(x, y, 6 + Math.floor(r() * 4), false)],
      [3, (d, x, y, r) => d.column(x, y, 2 + Math.floor(r() * 3), true)],
      [2, (d, x, y) => d.rock(x, y, 2, SAND_ROCK)],
      [2, (d, x, y) => {
        d.rect(0x8a7e68, x - 3, y - 2, 7, 2);
        d.rect(0xd8ccb0, x - 3, y - 2, 6, 1);
      }],
      [2, (d, x, y) => {
        for (const [dx, dy] of [[-2, 0], [-1, -1], [0, -2], [0, -1], [1, -1], [2, 0], [0, 0]]) d.rect(dy < -1 ? 0xb8c870 : 0x8a9a48, x + dx, y + dy, 1, 1);
      }],
    ],
    landmarks: [
      [14, (d, x, y) => d.temple(x, y)],
      [14, (d, x, y) => d.temple(x, y)],
    ],
  },
  ferme: {
    road: [0xd8b878, 0xb89858, 0x7a5a32],
    specks: [0xc8f090, 0x62a83e, 0xffe066, 0xffffff],
    decor: [
      [3, (d, x, y) => d.tree(x, y)],
      [3, (d, x, y) => d.hay(x, y)],
      [3, (d, x, y, r) => d.cow(x, y, r() < 0.5 ? 1 : -1)],
      [2, (d, x, y) => d.fence(x - 4, y, 9)],
      [1, (d, x, y, r) => d.flowers(x, y, r, 6)],
    ],
    landmarks: [
      [14, (d, x, y) => {
        d.barn(x, y);
        d.silo(x + 12, y);
      }],
      [12, (d, x, y) => d.barn(x, y)],
    ],
  },
  tour_cendree: {
    road: [0x9a8a7e, 0x7a6a5e, 0x241a14],
    specks: [0xff7a1a, 0x3a2c24, 0x9a948e, 0x2a1c16],
    decor: [
      [3, (d, x, y) => d.deadTree(x, y, 0x2a1c16)],
      [2, (d, x, y) => d.rock(x, y, 2, DARK_ROCK)],
      [2, (d, x, y) => {
        d.rect(0x2a1c16, x, y - 5, 2, 5);
        d.rect(0x4a3426, x, y - 5, 1, 5);
        d.rect(0xff7a1a, x, y - 6, 1, 1);
      }],
      [1, (d, x, y) => d.pine(x, y, 8, [0x2a2a1e, 0x3e3a2a, 0x5a5440])],
    ],
    landmarks: [
      [16, (d, x, y) => {
        d.pagoda(x, y, 3, [0x2a1c16, 0x9a948e, 0x5e5852, 0xff7a1a], true, 10);
        d.disc(0x6a625e, x - 2, y - 26, 2.4);
        d.disc(0x8a8480, x + 1, y - 31, 3);
      }],
    ],
  },
  mont_argente: {
    road: [0xf0f4f8, 0xd0d8e4, 0x6a7282],
    specks: [0xffffff, 0x6e7686, 0xd8e0ea],
    decor: [
      [3, (d, x, y) => d.rock(x, y, 3, [0x5e6676, 0x9aa2b0, 0xffffff])],
      [3, (d, x, y) => d.pine(x, y, 9, [0x2a4a4a, 0x3a6a6a, 0xe8f2f8])],
      [2, (d, x, y, r) => d.mountain(x, y, 5 + Math.floor(r() * 4), 9 + Math.floor(r() * 5), true, [0xb8c0cc, 0x7e8696, 0xffffff, 0xd0d8e4])],
    ],
    landmarks: [
      [20, (d, x, y) => d.mountain(x, y, 19, 30, true, [0xb8c0cc, 0x7e8696, 0xffffff, 0xd0d8e4])],
      [14, (d, x, y) => d.mountain(x, y, 13, 20, true, [0xb8c0cc, 0x7e8696, 0xffffff, 0xd0d8e4])],
    ],
  },
  tour_carillon: {
    road: [0xd8c8a0, 0xb8a880, 0x7a5a32],
    specks: [0xd8401c, 0xf07a1a, 0xf8dc98, 0xc0301c],
    decor: [
      [5, (d, x, y, r) => d.tree(x, y, r() < 0.6 ? [0x7a2010, 0xc0301c, 0xf07a1a, 0xffc04a] : [0x8a4a10, 0xd87a1a, 0xf0b030, 0xfff080])],
      [2, (d, x, y) => d.lantern(x, y)],
      [1, (d, x, y, r) => d.flowers(x, y, r, 6, [0xd8401c, 0xf07a1a, 0xf0b030])],
    ],
    landmarks: [
      [14, (d, x, y) => d.pagoda(x, y, 5, [0xd8a040, 0xf0c040, 0xb08020, 0xc8302a], false, 8)],
      [10, (d, x, y) => d.pagoda(x, y, 2, [0xb8a080, 0xc8402a, 0x8a2a1a, 0xf0c040], false, 6)],
    ],
  },
  grotte_glace: {
    road: [0xffffff, 0xd8ecf8, 0x6a98c0],
    specks: [0x8ab8d8, 0xffffff, 0xb0cce4],
    decor: [
      [3, (d, x, y, r) => d.crystal(x, y, 5 + Math.floor(r() * 6), [0x4a8ac0, 0x9ad4f4, 0xeaf8ff])],
      [3, (d, x, y) => d.pine(x, y, 9, [0x2a4a5a, 0x3a6a7a, 0xffffff])],
      [1, (d, x, y) => d.rock(x, y, 3, [0x6a98c0, 0xb0d4ec, 0xffffff])],
    ],
    landmarks: [
      [16, (d, x, y) => {
        d.mountain(x - 9, y, 8, 11, true, [0xc8e4f8, 0x6a98c0, 0xffffff, 0xa8d0ec]);
        d.iceCave(x, y);
      }],
      [12, (d, x, y) => d.iceCave(x, y)],
    ],
  },

  // ------------------------------------------------------------------ Hoenn
  foret_tropicale: {
    road: [0xc8a070, 0xa88050, 0x4a3820],
    specks: [0x9af07a, 0x2a9038, 0xff4a6a, 0xffe066, 0x4ab0f0],
    density: 100,
    decor: [
      [6, (d, x, y, r) => d.jungleTree(x, y, 6 + Math.floor(r() * 5))],
      [3, (d, x, y, r) => d.palm(x, y, r() < 0.5 ? 1 : -1)],
      [3, (d, x, y) => d.fern(x, y)],
      [1, (d, x, y, r) => d.flowers(x, y, r, 6, [0xff4a6a, 0xffa0c8, 0xffe066])],
    ],
    landmarks: [
      // falaise moussue, cascade et bassin
      [16, (d, x, y) => {
        d.disc(0x2a7ad8, x, y + 1, 8, 0.4);
        d.disc(0x4ab0f0, x - 0.5, y + 0.5, 6.5, 0.35);
        d.mountain(x, y - 3, 11, 14, false, [0x6a8a4a, 0x4a6a34, 0, 0]);
        d.disc(0x3ab048, x - 2, y - 15, 4, 0.5);
        d.waterfall(x - 1, y - 13, 12, 3);
      }],
    ],
  },
  fonds_marins: {
    road: [0x9ab8e0, 0x7a9ac8, 0x14285a],
    specks: [0x5a86c8, 0x1e3a78, 0xf0a0a0, 0xe8c8b0],
    land: { ground: [0x3a62a8, 0x30559a, 0x284a88], rim: 0x5a86c8, cliff: [0x1e3a78, 0x162e64, 0x0e2048] },
    sea: [0x0e2654, 0x12305e, 0x1a3e78, 0x1e4480, 0x4a78c0, 0x2a5aa0],
    decor: [
      [4, (d, x, y) => {
        for (let k = -1; k <= 1; k++) for (let i = 0; i < 7 + ((k + 2) % 3) * 2; i++) d.rect(i % 3 ? 0x2a6a3a : 0x5aa04a, x + k * 2 + Math.round(Math.sin(i * 0.6 + k)), y - i, 1, 1);
      }],
      [3, (d, x, y, r) => d.coral(x, y, [0xf06a8a, 0xf0a040, 0xb070e0][Math.floor(r() * 3)])],
      [2, (d, x, y) => d.rock(x, y, 3, [0x0e2048, 0x2a4478, 0x5a7ab0])],
      [1, (d, x, y) => {
        d.rect(0xf0dcc8, x - 1, y - 1, 3, 1);
        d.rect(0xd8b8a0, x, y - 2, 1, 1);
      }],
    ],
    landmarks: [
      // épave engloutie
      [14, (d, x, y) => {
        for (let i = -9; i <= 9; i++) {
          const yy = y - Math.round(i * 0.15);
          d.rect(0x4a2e1a, x + i, yy - 3, 1, 3);
          d.rect(0x6a4422, x + i, yy - 4, 1, 1);
        }
        d.rect(0x3a2414, x - 2, y - 15, 1, 12);
        d.rect(0x6a8a9a, x - 1, y - 13, 4, 5);
        d.rect(0x2a6a3a, x + 6, y - 7, 1, 3);
      }],
      [12, (d, x, y) => {
        d.disc(0x6a8ac0, x, y - 4, 7, 0.75);
        d.disc(0xa8d8ff, x - 0.5, y - 4.5, 6, 0.7);
        d.disc(0xe8f8ff, x - 2.5, y - 6.5, 1.8, 0.7);
        d.rect(0x3a4a6a, x - 7, y - 1, 15, 2);
      }],
    ],
  },
  desert_tempete: {
    road: [0xf8c890, 0xe0a870, 0x8a4424],
    specks: [0xffc890, 0xb86a38, 0xf8d8b0],
    decor: [
      [3, (d, x, y) => {
        d.disc(0x2a6a2a, x, y - 3, 3, 0.9);
        d.disc(0x46a044, x - 0.5, y - 3.5, 2.2, 0.9);
        d.rect(0xffd24a, x, y - 6, 1, 1);
      }],
      [2, (d, x, y) => d.rock(x, y, 3, [0x6a3018, 0xa85a30, 0xe8905a])],
      [2, (d, x, y) => d.deadTree(x, y, 0x6a3018)],
      [2, (d, x, y) => d.sandstorm(x, y - 3, 7)],
    ],
    landmarks: [
      [18, (d, x, y) => {
        d.mountain(x, y, 11, 16, false, [0xc86a3c, 0x8a3e22, 0, 0]);
        d.rect(0xe8905a, x - 6, y - 17, 13, 1);
        d.sandstorm(x, y - 10, 18);
      }],
      [12, (d, x, y) => d.mountain(x, y, 8, 11, false, [0xc86a3c, 0x8a3e22, 0, 0])],
    ],
  },
  lavandia: {
    road: [0xc0c8d8, 0x9aa4b8, 0x1c222c],
    specks: [0x3a4250, 0x3ae0f0, 0x8a94a4],
    decor: [
      [3, (d, x, y) => d.tank(x, y)],
      [3, (d, x, y) => d.pylon(x, y)],
      [2, (d, x, y) => {
        d.disc(0x1e3a5a, x, y - 1, 6, 0.45);
        d.rect(0x3ae0f0, x - 3, y - 2, 5, 1);
        d.rect(0xe05ae0, x - 1, y, 4, 1);
      }],
    ],
    landmarks: [
      [14, (d, x, y) => d.powerStation(x, y)],
      [14, (d, x, y) => d.powerStation(x, y)],
    ],
  },
  mont_chimnee: {
    road: [0xd8d4d0, 0xb8b4b0, 0x3a3436],
    specks: [0xe0dcd8, 0x4a4442, 0x6e6a66, 0xd8c040],
    decor: [
      [3, (d, x, y) => d.rock(x, y, 3, DARK_ROCK)],
      [2, (d, x, y) => d.deadTree(x, y, 0x3a3032)],
      [2, (d, x, y) => {
        d.disc(0xd8c040, x, y - 1, 2.6, 0.5);
        d.rect(0x1a1416, x - 1, y - 1, 2, 1);
        d.rect(0xe8e4e0, x, y - 4, 1, 1);
        d.rect(0xd0ccc8, x + 1, y - 6, 1, 1);
      }],
      [1, (d, x, y) => d.hotSpring(x, y)],
    ],
    landmarks: [
      [20, (d, x, y) => d.volcano(x, y, true)],
      [10, (d, x, y) => d.hotSpring(x, y)],
    ],
  },
  chute_meteore: {
    road: [0xb8bcd4, 0x9a9eb8, 0x1e2232],
    specks: [0x9a7af0, 0x4a4e66, 0xb8bcd4, 0x4ab0f0],
    decor: [
      [3, (d, x, y, r) => d.crystal(x, y, 5 + Math.floor(r() * 5), r() < 0.5 ? [0x6a4ad0, 0x9a7af0, 0xe8e0ff] : [0x4a6ad8, 0x8ab8ff, 0xe8f0ff])],
      [3, (d, x, y) => d.rock(x, y, 3, [0x262a3c, 0x4a4e66, 0x8a8ea8])],
      [1, (d, x, y) => d.crater(x, y, 4)],
    ],
    landmarks: [
      [18, (d, x, y) => {
        d.mountain(x, y, 14, 20, false, [0x7a7e98, 0x4a4e66, 0, 0]);
        d.disc(0x14141e, x, y - 2, 3.4, 0.9);
        d.waterfall(x - 2, y - 14, 10, 3);
      }],
      [14, (d, x, y) => d.crater(x, y, 9)],
    ],
  },
  mont_memoria: {
    road: [0xd8dcd0, 0xb8bcb0, 0x4a4e48],
    specks: [0x5e7a52, 0xd8c8f0, 0xd0dcc0],
    decor: [
      [4, (d, x, y) => d.grave(x, y)],
      [2, (d, x, y) => {
        d.candle(x - 2, y);
        d.candle(x + 1, y - 1);
      }],
      [2, (d, x, y) => d.pine(x, y, 9, [0x2a3038, 0x3a4450, 0x52606c])],
      [1, (d, x, y) => d.mist(x, y - 2, 7)],
    ],
    landmarks: [
      [18, (d, x, y) => {
        d.mountain(x, y, 16, 28, false, [0x9a94a8, 0x6a6478, 0, 0]);
        d.mist(x, y - 18, 12);
        d.mist(x + 2, y - 10, 16);
      }],
      [10, (d, x, y) => d.shrine(x, y)],
    ],
  },
  pilier_celeste: {
    road: [0xd8e4e0, 0xb8c8c4, 0x3a4644],
    specks: [0x5a7a5a, 0xd0dcd8, 0x6e7e7a, 0xffffff],
    land: { ground: [0xa8b8b4, 0x8a9a96, 0x6e7e7a], rim: 0xd0dcd8, cliff: [0x6a7a76, 0x52605c, 0x3a4644] },
    // ciel au lieu de la mer : bleu clair, nuages autour de l'île
    sea: [0x8ac8f0, 0x9ad4f6, 0xe0eef8, 0xd0e4f4, 0xffffff, 0xeaf6ff],
    seaDecor: [12, (put, x, y, r) => new Decor(put).cloud(x, y, 3 + Math.floor(r() * 3))],
    decor: [
      [3, (d, x, y, r) => d.column(x, y, 3 + Math.floor(r() * 4), true, [0x52605c, 0x8a9a96, 0xc8d4d0])],
      [2, (d, x, y) => d.rock(x, y, 2, [0x52605c, 0x8a9a96, 0xc8d4d0])],
      [1, (d, x, y) => d.fern(x, y)],
    ],
    landmarks: [[16, (d, x, y) => d.skyPillar(x, y, 44, 7)]],
  },

  // ------------------------------------------------------------------ Sinnoh
  pres_floraville: {
    road: [0xe8d0a0, 0xd0b480, 0x8a6a3a],
    specks: [0xf08ab8, 0xffe066, 0xffffff, 0xffc0d8, 0x58a844],
    decor: [
      [3, (d, x, y) => d.honeyTree(x, y)],
      // tapis de fleurs d'une seule couleur
      [6, (d, x, y, r) => {
        const cols = [[0xf08ab8, 0xffc0d8], [0xffe066, 0xfff4b0], [0xffffff, 0xf0e8f8]][Math.floor(r() * 3)];
        for (let k = 0; k < 30; k++) {
          const a = r() * Math.PI * 2;
          const dd = Math.sqrt(r());
          d.rect(cols[k % 2], Math.round(x + Math.cos(a) * dd * 8), Math.round(y - 2 + Math.sin(a) * dd * 3.2), 1, 1);
        }
      }],
      [1, (d, x, y) => d.tree(x, y)],
    ],
    density: 70,
    landmarks: [
      [12, (d, x, y) => d.honeyTree(x, y, 2)],
      [10, (d, x, y) => d.house(x, y, 0xf08ab8)],
    ],
  },
  lac_verite: {
    road: [0xe8dcb8, 0xc8b890, 0x6a5c44],
    specks: [0xd0f4b0, 0x62a84a, 0xffffff],
    decor: [
      [4, (d, x, y) => d.pine(x, y, 9, [0x1e5a3a, 0x2e7a4a, 0x4a9a5a])],
      [3, (d, x, y) => d.reeds(x, y)],
      [2, (d, x, y) => {
        d.disc(0x3a98c0, x, y - 1, 5, 0.45);
        d.disc(0x5ab8d8, x - 0.5, y - 1.5, 3.6, 0.4);
        d.rect(0x5aac4a, x + 1, y - 1, 2, 1);
      }],
      [1, (d, x, y) => d.rock(x, y, 2)],
    ],
    landmarks: [
      // lac du gardien et sa grotte
      [20, (d, x, y) => {
        d.disc(0x2a6a8a, x, y, 16, 0.45);
        d.disc(0x3a98c0, x, y - 0.5, 15, 0.42);
        d.disc(0x5ab8d8, x - 3, y - 2, 8, 0.3);
        d.disc(0x8a8a7a, x, y - 1, 4.5, 0.6);
        d.disc(0xb0b0a0, x - 1, y - 2.4, 3, 0.6);
        d.rect(0x0e1418, x - 1, y - 2, 3, 2);
      }],
    ],
  },
  mine_charbourg: {
    road: [0xc8b898, 0xa89878, 0x3a3026],
    specks: [0x2a2420, 0x5e4e3c, 0xd0bc9c],
    decor: [
      [3, (d, x, y) => d.rock(x, y, 3, [0x1a1614, 0x3a3430, 0x6a6a7a])],
      [2, (d, x, y) => d.minecart(x, y)],
      [2, (d, x, y) => {
        d.rect(0x6a4422, x - 3, y - 7, 1, 7);
        d.rect(0x6a4422, x + 3, y - 7, 1, 7);
        d.rect(0x9a6a3a, x - 4, y - 8, 9, 1);
        d.rect(0xffd24a, x, y - 7, 1, 1);
      }],
      [1, (d, x, y) => d.deadTree(x, y, 0x4a3a2a)],
    ],
    landmarks: [
      [18, (d, x, y) => {
        d.mountain(x, y, 15, 16, false, [0x8a7a62, 0x5e5040, 0, 0]);
        d.mineEntrance(x + 1, y - 1);
      }],
      [12, (d, x, y) => {
        d.rect(0x6a4422, x - 3, y - 14, 6, 14);
        d.rect(0x9a6a3a, x - 3, y - 14, 6, 1);
        d.rect(0x3a3a44, x - 4, y - 16, 8, 3);
        d.rect(0x5a5a6a, x - 1, y - 22, 2, 6);
        d.disc(0x8a8486, x, y - 24, 1.6);
      }],
    ],
  },
  eoliennes: {
    road: [0xe8dca8, 0xd0c088, 0x7a6a3a],
    specks: [0xb8f08a, 0x52a040, 0xffe066],
    decor: [
      [3, (d, x, y, r) => d.turbine(x, y, 13 + Math.floor(r() * 5))],
      [4, (d, x, y) => {
        for (let k = -2; k <= 2; k++) d.rect(k % 2 ? 0x8ad868 : 0xb8f08a, x + k * 2, y - 3 - (k % 2), 1, 3);
        d.rect(0x3e8034, x - 4, y, 9, 1);
      }],
      [1, (d, x, y) => d.rock(x, y, 2)],
    ],
    landmarks: [
      [12, (d, x, y) => d.turbine(x, y, 26)],
      [12, (d, x, y) => d.turbine(x, y, 24)],
      [12, (d, x, y) => d.turbine(x, y, 22)],
    ],
  },
  vieux_chateau: {
    road: [0x9a8a9a, 0x7a6a7a, 0x2a2026],
    specks: [0x3a3a30, 0x7a6a8a, 0x8a8a78],
    decor: [
      [4, (d, x, y) => d.deadTree(x, y, 0x2a2026)],
      [2, (d, x, y) => d.grave(x, y)],
      [1, (d, x, y) => d.pine(x, y, 9, [0x1e1a24, 0x2e2834, 0x44404c])],
    ],
    landmarks: [[16, (d, x, y) => d.mansion(x, y)]],
  },
  grand_marais: {
    road: [0xb88a5a, 0xa87a4a, 0x3a2414],
    specks: [0x4a3e28, 0x8a8a5a, 0xb0b07a, 0xe8ff8a],
    decor: [
      [4, (d, x, y) => d.reeds(x, y)],
      [3, (d, x, y) => {
        d.disc(0x4a3e28, x, y - 1, 6, 0.45);
        d.disc(0x5a5a3a, x - 0.5, y - 1.5, 4.6, 0.4);
        d.rect(0x8a8a5a, x - 2, y - 2, 3, 1);
      }],
      [2, (d, x, y) => {
        d.rect(0x5a4228, x - 4, y - 2, 9, 2);
        d.rect(0x8a6a42, x - 4, y - 2, 9, 1);
      }],
      [1, (d, x, y) => d.tree(x, y, [0x2a4a24, 0x3e6a32, 0x5a8a42, 0x8aaa5a])],
    ],
    landmarks: [
      [14, (d, x, y) => {
        d.boardwalk(x - 14, y + 1, 10);
        d.lookout(x, y);
      }],
      [12, (d, x, y) => d.lookout(x, y)],
    ],
  },
  frimapic: {
    road: [0xc8d6e8, 0xa8bad4, 0x6a7a90],
    specks: [0xffffff, 0xc0d0e4, 0xa8bad4],
    density: 80,
    decor: [
      [6, (d, x, y, r) => d.pine(x, y, 9 + Math.floor(r() * 3), [0x1e4a34, 0x2e6a4a, 0xffffff])],
      [1, (d, x, y) => d.rock(x, y, 2, [0x5a606a, 0x9aa2b0, 0xffffff])],
    ],
    landmarks: [
      [14, (d, x, y) => {
        d.house(x - 6, y, 0xffffff);
        d.house(x + 6, y + 2, 0xffffff);
      }],
      [12, (d, x, y) => {
        d.disc(0x8ac0e0, x, y - 1, 8, 0.4);
        d.disc(0xc8e8f8, x - 0.5, y - 1.5, 6.5, 0.35);
      }],
    ],
  },
  mont_couronne: {
    road: [0xd4ccdf, 0xb4acc4, 0x34304a],
    specks: [0xf0a8d8, 0x9ac8ff, 0x6e6684],
    decor: [
      [3, (d, x, y, r) => d.crystal(x, y, 5 + Math.floor(r() * 5), r() < 0.5 ? [0xb05aa0, 0xf0a8d8, 0xffe0f4] : [0x5a7ad8, 0x9ac8ff, 0xe8f0ff])],
      [3, (d, x, y) => d.rock(x, y, 3, [0x34304a, 0x6e6684, 0xaaa2b8])],
      [2, (d, x, y, r) => d.column(x, y, 2 + Math.floor(r() * 4), true, [0x8a84a0, 0xd8d4e0, 0xffffff])],
    ],
    landmarks: [
      [20, (d, x, y) => {
        d.mountain(x, y, 18, 32, true, [0x9a92b0, 0x6a6284, 0xffffff, 0xd8d4e8]);
        d.spearPillar(x, y - 31);
      }],
      [12, (d, x, y) => d.mountain(x, y, 11, 16, true, [0x9a92b0, 0x6a6284, 0xffffff, 0xd8d4e8])],
    ],
  },
  // ------------------------------------------------------------------ Unys
  bois_empoigne: {
    road: [0xb89a6a, 0x9a7e52, 0x4a3420],
    specks: [0xc87a2a, 0xd8a040, 0x2e5e26, 0x9ad87a],
    density: 90,
    decor: [
      [7, (d, x, y, r) => d.oak(x, y, 0.8 + r() * 0.4, [0x14381a, 0x1e5224, 0x2e7a32, 0x6aaa4a])],
      [2, (d, x, y) => {
        d.rect(0xe8e0d0, x, y - 2, 1, 2);
        d.rect(0xd83a2a, x - 1, y - 3, 3, 1);
        d.rect(0xe8e0d0, x + 3, y - 1, 1, 1);
        d.rect(0xd83a2a, x + 2, y - 2, 3, 1);
      }],
      [1, (d, x, y) => d.fern(x, y)],
    ],
    landmarks: [
      [14, (d, x, y) => d.oak(x, y, 1.8, [0x14381a, 0x1e5224, 0x2e7a32, 0x6aaa4a])],
      [10, (d, x, y) => d.house(x, y, 0x6aaa4a)],
    ],
  },
  pont_sagiciel: {
    road: [0xd8dee8, 0xb6bec8, 0x6a7280],
    specks: [0x6ab854, 0xc0f0a0, 0xffffff],
    decor: [
      [3, (d, x, y) => d.tree(x, y)],
      [2, (d, x, y) => d.house(x, y, [0x4a7ad8, 0xe84a3a, 0xffcb05][(x + y) % 3])],
      [1, (d, x, y) => d.rock(x, y, 2)],
    ],
    landmarks: [
      [20, (d, x, y) => {
        d.bridgeDeck(x - 18, y, 37);
        d.bridgePylon(x - 8, y, 24);
        d.bridgePylon(x + 8, y, 24);
      }],
      [12, (d, x, y) => {
        d.skyscraper(x - 6, y, 5, 16, 0x9aa2b8);
        d.skyscraper(x, y, 6, 22, 0x7a849a);
      }],
    ],
  },
  desert_delassant: {
    road: [0xf8e0b0, 0xe0c088, 0x8a5a30],
    specks: [0xc88a48, 0xfff0b8, 0xb07840],
    decor: [
      [3, (d, x, y) => d.cactus(x, y)],
      [3, (d, x, y, r) => d.column(x, y, 3 + Math.floor(r() * 5), true, SAND_ROCK)],
      [2, (d, x, y) => d.sandstorm(x, y - 3, 4)],
      [1, (d, x, y) => d.rock(x, y, 2, SAND_ROCK)],
    ],
    landmarks: [
      [18, (d, x, y) => d.sandCastle(x, y)],
      [12, (d, x, y) => d.pyramid(x, y, 13)],
    ],
  },
  meanville: {
    road: [0xd8c8b0, 0xcab89e, 0x7a6a5a],
    specks: [0xff5a8a, 0xffe066, 0x5ac8ff, 0x62a84a],
    decor: [
      [3, (d, x, y) => d.tree(x, y)],
      [2, (d, x, y) => d.pylon(x, y)],
      [2, (d, x, y) => {
        d.rect(0x2a2a3a, x, y - 7, 1, 7);
        d.rect(0xfff3b0, x - 1, y - 8, 3, 1);
      }],
      [1, (d, x, y) => d.house(x, y, [0xffcb05, 0xe84a3a][(x + y) % 2])],
    ],
    landmarks: [
      [18, (d, x, y) => d.ferrisWheel(x, y, 13)],
      [12, (d, x, y) => d.powerStation(x, y)],
    ],
  },
  tour_celeste: {
    road: [0xe0d8e8, 0xc8bcd4, 0x5e5674],
    specks: [0xf0a8c8, 0xffffff, 0x58964e],
    decor: [
      [4, (d, x, y) => d.grave(x, y)],
      [2, (d, x, y) => d.pine(x, y, 8)],
      [2, (d, x, y) => d.candle(x, y)],
      [1, (d, x, y, r) => d.flowers(x, y, r, 4, [0xf0a8c8, 0xffffff])],
    ],
    landmarks: [
      [16, (d, x, y) => {
        d.mountain(x, y, 14, 8, false, [0x8ac87a, 0x5e9a52, 0, 0]);
        d.celestialTower(x, y - 6, 34);
      }],
    ],
  },
  volucite: {
    road: [0x9aa0aa, 0x7a7e88, 0x32363c],
    specks: [0x5c6068, 0xb8bcc8, 0xe8c040],
    density: 60,
    decor: [
      [5, (d, x, y, r) => d.skyscraper(x - 3, y, 5 + Math.floor(r() * 3), 10 + Math.floor(r() * 14), [0x9aa2b8, 0x7a849a, 0xa8b0c4, 0x6a7488][Math.floor(r() * 4)])],
      [2, (d, x, y) => d.tree(x, y, [0x1f4a2a, 0x2e6a3a, 0x4a8a4a, 0x7aaa6a])],
      [1, (d, x, y) => {
        d.rect(0x2a2c34, x, y - 8, 1, 8);
        d.rect(0xfff3b0, x, y - 9, 3, 1);
      }],
    ],
    landmarks: [
      [14, (d, x, y) => {
        d.skyscraper(x - 9, y, 7, 30, 0x7a849a);
        d.skyscraper(x - 1, y, 8, 40, 0x8a94a8);
        d.skyscraper(x + 8, y, 6, 26, 0xa8b0c4);
      }],
      [12, (d, x, y) => {
        d.skyscraper(x - 4, y, 6, 22, 0x6a7488);
        d.skyscraper(x + 3, y, 5, 16, 0x9aa2b8);
      }],
    ],
  },
  mont_fore: {
    road: [0xc8d6e8, 0xa8bad4, 0x52607a],
    specks: [0xffffff, 0xc8dcf0, 0x9ad0f0],
    density: 70,
    decor: [
      [5, (d, x, y, r) => d.pine(x, y, 8 + Math.floor(r() * 4), [0x1e4a34, 0x2e6a4a, 0xffffff])],
      [2, (d, x, y, r) => d.crystal(x, y, 4 + Math.floor(r() * 4), [0x4a88b8, 0x9ad0f0, 0xe8f8ff])],
      [1, (d, x, y) => d.rock(x, y, 2, [0x52607a, 0x8a94a8, 0xffffff])],
    ],
    landmarks: [
      [20, (d, x, y) => {
        d.mountain(x, y, 20, 30, true, [0x8a94a8, 0x5e6a80, 0xffffff, 0xd8e4f0]);
        d.iceCave(x, y);
      }],
      [12, (d, x, y) => d.mountain(x, y, 11, 14, true, [0x8a94a8, 0x5e6a80, 0xffffff, 0xd8e4f0])],
    ],
  },
  tour_dragospire: {
    road: [0xb0c8c0, 0x8aa8a0, 0x283632],
    specks: [0x3a524a, 0x8aa8a0, 0xb0e0c8],
    decor: [
      [3, (d, x, y, r) => d.column(x, y, 3 + Math.floor(r() * 5), true, [0x3a524a, 0x628278, 0x8aa8a0])],
      [3, (d, x, y) => d.pine(x, y, 9, [0x1e4a3a, 0x2e6a4a, 0x4a8a5a])],
      [2, (d, x, y) => d.rock(x, y, 3, [0x283632, 0x4a6058, 0x8aa8a0])],
    ],
    landmarks: [
      [18, (d, x, y) => d.dragonspire(x, y, 40)],
      [12, (d, x, y) => d.mountain(x, y, 12, 16, true, [0x7a8a90, 0x5a6a70, 0xffffff, 0xd8e4f0])],
    ],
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
  const st = WORLD_STYLES[map];
  const b = { ...BIOMES[map], ...st.land };
  const region = REGIONS[regionOfMap(map)].sea;
  const [seaA, seaB, shalA, shalB, foam, wave] = st.sea ?? [region[0], region[1], 0x6cc4f0, 0x5ab4e8, 0xeafcff, 0xb8e4ff];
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
  const archipelago = map === 'ocean' || !!st.islets;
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
      let c = (BAYER[y & 3][x & 3] + ((x * 7 + y * 13) % 5)) % 9 === 0 ? seaB : seaA;
      if (mask(x, y - CL / 2, archipelago ? 6 : 10) || mask(x, y, archipelago ? 5 : 9)) c = (x + y) % 2 ? shalA : shalB;
      if ((mask(x, y - CL + 1, 2) || mask(x, y, 2)) && (x + y) % 3 !== 0) c = foam;
      put(c, x, y);
    }
  for (let k = 0; k < 60; k++) {
    const x = Math.floor(rng() * W);
    const y = Math.floor(rng() * H);
    if (mask(x, y, 12) || mask(x, y - CL, 12) || (archipelago && laneDist(x, y) < 4)) continue;
    for (const [dx, dy] of [[0, 0], [1, -1], [2, -1], [3, 0]]) put(wave, x + dx, y + dy);
  }
  if (st.seaDecor) {
    const [n, draw] = st.seaDecor;
    for (let k = 0, done = 0; k < 400 && done < n; k++) {
      const x = Math.floor(14 + rng() * (W - 28));
      const y = Math.floor(10 + rng() * (H - 20));
      if (mask(x, y, 16) || mask(x, y - CL, 16) || (archipelago && laneDist(x, y) < 12)) continue;
      draw(put, x, y, rng);
      done++;
    }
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
  const density = st.density ?? 46;
  for (let k = 0; k < (st.density ? 400 + density * 4 : 400) && placed.length < density; k++) {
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
      if (st.islets) draws.push([cy, () => st.islets!(d, cx, cy, r, i === big)]);
      else if (i === big) draws.push([cy, () => d.lighthouse(cx, cy)]);
      else {
        draws.push([cy, () => d.palm(cx - 1, cy, i % 2 ? 1 : -1)]);
        if (r >= 8) draws.push([cy + 2, () => d.rock(cx + 5, cy + 2, 2)]);
        if (r >= 10) draws.push([cy - 1, () => d.palm(cx - 6, cy - 1, 1)]);
      }
    });
  }
  if (map === 'ocean')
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
  // ------------------------------------------------------------------ Johto
  // sanctuaire de la forêt : cabane de bois sombre, grand toit pentu moussu, chênes de part et d'autre
  bois_chenes: (d, x, y) => {
    d.oak(x - 15, y + 1, 1.5);
    d.oak(x + 15, y + 1, 1.5);
    d.rect(0x3a2414, x - 12, y - 2, 25, 2);
    d.rect(0x6a4422, x - 10, y - 14, 21, 12);
    d.rect(0x4a2e18, x + 7, y - 14, 4, 12);
    for (const px of [-10, -4, 4, 10]) d.rect(0x3a2414, x + px, y - 14, 1, 12);
    roof(d, x, y - 14, 15, 12, 0x5a3a20, 0x3a2414);
    for (let j = 0; j < 12; j += 3) for (let i = -Math.round((j / 11) * 15); i <= Math.round((j / 11) * 15); i += 4) d.rect(0x4a7a3a, x + i, y - 25 + j, 2, 1);
    d.rect(0x8a5a32, x - 16, y - 14, 33, 1);
    // corde sacrée et papiers
    d.rect(0xf4ead8, x - 9, y - 12, 19, 1);
    for (const px of [-6, 0, 6]) d.rect(0xffffff, x + px, y - 11, 1, 2);
    d.rect(0x8ad85a, x, y - 27, 1, 2);
    gymDoor(d, x, y - 2, 0x3a2414, y - 18);
  },
  // tour de pierre battue par les vagues, créneaux, bannière bleue
  iles_tourbillon: (d, x, y) => {
    d.rect(0x5e6670, x - 10, y - 26, 21, 26);
    d.rect(0x8a929c, x - 10, y - 26, 5, 26);
    d.rect(0x3a424c, x + 6, y - 26, 5, 26);
    for (let j = 0; j < 26; j += 4) d.rect(0x464c56, x - 10, y - 26 + j, 21, 1);
    for (let i = -11; i <= 9; i += 4) d.rect(0x7a828c, x + i, y - 30, 3, 4);
    d.rect(0x3a9ae8, x - 7, y - 24, 3, 8);
    d.rect(0x3a9ae8, x + 5, y - 24, 3, 8);
    d.rect(0xffffff, x - 6, y - 21, 1, 2);
    d.rect(0xffffff, x + 6, y - 21, 1, 2);
    d.rect(0x1a2a3a, x - 1, y - 20, 3, 3);
    // vagues et écume au pied
    for (let i = -18; i <= 18; i++) {
      d.rect(Math.sin(i * 0.8) > 0 ? 0x3a9ae8 : 0x6ac8f8, x + i, y - 1 + Math.round(Math.sin(i * 0.8)), 1, 2);
      if (i % 3 === 0) d.rect(0xeafcff, x + i, y - 2 + Math.round(Math.sin(i * 0.8)), 1, 1);
    }
    d.seaStack(x - 16, y - 1, 9);
    d.seaStack(x + 17, y - 1, 7);
    gymDoor(d, x, y - 1, 0x2a3038, y - 26);
  },
  // petit temple antique : degrés, colonnes, fronton et glyphe
  ruines_alpha: (d, x, y) => {
    const pal = [0x8a7e68, 0xb0a48a, 0xd8ccb0, 0xf0e4c8];
    d.rect(pal[1], x - 17, y - 3, 35, 3);
    d.rect(pal[3], x - 17, y - 3, 35, 1);
    d.rect(pal[2], x - 14, y - 18, 29, 15);
    d.rect(pal[0], x + 11, y - 18, 4, 15);
    for (const px of [-13, -8, 7, 12]) {
      d.rect(pal[3], x + px, y - 18, 2, 15);
      d.rect(pal[0], x + px + 2, y - 18, 1, 15);
    }
    d.rect(pal[1], x - 16, y - 20, 33, 2);
    roof(d, x, y - 20, 16, 8, pal[3], pal[1]);
    // glyphe façon Zarbi au fronton
    for (const [dx, dy] of [[-1, -24], [1, -24], [-2, -23], [2, -23], [-2, -22], [2, -22], [-1, -21], [1, -21], [0, -21], [0, -24]]) d.rect(0x3a2e22, x + dx, y + dy, 1, 1);
    d.rect(0xffe9a0, x, y - 23, 1, 2);
    d.column(x - 19, y, 8, true, pal);
    d.column(x + 19, y, 5, true, pal);
    gymDoor(d, x, y - 3, pal[0], y - 32);
  },
  // grange rouge au toit brisé, silo, bottes de foin
  ferme: (d, x, y) => {
    d.rect(0xb8c0c8, x + 13, y - 24, 6, 24);
    d.rect(0xe8ecf0, x + 13, y - 24, 2, 24);
    for (let j = 0; j < 24; j += 4) d.rect(0x8a929c, x + 13, y - 23 + j, 6, 1);
    d.disc(0xc8302a, x + 16, y - 24, 3.4, 0.7);
    d.rect(0xc8302a, x - 14, y - 15, 27, 15);
    d.rect(0x9a2420, x + 9, y - 15, 4, 15);
    for (let j = 0; j < 15; j += 3) d.rect(0xa82a24, x - 14, y - 14 + j, 27, 1);
    for (let j = 0; j < 9; j++) {
      const half = j < 4 ? 6 + j * 2 : 14;
      d.rect(j % 2 ? 0x6a3a2a : 0x8a4a34, x - half, y - 24 + j, half * 2 + 1, 1);
    }
    d.rect(0xf4f0e8, x - 15, y - 16, 29, 1);
    d.rect(0xf4f0e8, x - 5, y - 13, 11, 13);
    d.rect(0xf8e080, x - 2, y - 21, 5, 3);
    for (const hx of [-17, -12]) {
      d.disc(0xc89a38, x + hx, y - 3, 3, 0.9);
      d.disc(0xf0d070, x + hx - 0.5, y - 3.5, 2, 0.9);
    }
    gymDoor(d, x, y, 0xf4f0e8, y - 30);
  },
  // pagode calcinée : toits cassés, poutres noircies, braises et fumée
  tour_cendree: (d, x, y) => {
    d.rect(0x3a2a20, x - 13, y - 13, 27, 13);
    d.rect(0x241a14, x + 9, y - 13, 5, 13);
    for (const px of [-12, -6, 6, 11]) d.rect(0x1a110c, x + px, y - 13, 2, 13);
    const tier = (yy: number, half: number) => {
      for (let i = -half; i <= half; i++) {
        if ((i * 5 + yy) % 7 === 0) continue;
        d.rect(i < 0 ? 0x5a4a40 : 0x3a302a, x + i, yy, 1, 2);
      }
      d.rect(0x1a110c, x - half - 1, yy - 1, 2, 1);
      d.rect(0x1a110c, x + half, yy - 1, 2, 1);
    };
    tier(y - 15, 17);
    d.rect(0x3a2a20, x - 9, y - 21, 19, 6);
    tier(y - 23, 13);
    d.rect(0x3a2a20, x - 5, y - 27, 9, 4);
    // toit du haut effondré
    for (let i = -8; i <= 5; i++) d.rect(0x2e241e, x + i, y - 29 + Math.round(Math.abs(i + 2) * 0.3), 1, 2);
    for (const [ex, ey] of [[-9, -16], [8, -15], [-4, -24], [5, -23], [0, -29], [-14, -2], [13, -1]]) d.rect(0xff7a1a, x + ex, y + ey, 1, 1);
    d.rect(0xffd24a, x - 9, y - 17, 1, 1);
    d.disc(0x6a625e, x - 3, y - 32, 2);
    d.disc(0x8a8480, x + 1, y - 35, 2.4);
    gymDoor(d, x, y, 0x1a110c, y - 19);
  },
  // refuge de montagne : murs de pierre, toit enneigé, cheminée qui fume, stalactites
  mont_argente: (d, x, y) => {
    d.rect(0x7e8696, x - 14, y - 15, 29, 15);
    for (let j = 0; j < 15; j += 3) for (let i = (j / 3) % 2 ? 0 : 3; i < 29; i += 6) d.rect(0x5e6676, x - 14 + i, y - 15 + j, 1, 3);
    for (let j = 0; j < 15; j += 3) d.rect(0x5e6676, x - 14, y - 15 + j, 29, 1);
    d.rect(0x4a5262, x + 11, y - 15, 4, 15);
    d.rect(0x6a4a2a, x + 7, y - 30, 4, 10);
    d.disc(0xc8ccd4, x + 10, y - 33, 2);
    d.disc(0xe0e4ea, x + 12, y - 36, 1.6);
    roof(d, x, y - 15, 17, 10, 0xffffff, 0xd0d8e4);
    d.rect(0xb8c4d4, x - 17, y - 16, 35, 1);
    for (let i = -16; i <= 16; i += 3) d.rect(0xd8ecf8, x + i, y - 15, 1, 2 + (i % 2 ? 1 : 0));
    for (const wx of [-11, 8]) {
      d.rect(0xffd24a, x + wx, y - 11, 3, 3);
      d.rect(0x6a4a2a, x + wx + 1, y - 11, 1, 3);
    }
    d.rock(x - 18, y, 3, [0x5e6676, 0x9aa2b0, 0xffffff]);
    gymDoor(d, x, y, 0x6a4a2a, y - 20);
  },
  // pagode dorée à trois toits, piliers rouges, cloche au sommet, érables
  tour_carillon: (d, x, y) => {
    d.tree(x - 18, y + 1, [0x7a2010, 0xc0301c, 0xf07a1a, 0xffc04a]);
    d.tree(x + 18, y + 1, [0x8a4a10, 0xd87a1a, 0xf0b030, 0xfff080]);
    d.rect(0xd8a040, x - 12, y - 12, 25, 12);
    for (const px of [-12, -6, 6, 11]) d.rect(0xc8302a, x + px, y - 12, 2, 12);
    const tier = (yy: number, half: number) => {
      d.rect(0xb08020, x - half, yy, half * 2 + 1, 2);
      d.rect(0xf0c040, x - half + 2, yy - 2, half * 2 - 3, 2);
      d.rect(0xb08020, x - half - 2, yy - 1, 3, 1);
      d.rect(0xb08020, x + half, yy - 1, 3, 1);
      d.rect(0xfff3b0, x - half + 2, yy - 2, half * 2 - 3, 1);
    };
    tier(y - 14, 16);
    d.rect(0xd8a040, x - 9, y - 19, 19, 5);
    d.rect(0xc8302a, x - 9, y - 19, 2, 5);
    d.rect(0xc8302a, x + 8, y - 19, 2, 5);
    tier(y - 21, 12);
    d.rect(0xd8a040, x - 6, y - 26, 13, 5);
    tier(y - 28, 8);
    // cloche
    d.rect(0x6a4a10, x, y - 33, 1, 3);
    d.rect(0xc89a32, x - 2, y - 32, 5, 2);
    d.rect(0xf0c860, x - 1, y - 33, 3, 1);
    gymDoor(d, x, y, 0x8a2a1a, y - 23);
  },
  // entrée de grotte de glace : mont gelé, stalactites, cristaux bleus
  grotte_glace: (d, x, y) => {
    d.disc(0x4a78a0, x, y - 10, 19, 0.65);
    d.disc(0x8ab8d8, x - 1, y - 11, 17.5, 0.6);
    d.disc(0xc8e4f8, x - 4, y - 14, 11, 0.55);
    d.disc(0xffffff, x - 7, y - 18, 5, 0.5);
    d.rect(0x4a78a0, x - 19, y - 2, 39, 2);
    d.disc(0x0e1a2a, x, y - 5, 7, 0.95);
    d.rect(0x0e1a2a, x - 7, y - 5, 15, 5);
    for (const i of [-6, -4, -2, 0, 2, 4, 6]) d.rect(0xeaf8ff, x + i, y - 11 + Math.abs(i) * 0.5, 1, 2 + (i % 4 === 0 ? 1 : 0));
    for (const [cx, h] of [[-15, 9], [-12, 6], [13, 10], [16, 6]]) d.crystal(x + cx, y, h, [0x2a5ab8, 0x8ab8ff, 0xd8ecff]);
    gymDoor(d, x, y, 0x6a98c0, y - 21);
  },

  // ------------------------------------------------------------------ Hoenn
  // cabane perchée dans un grand arbre, échelle, feuillage tropical
  foret_tropicale: (d, x, y) => {
    d.rect(0x5a3a1e, x - 5, y - 18, 11, 18);
    d.rect(0x8a6a3a, x - 5, y - 18, 3, 18);
    d.rect(0x4a2e18, x + 4, y - 18, 2, 18);
    for (const [dx, len] of [[-9, 4], [6, 4]]) d.rect(0x5a3a1e, x + dx, y - 2, len, 2);
    // plateforme et cabane
    d.rect(0x6a4422, x - 15, y - 20, 31, 2);
    d.rect(0xc8905a, x - 11, y - 28, 23, 8);
    d.rect(0x9a6a3a, x + 8, y - 28, 4, 8);
    for (let j = 0; j < 8; j += 2) d.rect(0xa87a4a, x - 11, y - 28 + j, 23, 1);
    d.rect(0x4ab0f0, x - 8, y - 26, 3, 3);
    d.rect(0x4ab0f0, x + 5, y - 26, 3, 3);
    for (const [cx, cy, r] of [[-12, -31, 6], [12, -31, 6], [0, -33, 8]]) [0x1e6a2a, 0x2e9a3a, 0x5ad05a].forEach((c, k) => d.disc(c, x + cx - k * 0.6, y + cy - k * 0.8, r - k * 1.6, 0.7));
    // échelle
    for (let j = 0; j < 18; j += 3) d.rect(0xc8a070, x - 13, y - 18 + j, 4, 1);
    d.rect(0x8a6a3a, x - 13, y - 18, 1, 18);
    d.rect(0x8a6a3a, x - 10, y - 18, 1, 18);
    d.fern(x + 13, y);
    d.fern(x - 17, y);
    gymDoor(d, x, y, 0x3a2414, y - 23);
  },
  // dôme sous-marin : coupole de verre, socle, coraux et bulles
  fonds_marins: (d, x, y) => {
    d.rect(0x2a3a5a, x - 17, y - 5, 35, 5);
    d.rect(0x4a5a7a, x - 17, y - 5, 35, 1);
    for (const px of [-14, -7, 7, 14]) d.rect(0x6ac8f8, x + px, y - 3, 2, 1);
    d.disc(0x2a4a8a, x, y - 6, 15, 0.95);
    d.disc(0x5a9ae0, x - 0.5, y - 6.5, 14, 0.92);
    d.disc(0x8ac8f8, x - 3, y - 10, 9, 0.85);
    d.disc(0xd8f4ff, x - 7, y - 14, 2.6, 0.8);
    d.rect(0x2a3a5a, x - 15, y - 6, 31, 1);
    for (let i = -11; i <= 11; i += 5) d.rect(0x2a4a8a, x + i, y - 18 + Math.round(Math.abs(i) * 0.6), 1, 12 - Math.round(Math.abs(i) * 0.6));
    d.coral(x - 19, y, 0xf06a8a);
    d.coral(x + 18, y, 0xf0a040);
    d.coral(x + 15, y, 0xb070e0);
    for (const [bx, by] of [[12, -24], [14, -28], [11, -31], [-13, -22], [-12, -27]]) {
      d.rect(0xd8f4ff, x + bx, y + by, 2, 1);
      d.rect(0x8ac8f8, x + bx, y + by + 1, 2, 1);
    }
    gymDoor(d, x, y - 5, 0x2a3a5a, y - 26);
  },
  // fort de grès rouge : murailles crénelées, deux tours, fanions
  desert_tempete: (d, x, y) => {
    d.rect(0xd8844a, x - 13, y - 14, 27, 14);
    d.rect(0xb86a38, x + 10, y - 14, 4, 14);
    for (let i = -13; i <= 11; i += 4) d.rect(0xe8a070, x + i, y - 17, 2, 3);
    for (const sx of [-1, 1]) {
      const tx = x + sx * 15;
      d.rect(0xc87440, tx - 4, y - 24, 9, 24);
      d.rect(0xa85a30, tx + 2, y - 24, 3, 24);
      for (let i = -4; i <= 4; i += 3) d.rect(0xe8a070, tx + i, y - 27, 2, 3);
      d.rect(0x3a1a0e, tx - 1, y - 18, 2, 3);
      d.rect(0x3a2a20, tx, y - 34, 1, 7);
      d.rect(0xe89850, tx + 1, y - 34, 4, 2);
      d.rect(0xffe0b0, tx + 1, y - 34, 2, 1);
    }
    for (let j = 0; j < 14; j += 4) d.rect(0xb86a38, x - 13, y - 14 + j, 27, 1);
    gymDoor(d, x, y, 0x6a3018, y - 21);
  },
  // centrale de Nouvelle Lavandia : bâtiment sombre, bandes néon, tour de refroidissement, flaques
  lavandia: (d, x, y) => {
    d.rect(0x4a5262, x + 6, y - 32, 9, 14);
    for (let j = 0; j < 14; j++) d.rect(0x5a6474, x + 6 + Math.round(Math.abs(j - 7) * 0.3), y - 32 + j, 9 - Math.round(Math.abs(j - 7) * 0.6), 1);
    d.rect(0x8a94a4, x + 7, y - 32, 2, 14);
    d.disc(0xc8ccd4, x + 10, y - 35, 2.6);
    d.disc(0xe0e4ea, x + 7, y - 37, 2);
    d.rect(0x2a323e, x - 16, y - 18, 33, 18);
    d.rect(0x1c222c, x + 12, y - 18, 5, 18);
    d.rect(0x3ae0f0, x - 16, y - 18, 33, 1);
    d.rect(0x3ae0f0, x - 16, y - 10, 33, 1);
    for (const wx of [-13, -9, 6, 10]) d.rect(wx % 2 ? 0xe05ae0 : 0x3ae0f0, x + wx, y - 15, 2, 3);
    const bolt = [[1, 0], [0, 1], [-1, 2], [-2, 3], [-1, 3], [0, 3], [1, 3], [0, 4], [-1, 5]];
    for (const [bx, by] of bolt) d.rect(0xf8d838, x - 13 + bx, y - 28 + by * 1.2, 2, 2);
    d.rect(0x0c141c, x - 19, y, 10, 1);
    d.rect(0x3ae0f0, x - 17, y, 4, 1);
    d.rect(0x0c141c, x + 12, y, 8, 1);
    d.rect(0xe05ae0, x + 14, y, 3, 1);
    gymDoor(d, x, y, 0x10141a, y - 23);
  },
  // auberge des sources chaudes : chalet de bois, bassin fumant, lanterne
  mont_chimnee: (d, x, y) => {
    d.rect(0xa87a4a, x - 12, y - 14, 25, 14);
    d.rect(0x7a5430, x + 9, y - 14, 4, 14);
    for (let j = 0; j < 14; j += 3) d.rect(0x8a6038, x - 12, y - 14 + j, 25, 1);
    roof(d, x, y - 14, 16, 9, 0x6a6466, 0x4a4446);
    d.rect(0x3a3032, x - 17, y - 14, 35, 1);
    // rideau de l'entrée (noren) et lanterne
    d.rect(0x2a4a8a, x - 5, y - 12, 11, 3);
    d.rect(0xffffff, x - 1, y - 11, 3, 1);
    d.rect(0xe84a2a, x + 9, y - 10, 3, 4);
    d.rect(0xffd24a, x + 10, y - 9, 1, 2);
    // bassin fumant
    d.disc(0x5a5456, x - 16, y - 1, 6, 0.45);
    d.disc(0x8ad8e8, x - 16, y - 1, 5, 0.38);
    d.rect(0xd8f8ff, x - 18, y - 2, 2, 1);
    for (const [dx, dy] of [[-18, -5], [-17, -7], [-15, -6], [-14, -9], [-16, -10], [-17, -12], [-15, -13]]) d.rect(0xf0eeec, x + dx, y + dy, 1, 1);
    d.rect(0xf0eeec, x + 2, y - 27, 1, 2);
    d.rect(0xe0dcd8, x + 3, y - 30, 1, 2);
    gymDoor(d, x, y, 0x4a3022, y - 19);
  },
  // grotte de cristal : arche de roche bleutée, cristaux violets, météorite
  chute_meteore: (d, x, y) => {
    d.disc(0x262a3c, x, y - 11, 18, 0.7);
    d.disc(0x4a4e66, x - 1, y - 12, 16.5, 0.65);
    d.disc(0x7a7e98, x - 5, y - 16, 8, 0.55);
    d.rect(0x262a3c, x - 18, y - 2, 37, 2);
    d.disc(0x0e0c18, x, y - 5, 7, 0.95);
    d.rect(0x0e0c18, x - 7, y - 5, 15, 5);
    for (const [cx, h, pal] of [[-15, 10, 0], [-11, 6, 1], [12, 11, 0], [16, 7, 1], [-5, -20, 0], [6, -19, 1]] as const) {
      const p = pal ? [0x4a6ad8, 0x8ab8ff, 0xe8f0ff] : [0x6a4ad0, 0x9a7af0, 0xe8e0ff];
      if (h > 0) d.crystal(x + cx, y, h, p);
      else d.crystal(x + cx, y + h, 6, p);
    }
    d.disc(0x3a3648, x + 2, y - 27, 3);
    d.rect(0xb89aff, x + 1, y - 28, 2, 1);
    d.rect(0xe8dcff, x + 3, y - 27, 1, 1);
    gymDoor(d, x, y, 0x4a4e66, y - 19);
  },
  // sanctuaire du sommet : petit temple de pierre, bougies, orbes rouge et bleu, brume
  mont_memoria: (d, x, y) => {
    d.rect(0x6a6a7a, x - 16, y - 3, 33, 3);
    d.rect(0x9a9aa8, x - 16, y - 3, 33, 1);
    d.rect(0x8a8a9a, x - 11, y - 17, 23, 14);
    d.rect(0x6a6a7a, x + 8, y - 17, 4, 14);
    roof(d, x, y - 17, 15, 9, 0x6a5a8a, 0x4a3e6a);
    d.rect(0xb8a8e0, x - 15, y - 17, 31, 1);
    d.rect(0x9a7ad0, x - 8, y - 15, 2, 6);
    d.rect(0x9a7ad0, x + 7, y - 15, 2, 6);
    // orbes sur leurs socles
    for (const [ox, c, l] of [[-15, 0xd83a3a, 0xff9a8a], [15, 0x3a5ad8, 0x9ab8ff]] as const) {
      d.rect(0x6a6a7a, x + ox - 1, y - 9, 3, 6);
      d.disc(c, x + ox, y - 11, 2.2);
      d.rect(l, x + ox - 1, y - 12, 1, 1);
    }
    for (const cx of [-11, -8, 8, 11]) d.candle(x + cx, y - 3);
    gymDoor(d, x, y - 3, 0x4a3e6a, y - 21);
  },
  // sommet du Pilier Céleste : rotonde de pierre sur le fût de la tour, au-dessus des nuages
  pilier_celeste: (d, x, y) => {
    d.skyPillar(x, y, 14, 10);
    d.rect(0x6a7a76, x - 13, y - 16, 27, 2);
    d.rect(0xa4b2ae, x - 13, y - 16, 27, 1);
    for (const px of [-11, -6, 5, 10]) {
      d.rect(0xb8c8c4, x + px, y - 27, 2, 11);
      d.rect(0x6a7a76, x + px + 2, y - 27, 1, 11);
    }
    d.rect(0x8a9a96, x - 13, y - 29, 27, 2);
    d.disc(0x2e8a5a, x, y - 30, 11, 0.4);
    d.disc(0x3aa86a, x - 1, y - 31, 9, 0.35);
    d.rect(0xffe066, x, y - 36, 1, 2);
    for (const [cx, cy, r] of [[-17, -2, 4], [17, -1, 4], [-10, 1, 3], [11, 1, 3]] as const) d.cloud(x + cx, y + cy, r);
    gymDoor(d, x, y - 16, 0x52605c, y - 33);
  },

  // ------------------------------------------------------------------ Sinnoh
  // serre : armature verte, vitres claires, plantes et fleurs à l'intérieur
  pres_floraville: (d, x, y) => {
    d.rect(0x8a6a4a, x - 16, y - 2, 33, 2);
    d.rect(0xc8eef0, x - 15, y - 16, 31, 14);
    for (let j = 0; j < 10; j++) d.rect(0xc8eef0, x - 15 + j, y - 17 - j, 31 - j * 2, 1);
    for (let i = -15; i <= 15; i += 5) d.rect(0x2e7a3a, x + i, y - 16, 1, 14);
    for (let j = 0; j < 10; j++) {
      d.rect(0x2e7a3a, x - 15 + j, y - 17 - j, 1, 1);
      d.rect(0x2e7a3a, x + 15 - j, y - 17 - j, 1, 1);
    }
    d.rect(0x2e7a3a, x - 15, y - 16, 31, 1);
    d.rect(0x2e7a3a, x - 5, y - 26, 11, 1);
    for (const [cx, cy, r] of [[-11, -6, 3], [11, -6, 3], [-8, -12, 2.5], [9, -12, 2.5]]) d.disc(0x5aac4a, x + cx, y + cy, r, 0.9);
    for (const [fx, fy, c] of [[-12, -8, 0xf08ab8], [-9, -5, 0xffe066], [10, -8, 0xffffff], [12, -5, 0xf08ab8], [-7, -13, 0xffe066], [8, -13, 0xf08ab8]] as const) d.rect(c, x + fx, y + fy, 1, 1);
    for (let j = 0; j < 8; j += 2) d.rect(0xffffff, x - 13 + j, y - 15 + j, 1, 1);
    gymDoor(d, x, y - 2, 0x2e7a3a, y - 21);
  },
  // dojo sur pilotis au bord du lac : toit à deux étages, eau calme au pied
  lac_verite: (d, x, y) => {
    for (let i = -20; i <= 20; i++) d.rect((i + 40) % 4 ? 0x5ab8d8 : 0xd8f4ff, x + i, y, 1, 1);
    for (const px of [-13, -6, 6, 13]) d.rect(0x5a3a1e, x + px, y - 4, 2, 5);
    d.rect(0x8a6a42, x - 16, y - 5, 33, 2);
    d.rect(0xf4ead8, x - 12, y - 15, 25, 10);
    for (const px of [-12, -4, 4, 12]) d.rect(0x6a4422, x + px, y - 15, 1, 10);
    d.rect(0x6a4422, x - 12, y - 15, 25, 1);
    const tier = (yy: number, half: number) => {
      d.rect(0x2a4a6a, x - half, yy, half * 2 + 1, 2);
      d.rect(0x3a6a8a, x - half + 2, yy - 2, half * 2 - 3, 2);
      d.rect(0x2a4a6a, x - half - 1, yy - 1, 2, 1);
      d.rect(0x2a4a6a, x + half, yy - 1, 2, 1);
    };
    tier(y - 17, 16);
    d.rect(0xf4ead8, x - 7, y - 22, 15, 5);
    tier(y - 24, 11);
    d.rect(0xd8c890, x, y - 29, 1, 3);
    gymDoor(d, x, y - 5, 0x6a4422, y - 20);
  },
  // bâtiment de la mine : briques sombres, cheminée qui fume, wagonnet
  mine_charbourg: (d, x, y) => {
    d.rect(0x6a4a3a, x - 14, y - 16, 29, 16);
    for (let j = 0; j < 16; j += 3) for (let i = (j / 3) % 2 ? 0 : 2; i < 29; i += 4) d.rect(0x4a3228, x - 14 + i, y - 16 + j, 1, 3);
    for (let j = 0; j < 16; j += 3) d.rect(0x4a3228, x - 14, y - 16 + j, 29, 1);
    d.rect(0x3a2a20, x + 11, y - 16, 4, 16);
    roof(d, x, y - 16, 16, 6, 0x5a5a6a, 0x3a3a44);
    d.rect(0x3a3a44, x + 8, y - 28, 5, 10);
    d.rect(0x5a5a6a, x + 8, y - 28, 1, 10);
    d.disc(0x5a5456, x + 10, y - 30, 2.2);
    d.disc(0x7a7476, x + 12, y - 33, 1.8);
    for (const wx of [-11, -7, 6]) d.rect(0xffc04a, x + wx, y - 12, 2, 3);
    d.minecart(x - 17, y);
    d.minecart(x + 18, y);
    gymDoor(d, x, y, 0x3a2a20, y - 19);
  },
  // centrale du vent : bâtiment blanc et jaune, grande éolienne derrière
  eoliennes: (d, x, y) => {
    d.turbine(x + 13, y - 15, 13);
    d.rect(0xf4f4ec, x - 14, y - 15, 29, 15);
    d.rect(0xd8d8cc, x + 11, y - 15, 4, 15);
    d.rect(0xf8d838, x - 14, y - 17, 29, 2);
    d.rect(0xfff3a0, x - 14, y - 17, 29, 1);
    for (const wx of [-11, -7, 6, 10]) d.rect(0x5ab8e8, x + wx, y - 12, 2, 3);
    const bolt = [[1, 0], [0, 1], [-1, 2], [0, 2], [1, 2], [0, 3], [-1, 4]];
    for (const [bx, by] of bolt) d.rect(0xf8d838, x - 10 + bx, y - 24 + by, 1, 1);
    gymDoor(d, x, y, 0x8a8a7a, y - 21);
  },
  // manoir gothique : pierre violacée, trois flèches, vitraux
  vieux_chateau: (d, x, y) => {
    d.rect(0x4a3e52, x - 14, y - 17, 29, 17);
    d.rect(0x342a3a, x + 11, y - 17, 4, 17);
    roof(d, x, y - 17, 12, 9, 0x3a2a42, 0x2a1e30);
    for (const sx of [-15, 15]) {
      d.rect(0x3e3448, x + sx - 3, y - 26, 7, 26);
      for (let j = 0; j < 9; j++) d.rect(0x2a1e30, x + sx - Math.max(0, 4 - Math.floor(j / 2)), y - 35 + j, Math.max(1, 1 + Math.floor(j / 2) * 2), 1);
      d.rect(0xb08ae0, x + sx, y - 22, 1, 3);
      d.rect(0xffe066, x + sx - 1, y - 14, 3, 3);
    }
    for (const wx of [-8, 7]) {
      d.disc(0x8a3ab0, x + wx, y - 12, 2);
      d.rect(0xffe066, x + wx, y - 12, 1, 1);
    }
    d.rect(0xb08ae0, x, y - 28, 1, 3);
    gymDoor(d, x, y, 0x1a1420, y - 21);
  },
  // case du safari : toit de chaume, pilotis sur la boue, massettes
  grand_marais: (d, x, y) => {
    d.rect(0x4a3e28, x - 20, y - 1, 41, 2);
    for (const px of [-12, -4, 4, 12]) d.rect(0x5a3a1e, x + px, y - 4, 2, 4);
    d.rect(0xa87a4a, x - 15, y - 6, 31, 2);
    d.rect(0xc8a070, x - 11, y - 15, 23, 9);
    for (let i = -11; i <= 11; i += 3) d.rect(0xa87a4a, x + i, y - 15, 1, 9);
    for (let j = 0; j < 11; j++) {
      const half = 17 - Math.round(j * 1.4);
      d.rect(j % 2 ? 0xb8a04a : 0xd8c070, x - half, y - 16 - j, half * 2 + 1, 1);
    }
    for (let i = -16; i <= 16; i += 2) d.rect(0x8a7a3a, x + i, y - 16, 1, 2);
    d.reeds(x - 18, y);
    d.reeds(x + 17, y);
    gymDoor(d, x, y - 6, 0x5a3a1e, y - 21);
  },
  // chalet enneigé : rondins, gros toit de neige, sapins
  frimapic: (d, x, y) => {
    d.pine(x - 18, y, 16, [0x1e4a34, 0x2e6a4a, 0xffffff]);
    d.pine(x + 18, y, 14, [0x1e4a34, 0x2e6a4a, 0xffffff]);
    d.rect(0x8a5a32, x - 12, y - 14, 25, 14);
    for (let j = 0; j < 14; j += 3) d.rect(0x6a4224, x - 12, y - 14 + j, 25, 1);
    d.rect(0x5a3a1e, x + 9, y - 14, 4, 14);
    roof(d, x, y - 14, 16, 12, 0xffffff, 0xd0dcec);
    d.rect(0xb8c8dc, x - 16, y - 15, 33, 1);
    for (let i = -15; i <= 15; i += 3) d.rect(0xe8f4ff, x + i, y - 14, 1, 2 + (i % 2 ? 1 : 0));
    for (const wx of [-10, 7]) d.rect(0xffd24a, x + wx, y - 10, 3, 3);
    d.rect(0x5a3a1e, x + 6, y - 28, 3, 6);
    d.rect(0xffffff, x + 6, y - 29, 3, 1);
    gymDoor(d, x, y, 0x5a3a1e, y - 19);
  },
  // temple de pierre : colonnes de marbre gris-violet, fronton, cristaux
  mont_couronne: (d, x, y) => {
    const pal = [0x6a6284, 0x9a92b0, 0xc8c2d6, 0xf0ecf8];
    d.rect(pal[1], x - 17, y - 3, 35, 3);
    d.rect(pal[3], x - 17, y - 3, 35, 1);
    d.rect(pal[0], x - 14, y - 18, 29, 15);
    for (const px of [-13, -8, 7, 12]) {
      d.rect(pal[3], x + px, y - 18, 2, 15);
      d.rect(pal[1], x + px + 2, y - 18, 1, 15);
    }
    d.rect(pal[1], x - 16, y - 20, 33, 2);
    roof(d, x, y - 20, 16, 9, pal[2], pal[1]);
    d.crystal(x - 19, y, 8, [0xb05aa0, 0xf0a8d8, 0xffe0f4]);
    d.crystal(x + 19, y, 7, [0x5a7ad8, 0x9ac8ff, 0xe8f0ff]);
    gymDoor(d, x, y - 3, pal[0], y - 33);
  },
  // ------------------------------------------------------------------ Unys
  // restaurant de l'arène d'Ogoesse : façade de briques, auvent rayé tricolore
  bois_empoigne: (d, x, y) => {
    d.rect(0xa8583a, x - 15, y - 16, 31, 16);
    for (let j = 0; j < 16; j += 3) for (let i = (j / 3) % 2 ? 0 : 2; i < 31; i += 4) d.rect(0x8a4428, x - 15 + i, y - 16 + j, 1, 3);
    for (let j = 0; j < 16; j += 3) d.rect(0x8a4428, x - 15, y - 16 + j, 31, 1);
    roof(d, x, y - 16, 17, 5, 0x6a4a3a, 0x4a3428);
    for (let i = -15; i <= 15; i++) d.rect([0xe8503a, 0x3a8ae8, 0x3ab84a][Math.floor((i + 15) / 3) % 3], x + i, y - 12, 1, 3);
    for (const wx of [-11, -7, 6, 10]) d.rect(0xffe9a0, x + wx, y - 8, 2, 3);
    gymDoor(d, x, y, 0x4a3428, y - 21);
  },
  // aérodrome de Parsemille : hangar arrondi et piste
  pont_sagiciel: (d, x, y) => {
    for (let i = -20; i <= 20; i++) d.rect(i % 4 ? 0x6a7280 : 0xf4f6fa, x + i, y, 1, 1);
    for (let j = 0; j < 14; j++) {
      const half = Math.round(16 * Math.sqrt(1 - ((13 - j) / 14) ** 2));
      d.rect(j < 4 ? 0xe8ecf2 : 0xb6bec8, x - half, y - 1 - (13 - j) - 1, half * 2 + 1, 1);
    }
    for (let i = -14; i <= 14; i += 4) d.rect(0x8a92a0, x + i, y - 13, 1, 12);
    d.rect(0x58b0f0, x - 6, y - 24, 13, 2);
    d.rect(0xffffff, x - 2, y - 26, 5, 2);
    gymDoor(d, x, y - 1, 0x6a7280, y - 18);
  },
  // arène de Port Yoneuve : mine de terre ocre, poutres de bois
  desert_delassant: (d, x, y) => {
    d.mountain(x, y, 18, 18, false, [0xd8a868, 0xa87848, 0, 0]);
    for (const dx of [-7, 6]) d.rect(0x6a4422, x + dx, y - 12, 2, 12);
    d.rect(0x9a6a3a, x - 8, y - 13, 17, 2);
    d.rect(0x1a1008, x - 5, y - 11, 11, 11);
    gymDoor(d, x, y, 0x6a4422, y - 17);
  },
  // arène de Méanville : podium de défilé, spots jaunes, éclairs
  meanville: (d, x, y) => {
    d.rect(0x2a2a3a, x - 16, y - 18, 33, 18);
    d.rect(0x4a4a5a, x - 16, y - 18, 33, 2);
    for (let i = -14; i <= 14; i += 7) {
      d.disc(0xffe066, x + i, y - 21, 2.2);
      d.rect(0xfff8c0, x + i, y - 22, 1, 1);
    }
    for (const [ex, ey] of [[-11, -12], [10, -12]]) for (const [dx, dy] of [[1, 0], [0, 1], [1, 2], [0, 3], [1, 4]]) d.rect(0xffe066, x + ex + dx, y + ey + dy, 1, 1);
    d.rect(0xff5a8a, x - 16, y - 3, 33, 1);
    gymDoor(d, x, y, 0x4a4a5a, y - 14);
  },
  // musée de Maillard : colonnes blanches et fronton
  tour_celeste: (d, x, y) => {
    d.rect(0xd8d2e4, x - 16, y - 2, 33, 2);
    d.rect(0xc0b8d0, x - 14, y - 16, 29, 14);
    for (let i = -12; i <= 12; i += 6) {
      d.rect(0xf4f0f8, x + i, y - 15, 2, 13);
      d.rect(0xa8a0bc, x + i + 2, y - 15, 1, 13);
    }
    roof(d, x, y - 16, 17, 7, 0xd8d2e4, 0xa8a0bc);
    gymDoor(d, x, y - 2, 0x8a82a0, y - 19);
  },
  // arène de Volucité : immeuble de verre et ruches
  volucite: (d, x, y) => {
    d.skyscraper(x - 13, y, 26, 22, 0x8a94a8);
    d.rect(0xe8c040, x - 13, y - 4, 26, 1);
    for (const hx of [-9, 8]) {
      d.disc(0xd8a020, x + hx, y - 26, 2.5, 1.2);
      d.rect(0x6a4a1a, x + hx - 1, y - 27, 3, 1);
    }
    gymDoor(d, x, y, 0x5a6478, y - 15);
  },
  // arène de Flocombe : pagode de glace
  mont_fore: (d, x, y) => {
    d.rect(0xc8e8f8, x - 14, y - 12, 29, 12);
    d.rect(0x9ad0f0, x + 11, y - 12, 4, 12);
    roof(d, x, y - 12, 17, 5, 0xe8f8ff, 0x8ac0e0);
    d.rect(0xc8e8f8, x - 9, y - 22, 19, 6);
    roof(d, x, y - 22, 12, 4, 0xe8f8ff, 0x8ac0e0);
    for (const ix of [-14, -6, 6, 14]) for (let j = 0; j < 3; j++) d.rect(0xffffff, x + ix, y - 11 + j, 1, 1);
    gymDoor(d, x, y, 0x6aa8d0, y - 16);
  },
  // arène de Janusia : temple vert-de-gris et deux têtes de dragon
  tour_dragospire: (d, x, y) => {
    d.temple(x, y);
    for (const s of [-1, 1]) {
      d.rect(0x3a524a, x + s * 15 - 1, y - 14, 3, 14);
      d.rect(0x628278, x + s * 15 - 2, y - 17, 5, 3);
      d.rect(0xffe066, x + s * 15 + (s > 0 ? 1 : -1), y - 16, 1, 1);
    }
    gymDoor(d, x, y, 0x3a524a, y - 17);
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
