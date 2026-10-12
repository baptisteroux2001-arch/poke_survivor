import Phaser from 'phaser';
import type { FieldId } from '../config/maps.config';
import { seededRng, type Rng } from '../utils/random';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Pixel art des cartes du mode Survie, généré au démarrage :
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

  // Centrale : plaques de métal gris-bleu, rivets, câbles qui luisent
  canvas(scene, 'ground_centrale', S, S, (put) => {
    const rng = seededRng(808);
    put(0x2f3540, 0, 0, S, S);
    speckle(put, rng, S, 160, [0x343b47, 0x2a3039]);
    for (let py = 0; py < S; py += 16) {
      for (let px = 0; px < S; px += 16) {
        const off = (py / 16) % 2 ? 8 : 0;
        const x0 = (px + off) % S;
        for (let k = 0; k < 16; k++) {
          put(0x1e232b, (x0 + k) % S, py); // joint
          put(0x434a57, (x0 + k) % S, (py + 1) % S); // reflet
          put(0x1e232b, x0, (py + k) % S);
        }
        for (const [rx, ry] of [[3, 3], [12, 3], [3, 12], [12, 12]]) {
          put(0x6a7385, (x0 + rx) % S, (py + ry) % S);
          put(0x161a20, (x0 + rx + 1) % S, (py + ry + 1) % S);
        }
      }
    }
    // câble lumineux qui serpente (raccordé sur les bords)
    for (let x = 0; x < S; x++) {
      const y = 41 + Math.round(2 * Math.sin((x / S) * Math.PI * 4));
      put(0x14181e, x, y + 1);
      put(x % 9 === 0 ? 0xb3e5fc : 0x2f86b8, x, y);
    }
  });

  // Tour Hantée : dalles de pierre gris-bleu en quinconce, fissures
  canvas(scene, 'ground_tour', S, S, (put) => {
    const rng = seededRng(666);
    put(0x2e3240, 0, 0, S, S);
    for (let row = 0; row < S / 8; row++) {
      const off = row % 2 ? 6 : 0;
      for (let col = 0; col < S / 12 + 1; col++) {
        const x0 = col * 12 + off;
        const shadeC = [0x4a4f5e, 0x50566a, 0x454a58, 0x4d5263][Math.floor(rng() * 4)];
        for (let y = 1; y < 8; y++) {
          for (let x = 1; x < 12; x++) {
            const c = y === 1 ? 0x5c6274 : y === 7 || x === 11 ? 0x3c404d : shadeC;
            put(c, (x0 + x) % S, (row * 8 + y) % S);
          }
        }
      }
    }
    speckle(put, rng, S, 90, [0x3c404d, 0x5a6072]);
    for (let i = 0; i < 4; i++) crack(put, rng, S, 10 + Math.floor(rng() * 10), 0x262a35);
  });

  // Antre des Dragons : roche de caverne sombre, crevasses, éclats de cristal
  canvas(scene, 'ground_antre', S, S, (put) => {
    const rng = seededRng(4242);
    put(0x2a2836, 0, 0, S, S);
    for (let k = 0; k < 14; k++) {
      const cx = rng() * S;
      const cy = rng() * S;
      const r = 4 + rng() * 7;
      const c = rng() < 0.5 ? 0x33303f : 0x25232f;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) put(c, (Math.round(cx + x) + S) % S, (Math.round(cy + y) + S) % S);
    }
    speckle(put, rng, S, 160, [0x34313f, 0x221f2b, 0x3a3647]);
    for (let i = 0; i < 5; i++) crack(put, rng, S, 14 + Math.floor(rng() * 12), 0x15131c);
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      put(0x4dd0e1, x, y);
      put(0xb2ebf2, x, (y + S - 1) % S);
      if (rng() < 0.5) put(0x7e57c2, (x + 1) % S, y);
    }
  });
  arenaGrounds(scene);
}

/** Dalles carrées de taille `t` (joints, reflet en haut à gauche) ; `fill(x, y, tile)` colore l'intérieur. */
function tiles(put: Put, t: number, joint: number, light: number, fill: (x: number, y: number, tx: number, ty: number) => number): void {
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const lx = x % t;
      const ly = y % t;
      put(lx === 0 || ly === 0 ? joint : lx === 1 || ly === 1 ? light : fill(x, y, Math.floor(x / t), Math.floor(y / t)), x, y);
    }
}

/** Sols des arènes de la Ligue. */
function arenaGrounds(scene: Phaser.Scene): void {
  // Glace : grandes dalles de glace bleutée, givre et fissures claires
  canvas(scene, 'ground_arene_glace', S, S, (put) => {
    const rng = seededRng(3101);
    tiles(put, 16, 0x7ab0d4, 0xdff3fc, (_x, _y, tx, ty) => ((tx + ty) % 2 ? 0xb4d8ee : 0xa8cfe8));
    speckle(put, rng, S, 120, [0xffffff, 0xdff3fc, 0xb4dcf0]);
    for (let i = 0; i < 5; i++) crack(put, rng, S, 10 + Math.floor(rng() * 10), 0x9ccce8);
  });
  // Foudre : plaques d'acier sombre, circuits jaunes lumineux et nœuds
  canvas(scene, 'ground_arene_foudre', S, S, (put) => {
    const rng = seededRng(3202);
    tiles(put, 16, 0x161a22, 0x3a4252, () => (rng() < 0.08 ? 0x2c323e : 0x262b36));
    for (let x = 0; x < S; x++) {
      put(x % 6 < 4 ? 0xffd600 : 0x8a7400, x, 24);
      put(0x5a4a00, x, 25);
    }
    for (let y = 0; y < S; y++) {
      put(y % 6 < 4 ? 0xffd600 : 0x8a7400, 40, y);
      put(0x5a4a00, 41, y);
    }
    for (const [nx, ny] of [[40, 24], [8, 24], [40, 56]]) {
      put(0xfff3a0, nx - 1, ny - 1, 3, 3);
      put(0xffffff, nx, ny);
    }
  });
  // Feu : briques d'obsidienne, joints rougeoyants, braises
  canvas(scene, 'ground_arene_feu', S, S, (put) => {
    const rng = seededRng(3303);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const row = Math.floor(y / 8);
        const bx = (x + (row % 2) * 8) % 16;
        const joint = y % 8 === 0 || bx === 0;
        put(joint ? (rng() < 0.25 ? 0xff7a1a : 0x8a2a10) : rng() < 0.1 ? 0x3a2424 : 0x2a1a1a, x, y);
      }
    speckle(put, rng, S, 14, [0xffb02a, 0xffd24a]);
  });
  // Psy : marbre violet veiné, petits cercles de runes
  canvas(scene, 'ground_arene_psy', S, S, (put) => {
    const rng = seededRng(3404);
    put(0x3a2456, 0, 0, S, S);
    speckle(put, rng, S, 200, [0x43295f, 0x33204d, 0x4a3068]);
    for (let i = 0; i < 6; i++) crack(put, rng, S, 16 + Math.floor(rng() * 14), 0x6a4a8e);
    for (const [cx, cy] of [[16, 16], [48, 44]]) {
      for (let a = 0; a < 40; a++) {
        const t = (a / 40) * Math.PI * 2;
        put(a % 5 === 0 ? 0xf0c8ff : 0xb070e0, Math.round(cx + Math.cos(t) * 6), Math.round(cy + Math.sin(t) * 6));
      }
      put(0xf0c8ff, cx, cy);
    }
  });
  // Maître : damier de marbre crème, liserés dorés
  canvas(scene, 'ground_arene_maitre', S, S, (put) => {
    const rng = seededRng(3505);
    tiles(put, 16, 0xc9a227, 0xfff3c0, (_x, _y, tx, ty) => ((tx + ty) % 2 ? (rng() < 0.06 ? 0xe2d6bc : 0xeadfc6) : rng() < 0.06 ? 0xcab890 : 0xd6c6a4));
    speckle(put, rng, S, 30, [0xfff8e0]);
  });
}

/** Éléments de décor, chacun dessiné autour de (x, y) = sa base. */
const PROPS: Record<FieldId, ((put: Put, ctx: CanvasRenderingContext2D, x: number, y: number, rng: Rng) => void)[]> = {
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
  centrale: [
    // générateur avec éclair
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 3);
      put(0x1a1e25, x - 11, y - 18, 22, 18);
      put(0x5a6273, x - 10, y - 17, 20, 16);
      put(0x7a8496, x - 10, y - 17, 20, 2);
      put(0x3f4655, x - 10, y - 3, 20, 2);
      sprite(put, ['..yy', '.yy.', 'yyyy', '..yy', '.yy.'], { y: 0xffd54f }, x - 2, y - 13);
      put(0x48d058, x + 6, y - 15, 2, 2);
    },
    // bobine Tesla
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x3f4655, x - 5, y - 4, 10, 4);
      put(0x8a6a3a, x - 2, y - 18, 4, 14);
      for (let k = 0; k < 5; k++) put(0xd08a3a, x - 3, y - 17 + k * 3, 6, 1);
      for (let yy = -3; yy <= 3; yy++) for (let xx = -6; xx <= 6; xx++) if ((xx * xx) / 36 + (yy * yy) / 9 <= 1) put(yy < 0 ? 0xc9d3e6 : 0x8a94a8, x + xx, y - 22 + yy);
      put(0xfff59d, x + 7, y - 25);
      put(0xffffff, x + 8, y - 26);
      put(0xfff59d, x - 8, y - 20);
    },
    // barrière rayée jaune et noir
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 14, 2);
      for (let xx = -13; xx <= 13; xx++) for (let yy = -9; yy <= -4; yy++) put((xx + yy + 40) % 6 < 3 ? 0xffcb05 : 0x1a1a1a, x + xx, y + yy);
      put(0x5a6273, x - 12, y - 4, 2, 4);
      put(0x5a6273, x + 10, y - 4, 2, 4);
    },
    // flaque électrisée
    (put, _ctx, x, y) => {
      for (let yy = -4; yy <= 4; yy++) for (let xx = -12; xx <= 12; xx++) if ((xx * xx) / 144 + (yy * yy) / 16 <= 1) put((xx * yy) % 5 === 0 ? 0x3a7ab0 : 0x22476a, x + xx, y + yy);
      sprite(put, ['y...', '.y.y', '..y.'], { y: 0xfff59d }, x - 2, y - 1);
    },
  ],
  tour: [
    // tombe
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (let yy = -16; yy <= 0; yy++) {
        const half = yy < -12 ? Math.round(6 * Math.sqrt(1 - ((yy + 12) / 5) ** 2)) : 6;
        for (let xx = -half; xx <= half; xx++) put(xx < -3 ? 0x9aa0b0 : xx > 3 ? 0x5c6274 : 0x7d8394, x + xx, y + yy);
      }
      put(0x4a4f5e, x - 1, y - 12, 2, 8);
      put(0x4a4f5e, x - 3, y - 10, 6, 2);
      put(0x5a8a4a, x - 6, y, 13, 1);
    },
    // bougies
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      for (const [dx, h] of [[-3, 7], [1, 10], [4, 5]]) {
        put(0xf2ead8, x + dx, y - h, 2, h);
        put(0xffb74d, x + dx, y - h - 2, 2, 2);
        put(0xfff59d, x + dx, y - h - 3, 1, 1);
      }
    },
    // flamme spectrale
    (put, _ctx, x, y) => {
      for (let yy = -10; yy <= 0; yy++) {
        const half = Math.round(4 * Math.sqrt(Math.max(0, (yy + 11) / 11)) * (yy > -3 ? 1 : 0.8));
        for (let xx = -half; xx <= half; xx++) put(Math.abs(xx) < half - 1 && yy > -7 ? 0xd1c4e9 : 0x9575cd, x + xx, y + yy);
      }
      put(0xffffff, x - 1, y - 4, 2, 2);
    },
    // toile d'araignée
    (put, _ctx, x, y) => {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        for (let r = 0; r < 11; r++) put(0xd8dbe6, x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r * 0.7));
      }
      for (const r of [4, 8]) for (let k = 0; k < 24; k++) put(0xb8bccb, x + Math.round(Math.cos((k / 24) * Math.PI * 2) * r), y + Math.round(Math.sin((k / 24) * Math.PI * 2) * r * 0.7));
    },
  ],
  antre: [
    // amas de cristaux
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      for (const [dx, h, c, l] of [[-5, 10, 0x7e57c2, 0xd1c4e9], [-1, 16, 0x26c6da, 0xb2ebf2], [3, 12, 0x26c6da, 0xe0f7fa], [6, 7, 0x7e57c2, 0xd1c4e9]] as const) {
        for (let i = 0; i < h; i++) {
          const w = i > h - 3 ? 1 : 2;
          put(c, x + dx, y - i, w + 1, 1);
          put(l, x + dx, y - i, 1, 1);
        }
      }
    },
    // stalagmite
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let yy = 0; yy < 20; yy++) {
        const half = Math.max(0, Math.round(6 * (1 - yy / 20)));
        for (let xx = -half; xx <= half; xx++) put(xx < -1 ? 0x5a5468 : xx > 1 ? 0x2e2a3a : 0x463f55, x + xx, y - yy);
      }
    },
    // bassin lumineux
    (put, _ctx, x, y) => {
      for (let yy = -5; yy <= 5; yy++) {
        for (let xx = -14; xx <= 14; xx++) {
          const d = (xx * xx) / 196 + (yy * yy) / 25;
          if (d > 1) continue;
          put(d > 0.75 ? 0x15131c : d > 0.55 ? 0x26c6da : (xx + yy) % 5 === 0 ? 0x4dd0e1 : 0x0e5a6a, x + xx, y + yy);
        }
      }
    },
    // ossements de dragon
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (let k = 0; k < 4; k++) {
        for (let i = 0; i < 9; i++) put(0xe8e0d0, x - 8 + k * 5 + Math.round(Math.sin(i * 0.4) * 2), y - i);
      }
      put(0xd8d0bc, x - 10, y, 22, 2);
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
  arene_glace: [
    // grappe de cristaux de glace
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (const [dx, h] of [[-4, 9], [0, 14], [4, 10], [7, 6]])
        for (let j = 0; j < h; j++) {
          const half = Math.min(2, Math.floor((j + 1) / 3));
          for (let i = -half; i <= half; i++) put(i < 0 ? 0xffffff : i === 0 ? 0xa8e4ff : 0x5ab0e0, x + dx + i, y - h + j);
        }
    },
    // congère de neige
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (let yy = -6; yy <= 0; yy++) for (let xx = -10; xx <= 10; xx++) if ((xx * xx) / 100 + ((yy + 1) * (yy + 1)) / 30 <= 1) put(yy < -3 ? 0xffffff : 0xdff3fc, x + xx, y + yy);
    },
    // bloc de glace
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x5ab0e0, x - 6, y - 12, 13, 12);
      put(0xa8e4ff, x - 5, y - 11, 11, 10);
      put(0xffffff, x - 4, y - 10, 3, 6);
    },
  ],
  arene_foudre: [
    // bobine Tesla
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      put(0x2a2e38, x - 4, y - 3, 9, 3);
      for (let j = 0; j < 14; j++) put(j % 3 === 0 ? 0xd88a2a : 0x8a8e9a, x - 1, y - 4 - j, 3, 1);
      put(0xc8ccd8, x - 3, y - 22, 7, 4);
      for (const [dx, dy] of [[-5, -24], [5, -23], [0, -27]]) put(0xffe600, x + dx, y + dy);
    },
    // caisse métallique
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x4a5468, x - 7, y - 11, 15, 11);
      put(0x6a7488, x - 7, y - 11, 15, 2);
      put(0xffd600, x - 2, y - 7, 5, 2);
      put(0x2a3040, x - 7, y - 1, 15, 1);
    },
    // touret de câble
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let yy = -10; yy <= 0; yy++) for (let xx = -7; xx <= 7; xx++) if (xx * xx + (yy + 5) * (yy + 5) <= 36) put(xx * xx + (yy + 5) * (yy + 5) <= 9 ? 0x2a3040 : 0x2f86b8, x + xx, y + yy);
    },
  ],
  arene_feu: [
    // brasero
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      put(0x2a1a14, x - 1, y - 8, 3, 8);
      put(0x5a3a28, x - 5, y - 10, 11, 2);
      for (const [dx, dy, c] of [[0, -12, 0xffb02a], [-2, -13, 0xff7a1a], [2, -13, 0xffe066], [0, -15, 0xff5a1a], [-1, -16, 0xffd24a], [1, -17, 0xff7a1a]] as [number, number, number][]) put(c, x + dx, y + dy);
    },
    // pic d'obsidienne
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      for (let j = 0; j < 14; j++) {
        const half = Math.round((j / 14) * 5);
        for (let i = -half; i <= half; i++) put(i < 0 ? 0x4a3a4a : 0x1a1420, x + i, y - 14 + j);
      }
    },
    // flaque de lave
    (put, _ctx, x, y) => {
      for (let yy = -3; yy <= 3; yy++) for (let xx = -9; xx <= 9; xx++) if ((xx * xx) / 81 + (yy * yy) / 9 <= 1) put((xx * xx) / 81 + (yy * yy) / 9 > 0.6 ? 0x9a321c : (xx + yy) % 4 ? 0xff7a1a : 0xffd24a, x + xx, y + yy);
    },
  ],
  arene_psy: [
    // orbe en lévitation
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 5, 1);
      for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) if (xx * xx + yy * yy <= 25) put(xx * xx + yy * yy <= 6 ? 0xffe0ff : 0xd070f0, x + xx, y - 14 + yy);
      put(0xffffff, x - 2, y - 17);
    },
    // chandelier
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 5, 1);
      put(0x8a6a3a, x - 1, y - 10, 2, 10);
      put(0x8a6a3a, x - 5, y - 10, 11, 1);
      for (const dx of [-5, 0, 5]) {
        put(0xf4ecd8, x + dx, y - 14, 1, 4);
        put(0xffd24a, x + dx, y - 15);
      }
    },
    // cercle de runes au sol
    (put, _ctx, x, y) => {
      for (let a = 0; a < 60; a++) {
        const t = (a / 60) * Math.PI * 2;
        put(a % 6 === 0 ? 0xffe0ff : 0xb070e0, Math.round(x + Math.cos(t) * 11), Math.round(y + Math.sin(t) * 5));
      }
    },
  ],
  arene_maitre: [
    // colonne dorée
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      put(0xb07800, x - 4, y - 2, 9, 2);
      put(0xb07800, x - 4, y - 24, 9, 2);
      for (let j = 0; j < 20; j++) {
        put(0xfff3b0, x - 3, y - 22 + j);
        put(0xffcb05, x - 2, y - 22 + j, 3, 1);
        put(0xb07800, x + 1, y - 22 + j, 2, 1);
      }
    },
    // trophée sur socle
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      put(0x8e1c2c, x - 5, y - 4, 11, 4);
      put(0xb07800, x - 1, y - 8, 3, 4);
      for (let yy = -14; yy <= -8; yy++) put(0xffcb05, x - 4 + Math.floor((yy + 14) / 3), y + yy, 9 - 2 * Math.floor((yy + 14) / 3), 1);
      put(0xfff3b0, x - 3, y - 14);
    },
    // plante en pot
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 5, 1);
      put(0xa8743a, x - 3, y - 5, 7, 5);
      for (const [dx, dy] of [[-3, -8], [0, -10], [3, -8], [-1, -7], [2, -7]]) put(0x3c8a3a, x + dx, y + dy, 2, 3);
    },
  ],
};

function decors(scene: Phaser.Scene): void {
  (Object.keys(PROPS) as FieldId[]).forEach((id, n) => {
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
  // nappe de brume douce (ambiance Tour Hantée)
  if (!scene.textures.exists('fog')) {
    const t = scene.textures.createCanvas('fog', 64, 64)!;
    const c = t.getContext();
    const grad = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 64, 64);
    t.refresh();
  }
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
