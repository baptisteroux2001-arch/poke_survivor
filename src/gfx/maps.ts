import Phaser from 'phaser';
import type { MapId } from '../config/maps.config';
import { seededRng, type Rng } from '../utils/random';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Pixel art des cartes du mode Infini, généré au démarrage :
 * - `ground_<carte>` : tuile de sol qui se répète (64×64 gros pixels) ;
 * - `decor_<carte>` : grande tuile transparente avec quelques éléments (cactus, rochers, lave…)
 *   posée par-dessus, pour casser la répétition du sol ;
 * - coffre, aimant et projectile de boss.
 */
type Put = (c: number, x: number, y: number, w?: number, h?: number) => void;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (put: Put, ctx: CanvasRenderingContext2D) => void, px = P): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * px, h * px);
  if (!tex) return;
  const ctx = tex.getContext();
  const put: Put = (c, x, y, ww = 1, hh = 1) => {
    ctx.fillStyle = toCss(c);
    ctx.fillRect(Math.round(x) * px, Math.round(y) * px, ww * px, hh * px);
  };
  draw(put, ctx);
  tex.refresh();
}

/** Dessine une forme à partir de lignes de caractères (palette : caractère → couleur). */
function sprite(put: Put, rows: string[], pal: Record<string, number>, ox = 0, oy = 0): void {
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const c = pal[ch];
      if (c !== undefined) put(c, ox + x, oy + y);
    }),
  );
}

/** Ombre douce sous un élément de décor. */
function shadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry)));
    ctx.fillRect((cx - half) * P, (cy + y) * P, half * 2 * P, P);
  }
}

function speckle(put: Put, rng: Rng, size: number, n: number, colors: number[]): void {
  for (let i = 0; i < n; i++) put(colors[Math.floor(rng() * colors.length)], Math.floor(rng() * size), Math.floor(rng() * size));
}

/** Fissure qui serpente (se raccorde sur les bords car la tuile boucle). */
function crack(put: Put, rng: Rng, size: number, len: number, color: number, glow?: [number, number]): void {
  let x = Math.floor(rng() * size);
  let y = Math.floor(rng() * size);
  let dir = rng() * Math.PI * 2;
  for (let i = 0; i < len; i++) {
    dir += (rng() - 0.5) * 0.9;
    x = (x + Math.round(Math.cos(dir)) + size) % size;
    y = (y + Math.round(Math.sin(dir)) + size) % size;
    if (glow) {
      put(glow[0], x, y);
      if (i % 3 === 0) put(glow[1], x, y);
    } else put(color, x, y);
  }
}

const S = 64;
const D = 240;

function grounds(scene: Phaser.Scene): void {
  // Prairie : on garde la tuile d'herbe historique, en plus grand
  canvas(scene, 'ground_prairie', S, S, (put) => {
    const rng = seededRng(1234);
    put(0x3f7d3a, 0, 0, S, S);
    speckle(put, rng, S, 280, [0x4c8f45, 0x356b31]);
    for (let i = 0; i < 22; i++) {
      const x = Math.floor(rng() * (S - 3));
      const y = Math.floor(rng() * (S - 3)) + 1;
      put(0x4c8f45, x, y);
      put(0x4c8f45, x + 1, y - 1);
      put(0x4c8f45, x + 2, y);
    }
    const flowers = [0xf2e46b, 0xf28bb0, 0xffffff];
    for (let i = 0; i < 7; i++) put(flowers[i % 3], Math.floor(rng() * S), Math.floor(rng() * S));
  });

  // Désert : sable et ondulations des dunes
  canvas(scene, 'ground_desert', S, S, (put) => {
    const rng = seededRng(77);
    put(0xe2c27a, 0, 0, S, S);
    speckle(put, rng, S, 260, [0xecd08f, 0xd6b46a, 0xf2dca0]);
    for (let k = 0; k < 6; k++) {
      const y0 = k * (S / 6) + Math.floor(rng() * 4);
      const ph = rng() * Math.PI * 2;
      const amp = 1 + rng() * 1.5;
      for (let x = 0; x < S; x++) {
        if ((x + k * 7) % 23 > 17) continue; // ondulations interrompues
        const y = Math.round(y0 + amp * Math.sin((x / S) * Math.PI * 4 + ph));
        put(0xc9a35a, x, (y + S) % S);
        put(0xf4e2b0, x, (y - 1 + S) % S);
      }
    }
    speckle(put, rng, S, 10, [0xa88a52]); // petits cailloux
  });

  // Roche : dalles de pierre, cailloux et fissures
  canvas(scene, 'ground_roche', S, S, (put) => {
    const rng = seededRng(91);
    put(0x77706a, 0, 0, S, S);
    for (let i = 0; i < 9; i++) {
      // dalles un peu plus claires
      const w = 8 + Math.floor(rng() * 10);
      const h = 6 + Math.floor(rng() * 8);
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      for (let yy = 0; yy < h; yy++) {
        for (let xx = 0; xx < w; xx++) {
          const edge = yy === 0 || xx === 0 ? 0x8a837c : yy === h - 1 || xx === w - 1 ? 0x5f5852 : 0x807972;
          put(edge, (x + xx) % S, (y + yy) % S);
        }
      }
    }
    speckle(put, rng, S, 220, [0x8a837c, 0x645d57, 0x6c655f]);
    for (let i = 0; i < 4; i++) crack(put, rng, S, 18 + Math.floor(rng() * 14), 0x4a443f);
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(rng() * (S - 2));
      const y = Math.floor(rng() * (S - 2));
      put(0x9c958e, x, y);
      put(0x524c47, x + 1, y + 1);
    }
  });

  // Volcan : basalte sombre parcouru d'un réseau continu de veines de lave.
  // Les veines suivent les frontières de « cellules » (Voronoï) sur une tuile qui boucle,
  // déformées par des ondulations pour ne pas être droites ; leur épaisseur varie d'une veine à l'autre.
  const V = 192;
  canvas(scene, 'ground_volcan', V, V, (put) => {
    const rng = seededRng(13);
    // germes des cellules, bien espacés (sinon deux germes collés font une flaque de lave)
    const seeds: [number, number][] = [];
    const wrapD = (ax: number, ay: number, bx: number, by: number) => {
      const dx = Math.min(Math.abs(ax - bx), V - Math.abs(ax - bx));
      const dy = Math.min(Math.abs(ay - by), V - Math.abs(ay - by));
      return Math.hypot(dx, dy);
    };
    for (let tries = 0; seeds.length < 22 && tries < 2000; tries++) {
      const p: [number, number] = [rng() * V, rng() * V];
      if (seeds.every(([sx, sy]) => wrapD(p[0], p[1], sx, sy) > 30)) seeds.push(p);
    }
    // épaisseur propre à chaque paire de cellules (certaines veines sont refroidies)
    const widthOf = (i: number, j: number) => {
      const h = Math.sin((Math.min(i, j) * 31 + Math.max(i, j) * 17) * 12.9898) * 43758.5453;
      const f = h - Math.floor(h);
      return f < 0.2 ? 0 : 0.5 + f * 1.1;
    };
    const wrap = (d: number) => {
      const a = Math.abs(d) % V;
      return Math.min(a, V - a);
    };
    const T = (Math.PI * 2) / V;
    for (let y = 0; y < V; y++) {
      for (let x = 0; x < V; x++) {
        // ondulations qui bouclent avec la tuile
        const wx = x + 3.2 * Math.sin(y * T * 3 + 1.3) + 1.6 * Math.sin(y * T * 7 + x * T * 2);
        const wy = y + 3.2 * Math.sin(x * T * 2 + 0.4) + 1.6 * Math.sin(x * T * 5 - y * T * 3);
        let d1 = Infinity;
        let d2 = Infinity;
        let i1 = 0;
        let i2 = 0;
        seeds.forEach(([sx, sy], i) => {
          const d = Math.hypot(wrap(wx - sx), wrap(wy - sy));
          if (d < d1) {
            d2 = d1;
            i2 = i1;
            d1 = d;
            i1 = i;
          } else if (d < d2) {
            d2 = d;
            i2 = i;
          }
        });
        const edge = (d2 - d1) / 2; // distance à la frontière
        const w = widthOf(i1, i2);
        const n = rng();
        let c = n < 0.12 ? 0x4a3634 : n < 0.22 ? 0x2e2121 : n < 0.27 ? 0x43302d : 0x3a2a2a;
        if (w === 0) {
          if (edge < 0.7) c = 0x1f1515; // fissure refroidie
        } else if (edge < w * 0.4) c = n < 0.15 ? 0xffd27a : 0xf0a038;
        else if (edge < w) c = 0xd8601c;
        else if (edge < w + 0.9) c = 0x9a321c;
        else if (edge < w + 2) c = n < 0.5 ? 0x5a2a1a : 0x4a2420; // lueur sur la roche
        put(c, x, y);
      }
    }
  });

  // Océan : eau bleu-vert profonde (assez foncée pour que les Pokémon Eau, bleu clair, ressortent),
  // reflets en vaguelettes irrégulières et zones un peu plus claires
  const O = 96;
  canvas(scene, 'ground_ocean', O, O, (put) => {
    const rng = seededRng(404);
    put(0x1d6370, 0, 0, O, O);
    // grandes zones plus claires / plus sombres (fond marin), qui bouclent avec la tuile
    const T = (Math.PI * 2) / O;
    for (let y = 0; y < O; y++) {
      for (let x = 0; x < O; x++) {
        const v = Math.sin(x * T * 2 + Math.sin(y * T) * 1.5) + Math.sin(y * T * 3 + Math.sin(x * T * 2) * 1.2);
        const n = rng();
        if (v > 1.1) put(n < 0.5 ? 0x22707c : 0x216c78, x, y);
        else if (v < -1.2) put(n < 0.5 ? 0x195863 : 0x1a5c67, x, y);
        else if (n < 0.06) put(0x216b77, x, y);
      }
    }
    // vaguelettes : petits arcs clairs, avec un peu d'écume
    for (let k = 0; k < 46; k++) {
      const x = Math.floor(rng() * O);
      const y = Math.floor(rng() * O);
      const len = 3 + Math.floor(rng() * 4);
      for (let i = 0; i < len; i++) {
        const yy = i === 0 || i === len - 1 ? y + 1 : y;
        put(i % 3 === 1 && rng() < 0.5 ? 0x9fe3e6 : 0x3f9aa6, (x + i) % O, yy % O);
      }
      put(0x16525c, (x + 1) % O, (y + 2) % O, Math.max(1, len - 2), 1);
    }
  });
}

/** Éléments de décor, chacun dessiné autour de (x, y) = sa base. */
const PROPS: Record<MapId, ((put: Put, ctx: CanvasRenderingContext2D, x: number, y: number, rng: Rng) => void)[]> = {
  prairie: [
    // buisson à baies
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 3);
      for (let yy = -10; yy <= 0; yy++) {
        for (let xx = -9; xx <= 9; xx++) {
          if ((xx * xx) / 81 + ((yy + 5) * (yy + 5)) / 30 > 1) continue;
          put(yy < -6 ? 0x5fae4f : yy < -2 ? 0x3e8c3a : 0x2f6b2c, x + xx, y + yy);
        }
      }
      for (const [bx, by] of [[-4, -6], [3, -4], [5, -8], [-2, -2]]) put(0xe53935, x + bx, y + by);
    },
    // touffe de fleurs
    (put, _ctx, x, y, rng) => {
      for (let k = 0; k < 7; k++) {
        const fx = x + Math.floor((rng() - 0.5) * 14);
        const fy = y + Math.floor((rng() - 0.5) * 8);
        put(0x2f6b2c, fx, fy + 1, 1, 2);
        const c = [0xf2e46b, 0xf28bb0, 0xffffff, 0xb39ddb][k % 4];
        put(c, fx - 1, fy);
        put(c, fx + 1, fy);
        put(c, fx, fy - 1);
        put(0xffd54f, fx, fy);
      }
    },
    // hautes herbes
    (put, _ctx, x, y) => {
      for (let i = 0; i < 6; i++) {
        const xx = x - 6 + i * 2;
        put(0x1e4a28, xx, y, 2, 1);
        put(0x4f9b54, xx, y - 6 + (i % 2), 1, 6);
        put(0x77c46c, xx, y - 7 + (i % 2), 1, 2);
      }
    },
  ],
  desert: [
    // cactus
    (put, ctx, x, y) => {
      shadow(ctx, x + 2, y, 8, 2);
      const g = 0x3f8f3a;
      const l = 0x67b85a;
      const d = 0x2b6a29;
      put(d, x - 3, y - 24, 6, 24);
      put(g, x - 2, y - 25, 4, 25);
      put(l, x - 1, y - 24, 1, 22);
      // bras
      put(d, x - 9, y - 16, 6, 3);
      put(g, x - 9, y - 22, 3, 8);
      put(l, x - 8, y - 21, 1, 6);
      put(d, x + 3, y - 12, 6, 3);
      put(g, x + 6, y - 19, 3, 9);
      put(l, x + 7, y - 18, 1, 7);
      for (let k = 0; k < 6; k++) put(0xf4e2b0, x + (k % 2 ? 2 : -3), y - 4 - k * 4); // épines
      put(0xff8fb0, x - 1, y - 27, 2, 2); // fleur
    },
    // buisson sec
    (put, ctx, x, y, rng) => {
      shadow(ctx, x, y, 7, 2);
      for (let k = 0; k < 9; k++) {
        let bx = x;
        let by = y;
        const dir = -Math.PI / 2 + (rng() - 0.5) * 2.2;
        for (let s = 0; s < 6 + Math.floor(rng() * 4); s++) {
          bx += Math.round(Math.cos(dir));
          by += Math.round(Math.sin(dir));
          put(s < 3 ? 0x7a5a32 : 0xa4824e, bx, by);
        }
      }
    },
    // crâne et os
    (put, ctx, x, y) => {
      shadow(ctx, x, y + 1, 8, 2);
      sprite(
        put,
        ['..wwwww...', '.wwwwwww..', 'wwkwwwkww.', 'wwkwwwkww.', '.wwwwwww..', '..w.w.w...'],
        { w: 0xf1ead8, k: 0x3a2f24 },
        x - 9,
        y - 6,
      );
      put(0xe0d6c0, x + 2, y - 1, 7, 1);
      put(0xf1ead8, x + 1, y - 2, 2, 3);
      put(0xf1ead8, x + 8, y - 2, 2, 3);
    },
    // rocher de grès
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 3);
      for (let yy = -8; yy <= 0; yy++) {
        for (let xx = -8; xx <= 8; xx++) {
          if ((xx * xx) / 64 + ((yy + 4) * (yy + 4)) / 20 > 1) continue;
          put(yy < -5 ? 0xd9a066 : xx > 3 ? 0x9c6a3c : 0xc08550, x + xx, y + yy);
        }
      }
    },
  ],
  roche: [
    // gros rocher
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 3);
      for (let yy = -14; yy <= 0; yy++) {
        for (let xx = -11; xx <= 11; xx++) {
          if ((xx * xx) / 121 + ((yy + 7) * (yy + 7)) / 52 > 1) continue;
          const c = yy < -10 || (xx < -5 && yy < -4) ? 0xaaa39b : xx > 5 || yy > -2 ? 0x5f5852 : 0x857d75;
          put(c, x + xx, y + yy);
        }
      }
      put(0x4a443f, x - 2, y - 9, 1, 4);
      put(0x4a443f, x - 1, y - 6, 1, 3);
    },
    // amas de cailloux
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (const [cx, cy, r] of [[-5, -2, 3], [2, -3, 4], [7, -1, 2]]) {
        for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r) put(yy < 0 ? 0x9c958e : 0x6c655f, x + cx + xx, y + cy + yy);
      }
    },
    // cristaux
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      for (const [cx, h] of [[-3, 9], [0, 13], [3, 8]]) {
        put(0x5a7bb0, x + cx, y - h, 2, h);
        put(0x9fc2ff, x + cx, y - h, 1, h - 1);
        put(0xe8f0ff, x + cx, y - h, 1, 2);
      }
    },
  ],
  ocean: [
    // rocher entouré d'écume
    (put, _ctx, x, y) => {
      for (let yy = -4; yy <= 4; yy++) {
        for (let xx = -13; xx <= 13; xx++) {
          const d = (xx * xx) / 169 + (yy * yy) / 16;
          if (d <= 1 && d > 0.55) put((xx + yy) % 3 === 0 ? 0xbfeff0 : 0xeaffff, x + xx, y + yy);
        }
      }
      for (let yy = -11; yy <= 1; yy++) {
        for (let xx = -9; xx <= 9; xx++) {
          if ((xx * xx) / 81 + ((yy + 5) * (yy + 5)) / 40 > 1) continue;
          put(yy < -7 || (xx < -4 && yy < -3) ? 0x8a8f96 : xx > 4 || yy > -1 ? 0x3d4248 : 0x62686f, x + xx, y + yy);
        }
      }
    },
    // nénuphar avec fleur
    (put, _ctx, x, y) => {
      for (let yy = -5; yy <= 5; yy++) {
        for (let xx = -8; xx <= 8; xx++) {
          if ((xx * xx) / 64 + (yy * yy) / 25 > 1) continue;
          if (xx > 0 && Math.abs(yy) <= Math.floor(xx / 3)) continue; // encoche
          put(yy < -2 ? 0x7ccf5e : (xx + yy) % 4 === 0 ? 0x3e8a3a : 0x5fb04a, x + xx, y + yy);
        }
      }
      put(0xf8a8c8, x - 3, y - 3, 3, 2);
      put(0xffffff, x - 2, y - 4);
      put(0xffd54f, x - 2, y - 3);
    },
    // îlot de sable avec coquillage
    (put, _ctx, x, y) => {
      for (let yy = -6; yy <= 6; yy++) {
        for (let xx = -16; xx <= 16; xx++) {
          const d = (xx * xx) / 256 + (yy * yy) / 36;
          if (d > 1) continue;
          put(d > 0.75 ? 0x4fb0b4 : d > 0.55 ? 0xd8c27c : (xx * 3 + yy) % 7 === 0 ? 0xe8d494 : 0xf0dc9c, x + xx, y + yy);
        }
      }
      put(0xf28bb0, x + 4, y - 1, 2, 2);
      put(0xffffff, x + 4, y - 1);
      put(0xa88a52, x - 6, y + 1);
    },
    // algues
    (put, _ctx, x, y) => {
      for (let k = -2; k <= 2; k++) {
        const h = 9 + ((k * 7 + 11) % 5);
        for (let i = 0; i < h; i++) put(i > h - 3 ? 0x6fbf5a : 0x2f7a3a, x + k * 3 + Math.round(Math.sin(i * 0.7 + k) * 1.2), y - i);
      }
    },
  ],
  volcan: [
    // bassin de lave
    (put, _ctx, x, y) => {
      for (let yy = -6; yy <= 6; yy++) {
        for (let xx = -14; xx <= 14; xx++) {
          const d = (xx * xx) / 196 + (yy * yy) / 36;
          if (d > 1) continue;
          put(d > 0.75 ? 0x241818 : d > 0.55 ? 0xc0391b : d > 0.25 ? 0xff7a1a : 0xffc04a, x + xx, y + yy);
        }
      }
      put(0xfff1b0, x - 3, y - 1, 2, 1);
      put(0xfff1b0, x + 4, y + 1, 1, 1);
    },
    // rocher d'obsidienne
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (let yy = -12; yy <= 0; yy++) {
        const half = Math.round(7 * (1 - Math.abs(yy + 6) / 8));
        for (let xx = -half; xx <= half; xx++) put(xx < -1 && yy < -5 ? 0x5a4a6a : xx > 2 ? 0x1a1420 : 0x2e2438, x + xx, y + yy);
      }
      put(0x9a86c0, x - 3, y - 9, 1, 2);
    },
    // cheminée fumante
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let yy = -4; yy <= 0; yy++) for (let xx = -6; xx <= 6; xx++) if ((xx * xx) / 36 + ((yy + 2) * (yy + 2)) / 6 <= 1) put(0x2a1e1e, x + xx, y + yy);
      put(0xff7a1a, x - 2, y - 3, 4, 2);
      put(0xffc04a, x - 1, y - 3, 2, 1);
      for (let k = 0; k < 4; k++) put(0x6a5a5a, x - 1 + (k % 2), y - 7 - k * 3, 2, 2);
    },
  ],
};

function decors(scene: Phaser.Scene): void {
  (Object.keys(PROPS) as MapId[]).forEach((id, n) => {
    canvas(scene, `decor_${id}`, D, D, (put, ctx) => {
      const rng = seededRng(500 + n * 31);
      const spots: [number, number][] = [];
      let tries = 0;
      while (spots.length < 9 && tries++ < 400) {
        const x = 16 + Math.floor(rng() * (D - 32));
        const y = 30 + Math.floor(rng() * (D - 40));
        if (spots.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 52)) continue;
        spots.push([x, y]);
      }
      spots.forEach(([x, y], i) => PROPS[id][i % PROPS[id].length](put, ctx, x, y, rng));
    });
  });
}

function pickups(scene: Phaser.Scene): void {
  // dessinés en vrais pixels puis affichés ×2, comme les gemmes et les pièces
  const pal = { k: 0x3a2008, b: 0x9a5a22, B: 0x6e3c14, H: 0xc8823c, g: 0xffcb05, G: 0xc79100, l: 0xfff3b0, Y: 0xfff3b0, y: 0xffd54f };
  canvas(
    scene,
    'chest',
    12,
    10,
    (put) => sprite(put, ['.kkkkkkkkkk.', 'kbHbbggbbHbk', 'kbbbbggbbbbk', 'kBBBBggBBBBk', 'kgggggllgggk', 'kbbbbgllbbbk', 'kbbbbggbbbbk', 'kbbbbggbbbbk', 'kBBBBGGBBBBk', '.kkkkkkkkkk.'], pal),
    1,
  );
  canvas(
    scene,
    'chest_open',
    12,
    11,
    (put) => sprite(put, ['.kkkkkkkkkk.', 'kbHbbggbbHbk', 'kBBBBggBBBBk', '.kkkkkkkkkk.', 'kYYYYYYYYYYk', 'kyYyyYyyYyyk', 'kggggggggggk', 'kbbbbbbbbbbk', 'kbbbbbbbbbbk', 'kBBBBBBBBBBk', '.kkkkkkkkkk.'], pal),
    1,
  );
  canvas(
    scene,
    'magnet',
    10,
    9,
    (put) =>
      sprite(
        put,
        ['kkkk..kkkk', 'kswk..kswk', 'kssk..kssk', 'krhk..krhk', 'krrk..krrk', 'krrk..krrk', 'krrrkkrrrk', '.krrrrrrk.', '..kkkkkk..'],
        { k: 0x2a1010, s: 0xc9d3e6, w: 0xffffff, r: 0xe53935, h: 0xff8a80 },
      ),
    1,
  );
  // bulle (ambiance Océan)
  canvas(scene, 'bubble', 5, 5, (put) => sprite(put, ['.www.', 'wH..w', 'w...w', 'w...w', '.www.'], { w: 0xffffff, H: 0xffffff }), 1);
  // projectile de boss (blanc, teinté selon le type du boss)
  canvas(
    scene,
    'enemy_orb',
    8,
    8,
    (put) => sprite(put, ['..gggg..', '.gwwwwg.', 'gwwWWwwg', 'gwWWWWwg', 'gwWWWWwg', 'gwwWWwwg', '.gwwwwg.', '..gggg..'], { g: 0x8a8a8a, w: 0xd8d8d8, W: 0xffffff }),
    1,
  );
}

export function generateMapTextures(scene: Phaser.Scene): void {
  grounds(scene);
  decors(scene);
  pickups(scene);
}
