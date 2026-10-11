import Phaser from 'phaser';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Salles de la Ligue en pixel art (gros pixels de P×P), une par combat : `room_1` … `room_5`.
 * Mur du fond décoré, sol à dalles, tapis qui mène de la porte (en bas) à l'estrade du boss (au fond),
 * décors à la thématique du conseil. La salle du Maître est deux fois plus large.
 */
export const ROOM_W = 143;
export const ROOM_H = 66;
export const MASTER_W = 295;
export const MASTER_H = 70;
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
}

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
    wallPattern: (_p, x, y) => y % 8 === 7 || x % 24 === 0,
    decor: (r) => {
      for (const x of [12, 46, 80, r.w - 81, r.w - 47, r.w - 13]) r.pillar(x, 2, ROOM_WALL + 2);
      for (const x of [22, 60, r.w - 61, r.w - 23]) r.pillar(x, ROOM_WALL + 12, r.h - 4);
      r.curtain(2, 0, 20, 8, 0xc62828);
      r.curtain(r.w - 3, 0, 20, -8, 0xc62828);
      // grande Poké Ball dorée au fond
      r.disc(0xb07800, r.cx, 9, 6.5);
      r.disc(0xffcb05, r.cx, 9, 5.5);
      r.disc(0xffffff, r.cx, 9, 2.2);
      r.rect(0xb07800, r.cx - 6, 9, 13, 1);
      r.banner(r.cx - 36, 4, 0xc62828, 0xffcb05);
      r.banner(r.cx + 36, 4, 0xc62828, 0xffcb05);
      r.banner(r.cx - 110, 4, 0x7e57c2, 0xffcb05);
      r.banner(r.cx + 110, 4, 0x7e57c2, 0xffcb05);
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
      r.put((x % 8 === 0 || (y - ROOM_WALL) % 6 === 0) ? t.grout : t.floor[tile], x, y);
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
    const master = i === THEMES.length - 1;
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
