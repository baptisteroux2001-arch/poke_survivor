import Phaser from 'phaser';
import type { LookId } from '../config/maps.config';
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
  johtoGrounds(scene);
  hoennGrounds(scene);
  sinnohGrounds(scene);
  sinnohArenaGrounds(scene);
  unysGrounds(scene);
  unysArenaGrounds(scene);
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
  // Sanctuaire (Maître de Johto) : dalles de pierre moussues, herbe entre les joints, petites plumes arc-en-ciel
  canvas(scene, 'ground_arene_sanctuaire', S, S, (put) => {
    const rng = seededRng(3606);
    const w = wrapped(put, S);
    tiles(put, 16, 0x4e5e40, 0xa8b098, (_x, _y, tx, ty) => ((tx + ty) % 2 ? (rng() < 0.08 ? 0x80886e : 0x8a947a) : rng() < 0.08 ? 0x747e64 : 0x7e886e));
    // herbe qui pousse dans les joints
    for (let k = 0; k < 40; k++) {
      const onX = rng() < 0.5;
      const a = Math.floor(rng() * 4) * 16;
      const b = Math.floor(rng() * S);
      const [x, y] = onX ? [a, b] : [b, a];
      w(k % 3 ? 0x4a8a3a : 0x7ab85a, x, y);
      w(0x3a6a32, x + (onX ? 0 : 1), y + (onX ? 1 : 0));
    }
    // plaques de mousse
    for (let k = 0; k < 5; k++) {
      const cx = Math.floor(rng() * S);
      const cy = Math.floor(rng() * S);
      const rx = 3 + rng() * 4;
      blob(w, cx, cy, rx, rx * 0.6, (d, dx, dy) => (d > 0.6 && dither(cx + dx, cy + dy) < d ? null : d < 0.4 ? 0x6a9a52 : 0x5a8a4a));
    }
    speckle(put, rng, S, 40, [0x9aa088, 0x6a745a]);
    for (const [x, y] of [[12, 40], [44, 12]]) {
      const cols = [0xc8302a, 0xf07a1a, 0xffcb05, 0x4ab048];
      for (let i = 0; i < 5; i++) {
        w(0x6a4a2a, x + i, y - Math.floor(i / 2));
        if (i > 0) w(cols[i - 1], x + i, y - Math.floor(i / 2) - 1);
      }
    }
  });
  // Ciel (sommet du Pilier Céleste) : dalles antiques fissurées, incrustations de jade, voiles de nuages
  canvas(scene, 'ground_arene_ciel', S, S, (put) => {
    const rng = seededRng(3707);
    const col: number[][] = Array.from({ length: S }, () => Array<number>(S).fill(0x5e6c6a));
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const lx = x % 16;
        const ly = y % 16;
        if (lx === 0 || ly === 0) continue;
        const tile = (Math.floor(x / 16) + Math.floor(y / 16)) % 2;
        col[y][x] = lx === 1 || ly === 1 ? 0xb8c8c4 : lx === 15 || ly === 15 ? 0x7a8a86 : rng() < 0.08 ? 0x8a9a96 : tile ? 0x9aaaa6 : 0x92a29e;
      }
    const w: Put = (c, x, y) => {
      col[((Math.round(y) % S) + S) % S][((Math.round(x) % S) + S) % S] = c;
    };
    for (let i = 0; i < 6; i++) crack(w, rng, S, 10 + Math.floor(rng() * 12), 0x5e6c6a);
    // incrustations de jade aux coins des dalles
    for (let ty = 0; ty < S; ty += 32)
      for (let tx = 0; tx < S; tx += 32) {
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) w(0x2e8a5a, tx + dx, ty + dy);
        w(0xf0d040, tx, ty);
      }
    speckle(w, rng, S, 14, [0x5a7a5a]);
    // voiles de nuages qui éclaircissent la pierre
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const dx = Math.min(Math.abs(x - 30), S - Math.abs(x - 30)) / 22;
        const dy = Math.min(Math.abs(y - 44), S - Math.abs(y - 44)) / 4;
        const v = 1 - (dx * dx + dy * dy);
        if (v > 0 && v > dither(x, y) * 0.9) col[y][x] = mix(col[y][x], 0xeef6fa, v > 0.5 ? 0.6 : 0.35);
      }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(col[y][x], x, y);
  });
  // Cosmos (Maître de Hoenn) : sol de météorite sombre, fissures lumineuses violettes et orange, poussière d'étoiles
  canvas(scene, 'ground_arene_cosmos', S, S, (put) => {
    const rng = seededRng(3808);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0x2e2840, [0x342e48, 0x322c46], [0x262038, 0x28223a], 0.08, 0x3a3450);
    speckle(put, rng, S, 120, [0x3e3856, 0x221c32, 0x463e5e]);
    // fissures lumineuses (réseau de cellules) : violettes, quelques-unes orange
    const edge = cellEdges(rng, S, 4, 24);
    const T = (Math.PI * 2) / S;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        // le réseau n'est visible que par endroits (fissures interrompues)
        if (Math.sin(x * T * 2 + 0.7) + Math.sin(y * T * 3 + Math.sin(x * T) * 1.5) < -0.2) continue;
        const e = edge(x, y);
        const orange = Math.sin(x * T * 3 + y * T) > 0.55;
        if (e < 0.4) put(orange ? 0xe87a34 : 0x9a62d8, x, y);
        else if (e < 1) put(orange ? 0x4e2a22 : 0x3e2a5a, x, y);
      }
    for (let k = 0; k < 10; k++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      w(k % 3 ? 0xffffff : 0xfff3a0, x, y);
      if (k % 4 === 0) {
        w(0x9a8ad8, x - 1, y);
        w(0x9a8ad8, x + 1, y);
        w(0x9a8ad8, x, y - 1);
        w(0x9a8ad8, x, y + 1);
      }
    }
  });
  // Abysses (Lugia) : pierre sombre et mouillée, flaques aux reflets turquoise, coquillages
  canvas(scene, 'ground_arene_abysses', S, S, (put) => {
    const rng = seededRng(3909);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0x2e4658, [0x36506a, 0x344e66], [0x263c4e, 0x283e50], 0.07, 0x324a5e);
    speckle(put, rng, S, 140, [0x3e5a70, 0x1e3242, 0x44607a]);
    for (let i = 0; i < 4; i++) crack(put, rng, S, 10 + Math.floor(rng() * 10), 0x1a2a38);
    for (const [cx, cy, rx] of [[20, 24, 9]]) {
      const parts = [[0, 0, 1], [-rx * 0.6, 2, 0.6], [rx * 0.6, -1, 0.5]];
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, rx * f + 1, rx * f * 0.5 + 1, () => 0x1e3242);
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, rx * f, rx * f * 0.5, (d, _dx, dy) => (dy < 0 && d > 0.45 ? 0x3a7a9a : 0x24587a));
      w(0x8ae8f8, cx - 2, cy - 1, 3, 1);
      w(0x6ad8e8, cx + 2, cy + 1);
    }
    for (const [x, y] of [[40, 16], [10, 52], [56, 30]]) {
      w(0xf0c8d0, x, y, 2, 1);
      w(0xa87888, x, y + 1, 2, 1);
      w(0x8ae8f8, x + 2, y);
    }
  });
  // Golems : grandes dalles anciennes gravées de points
  canvas(scene, 'ground_arene_golems', S, S, (put) => {
    const rng = seededRng(4010);
    tiles(put, 16, 0x6a5a42, 0xc0b090, (_x, _y, tx, ty) => ((tx + ty) % 2 ? (rng() < 0.08 ? 0x9a8a6c : 0xa89878) : rng() < 0.08 ? 0x8e7e62 : 0x9a8a6c));
    speckle(put, rng, S, 60, [0x8a7a5c, 0xb8a888]);
    // inscriptions en points sur certaines dalles
    for (const [tx, ty] of [[0, 0], [2, 1], [1, 3], [3, 2]])
      for (let k = 0; k < 7; k++) {
        const x = tx * 16 + 4 + (k % 4) * 3;
        const y = ty * 16 + 5 + Math.floor(k / 4) * 4 + (k % 2);
        put(0x5e4a30, x, y);
        put(0xd8c8a8, x, y + 1);
      }
    for (let i = 0; i < 3; i++) crack(put, rng, S, 10 + Math.floor(rng() * 8), 0x5e4e36);
  });
  // Éon (Île du Sud) : sable doré au soleil, touffes d'herbe et fleurs
  canvas(scene, 'ground_arene_eon', S, S, (put) => {
    const rng = seededRng(4111);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0xead496, [0xf2dea4, 0xf0dca0], [0xdcc486, 0xe0c88a], 0.08, 0xe4cc8e);
    speckle(put, rng, S, 160, [0xf8e8b8, 0xd8c088, 0xc8b078]);
    // touffes d'herbe regroupées (plus denses au centre de chaque groupe)
    for (const [cx, cy, r] of [[14, 46, 9], [50, 16, 7]])
      for (let k = 0; k < 26; k++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r;
        const x = Math.round(cx + Math.cos(a) * d);
        const y = Math.round(cy + Math.sin(a) * d * 0.6);
        w(0x3a8a34, x, y + 1, 3, 1);
        w(hash2(x, y) < 0.5 ? 0x5ac04a : 0x4aa83e, x, y, 3, 1);
        w(0x7ad86a, x + 1, y - 1);
      }
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      w(0x4aa83e, x, y);
      w(0x6ad05a, x + 1, y - 1);
    }
    const flowers = [0xff6a8a, 0xffe066, 0xffffff, 0xe8304a];
    for (let i = 0; i < 10; i++) w(flowers[i % 4], Math.floor(rng() * S), Math.floor(rng() * S));
  });
}

/** `put` qui reboucle sur les bords de la tuile (taille `size`) : les motifs se raccordent. */
function wrapped(put: Put, size: number): Put {
  return (c, x, y, w = 1, h = 1) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) put(c, (((Math.round(x) + i) % size) + size) % size, (((Math.round(y) + j) % size) + size) % size);
  };
}

/** Ellipse pleine raccordée sur les bords ; `col(d, dx, dy)` donne la couleur (d = 0 au centre, 1 au bord). */
function blob(put: Put, cx: number, cy: number, rx: number, ry: number, col: (d: number, dx: number, dy: number) => number | null): void {
  for (let y = Math.floor(-ry); y <= Math.ceil(ry); y++)
    for (let x = Math.floor(-rx); x <= Math.ceil(rx); x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1) continue;
      const c = col(d, x, y);
      if (c !== null) put(c, cx + x, cy + y);
    }
}

/** Trace qui serpente (racines, ruisseaux, fissures) : `draw` est appelé à chaque pas. */
function trail(rng: Rng, len: number, turn: number, draw: (x: number, y: number, i: number) => void, start?: [number, number, number]): void {
  let [x, y, dir] = start ?? [Math.floor(rng() * 256), Math.floor(rng() * 256), rng() * Math.PI * 2];
  for (let i = 0; i < len; i++) {
    dir += (rng() - 0.5) * turn;
    x += Math.round(Math.cos(dir));
    y += Math.round(Math.sin(dir));
    draw(x, y, i);
  }
}

/** Fond tramé : grandes zones plus claires / plus sombres qui bouclent avec la tuile. */
function mottle(put: Put, rng: Rng, size: number, base: number, light: [number, number], dark: [number, number], noise = 0.06, noiseC = base): void {
  const T = (Math.PI * 2) / size;
  // fréquences entières (pour que la tuile boucle) et phases propres à chaque carte
  const f = [2 + Math.floor(rng() * 2), 1 + Math.floor(rng() * 2), 2 + Math.floor(rng() * 2), 1 + Math.floor(rng() * 2)];
  const ph = [rng() * 6, rng() * 6, rng() * 6, rng() * 6];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const v = Math.sin(x * T * f[0] + Math.sin(y * T * f[1] + ph[0]) * 1.5 + ph[1]) + Math.sin(y * T * f[2] + Math.sin(x * T * f[3] + ph[2]) * 1.2 + ph[3]);
      const n = rng();
      put(v > 1.1 ? light[n < 0.5 ? 0 : 1] : v < -1.2 ? dark[n < 0.5 ? 0 : 1] : n < noise ? noiseC : base, x, y);
    }
}

/** Trame ordonnée 4×4 (seuil entre 0 et 1). */
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const dither = (x: number, y: number) => (BAYER4[((y % 4) + 4) % 4][((x % 4) + 4) % 4] + 0.5) / 16;

/**
 * Frontières de cellules (Voronoï) sur une tuile qui boucle, déformées par des ondulations :
 * renvoie la distance à la frontière la plus proche.
 */
function cellEdges(rng: Rng, size: number, n: number, minGap: number): (x: number, y: number) => number {
  const wrap = (d: number) => {
    const a = Math.abs(d) % size;
    return Math.min(a, size - a);
  };
  const seeds: [number, number][] = [];
  for (let tries = 0; seeds.length < n && tries < 2000; tries++) {
    const p: [number, number] = [rng() * size, rng() * size];
    if (seeds.every(([sx, sy]) => Math.hypot(wrap(p[0] - sx), wrap(p[1] - sy)) > minGap)) seeds.push(p);
  }
  const T = (Math.PI * 2) / size;
  return (x, y) => {
    const wx = x + 2.4 * Math.sin(y * T * 3 + 1.3);
    const wy = y + 2.4 * Math.sin(x * T * 2 + 0.4);
    let d1 = Infinity;
    let d2 = Infinity;
    for (const [sx, sy] of seeds) {
      const d = Math.hypot(wrap(wx - sx), wrap(wy - sy));
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) d2 = d;
    }
    return (d2 - d1) / 2;
  };
}

/** Glyphes façon Zarbi (5×5, `o` = l'œil). */
const GLYPHS = [
  ['..#..', '.#.#.', '#.o.#', '#####', '#...#'],
  ['#...#', '#...#', '#.o.#', '#...#', '.###.'],
  ['.###.', '#...#', '#.o.#', '#...#', '.###.'],
  ['#####', '..#..', '..o..', '..#..', '..#..'],
  ['#...#', '.#.#.', '..o..', '.#.#.', '#...#'],
  ['.###.', '#...#', '..o#.', '..#..', '..#..'],
];

/** Feuille d'érable (5×5) centrée en (x, y). */
function maple(put: Put, x: number, y: number, c: number, dark: number): void {
  for (const [dx, dy] of [[0, -2], [-1, -1], [0, -1], [1, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-1, 1], [1, 1]]) put(c, x + dx, y + dy);
  put(dark, x, y + 1);
  put(dark, x, y + 2);
}

/** Sols des 8 mondes de Johto. */
function johtoGrounds(scene: Phaser.Scene): void {
  // Bois aux Chênes : mousse sombre sous les grands chênes, racines, feuilles mortes, petits champignons, lucioles
  const B = 96;
  canvas(scene, 'ground_bois_chenes', B, B, (put) => {
    const rng = seededRng(2101);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x2a462a, [0x34562e, 0x30502b], [0x223a20, 0x253e22], 0.08, 0x2f4c2b);
    speckle(put, rng, B, 300, [0x3e6436, 0x1e321c, 0x365a30]);
    // racines qui sortent de terre (épaisses au départ, puis plus fines)
    for (let r = 0; r < 3; r++) {
      const len = 16 + Math.floor(rng() * 10);
      trail(rng, len, 0.6, (x, y, i) => {
        const thick = i < len * 0.6 ? 2 : 1;
        w(0x1c140c, x, y + 1, thick, 1);
        w(0x3a2818, x, y, thick, 1);
        if (i % 2) w(0x5a3e22, x, y - 1);
      });
    }
    for (let k = 0; k < 40; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const c = [0x8a5a24, 0xa8742c, 0x6a7a2a, 0x7a4a20][k % 4];
      w(c, x, y, 2, 1);
      if (rng() < 0.5) w(c, x + 1, y + 1);
    }
    for (let k = 0; k < 4; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(0xd84a3a, x, y, 3, 1);
      w(0xf4ead8, x + 1, y);
      w(0xe8dcc0, x + 1, y + 1);
    }
    for (let k = 0; k < 10; k++) w(k % 2 ? 0xd8ff8a : 0xf0ffc0, Math.floor(rng() * B), Math.floor(rng() * B));
  });

  // Îles Tourbillon : mer agitée (plus claire que l'Océan), crêtes d'écume et deux tourbillons
  const O = 96;
  canvas(scene, 'ground_iles_tourbillon', O, O, (put) => {
    const rng = seededRng(2202);
    const w = wrapped(put, O);
    mottle(put, rng, O, 0x2a74ac, [0x2f7eb8, 0x2c7ab4], [0x22659c, 0x2468a0], 0.06, 0x2c78b2);
    // crêtes de vagues courtes et serrées
    for (let k = 0; k < 80; k++) {
      const x = Math.floor(rng() * O);
      const y = Math.floor(rng() * O);
      const len = 3 + Math.floor(rng() * 4);
      for (let i = 0; i < len; i++) {
        const yy = i === 0 || i === len - 1 ? y + 1 : y;
        w(i === 1 || (i === 2 && rng() < 0.5) ? 0xe0f4ff : 0x6ab4e0, x + i, yy);
      }
      w(0x1c5a8c, x + 1, y + 2, Math.max(1, len - 2), 1);
    }
    // tourbillons : spirale d'écume à deux bras autour d'un œil sombre
    for (const [cx, cy, R, rot] of [[28, 30, 12, 0.3], [72, 70, 9, 2.1]]) {
      blob(w, cx, cy, R, R * 0.7, (d, dx, dy) => {
        const r = Math.hypot(dx, dy / 0.7);
        const a = Math.atan2(dy / 0.7, dx);
        const f = (((a + rot - r * 0.55) / Math.PI) % 1 + 1) % 1;
        if (r < 1.6) return 0x0c2c4c;
        if (f < 0.16 * (1.2 - d * 0.6)) return f < 0.07 ? 0xeefaff : 0xa8daf4;
        return r < R * 0.45 ? 0x174e80 : d < 0.8 ? 0x1f5e94 : null;
      });
    }
  });

  // Ruines d'Alpha : dalles anciennes posées sur le sable, certaines gravées de glyphes lumineux
  canvas(scene, 'ground_ruines_alpha', B, B, (put) => {
    const rng = seededRng(2303);
    const w = wrapped(put, B);
    put(0xc8a46a, 0, 0, B, B);
    speckle(put, rng, B, 500, [0xd4b078, 0xb8945a, 0xdcbc84]);
    const glyphSlabs = [7, 22, 33];
    for (let ty = 0; ty < 6; ty++)
      for (let tx = 0; tx < 6; tx++) {
        const n = ty * 6 + tx;
        if ([3, 14, 19, 27, 30].includes(n)) continue; // dalles manquantes : on voit le sable
        const x0 = tx * 16 + 1 + Math.floor(rng() * 2);
        const y0 = ty * 16 + 1 + Math.floor(rng() * 2);
        const sw = 13 + Math.floor(rng() * 2);
        const sh = 13 + Math.floor(rng() * 2);
        const base = [0xa89c84, 0x9c907a, 0xb0a48a][Math.floor(rng() * 3)];
        for (let y = 0; y < sh; y++)
          for (let x = 0; x < sw; x++) {
            // coins un peu usés
            if ((x === 0 || x === sw - 1) && (y === 0 || y === sh - 1) && rng() < 0.7) continue;
            const c = y === 0 || x === 0 ? 0xc4b89e : y === sh - 1 || x === sw - 1 ? 0x7c705c : rng() < 0.1 ? 0x948870 : base;
            w(c, x0 + x, y0 + y);
          }
        if (rng() < 0.5) trail(rng, 6 + Math.floor(rng() * 5), 0.9, (x, y) => w(0x6e624e, x, y), [x0 + 3 + Math.floor(rng() * 8), y0 + 3 + Math.floor(rng() * 8), rng() * 6]);
        if (glyphSlabs.includes(n)) {
          const g = GLYPHS[glyphSlabs.indexOf(n) * 2];
          const gx = x0 + Math.floor(sw / 2) - 2;
          const gy = y0 + Math.floor(sh / 2) - 2;
          g.forEach((row, y) =>
            [...row].forEach((ch, x) => {
              if (ch === '.') return;
              w(0x6a5c48, gx + x + 1, gy + y + 1);
              w(ch === 'o' ? 0x3a2e22 : 0xf8e0a0, gx + x, gy + y);
            }),
          );
        }
      }
    // touffes d'herbe sèche entre les dalles
    for (let k = 0; k < 10; k++) {
      const x = Math.floor(rng() * 6) * 16 + Math.floor(rng() * 16);
      const y = Math.floor(rng() * 6) * 16;
      w(0x8a9a4a, x, y, 1, 1);
      w(0x6a7a3a, x + 1, y, 1, 1);
    }
  });

  // Ferme Meuh-Meuh : pâturage vert vif tondu en bandes, trèfles et boutons d'or
  canvas(scene, 'ground_ferme', S, S, (put) => {
    const rng = seededRng(2404);
    const w = wrapped(put, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(((x + y) >> 3) % 2 ? 0x6cb84c : 0x64ae46, x, y);
    speckle(put, rng, S, 220, [0x78c456, 0x5aa040, 0x70bc50]);
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      w(0x86cc5e, x, y);
      w(0x86cc5e, x + 1, y - 1);
      w(0x86cc5e, x + 2, y);
      w(0x4e9a3a, x + 1, y + 1);
    }
    // trèfles
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) w(0x4a9a3a, x + dx, y + dy);
      w(0x9ad870, x, y - 1);
    }
    const flowers = [0xffe066, 0xffffff, 0xffe066, 0xf8a8c8];
    for (let i = 0; i < 12; i++) w(flowers[i % 4], Math.floor(rng() * S), Math.floor(rng() * S));
  });

  // Tour Cendrée : plancher calciné, planches noircies, trous brûlés aux bords rougeoyants, cendres
  canvas(scene, 'ground_tour_cendree', B, B, (put) => {
    const rng = seededRng(2505);
    const w = wrapped(put, B);
    for (let row = 0; row < B / 8; row++) {
      let x = Math.floor(rng() * 16);
      const end = x + B;
      while (x < end) {
        const len = Math.min(end - x, 18 + Math.floor(rng() * 20));
        const base = [0x4a3426, 0x3e2c20, 0x523a2a, 0x46302a][Math.floor(rng() * 4)];
        for (let i = 0; i < len; i++)
          for (let j = 0; j < 8; j++) {
            const c = j === 0 ? 0x1a110c : i === 0 ? 0x22160f : j === 1 ? 0x5e4432 : rng() < 0.12 ? 0x34241a : j === 7 ? 0x36261c : base;
            w(c, x + i, row * 8 + j);
          }
        w(0x8a7a6a, x + 2, row * 8 + 3);
        w(0x8a7a6a, x + 2, row * 8 + 5);
        x += len;
      }
    }
    // trous brûlés
    for (let k = 0; k < 4; k++) {
      const cx = Math.floor(rng() * B);
      const cy = Math.floor(rng() * B);
      const rx = 2.5 + rng() * 3.5;
      blob(w, cx, cy, rx, rx * 0.7, (d) => (d < 0.5 ? 0x120c0a : d < 0.8 ? 0x1e1612 : rng() < 0.35 ? (rng() < 0.4 ? 0xff8a2a : 0xd8501c) : 0x2a1c16));
    }
    speckle(put, rng, B, 170, [0x7a726c, 0x9a948e, 0x5e5650]);
    speckle(put, rng, B, 10, [0xffb04a, 0xff7a1a]);
  });

  // Mont Argenté : roche gris argent, graviers balayés par le vent, plaques de neige
  canvas(scene, 'ground_mont_argente', B, B, (put) => {
    const rng = seededRng(2606);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x868c98, [0x8e94a0, 0x9298a4], [0x7a808c, 0x7e8490], 0.05, 0x8a909c);
    speckle(put, rng, B, 520, [0x9aa0aa, 0x6c727e, 0x5e646e, 0xa4aab4]);
    for (let k = 0; k < 60; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const len = 3 + Math.floor(rng() * 5);
      w(0x60666f, x, y);
      w(0xb0b6c0, x + 1, y, len, 1);
    }
    // plaques de neige irrégulières
    // plaques de neige : longues et plates, étirées par le vent, aux bords effilochés
    for (let k = 0; k < 3; k++) {
      const cx = Math.floor(rng() * B);
      const cy = Math.floor(rng() * B);
      const rx = 7 + rng() * 5;
      blob(w, cx, cy + 1, rx, 2.6, (d) => (d > 0.7 && rng() < 0.5 ? null : 0xb8c2d2));
      blob(w, cx, cy, rx, 2.4, (d, _dx, dy) => (d > 0.6 && rng() < 0.45 ? null : dy < -1 ? 0xf4f6fa : 0xdde4ee));
      for (let i = 0; i < 6; i++) w(0xdde4ee, cx + rx + i * 2, cy + (i % 2), 1, 1);
    }
    for (let i = 0; i < 20; i++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(0xb4bac4, x, y);
      w(0x50565f, x + 1, y + 1);
    }
  });

  // Tour Carillon : parquet doré en vannerie, feuilles d'érable rouges et orangées
  canvas(scene, 'ground_tour_carillon', S, S, (put) => {
    const rng = seededRng(2707);
    const w = wrapped(put, S);
    const shades = [0xc8923e, 0xbc8638, 0xd49c48, 0xc48c3a];
    for (let by = 0; by < S / 16; by++)
      for (let bx = 0; bx < S / 16; bx++) {
        const vertical = (bx + by) % 2 === 1;
        for (let p = 0; p < 4; p++) {
          const base = shades[Math.floor(rng() * shades.length)];
          for (let a = 0; a < 16; a++)
            for (let b = 0; b < 4; b++) {
              const c = b === 0 ? 0xa06c2e : a === 0 ? 0xac7832 : b === 1 ? 0xd8a650 : rng() < 0.08 ? 0xb07c34 : base;
              const [x, y] = vertical ? [p * 4 + b, a] : [a, p * 4 + b];
              put(c, bx * 16 + x, by * 16 + y);
            }
        }
      }
    for (let k = 0; k < 13; k++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      const c = [0xd8401c, 0xf07a1a, 0xf0b030, 0xc0301c][k % 4];
      maple(w, x, y, c, 0x7a2a10);
    }
  });

  // Grotte de Glace : glace bleue glissante, fissures blanches, givre et reflets
  canvas(scene, 'ground_grotte_glace', S, S, (put) => {
    const rng = seededRng(2808);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0x78b4dc, [0x88c2e8, 0x84bee6], [0x6aa6d0, 0x6ea8d2], 0.05, 0x7cb8e0);
    for (let i = 0; i < 4; i++)
      trail(rng, 12 + Math.floor(rng() * 12), 1.1, (x, y) => {
        w(0x5a90c0, x, y + 1);
        w(0xeaf8ff, x, y);
      });
    speckle(put, rng, S, 60, [0xd8f0ff, 0xffffff, 0xb8e0f8]);
    // reflets brillants en diagonale
    for (let k = 0; k < 10; k++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      for (let i = 0; i < 3 + (k % 2); i++) w(i === 1 ? 0xffffff : 0xc8ecff, x + i, y - i);
    }
    for (let k = 0; k < 7; k++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      w(0x3a78c8, x, y);
      w(0xa8e0ff, x, y - 1);
    }
  });
}

/** Sols des 8 mondes de Hoenn. */
function hoennGrounds(scene: Phaser.Scene): void {
  const B = 96;
  // Forêt Tropicale : herbe luxuriante, grandes feuilles tombées, flaques de pluie
  canvas(scene, 'ground_foret_tropicale', B, B, (put) => {
    const rng = seededRng(3601);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x3a9a3e, [0x42a646, 0x44a848], [0x328a36, 0x348c38], 0.07, 0x3e9e40);
    speckle(put, rng, B, 360, [0x4cb04a, 0x2e8034, 0x52b850]);
    // grandes feuilles : ellipses inclinées avec nervure
    for (let k = 0; k < 16; k++) {
      const cx = Math.floor(rng() * B);
      const cy = Math.floor(rng() * B);
      const a = rng() * Math.PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let y = -6; y <= 6; y++)
        for (let x = -6; x <= 6; x++) {
          const u = x * ca + y * sa;
          const v = -x * sa + y * ca;
          const d = (u * u) / 30 + (v * v) / 5;
          if (d > 1) continue;
          w(Math.abs(v) < 0.6 ? 0x2a7a2e : d > 0.7 ? 0x3c9a3a : v < 0 ? 0x5cc252 : 0x4cb048, cx + x, cy + y);
        }
    }
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(0x6ad05a, x, y - 1);
      w(0x6ad05a, x + 2, y - 1);
      w(0x4ab448, x + 1, y);
    }
    // flaques avec ronds de pluie
    for (const [cx, cy, rx] of [[22, 66, 8], [70, 24, 5]]) {
      blob(w, cx, cy, rx + 1, rx * 0.5 + 1, () => 0x2c6a34);
      blob(w, cx, cy, rx, rx * 0.5, (d, _dx, dy) => (dy < 0 && d > 0.5 ? 0x5aa4d0 : 0x3a78a8));
      for (let a = 0; a < 16; a++) w(0x9ad8f0, cx - 1 + Math.round(Math.cos((a / 16) * Math.PI * 2) * 2), cy + Math.round(Math.sin((a / 16) * Math.PI * 2) * 1));
      w(0xd8f4ff, cx + 2, cy - 1);
    }
  });

  // Fonds Marins : sable bleu nuit, rides interrompues, réseau de lumière ondulant (caustiques), coquillages
  canvas(scene, 'ground_fonds_marins', B, B, (put) => {
    const rng = seededRng(3702);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x1c3264, [0x20386c, 0x1e366a], [0x182c5a, 0x1a2e5c], 0.06, 0x203a6e);
    // rides de sable courtes, comme dans le désert
    for (let k = 0; k < 8; k++) {
      const y0 = k * (B / 8) + Math.floor(rng() * 4);
      const ph = rng() * Math.PI * 2;
      for (let x = 0; x < B; x++) {
        if ((x + k * 13) % 31 > 18) continue;
        const y = Math.round(y0 + 1.5 * Math.sin((x / B) * Math.PI * 6 + ph));
        w(0x142652, x, y + 1);
        w(0x26427c, x, y);
      }
    }
    // caustiques : réseau de lumière sur les frontières de cellules ondulées (tuile qui boucle)
    const edge = cellEdges(rng, B, 16, 18);
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const e = edge(x, y);
        if (e < 0.5) put(rng() < 0.15 ? 0x6a8ed8 : 0x4466ac, x, y);
        else if (e < 1.2) put(0x2c4888, x, y);
      }
    speckle(put, rng, B, 60, [0x2a4478, 0x142450]);
    for (let k = 0; k < 9; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const c = [0xe8c8b0, 0xf0a0a0, 0xd8d0f0][k % 3];
      w(c, x, y, 2, 1);
      w(shade(c, 0.7), x, y + 1, 2, 1);
    }
  });

  // Désert Tempête : sable rouge-orangé, longues traînées de vent, une plaque de terre craquelée
  canvas(scene, 'ground_desert_tempete', B, B, (put) => {
    const rng = seededRng(3803);
    const w = wrapped(put, B);
    put(0xc86a3c, 0, 0, B, B);
    speckle(put, rng, B, 560, [0xd47a48, 0xb85e32, 0xd08050]);
    // terre craquelée : cellules irrégulières un peu plus claires
    for (const [cx, cy, r] of [[60, 58, 16]])
      blob(w, cx, cy, r, r * 0.7, (d, dx, dy) => {
        const jx = Math.round(Math.sin((cy + dy) * 0.6) * 1.6);
        const jy = Math.round(Math.sin((cx + dx) * 0.5) * 1.6);
        const cr = (((cx + dx + jx) % 9) + 9) % 9 === 0 || (((cy + dy + jy) % 7) + 7) % 7 === 0;
        if (d > 0.82) return rng() < 0.5 ? 0xd08050 : null;
        return cr ? 0x8a3a1e : rng() < 0.1 ? 0xe0905c : 0xd88452;
      });
    // traînées de vent (légèrement en biais)
    for (let k = 0; k < 70; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const len = 6 + Math.floor(rng() * 12);
      for (let i = 0; i < len; i++) {
        const yy = y + Math.floor(i / 6);
        w(i < 2 || i > len - 3 ? 0xd88a5a : 0xeca076, x + i, yy);
        if (i > 1 && i < len - 2 && k % 2) w(0xa8522c, x + i, yy + 1);
      }
    }
    speckle(put, rng, B, 20, [0x7a3418]);
  });

  // Nouvelle Lavandia : centrale inondée, plaques sombres, grandes flaques aux reflets néon, câbles
  canvas(scene, 'ground_lavandia', B, B, (put) => {
    const rng = seededRng(3904);
    const w = wrapped(put, B);
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const lx = x % 24;
        const ly = y % 24;
        put(lx === 0 || ly === 0 ? 0x10141a : lx === 1 || ly === 1 ? 0x2a323e : rng() < 0.07 ? 0x222a34 : 0x1c222c, x, y);
      }
    for (let py = 0; py < B; py += 24)
      for (let px = 0; px < B; px += 24) {
        put(0x4a5464, px + 4, py + 4);
        put(0x4a5464, px + 20, py + 20);
      }
    // flaques irrégulières : eau noire et reflets néon
    for (const [cx, cy, rx, neon] of [[30, 30, 18, 0x3ae0f0], [74, 72, 13, 0xe05ae0]] as const) {
      const parts = [[0, 0, 1], [-rx * 0.6, 2, 0.6], [rx * 0.55, -2, 0.55], [rx * 0.2, 3, 0.5]];
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, rx * f + 1, rx * f * 0.45 + 1, () => 0x141c26);
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, rx * f, rx * f * 0.45, (d) => (d > 0.6 ? 0x0e2030 : 0x0a1824));
      // reflet d'une enseigne : traits de plus en plus courts et sombres, un peu décalés
      for (const [oy, ox, len, c] of [[-3, -1, rx - 4, neon], [-1, 1, rx - 6, 0xd8fbff], [1, -2, rx - 7, neon], [3, 1, rx - 9, shade(neon, 0.5)]] as const)
        for (let i = -len; i < len; i++) if ((i * 7 + oy * 3 + 40) % 9 !== 0) w(c, cx + ox + i, cy + oy);
    }
    // câbles qui serpentent, avec voyants
    for (const [y0, ph] of [[52, 0.5], [8, 2.2]]) {
      for (let x = 0; x < B; x++) {
        const y = y0 + Math.round(2.4 * Math.sin((x / B) * Math.PI * 2 * 2 + ph));
        w(0x06080c, x, y + 1);
        w(0x2e3440, x, y);
        if (x % 31 === 7) {
          w(0x3ae0f0, x, y);
          w(0xb8f8ff, x, y - 1);
        }
      }
    }
  });

  // Mont Chimnée : pente couverte de cendre grise, cailloux sombres, petites fumerolles soufrées
  canvas(scene, 'ground_mont_chimnee', B, B, (put) => {
    const rng = seededRng(4005);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x8a8686, [0x9a9594, 0x969190], [0x7a7676, 0x7e7a7a], 0.06, 0x928e8c);
    speckle(put, rng, B, 480, [0xa8a4a2, 0x6e6a6a, 0xb4b0ac]);
    // congères de cendre
    for (let k = 0; k < 8; k++) {
      const y0 = k * (B / 8) + Math.floor(rng() * 4);
      const ph = rng() * Math.PI * 2;
      for (let x = 0; x < B; x++) {
        if ((x + k * 11) % 29 > 16) continue;
        const y = Math.round(y0 + 1.4 * Math.sin((x / B) * Math.PI * 4 + ph));
        w(0xbcb8b4, x, y - 1);
        w(0x787474, x, y);
      }
    }
    for (let i = 0; i < 22; i++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(0x3a3436, x, y, 2, 2);
      w(0x5a5456, x, y);
      if (rng() < 0.5) w(0x2a2426, x + 2, y + 1);
    }
    // fumerolles
    for (const [x, y] of [[24, 62], [70, 20]]) {
      for (const [dx, dy] of [[-2, 0], [-1, -1], [0, -1], [1, -1], [2, 0], [-1, 1], [0, 1], [1, 1]]) w(rng() < 0.6 ? 0xd8c040 : 0xb8a030, x + dx, y + dy);
      w(0x2a2224, x - 1, y, 3, 1);
      w(0x1a1416, x, y);
      w(0xe8e4e0, x, y - 3);
      w(0xd0ccc8, x + 1, y - 4);
      w(0xe8e4e0, x, y - 6);
    }
  });

  // Chute Météore : sol de caverne bleu ardoise, rigoles et petites mares, éclats de météorite violets
  canvas(scene, 'ground_chute_meteore', B, B, (put) => {
    const rng = seededRng(4106);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x3a3c52, [0x424660, 0x404460], [0x323448, 0x30324a], 0.06, 0x36384e);
    speckle(put, rng, B, 360, [0x464a64, 0x2c2e40, 0x4a4e6a]);
    for (let i = 0; i < 5; i++) crack(put, rng, B, 12 + Math.floor(rng() * 10), 0x22243a);
    // petites mares d'eau claire aux bords irréguliers
    for (const [cx, cy, r] of [[20, 24, 7], [66, 70, 5]]) {
      const parts = [[0, 0, 1], [-r * 0.7, 1, 0.6], [r * 0.6, -1, 0.5]];
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, r * f + 1, r * f * 0.5 + 1, () => 0x22243a);
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, r * f, r * f * 0.5, (_d, _dx, dy) => (dy < -1 ? 0x3a72b0 : 0x2c5a8e));
      w(0x8ad0f8, cx - 2, cy - 1, 3, 1);
      w(0x8ad0f8, cx + 3, cy + 1);
    }
    // éclats de météorite qui luisent
    for (let k = 0; k < 14; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, 1], [1, -1]]) w(0x524c78, x + dx, y + dy);
      w(0x9a7af0, x, y);
      w(k % 3 ? 0xe0d4ff : 0x8ab8ff, x + 1, y - 1);
      if (k % 2) w(0x9a7af0, x - 1, y + 1);
    }
  });

  // Mont Mémoria : terre grise moussue, pierres plates, petites fleurs pâles
  canvas(scene, 'ground_mont_memoria', B, B, (put) => {
    const rng = seededRng(4207);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x6c726a, [0x667a5c, 0x64785a], [0x767c72, 0x747a70], 0.07, 0x66706a);
    speckle(put, rng, B, 440, [0x7a8076, 0x5a6058, 0x6a8a5a, 0x60685e]);
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const len = 2 + Math.floor(rng() * 3);
      w(0x929890, x, y, len, 1);
      w(0x4e544c, x, y + 1, len, 1);
    }
    for (let i = 0; i < 34; i++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(0x4e6a46, x, y);
      w(0x6a8a5a, x + 1, y - 1);
      w(0x4e6a46, x + 2, y);
    }
    const flowers = [0xd8c8f0, 0xf0ecf8, 0xb8a0e0];
    for (let i = 0; i < 16; i++) w(flowers[i % 3], Math.floor(rng() * B), Math.floor(rng() * B));
  });

  // Pilier Céleste : grandes dalles vert-de-gris (certaines divisées en quatre), usées et fissurées,
  // mousse dans les joints, plumes, et voiles de nuages qui éclaircissent la pierre
  canvas(scene, 'ground_pilier_celeste', B, B, (put) => {
    const rng = seededRng(4308);
    const col: number[][] = Array.from({ length: B }, () => Array<number>(B).fill(0x4a5856));
    const slab = (x0: number, y0: number, t: number) => {
      const base = [0x8a9a96, 0x94a4a0, 0x7e8e8a, 0x88968e][Math.floor(rng() * 4)];
      const chip = rng() < 0.35 ? Math.floor(rng() * 4) : -1;
      for (let j = 1; j < t; j++)
        for (let i = 1; i < t; i++) {
          const ci = chip % 2 ? i : t - i;
          const cj = chip > 1 ? j : t - j;
          if (chip >= 0 && ci + cj < 5) continue; // coin ébréché
          col[y0 + j][x0 + i] = i === 1 || j === 1 ? 0xa4b2ae : i === t - 1 || j === t - 1 ? 0x6a7a76 : rng() < 0.08 ? 0x84948f : base;
        }
    };
    for (let ty = 0; ty < B / 24; ty++)
      for (let tx = 0; tx < B / 24; tx++) {
        if ((tx * 5 + ty * 3) % 4 === 1) for (const [sx, sy] of [[0, 0], [12, 0], [0, 12], [12, 12]]) slab(tx * 24 + sx, ty * 24 + sy, 12);
        else slab(tx * 24, ty * 24, 24);
      }
    const w: Put = (c, x, y) => {
      col[((Math.round(y) % B) + B) % B][((Math.round(x) % B) + B) % B] = c;
    };
    for (let i = 0; i < 7; i++) crack(w, rng, B, 10 + Math.floor(rng() * 14), 0x55625f);
    // mousse dans les joints
    for (let k = 0; k < 14; k++) {
      const x = Math.floor(rng() * (B / 12)) * 12;
      const y = Math.floor(rng() * B);
      w(0x5a7a5a, x, y);
      w(0x6a8a6a, x, y + 1);
      w(0x5a7a5a, x + 1, y + 1);
    }
    // plumes tombées
    for (const [x, y] of [[30, 58], [72, 16]]) {
      for (let i = 0; i < 6; i++) {
        w(0x9aa8b0, x + i, y - Math.floor(i / 2));
        w(i < 5 ? 0xffffff : 0xd8e4ec, x + i, y - Math.floor(i / 2) - 1);
        if (i > 0 && i < 5) w(0xe8f0f8, x + i, y - Math.floor(i / 2) + 1);
      }
    }
    // voiles de nuages : la pierre s'éclaircit en bandes douces (tramées sur les bords)
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        let v = 0;
        for (const [cx, cy, rx, ry] of [[34, 36, 26, 5], [80, 80, 18, 4]]) {
          const dx = Math.min(Math.abs(x - cx), B - Math.abs(x - cx)) / rx;
          const dy = Math.min(Math.abs(y - cy), B - Math.abs(y - cy)) / ry;
          v = Math.max(v, 1 - (dx * dx + dy * dy));
        }
        if (v > 0 && v > dither(x, y) * 0.9) col[y][x] = mix(col[y][x], 0xe4eef4, v > 0.5 ? 0.55 : 0.35);
      }
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) put(col[y][x], x, y);
  });
}

/** Bruit déterministe entre 0 et 1 pour un pixel. */
function hash2(x: number, y: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Mélange deux couleurs (t = 0 : `a`, t = 1 : `b`). */
function mix(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Assombrit / éclaircit une couleur. */
function shade(c: number, f: number): number {
  const ch = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * f));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Sols des 8 mondes de Sinnoh. */
function sinnohGrounds(scene: Phaser.Scene): void {
  const B = 96;
  // Prés de Floraville : herbe tendre couverte de tapis de fleurs roses, jaunes et blanches
  canvas(scene, 'ground_pres_floraville', B, B, (put) => {
    const rng = seededRng(5101);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x78c058, [0x82ca62, 0x80c860], [0x6cb04e, 0x6eb250], 0.08, 0x74bc56);
    speckle(put, rng, B, 300, [0x8ad46a, 0x5a9e44]);
    // tapis de fleurs : chaque tache a sa couleur, les fleurs s'éclaircissent vers le bord
    const carpets: [number, number, number, number, number][] = [
      [22, 26, 14, 0xf08ab8, 0xffc0d8],
      [70, 20, 11, 0xffe066, 0xfff4b0],
      [52, 66, 15, 0xffffff, 0xe8e0f0],
      [12, 76, 9, 0xffe066, 0xfff4b0],
      [84, 62, 10, 0xf08ab8, 0xffc0d8],
    ];
    for (const [cx, cy, r, c1, c2] of carpets)
      blob(w, cx, cy, r, r * 0.65, (d, dx, dy) => {
        const h = hash2(cx + dx, cy + dy);
        if (h > 0.62 - d * 0.4) return null;
        return h < 0.12 ? 0xffd54f : h < 0.35 ? c1 : c2;
      });
    for (let k = 0; k < 40; k++) w([0xf08ab8, 0xffe066, 0xffffff][k % 3], Math.floor(rng() * B), Math.floor(rng() * B));
  });

  // Lac Vérité : eau claire et peu profonde sur des galets ronds, petites rides
  canvas(scene, 'ground_lac_verite', B, B, (put) => {
    const rng = seededRng(5202);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x58aec0, [0x62b8c8, 0x60b6c6], [0x4ea2b6, 0x50a4b8], 0.05, 0x5ab2c4);
    // galets vus à travers l'eau
    for (let k = 0; k < 34; k++) {
      const cx = Math.floor(rng() * B);
      const cy = Math.floor(rng() * B);
      const r = 1.5 + rng() * 2.5;
      const tint = [0x7ab0a8, 0x8ab8b0, 0x6a9eaa, 0x9ab8a8][k % 4];
      blob(w, cx, cy, r, r * 0.75, (d, _dx, dy) => (d > 0.7 ? shade(tint, 0.82) : dy < 0 ? shade(tint, 1.08) : tint));
    }
    // rides claires
    for (let k = 0; k < 34; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const len = 3 + Math.floor(rng() * 4);
      for (let i = 0; i < len; i++) w(i === 1 ? 0xe0f8ff : 0x9ad8e8, x + i, y + (i === 0 || i === len - 1 ? 1 : 0));
    }
  });

  // Mine de Charbourg : sol rocheux sombre, gravier, morceaux de charbon luisants
  canvas(scene, 'ground_mine_charbourg', B, B, (put) => {
    const rng = seededRng(5303);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x4a4038, [0x54483e, 0x52463c], [0x3e3630, 0x40372f], 0.08, 0x4e443a);
    speckle(put, rng, B, 500, [0x5e5246, 0x3a322c, 0x665a4c, 0x30282a]);
    for (let i = 0; i < 6; i++) crack(put, rng, B, 10 + Math.floor(rng() * 12), 0x2a2420);
    // morceaux de charbon
    for (let k = 0; k < 22; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const big = k % 3 === 0;
      w(0x14100e, x, y, big ? 3 : 2, 2);
      w(0x22201e, x, y, big ? 2 : 1, 1);
      w(0x8a8a9a, x, y);
      if (big) w(0x14100e, x + 1, y - 1);
    }
    // traces de rails rouillés (petits tronçons)
    for (const [x0, y0] of [[10, 40], [56, 84]]) {
      for (let i = 0; i < 18; i++) {
        if (i % 4 === 0) w(0x5a3a22, x0 + i, y0 - 1, 1, 6);
        w(0x8a5a3a, x0 + i, y0);
        w(0x8a5a3a, x0 + i, y0 + 3);
      }
    }
  });

  // Éoliennes de la Vallée : collines vertes, longues herbes couchées par le vent
  canvas(scene, 'ground_eoliennes', B, B, (put) => {
    const rng = seededRng(5404);
    const w = wrapped(put, B);
    // ondulation des collines : grandes bandes plus claires / plus sombres
    const T = (Math.PI * 2) / B;
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const v = Math.sin(y * T * 2 + Math.sin(x * T) * 1.4);
        const n = rng();
        put(v > 0.7 ? (n < 0.5 ? 0x66b450 : 0x64b24e) : v < -0.7 ? (n < 0.5 ? 0x56a046 : 0x58a247) : n < 0.06 ? 0x64b04e : 0x5ea84a, x, y);
      }
    // herbes hautes couchées vers la droite
    for (let k = 0; k < 110; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const len = 3 + Math.floor(rng() * 3);
      for (let i = 0; i < len; i++) w(i === len - 1 ? 0xa8e07a : 0x7ac860, x + i, y - Math.floor(Math.sqrt(i) * 1.2));
      w(0x3e8034, x, y + 1);
    }
    for (let k = 0; k < 10; k++) w(0xfff4b0, Math.floor(rng() * B), Math.floor(rng() * B));
  });

  // Vieux Château : damier poussiéreux, dalles fendues, toiles d'araignée dans les coins
  canvas(scene, 'ground_vieux_chateau', B, B, (put) => {
    const rng = seededRng(5505);
    const w = wrapped(put, B);
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const tile = (Math.floor(x / 12) + Math.floor(y / 12)) % 2;
        const lx = x % 12;
        const ly = y % 12;
        const n = rng();
        let c = tile ? (n < 0.08 ? 0x4a3e52 : 0x443a4c) : n < 0.08 ? 0x2c2434 : 0x28202e;
        if (lx === 0 || ly === 0) c = 0x1a141e;
        else if ((lx === 1 || ly === 1) && tile) c = 0x544a5e;
        put(c, x, y);
      }
    // poussière et dalles fendues
    speckle(put, rng, B, 160, [0x6a6070, 0x5a5262]);
    for (let i = 0; i < 6; i++) crack(put, rng, B, 8 + Math.floor(rng() * 10), 0x120e16);
    // traces d'usure claires (passage des fantômes)
    for (let k = 0; k < 3; k++) {
      const cx = Math.floor(rng() * B);
      const cy = Math.floor(rng() * B);
      blob(w, cx, cy, 6, 3, (d, dx, dy) => (dither(cx + dx, cy + dy) < 0.5 - d * 0.4 ? 0x6a6078 : null));
    }
  });

  // Grand Marais : boue sombre, flaques d'eau trouble, empreintes
  canvas(scene, 'ground_grand_marais', B, B, (put) => {
    const rng = seededRng(5606);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x5a4c34, [0x64563a, 0x62543a], [0x4a3e2a, 0x4c402c], 0.08, 0x56482f);
    speckle(put, rng, B, 380, [0x6a5c40, 0x403424, 0x6a6a3a]);
    // flaques de boue liquide
    for (const [cx, cy, r] of [[24, 30, 10], [70, 70, 8], [76, 18, 5]]) {
      const parts = [[0, 0, 1], [-r * 0.6, 2, 0.6], [r * 0.5, -1, 0.55]];
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, r * f + 1, r * f * 0.5 + 1, () => 0x3a3020);
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, r * f, r * f * 0.5, (d, _dx, dy) => (dy < 0 && d > 0.4 ? 0x7a7a52 : 0x5a5a3a));
      w(0xa8a878, cx - 2, cy - 1, 3, 1);
    }
    // touffes d'herbe des marais
    for (let k = 0; k < 30; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(0x5a7a34, x, y);
      w(0x7a9a44, x + 1, y - 1);
      w(0x5a7a34, x + 2, y);
    }
    // empreintes
    for (let i = 0; i < 6; i++) {
      w(0x3a3020, 40 + i * 5, 46 + (i % 2) * 3, 2, 1);
      w(0x3a3020, 40 + i * 5, 47 + (i % 2) * 3, 1, 1);
    }
  });

  // Route de Frimapic : neige profonde, creux bleutés, traces de pas, rafales
  canvas(scene, 'ground_frimapic', B, B, (put) => {
    const rng = seededRng(5707);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0xe6eef8, [0xf2f6fc, 0xf0f4fa], [0xd2deec, 0xd6e2ee], 0.06, 0xeaf0f8);
    speckle(put, rng, B, 200, [0xffffff, 0xc8d6e8]);
    // traces de pas qui serpentent
    for (const [x0, y0, dir] of [[6, 20, 0.2], [50, 70, -0.15]]) {
      for (let i = 0; i < 14; i++) {
        const x = Math.round(x0 + i * 4);
        const y = Math.round(y0 + i * 4 * dir + (i % 2) * 3);
        w(0xa8bad4, x, y, 2, 2);
        w(0xc4d2e4, x, y + 2, 2, 1);
      }
    }
    // rafales de neige : traits clairs en biais
    for (let k = 0; k < 40; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      for (let i = 0; i < 5; i++) w(i % 2 ? 0xffffff : 0xdce6f2, x + i, y + Math.floor(i / 2));
    }
  });

  // Mont Couronné : sol de caverne gris-violet, cristaux roses et bleus, fragments de dalles antiques
  canvas(scene, 'ground_mont_couronne', B, B, (put) => {
    const rng = seededRng(5808);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x4a4256, [0x544a62, 0x52485e], [0x3e3648, 0x40384a], 0.07, 0x4e4658);
    speckle(put, rng, B, 400, [0x5a5068, 0x342e3e, 0x625870]);
    for (let i = 0; i < 6; i++) crack(put, rng, B, 10 + Math.floor(rng() * 12), 0x2a2432);
    // fragments de dalles des ruines
    for (const [x0, y0, ww, hh] of [[14, 60, 14, 9], [62, 14, 12, 8], [70, 74, 10, 7]]) {
      for (let y = 0; y < hh; y++)
        for (let x = 0; x < ww; x++) {
          if (x + (hh - y) < 3 || (x > ww - 4 && y > hh - 3)) continue; // coins cassés
          w(y === 0 || x === 0 ? 0xd8d4e0 : y === hh - 1 || x === ww - 1 ? 0x8a8498 : (x * 3 + y) % 11 === 0 ? 0x9a94a8 : 0xb8b2c4, x0 + x, y0 + y);
        }
      for (let i = 2; i < ww - 2; i += 3) w(0x7a7488, x0 + i, y0 + Math.floor(hh / 2));
    }
    // cristaux qui luisent
    for (let k = 0; k < 14; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const pink = k % 2 === 0;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -2]]) w(pink ? 0x6a4a6a : 0x3e4a6e, x + dx, y + dy);
      w(pink ? 0xf0a8d8 : 0x9ac8ff, x, y);
      w(0xffffff, x, y - 1);
    }
  });
}

/** Sols des arènes de la Ligue de Sinnoh. */
function sinnohArenaGrounds(scene: Phaser.Scene): void {
  // Lacs Sacrés : roche de caverne bleutée, eau claire, éclats des trois gemmes (jaune, rose, bleue)
  canvas(scene, 'ground_arene_lacs', S, S, (put) => {
    const rng = seededRng(6101);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0x3a4a5e, [0x44566c, 0x42546a], [0x324254, 0x344456], 0.07, 0x3e4e62);
    speckle(put, rng, S, 120, [0x4a5c72, 0x2a3846]);
    for (const [cx, cy, r] of [[26, 28, 11]]) {
      const parts = [[0, 0, 1], [-r * 0.6, 2, 0.6], [r * 0.6, -1, 0.5]];
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, r * f + 1, r * f * 0.5 + 1, () => 0x24323e);
      for (const [ox, oy, f] of parts) blob(w, Math.round(cx + ox), cy + oy, r * f, r * f * 0.5, (d, _dx, dy) => (dy < 0 && d > 0.45 ? 0x8ad8f0 : 0x4ab0d0));
      w(0xe8fbff, cx - 2, cy - 1, 3, 1);
    }
    for (const [x, y, c] of [[40, 14, 0xffe066], [12, 46, 0xff8ac8], [56, 30, 0x6ab8ff]] as const) {
      w(shade(c, 0.6), x - 1, y, 3, 1);
      w(c, x, y - 1);
      w(0xffffff, x, y - 2);
    }
  });
  // Nouvelle Lune : terre noire-violette, herbe sombre, rubans de brume lavande
  canvas(scene, 'ground_arene_nuit', S, S, (put) => {
    const rng = seededRng(6202);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0x241c30, [0x2c2238, 0x2a2036], [0x1c1628, 0x1e1829], 0.08, 0x281f34);
    speckle(put, rng, S, 140, [0x342a44, 0x161020, 0x3a2e4e]);
    for (let k = 0; k < 24; k++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      w(0x2a3a3a, x, y);
      w(0x3a4a48, x + 1, y - 1);
      w(0x2a3a3a, x + 2, y);
    }
    // rubans de brume lavande qui serpentent
    for (const [y0, ph] of [[22, 0.3]])
      for (let x = 0; x < S; x++) {
        if (x > 40) continue;
        const y = Math.round(y0 + 2.5 * Math.sin((x / S) * Math.PI * 4 + ph));
        w(0xb8a0e0, x, y);
        w(0x6a5a8a, x, y + 1);
      }
    speckle(put, rng, S, 6, [0xfff3b0]);
  });
  // Mont Abrupt : roche d'acier grise, coulées de magma, points des Golems
  canvas(scene, 'ground_arene_magma', S, S, (put) => {
    const rng = seededRng(6303);
    const w = wrapped(put, S);
    tiles(put, 16, 0x2a2a30, 0x6a6e78, (_x, _y, tx, ty) => ((tx + ty) % 2 ? (rng() < 0.08 ? 0x4a4c56 : 0x50525c) : rng() < 0.08 ? 0x42444e : 0x484a54));
    // coulées de lave le long de certains joints
    for (let x = 0; x < S; x++) {
      if (x % 32 > 20) continue;
      w(0x9a321c, x, 31);
      w(x % 5 ? 0xff7a1a : 0xffd24a, x, 32);
      w(0x9a321c, x, 33);
    }
    for (let y = 0; y < S; y++) {
      if (y % 32 < 14) continue;
      w(0x9a321c, 15, y);
      w(y % 4 ? 0xff7a1a : 0xffd24a, 16, y);
      w(0x9a321c, 17, y);
    }
    // points gravés des Golems
    for (const [tx, ty] of [[2, 0], [3, 3]])
      for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 0], [0, 0], [3, 0], [-3, 3], [3, 3]]) {
        w(0x2a2a30, tx * 16 + 8 + dx, ty * 16 + 8 + dy);
        w(0xff9a4a, tx * 16 + 8 + dx, ty * 16 + 7 + dy);
      }
    speckle(put, rng, S, 10, [0xffb02a]);
  });
  // Colonnes Lances : marbre blanc antique fissuré, éclats bleus (temps) et roses (espace)
  canvas(scene, 'ground_arene_colonnes', S, S, (put) => {
    const rng = seededRng(6404);
    const w = wrapped(put, S);
    tiles(put, 16, 0x9a96a8, 0xffffff, (_x, _y, tx, ty) => ((tx + ty) % 2 ? (rng() < 0.08 ? 0xd8d6e2 : 0xe2e0ea) : rng() < 0.08 ? 0xcecbd8 : 0xd8d6e2));
    for (let i = 0; i < 6; i++) crack(put, rng, S, 10 + Math.floor(rng() * 12), 0x9a96a8);
    for (const [x, y, c] of [[22, 40, 0x5a8aff], [44, 12, 0xff7ac8], [54, 52, 0x5a8aff], [10, 8, 0xff7ac8]] as const) {
      w(shade(c, 0.6), x, y + 1, 2, 1);
      w(c, x, y, 2, 1);
      w(0xffffff, x, y);
    }
  });
  // Salle de l'Origine : marbre blanc et or, anneau doré incrusté (les vrilles du Monde Distorsion sont dans les décors)
  canvas(scene, 'ground_arene_origine', S, S, (put) => {
    const rng = seededRng(6505);
    const w = wrapped(put, S);
    tiles(put, 16, 0xc9a227, 0xfffbe8, (_x, _y, tx, ty) => ((tx + ty) % 2 ? (rng() < 0.06 ? 0xeee6d4 : 0xf4ecdc) : rng() < 0.06 ? 0xe2d8c4 : 0xe8e0cc));
    // anneau doré (roue d'Arceus) centré sur un croisement de joints
    for (let a = 0; a < 80; a++) {
      const t = (a / 80) * Math.PI * 2;
      w(a % 20 === 0 ? 0x2ad870 : 0xe0c060, 32 + Math.round(Math.cos(t) * 11), 32 + Math.round(Math.sin(t) * 11));
    }
    speckle(put, rng, S, 12, [0xfff8e0]);
  });
}

/** Sols des 8 mondes d'Unys. */
function unysGrounds(scene: Phaser.Scene): void {
  const B = 96;
  // Forêt d'Empoigne : sous-bois sombre, mousse, feuilles mortes, racines et petits champignons
  canvas(scene, 'ground_bois_empoigne', B, B, (put) => {
    const rng = seededRng(7101);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x3e6a32, [0x4a7a3a, 0x48783a], [0x32582a, 0x345a2c], 0.08, 0x42703a);
    speckle(put, rng, B, 360, [0x52843e, 0x2c4e24, 0x5a7a3a]);
    // racines qui serpentent
    for (let k = 0; k < 5; k++)
      trail(rng, 26 + Math.floor(rng() * 16), 0.7, (x, y, i) => {
        w(0x3a2a18, x, y + 1);
        w(i % 5 === 0 ? 0x8a6a42 : 0x6a4a2a, x, y);
      });
    // feuilles mortes
    for (let k = 0; k < 70; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      const c = [0xc87a2a, 0xa85a1e, 0xd8a040, 0x8a6a2a][k % 4];
      w(c, x, y, 2, 1);
      w(shade(c, 0.7), x + 1, y + 1);
    }
    // petits champignons rouges à points blancs
    for (let k = 0; k < 8; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(0xe8e0d0, x + 1, y + 1);
      w(0xd83a2a, x, y, 3, 1);
      w(0xffffff, x + 1, y);
    }
  });

  // Pont Sagiciel : tablier du pont, dalles claires, bandes peintes, joints de dilatation rivetés
  canvas(scene, 'ground_pont_sagiciel', B, B, (put) => {
    const rng = seededRng(7202);
    const w = wrapped(put, B);
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const n = rng();
        const ly = y % 24;
        put(ly === 0 ? 0x6a7280 : ly === 1 ? 0xd8dee8 : n < 0.08 ? 0xa8b0bc : n < 0.14 ? 0xc0c8d2 : 0xb6bec8, x, y);
      }
    // rivets des joints
    for (let y = 0; y < B; y += 24) for (let x = 3; x < B; x += 8) w(0x4a5260, x, y + 2);
    // bandes blanches en pointillés (une voie sur deux)
    for (let x = 0; x < B; x++) if (x % 16 < 9) w(0xf4f6fa, x, 12, 1, 2);
    for (let x = 0; x < B; x++) if ((x + 8) % 16 < 9) w(0xf4f6fa, x, 60, 1, 2);
    // flaques qui reflètent le ciel et traces d'usure
    for (const [cx, cy, r] of [[30, 38, 6], [74, 84, 5], [82, 30, 4]])
      blob(w, cx, cy, r, r * 0.45, (d, _dx, dy) => (dy < 0 && d > 0.4 ? 0xe0f4ff : 0x8ac0e0));
    speckle(put, rng, B, 140, [0x9aa2ae, 0xcad2dc]);
    for (let i = 0; i < 4; i++) crack(put, rng, B, 8 + Math.floor(rng() * 8), 0x8a929e);
  });

  // Désert Délassant : sable orangé, dunes, dalles de grès à moitié enfouies (ruines du Château Enfoui)
  canvas(scene, 'ground_desert_delassant', B, B, (put) => {
    const rng = seededRng(7303);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0xe0a860, [0xeab870, 0xe8b46c], [0xd09650, 0xd29852], 0.08, 0xe4ae66);
    speckle(put, rng, B, 300, [0xf0c482, 0xc88a48, 0xf4d090]);
    // ondulations des dunes
    for (let k = 0; k < 7; k++) {
      const y0 = k * (B / 7) + Math.floor(rng() * 4);
      const ph = rng() * Math.PI * 2;
      for (let x = 0; x < B; x++) {
        if ((x + k * 11) % 31 > 22) continue;
        const y = Math.round(y0 + 1.6 * Math.sin((x / B) * Math.PI * 4 + ph));
        w(0xc08040, x, y);
        w(0xf8dca0, x, y - 1);
      }
    }
    // dalles de grès gravées, ensablées sur les bords
    for (const [x0, y0, ww, hh] of [[12, 52, 16, 10], [60, 14, 14, 9], [66, 70, 12, 8]]) {
      for (let y = 0; y < hh; y++)
        for (let x = 0; x < ww; x++) {
          if (hash2(x0 + x, y0 + y) < 0.18 && (x < 2 || y < 2 || x > ww - 3 || y > hh - 3)) continue; // sable par-dessus
          w(y === 0 || x === 0 ? 0xf0d0a0 : y === hh - 1 || x === ww - 1 ? 0xa87848 : 0xd4a870, x0 + x, y0 + y);
        }
      // motif gravé (soleil stylisé)
      const cx = x0 + Math.floor(ww / 2);
      const cy = y0 + Math.floor(hh / 2);
      for (const [dx, dy] of [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [1, -1], [-1, 1]]) w(0x9a6a3a, cx + dx, cy + dy);
    }
    speckle(put, rng, B, 12, [0x8a6a4a]);
  });

  // Fête de Méanville : pavés colorés de la fête foraine, confettis et tickets
  canvas(scene, 'ground_meanville', B, B, (put) => {
    const rng = seededRng(7404);
    const w = wrapped(put, B);
    const colors = [0xd85a5a, 0xf0c050, 0x5a9ae0, 0x6ac078];
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        // pavés décalés d'une rangée sur l'autre
        const row = Math.floor(y / 8);
        const lx = (x + (row % 2) * 6) % 12;
        const ly = y % 8;
        const tile = Math.floor((x + (row % 2) * 6) / 12) + row * 7;
        const base = (tile * 5) % 9 === 0 ? colors[tile % 4] : (tile % 3 === 0 ? 0xd8c8b0 : 0xcab89e);
        put(lx === 0 || ly === 0 ? 0x7a6a5a : lx === 1 || ly === 1 ? shade(base, 1.12) : rng() < 0.06 ? shade(base, 0.92) : base, x, y);
      }
    // confettis
    for (let k = 0; k < 90; k++) w([0xff5a8a, 0xffe066, 0x5ac8ff, 0x8aff8a, 0xffffff][k % 5], Math.floor(rng() * B), Math.floor(rng() * B));
    // tickets tombés
    for (let k = 0; k < 4; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(0xe84a3a, x, y, 5, 3);
      w(0xffe0a0, x + 1, y + 1, 3, 1);
    }
  });

  // Tour Céleste : dalles de pierre pâle, pétales d'offrande et gouttes de cire
  canvas(scene, 'ground_tour_celeste', B, B, (put) => {
    const rng = seededRng(7505);
    const w = wrapped(put, B);
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const tile = (Math.floor(x / 16) + Math.floor(y / 16)) % 2;
        const lx = x % 16;
        const ly = y % 16;
        const n = rng();
        let c = tile ? (n < 0.08 ? 0xb8b0c8 : 0xc0b8d0) : n < 0.08 ? 0xa8a0bc : 0xb0a8c2;
        if (lx === 0 || ly === 0) c = 0x6a6280;
        else if (lx === 1 || ly === 1) c = 0xd8d2e4;
        put(c, x, y);
      }
    for (let i = 0; i < 5; i++) crack(put, rng, B, 8 + Math.floor(rng() * 10), 0x7a7290);
    // pétales roses et blancs
    for (let k = 0; k < 40; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      w(k % 3 ? 0xf0a8c8 : 0xffffff, x, y);
      if (k % 2) w(0xd88aac, x + 1, y);
    }
    // gouttes de cire
    for (let k = 0; k < 10; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      blob(w, x, y, 1.6, 1, () => 0xf4ecd8);
      w(0xffffff, x - 1, y);
    }
  });

  // Rues de Volucité : bitume mouillé, passage piéton, plaque d'égout, flaques
  canvas(scene, 'ground_volucite', B, B, (put) => {
    const rng = seededRng(7606);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x4a4e58, [0x545862, 0x52566a], [0x3e424c, 0x40444e], 0.1, 0x464a54);
    speckle(put, rng, B, 420, [0x5a5e68, 0x363a42, 0x62666e]);
    // passage piéton
    for (let k = 0; k < 6; k++) w(0xe8eaf0, 8 + k * 8, 22, 5, 22);
    for (let k = 0; k < 6; k++) w(0xb8bcc8, 8 + k * 8, 43, 5, 1);
    // ligne jaune continue
    w(0xe8c040, 0, 70, B, 1);
    w(0xb89a30, 0, 71, B, 1);
    // plaque d'égout
    blob(w, 74, 34, 6, 6, (d, dx, dy) => (d > 0.8 ? 0x2a2c32 : (dx + dy) % 3 === 0 ? 0x5a5e66 : 0x3a3e46));
    // flaques
    for (const [cx, cy, r] of [[20, 82, 7], [62, 88, 5], [88, 54, 4]])
      blob(w, cx, cy, r, r * 0.45, (d, _dx, dy) => (dy < 0 && d > 0.45 ? 0x9aa8c0 : 0x5a6478));
    for (let i = 0; i < 5; i++) crack(put, rng, B, 10 + Math.floor(rng() * 10), 0x2e3238);
  });

  // Mont Foré : glace bleutée de la mine, plaques de roche, givre et éclats
  canvas(scene, 'ground_mont_fore', B, B, (put) => {
    const rng = seededRng(7707);
    const w = wrapped(put, B);
    mottle(put, rng, B, 0x9ac8e4, [0xb0d8ee, 0xacd6ec], [0x86b6d6, 0x88b8d8], 0.06, 0xa2cee8);
    // plaques de roche grise qui percent la glace
    for (let k = 0; k < 7; k++) {
      const cx = Math.floor(rng() * B);
      const cy = Math.floor(rng() * B);
      const r = 4 + rng() * 5;
      blob(w, cx, cy, r, r * 0.7, (d, dx, dy) => (d > 0.8 ? 0x4a5462 : dy < 0 && dx < 0 ? 0x8a94a2 : 0x6a7482));
    }
    // fissures blanches de la glace
    for (let i = 0; i < 7; i++) crack(put, rng, B, 10 + Math.floor(rng() * 12), 0xe8f8ff);
    // givre et éclats
    speckle(put, rng, B, 160, [0xffffff, 0xd8f0fc]);
    for (let k = 0; k < 10; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * B);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) w(0xc8e8f8, x + dx, y + dy);
      w(0xffffff, x, y);
    }
  });

  // Tour Dragospire : grosses briques antiques vert-de-gris, mousse et gravures de dragon
  canvas(scene, 'ground_tour_dragospire', B, B, (put) => {
    const rng = seededRng(7808);
    const w = wrapped(put, B);
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const row = Math.floor(y / 12);
        const lx = (x + (row % 2) * 12) % 24;
        const ly = y % 12;
        const n = rng();
        let c = n < 0.1 ? 0x6a8a80 : n < 0.18 ? 0x5a7a70 : 0x628278;
        if (lx === 0 || ly === 0) c = 0x2e403a;
        else if (lx === 1 || ly === 1) c = 0x8aa8a0;
        put(c, x, y);
      }
    // mousse dans les joints
    for (let k = 0; k < 120; k++) {
      const x = Math.floor(rng() * B);
      const y = Math.floor(rng() * 8) * 12;
      w(k % 3 ? 0x4a7a3a : 0x6aa04a, x, y);
    }
    for (let i = 0; i < 6; i++) crack(put, rng, B, 10 + Math.floor(rng() * 12), 0x26342e);
    // spirales gravées (motif de dragon)
    for (const [cx, cy] of [[30, 30], [72, 66]]) {
      for (let a = 0; a < 40; a++) {
        const t = a * 0.32;
        const r = 1 + a * 0.13;
        w(0x3a524a, cx + Math.round(Math.cos(t) * r), cy + Math.round(Math.sin(t) * r));
      }
    }
  });
}

/** Sols des arènes de la Ligue d'Unys. */
function unysArenaGrounds(scene: Phaser.Scene): void {
  // Plateau des Justiciers : herbe rase de montagne, cercle de pierres, entailles d'épée
  canvas(scene, 'ground_arene_justice', S, S, (put) => {
    const rng = seededRng(8101);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0x5a9a4a, [0x66a654, 0x64a452], [0x4e8a40, 0x508c42], 0.08, 0x5ea04e);
    speckle(put, rng, S, 160, [0x72b25e, 0x447a38]);
    // dalles plates en cercle
    for (let a = 0; a < 8; a++) {
      const t = (a / 8) * Math.PI * 2;
      const cx = 32 + Math.round(Math.cos(t) * 18);
      const cy = 32 + Math.round(Math.sin(t) * 18);
      blob(w, cx, cy, 3, 2, (d, _dx, dy) => (d > 0.7 ? 0x6a6a64 : dy < 0 ? 0xc8c8be : 0x9a9a92));
    }
    // entailles d'épée (trois traits parallèles)
    for (const [x0, y0] of [[10, 10], [44, 46]])
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < 7; i++) {
          w(0x3a5a2e, x0 + i + k * 3, y0 + i);
          w(0xd8f0c0, x0 + i + k * 3 + 1, y0 + i);
        }
  });
  // Ciel des Tempêtes : nuages d'orage gris-bleu, traînées de vent, éclairs dans les creux
  canvas(scene, 'ground_arene_tempete', S, S, (put) => {
    const rng = seededRng(8202);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0x5a6480, [0x6a7490, 0x68728e], [0x4a5470, 0x4c5672], 0.07, 0x5e6884);
    // bourrelets de nuages plus clairs
    for (let k = 0; k < 9; k++) {
      const cx = Math.floor(rng() * S);
      const cy = Math.floor(rng() * S);
      blob(w, cx, cy, 6, 3, (d, _dx, dy) => (dy < -1 && d < 0.8 ? 0x8a94ae : d > 0.85 ? 0x444c66 : 0x747e98));
    }
    // traînées de vent
    for (let k = 0; k < 16; k++) {
      const x = Math.floor(rng() * S);
      const y = Math.floor(rng() * S);
      for (let i = 0; i < 6; i++) w(i % 3 === 2 ? 0xc8d0e4 : 0x9aa4bc, x + i, y);
    }
    // éclairs zigzag
    for (const [x0, y0] of [[14, 40], [48, 10]]) {
      let x = x0;
      for (let i = 0; i < 12; i++) {
        x += i % 4 < 2 ? 1 : -1;
        w(0x8a7a2a, x + 1, y0 + i);
        w(0xffe866, x, y0 + i);
      }
    }
  });
  // Île de la Liberté : dalles crème et orange, emblème « V » de Victini en flammes
  canvas(scene, 'ground_arene_liberte', S, S, (put) => {
    const rng = seededRng(8303);
    const w = wrapped(put, S);
    tiles(put, 16, 0xb87a3a, 0xfff4dc, (_x, _y, tx, ty) => ((tx + ty) % 2 ? (rng() < 0.06 ? 0xf0dcb8 : 0xf4e2c0) : rng() < 0.06 ? 0xe8a868 : 0xeeb070));
    // grand V au centre d'une dalle
    for (let i = 0; i < 9; i++) {
      for (const s of [-1, 1]) {
        w(0xc83a1a, 32 + s * (4 - Math.floor(i / 2)), 24 + i, 2, 1);
        w(0xff8a2a, 32 + s * (4 - Math.floor(i / 2)), 24 + i);
      }
    }
    w(0xffe066, 31, 33, 2, 1);
    speckle(put, rng, S, 10, [0xffe8a0]);
  });
  // Château de N : marbre noir et blanc en damier, liserés bleus
  canvas(scene, 'ground_arene_ideaux', S, S, (put) => {
    const rng = seededRng(8404);
    const w = wrapped(put, S);
    tiles(put, 16, 0x5a6a9a, 0xd8e0f8, (x, y, tx, ty) => {
      const n = rng();
      const white = (tx + ty) % 2 === 0;
      // veines du marbre
      const vein = Math.abs(Math.sin(x * 0.35 + y * 0.18 + tx * 3)) < 0.06;
      if (white) return vein ? 0xa4a8b6 : n < 0.05 ? 0xb8bcc8 : 0xc0c4d0;
      return vein ? 0x4e5262 : n < 0.05 ? 0x3e4250 : 0x464a58;
    });
    for (const [x, y, c] of [[8, 40, 0x4ac8ff], [40, 8, 0xff8a4a], [56, 56, 0x4ac8ff]] as const) {
      w(c, x, y, 2, 1);
      w(0xffffff, x, y);
    }
  });
  // Gouffre Gelé : glace sombre bleu nuit, fissures cyan qui luisent, congères
  canvas(scene, 'ground_arene_gouffre', S, S, (put) => {
    const rng = seededRng(8505);
    const w = wrapped(put, S);
    mottle(put, rng, S, 0x34506a, [0x3e5c78, 0x3c5a76], [0x2a4258, 0x2c445a], 0.07, 0x385470);
    for (let i = 0; i < 6; i++) crack(put, rng, S, 12 + Math.floor(rng() * 12), 0, [0x4ac8e8, 0xc8f4ff]);
    // congères
    for (const [cx, cy, r] of [[14, 50, 8], [50, 20, 7]])
      blob(w, cx, cy, r, r * 0.4, (d, _dx, dy) => (d > 0.8 ? 0x9ab8d0 : dy < 0 ? 0xffffff : 0xdce8f4));
    speckle(put, rng, S, 30, [0xe8f8ff, 0x8ad8f0]);
  });
}

/** Éléments de décor, chacun dessiné autour de (x, y) = sa base. */
const PROPS: Record<LookId, ((put: Put, ctx: CanvasRenderingContext2D, x: number, y: number, rng: Rng) => void)[]> = {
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
    // panneau du Parc Safari
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (const dx of [-6, 5]) {
        put(0x4a2e18, dx + x, y - 14, 2, 14);
        put(0x8a5a32, dx + x, y - 14, 1, 14);
      }
      put(0x4a2e18, x - 9, y - 22, 19, 9);
      put(0x3a9a3a, x - 8, y - 21, 17, 7);
      for (let i = -8; i <= 8; i += 2) put(0xf0d040, x + i, y - 21, 1, 1);
      // tête de Rhinocorne stylisée
      put(0xd8c8b0, x - 3, y - 19, 6, 3);
      put(0xffffff, x - 1, y - 20, 1, 1);
      put(0x2a2a2a, x + 1, y - 18, 1, 1);
    },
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
    // Pierre Lune tombée du ciel, dans son petit cratère
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 1, 9, 3, (d, _dx, dy) => (d > 0.75 ? (dy < 0 ? 0x4a443f : 0x9c958e) : 0x645d57));
      blob(put, x, y - 5, 4.5, 4.5, (d, dx, dy) => (d > 0.8 ? 0x4a4a68 : dx < 0 && dy < 0 ? 0xf0f0ff : 0xc8c8e4));
      put(0xffffff, x - 2, y - 7, 1, 1);
      for (const [dx, dy] of [[6, -12], [-7, -10], [3, -14]]) {
        put(0xfff3b0, x + dx, y + dy, 1, 1);
        put(0xfff8d8, x + dx - 1, y + dy, 1, 1);
        put(0xfff8d8, x + dx + 1, y + dy, 1, 1);
      }
    },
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
  ],  // ------------------------------------------------------------------ Johto
  bois_chenes: [
    // grand chêne sombre, racines apparentes
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 14, 4);
      put(0x2a1a0e, x - 4, y - 14, 8, 14);
      put(0x4a321e, x - 3, y - 14, 5, 14);
      put(0x6a4a2a, x - 3, y - 14, 1, 13);
      for (const [dx, len] of [[-6, 3], [5, 3], [-8, 2], [7, 2]]) put(0x3a2616, x + dx - (dx < 0 ? 0 : 1), y - 1, len, 2);
      for (const [cx, cy, r] of [[-8, -22, 8], [8, -22, 8], [0, -28, 10], [-4, -34, 6], [5, -33, 6]]) {
        blob(put, x + cx, y + cy + 1, r, r * 0.8, () => 0x142a14);
        blob(put, x + cx, y + cy, r - 1, (r - 1) * 0.8, (d, dx, dy) => (dy < -r * 0.3 && dx < r * 0.3 ? (d < 0.4 ? 0x4a7a3a : 0x3a6a32) : d > 0.7 ? 0x1e3a1e : 0x2a5228));
      }
      for (const [dx, dy] of [[-3, -36], [-9, -26], [4, -31], [9, -25]]) put(0x6a9a4a, x + dx, y + dy);
    },
    // champignons
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (const [dx, h, r, cap] of [[-4, 5, 3, 0xd84a3a], [2, 8, 4, 0xd84a3a], [6, 3, 2, 0xa8743a]] as const) {
        put(0xe8dcc0, x + dx - 1, y - h, 2, h);
        blob(put, x + dx, y - h, r, r * 0.6, (_d, _dx, dy) => (dy > 0 ? shade(cap, 0.7) : cap));
        if (cap === 0xd84a3a) {
          put(0xffffff, x + dx - 1, y - h - 1);
          put(0xffffff, x + dx + 1, y - h);
        }
      }
    },
    // souche moussue
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 3);
      put(0x3a2616, x - 7, y - 7, 14, 7);
      put(0x5a3a22, x - 6, y - 7, 10, 7);
      blob(put, x, y - 8, 7, 2.5, (d) => (d > 0.6 ? 0x6a4a2a : d > 0.25 ? 0xc89a62 : 0x8a6a42));
      blob(put, x, y - 8, 4, 1.4, (d) => (d > 0.5 ? 0xa87a4a : null));
      put(0x4a7a3a, x - 7, y - 3, 3, 3);
      put(0x6a9a4a, x - 6, y - 4, 2, 1);
      put(0x3a2616, x + 7, y - 2, 3, 2);
    },
    // tas de feuilles mortes et fougère
    (put, _ctx, x, y, rng) => {
      for (let k = 0; k < 14; k++) {
        const fx = x + Math.round((rng() - 0.5) * 16);
        const fy = y + Math.round((rng() - 0.5) * 6);
        put([0x8a5a24, 0xa8742c, 0xc08a34, 0x6a4a1e][k % 4], fx, fy, 2, 1);
      }
      for (let i = 0; i < 8; i++) {
        put(0x2a5228, x - 2 - i, y - 2 - Math.floor(i * 0.8));
        put(0x3a6a32, x + 2 + i, y - 2 - Math.floor(i * 0.8));
        if (i % 2) {
          put(0x4a7a3a, x - 2 - i, y - 4 - Math.floor(i * 0.8));
          put(0x4a7a3a, x + 2 + i, y - 4 - Math.floor(i * 0.8));
        }
      }
      put(0x2a5228, x, y - 10, 1, 9);
    },
  ],
  iles_tourbillon: [
    // rocher pointu dans les embruns
    (put, _ctx, x, y) => {
      blob(put, x, y, 13, 4, (d, dx, dy) => (d > 0.55 ? ((dx + dy) % 3 === 0 ? 0xa8daf4 : 0xeefaff) : null));
      for (let j = 0; j < 18; j++) {
        const half = Math.round(8 * (j / 18) ** 0.8);
        for (let i = -half; i <= half; i++) put(i < -half / 2 ? 0x8a929c : i > half / 3 ? 0x3a424c : 0x5e6670, x + i + (j < 6 ? 1 : 0), y - 18 + j);
      }
      put(0xb8c0c8, x - 1, y - 16, 1, 3);
      for (const [dx, dy] of [[-9, -6], [-11, -9], [10, -5], [12, -8], [-7, -11]]) put(0xffffff, x + dx, y + dy);
    },
    // petit tourbillon
    (put, _ctx, x, y) => {
      blob(put, x, y, 11, 5, (d, dx, dy) => {
        const r = Math.hypot(dx, dy / 0.45);
        const a = Math.atan2(dy / 0.45, dx);
        const f = (((a - r * 0.6) / Math.PI) % 1 + 1) % 1;
        if (r < 1.5) return 0x0c2c4c;
        if (f < 0.18 * (1.2 - d * 0.6)) return f < 0.08 ? 0xeefaff : 0xa8daf4;
        return d < 0.5 ? 0x174e80 : null;
      });
    },
    // amas de galets mouillés et écume
    (put, _ctx, x, y) => {
      blob(put, x, y, 14, 4, (d) => (d > 0.6 ? 0xd8f0ff : null));
      for (const [cx, cy, r] of [[-6, -2, 3], [1, -3, 4], [7, -1, 3]]) blob(put, x + cx, y + cy, r, r * 0.8, (_d, _dx, dy) => (dy < 0 ? 0x7a828c : 0x4a525c));
      put(0xc8d0d8, x, y - 6);
      put(0xc8d0d8, x - 7, y - 4);
    },
    // gerbe d'embruns
    (put, _ctx, x, y) => {
      blob(put, x, y, 8, 2.5, (d) => (d > 0.5 ? 0xeefaff : 0xa8daf4));
      for (const [dx, dy] of [[-4, -4], [-2, -7], [0, -9], [2, -6], [4, -4], [-5, -9], [5, -10], [1, -12], [-1, -5], [3, -9]]) {
        put(0xffffff, x + dx, y + dy);
        put(0xa8daf4, x + dx, y + dy + 1);
      }
    },
  ],
  ruines_alpha: [
    // colonne brisée
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x7c705c, x - 7, y - 3, 14, 3);
      put(0xc4b89e, x - 7, y - 3, 14, 1);
      for (let j = 0; j < 20; j++) {
        const top = j < 2 ? (j === 0 ? 2 : 1) : 0;
        for (let i = -5 + top; i <= 5 - (j === 0 ? 3 : 0); i++) put(i === -5 + top || i === 5 ? 0x4a4034 : i % 3 === 0 ? 0xb0a48a : i < -2 ? 0xf0e4c8 : i > 2 ? 0x8a7e68 : 0xd8ccb0, x + i, y - 3 - 20 + j);
      }
      put(0x5e5242, x - 2, y - 21, 3, 1);
    },
    // tronçon de colonne couché
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 2);
      for (let j = 0; j < 7; j++) put(j === 0 ? 0xf0e4c8 : j > 4 ? 0x8a7e68 : j % 2 ? 0xd8ccb0 : 0xb0a48a, x - 11, y - 7 + j, 18, 1);
      put(0x4a4034, x - 11, y - 1, 18, 1);
      blob(put, x + 8, y - 3.5, 2.5, 3.5, (d) => (d > 0.5 ? 0x8a7e68 : 0xc4b89e));
      put(0xc8a46a, x - 12, y - 1, 3, 1);
    },
    // stèle gravée d'un glyphe
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x5e5242, x - 7, y - 16, 14, 16);
      put(0xa89c84, x - 6, y - 15, 12, 15);
      put(0xc4b89e, x - 6, y - 15, 12, 1);
      put(0x7c705c, x + 4, y - 14, 2, 14);
      GLYPHS[4].forEach((row, yy) =>
        [...row].forEach((ch, xx) => {
          if (ch === '.') return;
          put(0x6a5c48, x - 3 + xx + 1, y - 11 + yy + 1);
          put(ch === 'o' ? 0x3a2e22 : 0xf8e0a0, x - 3 + xx, y - 11 + yy);
        }),
      );
    },
    // éboulis de pierres taillées
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (const [dx, dy, w, h] of [[-9, -4, 6, 4], [-2, -6, 7, 6], [6, -3, 5, 3]]) {
        put(0x7c705c, x + dx, y + dy, w, h);
        put(0xb0a48a, x + dx, y + dy, w - 1, h - 1);
        put(0xc4b89e, x + dx, y + dy, w - 1, 1);
      }
    },
  ],
  ferme: [
    // clôture en bois
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 15, 2);
      for (const dx of [-13, -4, 5, 13]) {
        put(0x5a3a1e, x + dx, y - 11, 3, 11);
        put(0xc89060, x + dx, y - 11, 1, 10);
        put(0xe8b880, x + dx, y - 12, 3, 1);
      }
      for (const dy of [-9, -5]) {
        put(0x6a4422, x - 13, dy + y + 1, 29, 1);
        put(0xb07a46, x - 13, dy + y, 29, 1);
      }
    },
    // botte de foin ronde
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 3);
      blob(put, x, y - 7, 10, 7, (d, dx, dy) => (d > 0.8 ? 0xb8902e : (dx + dy * 2) % 5 === 0 ? 0xc8a03a : dy < -3 ? 0xf8dc70 : 0xe8c050));
      blob(put, x + 6, y - 7, 3.5, 6, (d) => (d > 0.6 ? 0xa8802a : d > 0.3 ? 0xd8b048 : 0xc09838));
      put(0x8a3a2a, x - 9, y - 9, 18, 1);
    },
    // carré de terre et traces de roues
    (put, _ctx, x, y) => {
      for (const [ox, oy, rx] of [[-10, 1, 9], [0, 0, 11], [11, -1, 8]]) blob(put, x + ox, y + oy, rx, 4.5, (d) => (d > 0.75 ? 0x9a7444 : 0xb89260));
      for (let i = -17; i <= 17; i++) {
        put(0x8a6438, x + i, y - 2 - Math.round(i / 18));
        put(0x8a6438, x + i, y + 2 - Math.round(i / 18));
      }
      for (const [dx, dy] of [[-14, -4], [-3, 4], [6, -4], [15, 3]]) {
        put(0x4e9a3a, x + dx, y + dy, 3, 1);
        put(0x86cc5e, x + dx + 1, y + dy - 1);
      }
      put(0xd8c8a8, x - 6, y, 2, 1);
      put(0xd8c8a8, x + 9, y - 1);
    },
    // bidon de lait et tournesols
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      put(0x9aa4b0, x - 8, y - 9, 6, 9);
      put(0xd8e0e8, x - 8, y - 9, 2, 9);
      put(0x7a848e, x - 7, y - 11, 4, 2);
      put(0x2a6ab0, x - 8, y - 6, 6, 1);
      for (const [dx, h] of [[3, 13], [7, 10]]) {
        put(0x3a8a32, x + dx, y - h, 1, h);
        put(0x4ab048, x + dx + 1, y - Math.floor(h / 2), 2, 1);
        blob(put, x + dx, y - h, 2.5, 2.5, (d) => (d < 0.35 ? 0x6a3a1a : 0xffcb05));
      }
    },
  ],
  tour_cendree: [
    // poutre calcinée tombée
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 14, 2);
      for (let i = -13; i <= 13; i++) {
        const yy = y - 4 - Math.round(i * 0.25);
        put(0x120c0a, x + i, yy + 3);
        put(0x2a1c16, x + i, yy + 1, 1, 2);
        put(i % 4 === 0 ? 0x6a5040 : 0x7a5e48, x + i, yy);
        put(0x9a948e, x + i, yy - 1);
        if (i % 5 === 0) put(0xff7a1a, x + i, yy + 1);
      }
      put(0xff8a2a, x + 12, y - 7);
      put(0xffd24a, x + 12, y - 8);
    },
    // tas de cendres et braises
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      blob(put, x, y - 3, 10, 4.5, (d, dx, dy) => (d > 0.8 ? 0x3a3430 : d < 0.25 && (dx + dy) % 2 === 0 ? 0xff8a2a : dy < -1 ? 0xc8c2bc : 0x948c86));
      put(0xffd24a, x - 1, y - 4);
      put(0xd8501c, x + 3, y - 3);
      put(0xd8501c, x - 5, y - 2);
    },
    // pilier brûlé
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let j = 0; j < 20; j++) {
        const jag = j < 4 ? [1, 3, 0, 2][j] : 0;
        for (let i = -4 + jag; i <= 4 - (j < 3 ? 2 : 0); i++) put(i < -2 ? 0x8a6a50 : i > 1 ? 0x1e1410 : 0x4a3426, x + i, y - 20 + j);
      }
      put(0x9a948e, x - 4, y - 16, 1, 16);
      for (const dy of [-6, -12, -16]) put(0x120c0a, x - 3, y + dy, 7, 1);
      put(0xff7a1a, x + 1, y - 18);
      put(0x6a625e, x - 2, y - 21, 3, 1);
    },
    // planches cassées
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (const [dx, dy, len, c] of [[-10, -3, 12, 0x523a2a], [-2, -6, 11, 0x46302a], [-6, -1, 14, 0x3e2c20]] as const) {
        put(0x1a110c, x + dx, y + dy + 1, len, 1);
        put(c, x + dx, y + dy, len, 1);
        put(0x120c0a, x + dx + len - 2, y + dy, 2, 1);
      }
    },
  ],
  mont_argente: [
    // gros rocher argenté
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 3);
      for (let yy = -14; yy <= 0; yy++)
        for (let xx = -11; xx <= 11; xx++) {
          if ((xx * xx) / 121 + ((yy + 7) * (yy + 7)) / 52 > 1) continue;
          put(yy < -10 || (xx < -5 && yy < -4) ? 0xc8ced8 : xx > 5 || yy > -2 ? 0x5e646e : 0x8e94a0, x + xx, y + yy);
        }
      put(0x4a505a, x + 1, y - 10, 1, 5);
      put(0x4a505a, x + 2, y - 6, 1, 3);
    },
    // rocher coiffé de neige
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 5, 8, 6, (d, dx) => (dx > 3 ? 0x5e646e : d > 0.7 ? 0x7a808c : 0x9298a4));
      blob(put, x - 1, y - 9, 7, 3, (d, _dx, dy) => (dy > 1 && d > 0.5 ? 0xc4cede : 0xffffff));
      put(0xeef2f8, x + 4, y - 6, 2, 1);
    },
    // arbuste mort
    (put, ctx, x, y, rng) => {
      shadow(ctx, x, y, 6, 2);
      for (let k = 0; k < 7; k++) {
        let bx = x;
        let by = y;
        const dir = -Math.PI / 2 + (rng() - 0.5) * 2;
        for (let s = 0; s < 6 + Math.floor(rng() * 5); s++) {
          bx += Math.round(Math.cos(dir));
          by += Math.round(Math.sin(dir));
          put(s < 3 ? 0x4a4440 : 0x6e6662, bx, by);
        }
        put(0xeef2f8, bx, by - 1);
      }
    },
    // congère
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 11, 2);
      blob(put, x, y - 2, 11, 4, (_d, _dx, dy) => (dy < -1 ? 0xffffff : dy < 1 ? 0xeef2f8 : 0xc4cede));
      blob(put, x - 4, y - 4, 5, 2.5, () => 0xffffff);
    },
  ],
  tour_carillon: [
    // cloche de bronze sur son portique
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 11, 2);
      for (const dx of [-10, 9]) {
        put(0x5a1a10, x + dx, y - 22, 2, 22);
        put(0xc8402a, x + dx, y - 22, 1, 22);
      }
      put(0x3a1a10, x - 12, y - 25, 25, 3);
      put(0x8a2a1a, x - 12, y - 25, 25, 1);
      put(0x6a4a1a, x - 1, y - 22, 2, 3);
      for (let j = 0; j < 12; j++) {
        const half = Math.round(3 + (j / 12) ** 1.5 * 4);
        for (let i = -half; i <= half; i++) put(i < -half + 2 ? 0xf0c860 : i > half - 2 ? 0x8a6018 : 0xc89a32, x + i, y - 19 + j);
      }
      put(0x6a4a10, x - 7, y - 8, 15, 1);
      put(0x6a4a10, x - 1, y - 6, 2, 2);
    },
    // lanterne de pierre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x6a645c, x - 5, y - 3, 10, 3);
      put(0x8a847a, x - 2, y - 11, 4, 8);
      put(0x9a948a, x - 5, y - 13, 10, 2);
      put(0x5a544c, x - 4, y - 18, 8, 5);
      put(0xffd24a, x - 2, y - 17, 4, 3);
      put(0xfff3a0, x - 1, y - 16, 2, 1);
      for (let j = 0; j < 4; j++) put(j % 2 ? 0x8a847a : 0x9a948a, x - 6 + j, y - 19 - j, 12 - j * 2, 1);
      put(0x9a948a, x - 1, y - 24, 2, 2);
    },
    // tas de feuilles d'érable
    (put, _ctx, x, y, rng) => {
      for (let k = 0; k < 9; k++) {
        const fx = x + Math.round((rng() - 0.5) * 18);
        const fy = y + Math.round((rng() - 0.5) * 7);
        maple(put, fx, fy, [0xd8401c, 0xf07a1a, 0xf0b030, 0xc0301c][k % 4], 0x7a2a10);
      }
    },
    // petit érable rouge en pot
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x5a3a22, x - 5, y - 5, 10, 5);
      put(0x8a5a32, x - 5, y - 5, 10, 1);
      put(0x5a3018, x, y - 12, 2, 7);
      for (const [cx, cy, r] of [[-4, -15, 4], [4, -15, 4], [0, -19, 5]]) blob(put, x + cx, y + cy, r, r * 0.8, (d, dx, dy) => (dy < 0 && dx < 1 ? 0xf07a1a : d > 0.65 ? 0x9a2414 : 0xd8401c));
      put(0xf0b030, x - 2, y - 21);
    },
  ],
  grotte_glace: [
    // stalagmite de glace
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let j = 0; j < 22; j++) {
        const half = Math.max(0, Math.round(6 * (j / 22) ** 0.9));
        for (let i = -half; i <= half; i++) put(i < -1 ? 0xeaf8ff : i > 1 ? 0x4a8ac0 : 0x9ad4f4, x + i, y - 22 + j);
      }
      for (const [dx, h] of [[-6, 8], [6, 6]])
        for (let j = 0; j < h; j++) {
          const half = Math.round(2 * (j / h));
          for (let i = -half; i <= half; i++) put(i < 0 ? 0xeaf8ff : i > 0 ? 0x4a8ac0 : 0x9ad4f4, x + dx + i, y - h + j);
        }
    },
    // cristaux bleus
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (const [dx, h, c, l] of [[-5, 9, 0x2a5ab8, 0x8ab8ff], [-1, 15, 0x3a78d8, 0xb8dcff], [3, 11, 0x2a5ab8, 0xd8ecff], [6, 6, 0x3a78d8, 0xb8dcff]] as const)
        for (let i = 0; i < h; i++) {
          const w = i > h - 3 ? 1 : 2;
          put(c, x + dx, y - i, w + 1, 1);
          put(l, x + dx, y - i, 1, 1);
        }
    },
    // rocher pris dans la glace
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      blob(put, x, y - 6, 10, 6, (d) => (d > 0.8 ? 0x5a98c8 : 0xa8dcf4));
      blob(put, x, y - 5, 5, 3.5, (_d, dx) => (dx > 1 ? 0x3a4250 : 0x5e6676));
      put(0xffffff, x - 7, y - 9, 2, 2);
      put(0xffffff, x - 5, y - 11);
    },
    // flaque de givre
    (put, _ctx, x, y) => {
      blob(put, x, y, 13, 4.5, (d, dx, dy) => (d > 0.75 ? 0xd8f0ff : (dx - dy * 2) % 6 === 0 ? 0xffffff : 0xb8e4fa));
    },
  ],

  // ------------------------------------------------------------------ Hoenn
  foret_tropicale: [
    // fougère arborescente
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 3);
      for (const [a, len] of [[-2.6, 11], [-2.1, 13], [-1.57, 12], [-1.0, 13], [-0.5, 11], [-2.95, 8], [-0.2, 8]]) {
        for (let i = 0; i < len; i++) {
          const px = x + Math.round(Math.cos(a) * i);
          const py = y - 3 + Math.round(Math.sin(a) * i + (i * i) / 30);
          put(0x2a7a2e, px, py);
          if (i > 1 && i % 2 === 0) {
            put(0x52c050, px, py - 1);
            put(0x3a9a3e, px, py + 1);
          }
        }
      }
    },
    // bananier aux grandes feuilles
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 3);
      put(0x6a8a3a, x - 1, y - 16, 3, 16);
      put(0x8aaa4a, x - 1, y - 16, 1, 16);
      for (const [dir, dy] of [[-1, -18], [1, -20], [-1, -24], [1, -15]] as const)
        for (let i = 0; i < 12; i++) {
          const px = x + dir * (1 + i);
          const py = y + dy + Math.round((i * i) / 18);
          for (let w = -2; w <= 2; w++) if (Math.abs(w) < 3 - (i > 9 ? 1 : 0)) put(w === 0 ? 0x2a7a2e : w < 0 ? 0x6ad05a : 0x3aa040, px, py + w);
        }
      put(0xf0d040, x + 2, y - 13, 2, 3);
    },
    // fleurs tropicales (hibiscus)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (let i = 0; i < 6; i++) put(0x2e8034, x - 6 + i * 2, y - 2 - (i % 2), 2, 2);
      for (const [dx, dy, c] of [[-4, -6, 0xe8304a], [3, -8, 0xf06aa8], [0, -4, 0xff8a3a]] as const) {
        for (const [px, py] of [[0, -2], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0]]) put(c, x + dx + px, y + dy + py);
        put(0xffe066, x + dx, y + dy);
      }
    },
    // flaque de pluie
    (put, _ctx, x, y) => {
      blob(put, x, y, 13, 5, (d) => (d > 0.8 ? 0x2c6a34 : 0x3a78a8));
      blob(put, x - 3, y - 1, 6, 1.5, () => 0x5aa4d0);
      for (const [cx, cy, r] of [[-4, 0, 3], [5, 1, 2]]) for (let a = 0; a < 20; a++) put(0x9ad8f0, x + cx + Math.round(Math.cos((a / 20) * Math.PI * 2) * r), y + cy + Math.round(Math.sin((a / 20) * Math.PI * 2) * r * 0.45));
    },
  ],
  fonds_marins: [
    // forêt de varech
    (put, _ctx, x, y) => {
      for (let k = -2; k <= 2; k++) {
        const h = 16 + ((k * 7 + 11) % 6) * 2;
        for (let i = 0; i < h; i++) {
          const px = x + k * 4 + Math.round(Math.sin(i * 0.35 + k) * 1.6);
          put(0x2a5a3a, px, y - i);
          put(i % 4 === 0 ? 0x6aa04a : 0x3e7a44, px + 1, y - i);
          if (i % 5 === 2) put(0x4a8a48, px + 2, y - i);
        }
      }
    },
    // corail branchu
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      const branch = (bx: number, by: number, a: number, len: number, c: number) => {
        for (let i = 0; i < len; i++) put(c, bx + Math.round(Math.cos(a) * i), by + Math.round(Math.sin(a) * i));
        return [bx + Math.round(Math.cos(a) * len), by + Math.round(Math.sin(a) * len)];
      };
      for (const [a, c] of [[-2.2, 0xf06a8a], [-1.57, 0xf88aa8], [-0.9, 0xf06a8a]] as const) {
        const [ex, ey] = branch(x, y, a, 8, c);
        branch(ex, ey, a - 0.6, 4, c);
        branch(ex, ey, a + 0.6, 4, 0xffb0c8);
        put(0xffd0e0, ex, ey);
      }
      blob(put, x + 8, y - 3, 3, 3, (d) => (d > 0.6 ? 0xd88a2a : 0xf0b040));
    },
    // coquillages et étoile de mer
    (put, _ctx, x, y) => {
      blob(put, x - 5, y, 3, 2, (d, dx) => (d > 0.7 ? 0xa88a7a : dx % 2 === 0 ? 0xd8b8a0 : 0xf0dcc8));
      put(0xf0a0a0, x + 2, y - 1, 3, 2);
      put(0xffd0d0, x + 2, y - 1);
      for (const [dx, dy] of [[0, -2], [0, -1], [-2, 0], [-1, 0], [1, 0], [2, 0], [-1, 1], [1, 1], [-2, 2], [2, 2], [0, 0]]) put(0xf08a3a, x + 8 + dx, y + 1 + dy);
      put(0xffc04a, x + 8, y + 1);
    },
    // rocher et anémone
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 5, 9, 5, (d, dx, dy) => (dy < -2 && dx < 2 ? 0x4a5a7a : d > 0.7 ? 0x1e2840 : 0x34405e));
      for (let i = -3; i <= 3; i++) {
        put(0xc85ad8, x + i, y - 11 - (Math.abs(i) % 2));
        put(0xe8a0f0, x + i, y - 12 - (Math.abs(i) % 2) - (i % 2 === 0 ? 1 : 0));
      }
      put(0x8a3a9a, x - 3, y - 10, 7, 1);
    },
  ],
  desert_tempete: [
    // cactus boule (façon Cacnea)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      blob(put, x, y - 7, 7, 7, (d, dx, dy) => ((dx + dy * 3) % 5 === 0 && d > 0.3 ? 0x2a6a2a : dx < -1 && dy < -1 ? 0x6ac05a : d > 0.75 ? 0x2a6a2a : 0x46a044));
      for (const [dx, dy] of [[-7, -7], [7, -7], [0, -14], [-5, -12], [5, -12], [-5, -2], [5, -2]]) put(0xf4e2b0, x + dx, y + dy);
      for (const [dx, dy] of [[0, -15], [-1, -14], [1, -14]]) put(0xffd24a, x + dx, y + dy);
    },
    // cage thoracique blanchie
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 11, 2);
      put(0xe8dcc4, x - 10, y - 3, 21, 2);
      for (let k = 0; k < 5; k++) {
        const bx = x - 8 + k * 4;
        for (let i = 0; i < 8 - Math.abs(k - 2); i++) put(0xf4ead8, bx + Math.round(Math.sin(i * 0.3) * 1.5), y - 4 - i);
      }
      put(0xb8a890, x - 10, y - 1, 21, 1);
    },
    // arbre mort tordu
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (let j = 0; j < 18; j++) put(j < 10 ? 0x4a2c1a : 0x5a3a24, x + Math.round(Math.sin(j * 0.25) * 2), y - j, 2, 1);
      for (const [a, len, sy] of [[-2.5, 8, -14], [-0.6, 9, -17], [-2.0, 5, -9], [-0.3, 5, -7]] as const)
        for (let i = 0; i < len; i++) put(0x5a3a24, x + 1 + Math.round(Math.cos(a) * i), y + sy + Math.round(Math.sin(a) * i));
    },
    // rocher rouge érodé
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 3);
      for (let yy = -10; yy <= 0; yy++) {
        const half = Math.round(9 - Math.abs(yy + 5) * 0.6 + (yy > -4 ? 0 : -1));
        for (let xx = -half; xx <= half; xx++) put(yy % 3 === 0 ? 0x8a3a1e : xx < -3 ? 0xd8805a : xx > 3 ? 0x8a3e22 : 0xb05a34, x + xx, y + yy);
      }
    },
  ],
  lavandia: [
    // générateur aux voyants cyan
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 3);
      put(0x06080c, x - 11, y - 17, 22, 17);
      put(0x2a323e, x - 10, y - 16, 20, 15);
      put(0x3a4452, x - 10, y - 16, 20, 2);
      for (let i = 0; i < 4; i++) put(0x14181e, x - 8 + i * 4, y - 12, 2, 8);
      put(0x3ae0f0, x + 4, y - 12, 4, 3);
      put(0xd8fbff, x + 5, y - 11, 2, 1);
      put(0x3ae0f0, x + 5, y - 7);
      put(0xe05ae0, x + 7, y - 7);
    },
    // touret de câble mouillé
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      blob(put, x, y - 7, 7, 7, (d) => (d > 0.8 ? 0x5a4a3a : d > 0.25 ? (d * 10) % 2 > 1 ? 0x10141a : 0x2a2f3a : 0x8a7a5a));
      put(0x3ae0f0, x + 6, y - 2, 4, 1);
      put(0x10141a, x + 9, y - 1, 6, 1);
    },
    // panneau néon
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x2a323e, x - 1, y - 8, 2, 8);
      put(0x06080c, x - 9, y - 20, 18, 12);
      put(0x14181e, x - 8, y - 19, 16, 10);
      put(0xe05ae0, x - 8, y - 19, 16, 1);
      put(0xe05ae0, x - 8, y - 10, 16, 1);
      sprite(put, ['...cc', '..cc.', '.cccc', '..cc.', '.cc..', 'cc...'], { c: 0x3ae0f0 }, x - 3, y - 17);
      put(0xb8f8ff, x - 1, y - 15, 2, 1);
    },
    // flaque avec étincelle
    (put, _ctx, x, y) => {
      blob(put, x, y, 13, 4.5, (d) => (d > 0.8 ? 0x0a0e14 : 0x0c141c));
      put(0x3ae0f0, x - 8, y - 1, 12, 1);
      put(0x1a7a8a, x - 5, y + 1, 9, 1);
      sprite(put, ['y...', '.y.y', '..y.'], { y: 0xfff59d }, x + 5, y - 3);
    },
  ],
  mont_chimnee: [
    // rocher volcanique poudré de cendre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 3);
      blob(put, x, y - 6, 10, 6, (d, dx, dy) => (dy < -3 ? (dx % 3 === 0 ? 0x9a9594 : 0xbcb8b4) : dx > 3 || d > 0.8 ? 0x2a2426 : 0x3e3638));
      put(0x5a5456, x - 5, y - 4, 2, 1);
    },
    // fumerolle et colonne de vapeur
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      blob(put, x, y - 1, 7, 3, (d) => (d > 0.6 ? 0xd8c040 : d > 0.3 ? 0xb8a030 : 0x1a1416));
      for (const [dx, dy, r, c] of [[0, -6, 2.5, 0xd8d4d0], [2, -11, 3, 0xe8e4e0], [-1, -17, 3.5, 0xf0eeec], [2, -23, 3, 0xe0dcd8]] as const) blob(put, x + dx, y + dy, r, r, () => c);
    },
    // arbre mort couvert de cendre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x3a3032, x - 1, y - 16, 3, 16);
      for (const [a, len, sy] of [[-2.4, 8, -12], [-0.7, 8, -14], [-1.57, 5, -16]] as const)
        for (let i = 0; i < len; i++) {
          const px = x + Math.round(Math.cos(a) * i);
          const py = y + sy + Math.round(Math.sin(a) * i);
          put(0x3a3032, px, py);
          put(0xbcb8b4, px, py - 1);
        }
      put(0xbcb8b4, x - 1, y - 17, 3, 1);
    },
    // cristaux de soufre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (const [dx, h] of [[-4, 6], [0, 9], [3, 7], [6, 4]])
        for (let j = 0; j < h; j++) {
          const half = j < 2 ? 0 : 1;
          for (let i = -half; i <= half; i++) put(i < 0 ? 0xfff07a : i > 0 ? 0xb8a020 : 0xe8d040, x + dx + i, y - h + j);
        }
    },
  ],
  chute_meteore: [
    // météorite aux fissures violettes
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 11, 3);
      blob(put, x, y - 7, 11, 7, (d, dx, dy) => (Math.abs(dx - dy * 1.4) < 1 && d < 0.8 ? 0xb89aff : Math.abs(dx + dy * 2 - 4) < 1 && d < 0.7 ? 0x9a7af0 : dy < -3 && dx < 2 ? 0x5a5470 : d > 0.8 ? 0x1e1c2a : 0x3a3648));
      put(0xe8dcff, x - 1, y - 7);
      put(0xe8dcff, x + 2, y - 9);
    },
    // amas d'éclats lumineux
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (const [dx, h, c, l] of [[-5, 8, 0x6a4ad0, 0xc8b8ff], [-1, 13, 0x8a6af0, 0xe8e0ff], [3, 10, 0x4a6ad8, 0xb8d0ff], [6, 5, 0x8a6af0, 0xe8e0ff]] as const)
        for (let i = 0; i < h; i++) {
          const w = i > h - 3 ? 1 : 2;
          put(c, x + dx, y - i, w + 1, 1);
          put(l, x + dx, y - i, 1, 1);
        }
    },
    // bassin d'eau claire
    (put, _ctx, x, y) => {
      blob(put, x, y, 14, 5, (d, dx, dy) => (d > 0.78 ? 0x22243a : d > 0.58 ? 0x4a8ac8 : (dx * 7 + dy * 13) % 23 === 0 ? 0x8ad0f8 : dy < -1 ? 0x3a72b0 : 0x2c5a8e));
    },
    // stalagmite
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let yy = 0; yy < 20; yy++) {
        const half = Math.max(0, Math.round(6 * (1 - yy / 20)));
        for (let xx = -half; xx <= half; xx++) put(xx < -1 ? 0x5a5c78 : xx > 1 ? 0x2a2c40 : 0x44465e, x + xx, y - yy);
      }
      put(0x9a7af0, x + 4, y - 2);
    },
  ],
  mont_memoria: [
    // pierre tombale moussue avec fleurs
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (let yy = -15; yy <= 0; yy++) {
        const half = yy < -12 ? 4 : 6;
        for (let xx = -half; xx <= half; xx++) put(xx === -half || yy === -15 ? 0x2e322e : xx < -3 ? 0xc0c4bc : xx > 3 ? 0x5a5e58 : 0x9a9e96, x + xx, y + yy);
      }
      put(0x4a4e48, x - 3, y - 11, 7, 1);
      put(0x4a4e48, x - 3, y - 8, 7, 1);
      put(0x5e7a52, x - 6, y - 15, 4, 2);
      put(0x6a8a5a, x - 6, y - 13, 2, 3);
      for (const [dx, c] of [[-4, 0xd8c8f0], [3, 0xffffff], [5, 0xb8a0e0]] as const) {
        put(0x4e6a46, x + dx, y - 1, 1, 2);
        put(c, x + dx, y - 2);
      }
    },
    // bougies sur une pierre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x5a5e58, x - 7, y - 3, 14, 3);
      put(0x8a8e86, x - 7, y - 3, 14, 1);
      for (const [dx, h] of [[-5, 6], [-1, 9], [3, 7], [6, 4]]) {
        put(0xf2ead8, x + dx, y - 3 - h, 2, h);
        put(0xffb74d, x + dx, y - 5 - h, 2, 2);
        put(0xfff59d, x + dx, y - 6 - h);
      }
    },
    // tombe en croix
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      put(0x3a3e3a, x - 2, y - 17, 6, 17);
      put(0x3a3e3a, x - 6, y - 14, 14, 6);
      put(0x6a6e68, x - 1, y - 16, 4, 16);
      put(0x6a6e68, x - 5, y - 13, 12, 4);
      put(0xc0c4bc, x - 1, y - 16, 2, 16);
      put(0xc0c4bc, x - 5, y - 13, 12, 2);
      blob(put, x, y, 6, 2, () => 0x5e7a52);
    },
    // cairn de pierres
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (const [dy, rx] of [[-2, 6], [-6, 5], [-10, 3.5], [-13, 2.5]]) blob(put, x, y + dy, rx, 2, (d, _dx, yy) => (d > 0.75 ? 0x3a3e3a : yy < 0 ? 0xb4b8b0 : 0x6a6e68));
    },
  ],
  pilier_celeste: [
    // pilier brisé couvert de mousse
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x4a5856, x - 7, y - 3, 14, 3);
      put(0xaab8b4, x - 7, y - 3, 14, 1);
      for (let j = 0; j < 18; j++) {
        const top = j < 3 ? [3, 1, 0][j] : 0;
        for (let i = -5 + top; i <= 5 - (j === 0 ? 1 : 0); i++) put(i < -2 ? 0xaab8b4 : i > 2 ? 0x5e6c6a : 0x8a9a96, x + i, y - 21 + j);
      }
      put(0x5a7a5a, x - 5, y - 10, 2, 5);
      put(0x6a8a6a, x - 4, y - 12, 1, 2);
      for (const dy of [-8, -14]) put(0x6a7a76, x - 5, y + dy, 11, 1);
    },
    // plume blanche
    (put, _ctx, x, y) => {
      for (let i = 0; i < 12; i++) {
        const px = x - 6 + i;
        const py = y - Math.floor(i / 2);
        put(0x8a98a0, px, py);
        if (i > 0 && i < 11) {
          put(0xffffff, px, py - 1);
          put(0xe8f0f8, px, py - 2 + (i > 8 ? 1 : 0));
          put(0xd0dce4, px, py + 1);
        }
      }
    },
    // nuage qui flotte
    (put, _ctx, x, y) => {
      for (const [dx, dy, r] of [[-7, -2, 4], [0, -4, 5.5], [7, -2, 4]]) blob(put, x + dx, y + dy + 1, r, r * 0.65, () => 0xb8cce0);
      for (const [dx, dy, r] of [[-7, -2, 4], [0, -4, 5.5], [7, -2, 4]]) blob(put, x + dx, y + dy, r - 0.5, (r - 0.5) * 0.6, (_d, _dx, yy) => (yy < -1 ? 0xffffff : 0xe8f0f8));
    },
    // dalles soulevées
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (const [dx, dy, w, h] of [[-10, -5, 8, 5], [-1, -7, 9, 7], [8, -3, 5, 3]]) {
        put(0x4a5856, x + dx, y + dy, w, h);
        put(0x8a9a96, x + dx, y + dy, w - 1, h - 1);
        put(0xaab8b4, x + dx, y + dy, w - 1, 1);
      }
      put(0x6a8a6a, x - 2, y - 1, 2, 1);
    },
  ],

  // ------------------------------------------------------------------ Ligues de Johto et Hoenn
  arene_sanctuaire: [
    // lanterne de pierre moussue
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x6a645c, x - 5, y - 3, 10, 3);
      put(0x8a847a, x - 2, y - 11, 4, 8);
      put(0x9a948a, x - 5, y - 13, 10, 2);
      put(0x5a544c, x - 4, y - 18, 8, 5);
      put(0xffd24a, x - 2, y - 17, 4, 3);
      put(0xfff3a0, x - 1, y - 16, 2, 1);
      for (let j = 0; j < 4; j++) put(j % 2 ? 0x8a847a : 0x9a948a, x - 6 + j, y - 19 - j, 12 - j * 2, 1);
      put(0x4a8a3a, x - 6, y - 19, 3, 1);
      put(0x5aaa4a, x + 3, y - 13, 2, 1);
    },
    // racines et champignons
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 11, 2);
      for (const [len, a] of [[12, -0.2], [10, 0.25], [8, 0.6]]) {
        for (let k = 0; k < len; k++) {
          const px = x - 6 + k;
          const py = y - 2 + Math.round(k * a * 0.5 + Math.sin(k * 0.8));
          put(0x2a1a0e, px, py + 1);
          put(k % 3 ? 0x5a3e26 : 0x7a5a3a, px, py);
        }
      }
      put(0xe8dcc0, x + 6, y - 5, 1, 3);
      put(0xd84a3a, x + 5, y - 6, 3, 1);
      put(0xffffff, x + 6, y - 6);
    },
    // plume arc-en-ciel de Ho-Oh
    (put, _ctx, x, y) => {
      const cols = [0xc8302a, 0xf07a1a, 0xffcb05, 0x4ab048, 0x3a8ae0];
      for (let i = 0; i < 14; i++) {
        const px = x - 7 + i;
        const py = y - Math.floor(i / 2);
        put(0x6a4a2a, px, py);
        if (i > 1) {
          const c = cols[Math.min(4, Math.floor((i - 2) / 2.4))];
          put(c, px, py - 1);
          put(shade(c, 0.75), px, py + 1);
        }
      }
    },
  ],
  arene_ciel: [
    // pilier antique brisé
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x4a5856, x - 7, y - 3, 14, 3);
      put(0xa4b2ae, x - 7, y - 3, 14, 1);
      for (let j = 0; j < 18; j++) {
        const top = j < 3 ? [3, 1, 0][j] : 0;
        for (let i = -5 + top; i <= 5 - (j === 0 ? 1 : 0); i++) put(i < -2 ? 0xc8d4d0 : i > 2 ? 0x5e6c6a : 0x8a9a96, x + i, y - 21 + j);
      }
      put(0x2e8a5a, x - 1, y - 12, 3, 3);
      put(0xf0d040, x, y - 11);
    },
    // nuage qui flotte
    (put, _ctx, x, y) => {
      for (const [dx, dy, r] of [[-7, -2, 4], [0, -4, 5.5], [7, -2, 4]]) blob(put, x + dx, y + dy + 1, r, r * 0.65, () => 0xb8cce0);
      for (const [dx, dy, r] of [[-7, -2, 4], [0, -4, 5.5], [7, -2, 4]]) blob(put, x + dx, y + dy, r - 0.5, (r - 0.5) * 0.6, (_d, _dx, yy) => (yy < -1 ? 0xffffff : 0xe8f0f8));
    },
    // dalles soulevées et éclat de jade
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (const [dx, dy, w, h] of [[-10, -5, 8, 5], [-1, -7, 9, 7], [8, -3, 5, 3]]) {
        put(0x4a5856, x + dx, y + dy, w, h);
        put(0x8a9a96, x + dx, y + dy, w - 1, h - 1);
        put(0xb8c8c4, x + dx, y + dy, w - 1, 1);
      }
      put(0x3ac08a, x + 2, y - 4, 2, 2);
      put(0xb8f8d8, x + 2, y - 4);
    },
  ],
  arene_cosmos: [
    // météorite aux fissures lumineuses
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 11, 3);
      blob(put, x, y - 7, 11, 7, (d, dx, dy) => (d > 0.85 ? 0x0a0812 : Math.abs(dx - dy * 1.4) < 1 && d < 0.8 ? 0xff8a3a : Math.abs(dx + dy * 2 - 4) < 1 && d < 0.7 ? 0xb070f0 : dy < -3 && dx < 2 ? 0x8a84a0 : dy < 0 ? 0x5e5874 : 0x3e3854));
      put(0xffe0b0, x - 1, y - 7);
      put(0xe8dcff, x + 2, y - 9);
    },
    // cristaux orange et turquoise
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (const [dx, h, c, l] of [[-5, 9, 0xc8501e, 0xffb070], [-1, 14, 0x1a8a8a, 0x8af0e8], [3, 10, 0xc8501e, 0xffe0b0], [6, 6, 0x1a8a8a, 0xd8fff8]] as const)
        for (let i = 0; i < h; i++) {
          const w = i > h - 3 ? 1 : 2;
          put(c, x + dx, y - i, w + 1, 1);
          put(l, x + dx, y - i, 1, 1);
        }
    },
    // étoile de Jirachi tombée au sol
    (put, _ctx, x, y) => {
      for (let yy = -6; yy <= 6; yy++)
        for (let xx = -6; xx <= 6; xx++) {
          const a = Math.atan2(yy, xx) + Math.PI / 2;
          const k = ((a / ((Math.PI * 2) / 5)) % 1 + 1) % 1;
          const rr = 6 * (0.45 + 0.55 * Math.abs(k - 0.5) * 2);
          const d = Math.hypot(xx, yy);
          if (d <= rr + 1) put(d <= rr ? (d < 2.5 && xx <= 0 ? 0xfff3b0 : 0xffcb05) : 0x8a6a10, x + xx, y - 6 + yy);
        }
      put(0x3a8ae0, x - 1, y + 1, 3, 2);
    },
  ],
  arene_abysses: [
    // rocher mouillé et coquillage à perle
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 3);
      blob(put, x, y - 6, 10, 6, (d, dx, dy) => (d > 0.8 ? 0x0c1c2a : dy < -2 && dx < 2 ? 0x5a86a0 : 0x2e4a60));
      put(0x8ae8f8, x - 4, y - 9, 2, 1);
      blob(put, x + 9, y - 2, 4, 2.4, (d) => (d > 0.6 ? 0x8a6a7a : 0xf0c8d0));
      blob(put, x + 9, y - 4, 1.6, 1.6, () => 0x6ad8e8);
      put(0xffffff, x + 8, y - 5);
    },
    // plume argentée de Lugia
    (put, _ctx, x, y) => {
      for (let i = 0; i < 14; i++) {
        const px = x - 7 + i;
        const py = y - Math.floor(i / 2);
        put(0x8a9aaa, px, py);
        if (i > 0 && i < 13) {
          put(i > 9 ? 0x3a5aa8 : 0xffffff, px, py - 1);
          put(i > 9 ? 0x2a4a8a : 0xd8e4f0, px, py + 1);
        }
      }
    },
    // stalagmite bleu nuit
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let yy = 0; yy < 18; yy++) {
        const half = Math.max(0, Math.round(6 * (1 - yy / 18)));
        for (let xx = -half; xx <= half; xx++) put(xx < -1 ? 0x4a6a88 : xx > 1 ? 0x14283a : 0x2a4660, x + xx, y - yy);
      }
      put(0x6ad8e8, x - 2, y - 4);
    },
  ],
  arene_golems: [
    // stèle gravée de sept points
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x4a3a24, x - 7, y - 16, 14, 16);
      put(0xa89070, x - 6, y - 15, 12, 15);
      put(0xc8b090, x - 6, y - 15, 12, 1);
      put(0x6a5a42, x + 4, y - 14, 2, 14);
      for (const [dx, dy] of [[-3, -12], [1, -12], [-3, -8], [-1, -8], [1, -8], [-3, -4], [1, -4]]) {
        put(0x4a3a24, x + dx, y + dy, 2, 2);
        put(0xffe9a0, x + dx, y + dy);
      }
    },
    // pilier fissuré
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x6a5a42, x - 6, y - 3, 12, 3);
      put(0xc8b090, x - 6, y - 3, 12, 1);
      for (let j = 0; j < 20; j++) {
        const top = j < 2 ? 2 - j : 0;
        for (let i = -4 + top; i <= 4; i++) put(i < -2 ? 0xd8c8a8 : i > 2 ? 0x6a5a42 : 0xa89070, x + i, y - 23 + j);
      }
      for (let j = 0; j < 10; j++) put(0x4a3a24, x - 1 + (j % 2), y - 18 + j);
    },
    // éboulis et éclat de glace / d'acier
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (const [dx, dy, w, h] of [[-9, -4, 6, 4], [-2, -6, 7, 6], [6, -3, 5, 3]]) {
        put(0x6a5a42, x + dx, y + dy, w, h);
        put(0xb0a080, x + dx, y + dy, w - 1, h - 1);
        put(0xd8c8a8, x + dx, y + dy, w - 1, 1);
      }
      put(0x8ad8ff, x - 7, y - 7, 2, 3);
      put(0xb8c0cc, x + 7, y - 6, 2, 3);
    },
  ],
  arene_eon: [
    // palmier
    (put, ctx, x, y) => {
      shadow(ctx, x + 3, y, 10, 3);
      for (let j = 0; j < 24; j++) {
        const px = x + Math.round((j * j) / 70);
        put(j % 3 ? 0x8a5a2a : 0x6a4220, px, y - j, 2, 1);
        put(0xa8743a, px, y - j);
      }
      const tx = x + 8;
      const ty = y - 24;
      for (const [a, len] of [[-2.8, 10], [-2.2, 11], [-1.4, 9], [-0.8, 11], [-0.2, 10]])
        for (let i = 0; i < len; i++) {
          const px = tx + Math.round(Math.cos(a) * i);
          const py = ty + Math.round(Math.sin(a) * i + (i * i) / 14);
          put(0x2a7a2e, px, py + 1);
          put(i % 2 ? 0x6ad05a : 0x3aa040, px, py);
        }
      put(0x6a3a1a, tx - 1, ty + 1, 3, 2);
    },
    // hibiscus et feuilles
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (let i = 0; i < 6; i++) put(0x2e8034, x - 6 + i * 2, y - 2 - (i % 2), 2, 2);
      for (const [dx, dy, c] of [[-4, -6, 0xe8304a], [3, -8, 0x4a8ae8], [0, -4, 0xff8aa8]] as const) {
        for (const [px, py] of [[0, -2], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0]]) put(c, x + dx + px, y + dy + py);
        put(0xffe066, x + dx, y + dy);
      }
    },
    // coquillage et étoile de mer sur le sable
    (put, _ctx, x, y) => {
      blob(put, x - 5, y, 3, 2, (d, dx) => (d > 0.7 ? 0xa88a7a : dx % 2 === 0 ? 0xd8b8a0 : 0xf0dcc8));
      for (const [dx, dy] of [[0, -2], [0, -1], [-2, 0], [-1, 0], [1, 0], [2, 0], [-1, 1], [1, 1], [-2, 2], [2, 2], [0, 0]]) put(0xf08a3a, x + 5 + dx, y + dy);
      put(0xffc04a, x + 5, y);
    },
  ],

  // ------------------------------------------------------------------ Sinnoh
  pres_floraville: [
    // arbre à miel (tronc enduit de miel doré)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 3);
      put(0x4a2e18, x - 3, y - 14, 7, 14);
      put(0x7a5030, x - 2, y - 14, 4, 14);
      put(0xf0b830, x - 2, y - 9, 4, 4);
      put(0xffe070, x - 1, y - 9, 2, 1);
      put(0xd89820, x - 1, y - 5, 2, 2);
      for (const [cx, cy, r] of [[-7, -18, 7], [7, -18, 7], [0, -24, 9]]) {
        blob(put, x + cx, y + cy + 1, r, r * 0.8, () => 0x2e6a2a);
        blob(put, x + cx, y + cy, r - 1, (r - 1) * 0.8, (d, dx, dy) => (dy < -r * 0.3 && dx < r * 0.3 ? 0x8ad86a : d > 0.7 ? 0x3e8a36 : 0x5aac4a));
      }
      for (const [dx, dy] of [[-6, -20], [5, -25], [2, -16]]) put(0xffc0d8, x + dx, y + dy);
    },
    // massif de fleurs roses
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 4, 9, 4.5, (d) => (d > 0.75 ? 0x3e8a36 : 0x5aac4a));
      for (let k = 0; k < 16; k++) {
        const fx = x + Math.round(Math.cos(k * 2.4) * (k % 8));
        const fy = y - 4 + Math.round(Math.sin(k * 2.4) * (k % 8) * 0.45);
        put(k % 3 ? 0xf08ab8 : 0xffc0d8, fx, fy);
        if (k % 4 === 0) put(0xffe066, fx, fy);
      }
    },
    // ruche dans une souche
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x4a2e18, x - 5, y - 6, 10, 6);
      blob(put, x, y - 6, 5, 1.8, (d) => (d > 0.6 ? 0x7a5030 : 0xc89a62));
      for (let j = 0; j < 7; j++) put(j % 2 ? 0xd8a020 : 0xf0c040, x - 3 + Math.floor(j / 3), y - 13 + j, 6 - Math.floor(j / 3) * 2 + (j > 3 ? 2 : 0), 1);
      put(0x2a1a0a, x, y - 9, 2, 1);
      for (const [dx, dy] of [[6, -12], [-6, -14], [4, -16]]) {
        put(0xffd24a, x + dx, y + dy, 2, 1);
        put(0x2a1a0a, x + dx + 1, y + dy);
        put(0xe8f4ff, x + dx, y + dy - 1);
      }
    },
  ],
  lac_verite: [
    // massettes et roseaux
    (put, _ctx, x, y) => {
      for (let k = -3; k <= 3; k++) {
        const h = 12 + ((k * 7 + 9) % 6);
        for (let i = 0; i < h; i++) put(i > h - 4 && k % 2 === 0 ? 0x6a3e1e : 0x4a8a3a, x + k * 2 + Math.round(Math.sin(i * 0.2 + k) * 0.6), y - i);
        if (k % 2) put(0x8ac860, x + k * 2, y - h);
      }
      for (let i = -8; i <= 8; i += 2) put(0xe0f8ff, x + i, y + 1);
    },
    // grand nénuphar et fleur de lotus
    (put, _ctx, x, y) => {
      blob(put, x, y, 10, 5, (d, dx, dy) => (dx > 2 && Math.abs(dy) <= Math.floor((dx - 2) / 3) ? null : d > 0.8 ? 0x2e7a3a : (dx + dy) % 4 === 0 ? 0x3e8a3a : 0x5aac4a));
      for (const [dx, dy, c] of [[0, -4, 0xffc0d8], [-2, -3, 0xf08ab8], [2, -3, 0xf08ab8], [-1, -5, 0xffffff], [1, -5, 0xffc0d8], [0, -6, 0xffe0ee]] as const) put(c, x - 3 + dx, y + dy);
      put(0xffe066, x - 3, y - 4);
    },
    // galets ronds
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (const [cx, cy, r, c] of [[-6, -2, 3, 0xa8b0a8], [1, -3, 4, 0x9aa8b0], [7, -1, 2.5, 0xb8b0a0], [-1, 1, 2, 0x8a9898]] as const)
        blob(put, x + cx, y + cy, r, r * 0.75, (d, _dx, dy) => (d > 0.75 ? shade(c, 0.7) : dy < 0 ? shade(c, 1.15) : c));
    },
    // rocher dans la brume
    (put, _ctx, x, y) => {
      blob(put, x, y, 12, 3.5, (d) => (d > 0.6 ? 0xe0f8ff : null));
      blob(put, x, y - 5, 8, 6, (d, dx, dy) => (d > 0.8 ? 0x3a4a52 : dy < -2 && dx < 2 ? 0x9aaab2 : 0x6a7a82));
      for (let i = -11; i <= 11; i++) if ((i + 40) % 3) put(0xeef6fa, x + i, y - 8 + Math.round(Math.sin(i * 0.4)));
    },
  ],
  mine_charbourg: [
    // wagonnet de charbon sur ses rails
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 13, 2);
      for (let i = -14; i <= 14; i++) {
        if (i % 4 === 0) put(0x5a3a22, i + x, y - 2, 1, 4);
        put(0x9a9aa8, x + i, y - 2);
        put(0x9a9aa8, x + i, y + 1);
      }
      put(0x3a3a44, x - 8, y - 12, 17, 9);
      put(0x6a6a78, x - 8, y - 12, 17, 1);
      put(0x2a2a32, x + 6, y - 11, 3, 8);
      put(0x8a5a2a, x - 8, y - 8, 17, 1);
      blob(put, x, y - 13, 7, 2.5, (d, dx) => (d > 0.6 ? 0x1a1614 : dx % 3 === 0 ? 0x5a5a6a : 0x22201e));
      for (const dx of [-5, 4]) blob(put, x + dx, y - 2, 2, 2, (d) => (d > 0.5 ? 0x1a1a20 : 0x6a6a78));
    },
    // étai de bois et lanterne
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 11, 2);
      for (const dx of [-10, 8]) {
        put(0x3a2414, dx + x, y - 24, 3, 24);
        put(0x8a5a32, dx + x, y - 24, 1, 24);
      }
      put(0x3a2414, x - 11, y - 26, 23, 3);
      put(0x8a5a32, x - 11, y - 26, 23, 1);
      put(0x2a2a32, x - 1, y - 22, 3, 1);
      put(0x3a3a44, x - 2, y - 21, 5, 5);
      put(0xffd24a, x - 1, y - 20, 3, 3);
      put(0xfff3b0, x, y - 19);
    },
    // tas de charbon
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 3);
      for (const [cx, cy, r] of [[-5, -2, 4], [3, -3, 5], [8, -1, 3], [0, -6, 3.5]])
        blob(put, x + cx, y + cy, r, r * 0.8, (d, dx, dy) => (d > 0.75 ? 0x0e0c0a : (dx + dy) % 3 === 0 && dy < 0 ? 0x6a6a7a : 0x24201e));
    },
    // pioche plantée dans un rocher
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 4, 9, 5, (d, dx, dy) => (d > 0.8 ? 0x2a2420 : dy < -1 && dx < 2 ? 0x7a6a5a : 0x54483e));
      for (let i = 0; i < 12; i++) put(0x8a5a32, x + 2 + Math.floor(i / 3), y - 6 - i);
      for (let i = -4; i <= 4; i++) put(i < 0 ? 0xb8b8c8 : 0x8a8a9a, x + 6 + i, y - 18 + Math.round(Math.abs(i) * 0.4));
    },
  ],
  eoliennes: [
    // éolienne blanche à trois pales
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let j = 0; j < 38; j++) {
        const half = j > 30 ? 2 : 1;
        put(0xf4f6fa, x - half, y - j, 1, 1);
        put(0xd8dce4, x - half + 1, y - j, half * 2 - 1 || 1, 1);
        put(0xa8aebc, x + half, y - j);
      }
      const hx = x;
      const hy = y - 40;
      for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) {
        for (let i = 2; i < 17; i++) {
          const px = hx + Math.round(Math.cos(a) * i);
          const py = hy + Math.round(Math.sin(a) * i);
          put(0xa8aebc, px + 1, py + 1);
          put(i > 14 ? 0xe84a3a : 0xffffff, px, py);
        }
      }
      blob(put, hx, hy, 2.4, 2.4, (d) => (d > 0.6 ? 0x8a90a0 : 0xf4f6fa));
    },
    // herbes hautes couchées par le vent
    (put, _ctx, x, y) => {
      for (let k = -5; k <= 5; k++) {
        const h = 7 + ((k * 5 + 11) % 5);
        for (let i = 0; i < h; i++) put(i > h - 3 ? 0xb8e88a : 0x6ab854, x + k * 2 + Math.floor((i * i) / 14), y - i);
      }
    },
    // rocher moussu et fleurs jaunes
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 5, 8, 5, (d, dx, dy) => (d > 0.8 ? 0x4a4a46 : dy < -2 ? 0x6ab854 : dx > 3 ? 0x6a6a64 : 0x8a8a84));
      for (const [dx, dy] of [[-8, 0], [-6, 1], [8, -1], [10, 1], [6, 2]]) {
        put(0x3e8034, x + dx, y + dy, 1, 2);
        put(0xffe066, x + dx, y + dy - 1);
      }
    },
  ],
  vieux_chateau: [
    // candélabre renversé
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      put(0x8a6a2a, x - 9, y - 3, 18, 2);
      put(0xc8a040, x - 9, y - 3, 18, 1);
      for (const dx of [-8, -2, 4]) {
        put(0x8a6a2a, x + dx + 3, y - 6, 1, 3);
        put(0xf4ecd8, x + dx + 3, y - 9, 1, 3);
      }
      put(0x9a8ab8, x + 9, y - 10);
      put(0x6a5a8a, x + 9, y - 9);
    },
    // vieille télé (on dirait que quelque chose s'y cache…)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      put(0x2a1e14, x - 9, y - 15, 18, 15);
      put(0x5a3e28, x - 8, y - 14, 16, 13);
      put(0x1a1420, x - 7, y - 13, 10, 9);
      put(0x8ae8ff, x - 6, y - 12, 8, 7);
      put(0xe8fbff, x - 5, y - 11, 3, 1);
      put(0xff7a1a, x - 3, y - 9, 2, 2);
      put(0x1a1420, x - 2, y - 9);
      put(0xc8a040, x + 4, y - 12, 2, 2);
      put(0xc8a040, x + 4, y - 8, 2, 2);
      for (const [dx, dy] of [[-4, -17], [-5, -19], [3, -17], [4, -19]]) put(0x8a8a9a, x + dx, y + dy);
    },
    // toile d'araignée et poussière
    (put, _ctx, x, y) => {
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        for (let r = 0; r < 12; r++) put(0xb8b4c8, x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r * 0.7));
      }
      for (const r of [5, 9]) for (let k = 0; k < 28; k++) put(0x9a96aa, x + Math.round(Math.cos((k / 28) * Math.PI * 2) * r), y + Math.round(Math.sin((k / 28) * Math.PI * 2) * r * 0.7));
    },
    // tapis rouge déchiré à franges dorées
    (put, _ctx, x, y) => {
      for (let j = -5; j <= 5; j++)
        for (let i = -14; i <= 14; i++) {
          if (i > 9 && j > 9 - i) continue; // coin déchiré
          const fringe = Math.abs(i) === 14;
          put(fringe ? (j % 2 ? 0xc8a040 : 0x8a6a2a) : Math.abs(j) === 4 ? 0xc8a040 : (i * 3 + j) % 13 === 0 ? 0x6a1a1a : 0x8a2424, x + i, y + j);
        }
    },
  ],
  grand_marais: [
    // ponton de planches
    (put, ctx, x, y) => {
      shadow(ctx, x, y + 2, 15, 2);
      for (let i = -15; i <= 15; i += 4) {
        put(0x3a2414, x + i, y - 3, 4, 7);
        put(i % 8 === 1 ? 0x8a6038 : 0x9a6e42, x + i, y - 3, 3, 6);
        put(0xb88a5a, x + i, y - 3, 3, 1);
      }
      for (const dx of [-14, 13]) put(0x3a2414, x + dx, y + 4, 2, 3);
    },
    // massettes et lucioles
    (put, _ctx, x, y) => {
      for (let k = -2; k <= 2; k++) {
        const h = 11 + ((k * 7 + 9) % 5);
        for (let i = 0; i < h; i++) put(i > h - 4 && k % 2 === 0 ? 0x5a3418 : 0x4a6a2a, x + k * 3 + Math.round(Math.sin(i * 0.25 + k) * 0.8), y - i);
      }
      for (const [dx, dy] of [[-8, -14], [7, -17], [10, -9], [-5, -20]]) {
        put(0xe8ff8a, x + dx, y + dy);
        put(0x8aa850, x + dx + 1, y + dy);
      }
    },
    // tronc pourri couché
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 14, 2);
      for (let j = 0; j < 7; j++) put(j === 0 ? 0x8a6a42 : j > 4 ? 0x3a2a18 : j % 2 ? 0x5a4228 : 0x6a4e30, x - 13, y - 7 + j, 24, 1);
      blob(put, x + 11, y - 3.5, 2.5, 3.5, (d) => (d > 0.5 ? 0x3a2a18 : 0xa88a5a));
      for (const dx of [-10, -4, 3]) {
        put(0x6a8a3a, x + dx, y - 8, 3, 1);
        put(0x8aa850, x + dx + 1, y - 9);
      }
      put(0xd8c8a0, x - 2, y - 9, 1, 2);
      put(0xa87a4a, x - 3, y - 10, 3, 1);
    },
  ],
  frimapic: [
    // grand sapin enneigé
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 3);
      put(0x4a2e18, x - 1, y - 4, 3, 4);
      for (let j = 0; j < 30; j++) {
        const half = Math.floor((j % 8) * 0.9 + j * 0.28);
        for (let i = -half; i <= half; i++) {
          const snow = j % 8 < 2 || (i < 0 && j % 8 < 4 && hash2(x + i, j) < 0.6);
          put(snow ? (i < 0 ? 0xffffff : 0xdce8f4) : i < 0 ? 0x2e6a4a : 0x1e4a34, x + i, y - 34 + j);
        }
      }
    },
    // bonhomme de neige
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      blob(put, x, y - 5, 6, 5, (d, dx) => (d > 0.8 ? 0xa8bcd4 : dx > 2 ? 0xdce8f4 : 0xffffff));
      blob(put, x, y - 13, 4, 3.6, (d, dx) => (d > 0.8 ? 0xa8bcd4 : dx > 1 ? 0xdce8f4 : 0xffffff));
      put(0x1a1420, x - 2, y - 14);
      put(0x1a1420, x + 1, y - 14);
      put(0xff8a3a, x, y - 13, 2, 1);
      put(0xd83a3a, x - 4, y - 10, 9, 1);
      put(0xd83a3a, x + 2, y - 9, 2, 3);
    },
    // mare gelée
    (put, _ctx, x, y) => {
      blob(put, x, y, 14, 5, (d, dx, dy) => (d > 0.8 ? 0xb8c8dc : d > 0.6 ? 0x8ac0e0 : (dx - dy * 3) % 9 === 0 ? 0xffffff : 0xa8d8f0));
      for (let i = -6; i < 6; i++) put(0x6a9ac0, x + i, y - 1 + Math.round(i * 0.3));
    },
    // rocher sous la neige
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 4, 8, 4.5, (d, dx) => (dx > 3 ? 0x4a505a : d > 0.75 ? 0x5a606a : 0x7a808a));
      blob(put, x - 1, y - 7, 8, 3.2, (_d, _dx, dy) => (dy > 1 ? 0xdce8f4 : 0xffffff));
    },
  ],
  mont_couronne: [
    // amas de cristaux roses et bleus
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      for (const [dx, h, c, l] of [[-5, 9, 0xb05aa0, 0xf8c8e8], [-1, 15, 0x5a7ad8, 0xd8e8ff], [3, 11, 0xb05aa0, 0xffe0f4], [6, 6, 0x5a7ad8, 0xd8e8ff]] as const)
        for (let i = 0; i < h; i++) {
          const w = i > h - 3 ? 1 : 2;
          put(c, x + dx, y - i, w + 1, 1);
          put(l, x + dx, y - i, 1, 1);
        }
    },
    // tronçon de colonne antique en marbre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x6a6478, x - 7, y - 3, 14, 3);
      put(0xe8e4f0, x - 7, y - 3, 14, 1);
      for (let j = 0; j < 14; j++) {
        const top = j < 3 ? [3, 1, 0][j] : 0;
        for (let i = -5 + top; i <= 5 - (j === 0 ? 2 : 0); i++) put(i === -5 + top || i === 5 ? 0x5a5468 : i % 3 === 0 ? 0xb8b2c4 : i < -2 ? 0xf4f0fa : i > 2 ? 0x9a94a8 : 0xd8d4e0, x + i, y - 17 + j);
      }
    },
    // tablette gravée
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x3a3448, x - 7, y - 15, 14, 15);
      put(0xb8b2c4, x - 6, y - 14, 12, 14);
      put(0xe8e4f0, x - 6, y - 14, 12, 1);
      put(0x8a8498, x + 4, y - 13, 2, 13);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if ((i + j) % 2 === 0) put(0x5a5468, x - 5 + i * 2 + (j % 2), y - 11 + j * 3);
      put(0xf0a8d8, x - 1, y - 6);
    },
    // stalagmite violette
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let yy = 0; yy < 20; yy++) {
        const half = Math.max(0, Math.round(6 * (1 - yy / 20)));
        for (let xx = -half; xx <= half; xx++) put(xx < -1 ? 0x7a6e90 : xx > 1 ? 0x3a3448 : 0x5a5070, x + xx, y - yy);
      }
      put(0xf0a8d8, x + 3, y - 3);
    },
  ],

  // ------------------------------------------------------------------ Ligue de Sinnoh
  arene_lacs: [
    // gemme lumineuse sur son rocher (jaune)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      blob(put, x, y - 3, 8, 4, (d, dx) => (d > 0.8 ? 0x1e2a36 : dx > 2 ? 0x3a4a5e : 0x5a6a80));
      for (const [dx, h, c, l] of [[-3, 7, 0xd8a820, 0xfff3a0], [0, 11, 0xffd24a, 0xffffff], [3, 6, 0xd8a820, 0xfff3a0]] as const)
        for (let i = 0; i < h; i++) {
          put(c, x + dx, y - 5 - i, i > h - 3 ? 1 : 2, 1);
          put(l, x + dx, y - 5 - i);
        }
    },
    // gemmes rose et bleue
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      for (const [dx, h, c, l] of [[-5, 10, 0xd85aa0, 0xffd0ec], [-2, 6, 0xd85aa0, 0xffd0ec], [3, 12, 0x3a7ae0, 0xd0e8ff], [6, 7, 0x3a7ae0, 0xd0e8ff]] as const)
        for (let i = 0; i < h; i++) {
          put(c, x + dx, y - i, i > h - 3 ? 1 : 2, 1);
          put(l, x + dx, y - i);
        }
    },
    // rocher dans la brume
    (put, _ctx, x, y) => {
      blob(put, x, y, 12, 3.5, (d) => (d > 0.6 ? 0xd8eef8 : null));
      blob(put, x, y - 5, 8, 6, (d, dx, dy) => (d > 0.8 ? 0x1e2a36 : dy < -2 && dx < 2 ? 0x6a7a90 : 0x3e4e62));
      for (let i = -11; i <= 11; i++) if ((i + 40) % 3) put(0xeef6fa, x + i, y - 8 + Math.round(Math.sin(i * 0.4)));
    },
  ],
  arene_nuit: [
    // arbre mort à la lueur violette
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x14101a, x - 1, y - 18, 3, 18);
      put(0x4a3a62, x - 1, y - 18, 1, 18);
      for (const [a, len, sy] of [[-2.4, 9, -14], [-0.7, 10, -16], [-1.9, 6, -9], [-0.3, 6, -7]] as const)
        for (let i = 0; i < len; i++) {
          put(0x4a3a62, x + Math.round(Math.cos(a) * i), y + sy - 1 + Math.round(Math.sin(a) * i));
          put(0x14101a, x + Math.round(Math.cos(a) * i), y + sy + Math.round(Math.sin(a) * i));
        }
      put(0xb070f0, x - 7, y - 20);
      put(0xb070f0, x + 8, y - 22);
    },
    // volute de fumée noire (cauchemar)
    (put, _ctx, x, y) => {
      for (const [dx, dy, r] of [[-5, -2, 4], [0, -6, 5], [5, -11, 4], [1, -16, 3]]) blob(put, x + dx, y + dy, r, r * 0.8, (d) => (d > 0.75 ? 0x4a2a5a : 0x0e0814));
      put(0xff3a5a, x - 1, y - 7, 2, 1);
      put(0x40e0ff, x + 3, y - 7);
    },
    // éclat de lune en croissant
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let yy = -8; yy <= 8; yy++)
        for (let xx = -8; xx <= 8; xx++) {
          if (xx * xx + yy * yy > 52 || (xx - 4) ** 2 + (yy + 2) ** 2 <= 40) continue;
          put(xx < -4 ? 0xfff8d0 : 0xf0d870, x + xx, y - 9 + yy);
        }
      for (let i = -8; i <= 8; i++) put(0xc8a8f0, x + i, y + 1 + Math.round(Math.sin(i * 0.6)));
    },
  ],
  arene_magma: [
    // bassin de magma
    (put, _ctx, x, y) => {
      for (let yy = -6; yy <= 6; yy++)
        for (let xx = -14; xx <= 14; xx++) {
          const d = (xx * xx) / 196 + (yy * yy) / 36;
          if (d > 1) continue;
          put(d > 0.75 ? 0x2a2a30 : d > 0.55 ? 0xc0391b : d > 0.25 ? 0xff7a1a : 0xffc04a, x + xx, y + yy);
        }
      put(0xfff1b0, x - 3, y - 1, 2, 1);
    },
    // rocher d'acier aux points gravés
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 3);
      blob(put, x, y - 7, 10, 7, (d, dx, dy) => (d > 0.85 ? 0x1a1a20 : dy < -3 && dx < 2 ? 0x9a9eaa : dx > 3 ? 0x40424c : 0x6a6e78));
      for (const [dx, dy] of [[-3, -10], [3, -10], [-3, -7], [0, -7], [3, -7], [-3, -4], [3, -4]]) put(0xff9a4a, x + dx, y + dy);
    },
    // cheminée de magma
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (let j = 0; j < 12; j++) {
        const half = 6 - Math.floor(j / 3);
        for (let i = -half; i <= half; i++) put(i < -1 ? 0x6a6e78 : i > 1 ? 0x2a2a30 : 0x4a4c56, x + i, y - j);
      }
      put(0xff7a1a, x - 1, y - 12, 3, 1);
      put(0xffd24a, x, y - 13);
      for (const [dx, dy] of [[0, -16], [1, -19], [-1, -22]]) put(0x8a8086, x + dx, y + dy, 2, 2);
    },
  ],
  arene_colonnes: [
    // colonne blanche brisée
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x9a96a8, x - 7, y - 3, 14, 3);
      put(0xffffff, x - 7, y - 3, 14, 1);
      for (let j = 0; j < 20; j++) {
        const top = j < 3 ? [2, 1, 0][j] : 0;
        for (let i = -5 + top; i <= 5 - (j === 0 ? 2 : 0); i++) put(i === 5 ? 0x8a86a0 : i % 3 === 0 ? 0xc8c6d4 : i < -2 ? 0xffffff : i > 2 ? 0xb8b6c8 : 0xe8e6f0, x + i, y - 23 + j);
      }
    },
    // éclats de faille bleue et rose
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (const [dx, h, c, l] of [[-4, 10, 0x3a6ae0, 0xc8dcff], [0, 14, 0xd85aa8, 0xffd0ec], [4, 9, 0x3a6ae0, 0xc8dcff]] as const)
        for (let i = 0; i < h; i++) {
          put(c, x + dx, y - i, i > h - 3 ? 1 : 2, 1);
          put(l, x + dx, y - i);
        }
    },
    // éboulis de marbre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      for (const [dx, dy, w, h] of [[-10, -5, 8, 5], [-1, -7, 9, 7], [8, -3, 5, 3]]) {
        put(0x8a86a0, x + dx, y + dy, w, h);
        put(0xd8d6e2, x + dx, y + dy, w - 1, h - 1);
        put(0xffffff, x + dx, y + dy, w - 1, 1);
      }
    },
  ],
  arene_origine: [
    // roue dorée d'Arceus sur un socle
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0xb08820, x - 6, y - 3, 13, 3);
      put(0xfff3b0, x - 6, y - 3, 13, 1);
      for (let a = 0; a < 60; a++) {
        const t = (a / 60) * Math.PI * 2;
        const px = x + Math.round(Math.cos(t) * 7);
        const py = y - 13 + Math.round(Math.sin(t) * 7);
        put(0xb08820, px, py + 1);
        put(a % 15 === 0 ? 0x2ad870 : 0xffcb05, px, py);
      }
      put(0xffcb05, x, y - 6, 1, 3);
    },
    // vrille du Monde Distorsion
    (put, _ctx, x, y) => {
      for (let i = 0; i < 22; i++) {
        const px = x - 8 + Math.round(i * 0.7 + Math.sin(i * 0.5) * 3);
        const py = y - i;
        const w = i < 12 ? 3 : i < 18 ? 2 : 1;
        put(0x0e060e, px, py, w, 1);
        if (i % 4 === 1) put(0xc8282a, px + w - 1, py);
      }
      for (const [dx, dy] of [[-6, 0], [4, -1], [9, 0]]) put(0x2a0a2a, x + dx, y + dy, 3, 1);
    },
    // colonne de marbre et d'or
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      put(0xb08820, x - 4, y - 2, 9, 2);
      put(0xb08820, x - 4, y - 24, 9, 2);
      for (let j = 0; j < 20; j++) {
        put(0xffffff, x - 3, y - 22 + j);
        put(0xeee6d4, x - 2, y - 22 + j, 3, 1);
        put(0xc8bca0, x + 1, y - 22 + j, 2, 1);
      }
      put(0xffcb05, x - 3, y - 13, 7, 1);
    },
  ],
  // ------------------------------------------------------------------ Unys
  bois_empoigne: [
    // grand arbre aux racines apparentes
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 13, 3);
      for (const dx of [-6, -3, 3, 6]) put(0x3a2414, x + dx - (dx < 0 ? 1 : 0), y - 2, 2, 2);
      put(0x3a2414, x - 3, y - 16, 7, 15);
      put(0x6a4428, x - 2, y - 16, 4, 15);
      put(0x8a6038, x - 2, y - 12, 1, 6);
      for (const [cx, cy, r] of [[-8, -20, 7], [8, -20, 7], [0, -27, 9], [-3, -18, 6]]) {
        blob(put, x + cx, y + cy + 1, r, r * 0.8, () => 0x1e4a1e);
        blob(put, x + cx, y + cy, r - 1, (r - 1) * 0.8, (d, dx, dy) => (dy < -r * 0.3 && dx < r * 0.3 ? 0x6aa84a : d > 0.7 ? 0x2a5e2a : 0x3e7a34));
      }
    },
    // champignons (Trompignon)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      for (const [dx, h, r] of [[-5, 6, 4], [3, 9, 5], [8, 4, 3]] as const) {
        put(0xe8e0d0, x + dx - 1, y - h, 3, h);
        put(0xb8ae9c, x + dx + 1, y - h, 1, h);
        blob(put, x + dx, y - h, r, r * 0.6, (d, ddx, dy) => (dy > 0 ? null : d > 0.75 ? 0x8a1e1a : (ddx * 3 + dy * 5) % 7 === 0 ? 0xffffff : 0xd83a2a));
      }
    },
    // tronc couché couvert de mousse
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 13, 2);
      put(0x3a2414, x - 12, y - 7, 24, 7);
      put(0x6a4428, x - 12, y - 6, 24, 4);
      put(0x8a6038, x - 12, y - 6, 24, 1);
      blob(put, x - 12, y - 4, 2.5, 3.5, (d) => (d > 0.6 ? 0x6a4428 : 0xc8a070));
      put(0x8a6038, x - 12, y - 4);
      for (let i = -10; i < 12; i += 2) put(i % 4 ? 0x4a8a3a : 0x6aaa4a, x + i, y - 8, 2, 1);
      for (const dx of [-4, 6]) {
        put(0x4a8a3a, x + dx, y - 10, 1, 2);
        put(0x9ad86a, x + dx, y - 11);
      }
    },
  ],
  pont_sagiciel: [
    // pylône blanc du pont et ses haubans
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x8a92a0, x - 5, y - 4, 11, 4);
      put(0xe8ecf2, x - 5, y - 4, 11, 1);
      for (const dx of [-3, 2]) {
        put(0xf4f6fa, dx + x, y - 42, 2, 38);
        put(0xb8c0cc, dx + x + 1, y - 42, 1, 38);
      }
      put(0xf4f6fa, x - 3, y - 30, 7, 2);
      put(0xf4f6fa, x - 3, y - 42, 7, 2);
      put(0xe84a3a, x - 1, y - 45, 2, 3);
      for (const s of [-1, 1]) for (let i = 0; i < 14; i++) put(0xc8d0dc, x + s * (3 + i), y - 40 + Math.round(i * 2.4));
    },
    // lampadaire du pont
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 4, 1);
      put(0x4a5260, x - 1, y - 24, 2, 24);
      put(0x8a92a0, x - 1, y - 24, 1, 24);
      put(0x4a5260, x - 1, y - 25, 7, 2);
      put(0x2a3040, x + 3, y - 24, 5, 2);
      put(0xfff3b0, x + 4, y - 22, 3, 1);
      put(0x4a5260, x - 3, y - 2, 6, 2);
    },
    // garde-corps et bouée
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 1);
      for (let i = -12; i <= 12; i++) {
        put(0x9aa2ae, x + i, y - 9);
        put(0xe8ecf2, x + i, y - 10);
        if (i % 4 === 0) put(0xc8d0dc, x + i, y - 9, 1, 9);
      }
      for (let a = 0; a < 28; a++) {
        const t = (a / 28) * Math.PI * 2;
        put(Math.floor(a / 7) % 2 ? 0xffffff : 0xe84a3a, x + Math.round(Math.cos(t) * 4), y - 5 + Math.round(Math.sin(t) * 4));
      }
    },
  ],
  desert_delassant: [
    // colonne de grès brisée
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0xa87848, x - 7, y - 3, 14, 3);
      put(0xf0d0a0, x - 7, y - 3, 14, 1);
      for (let j = 0; j < 18; j++) {
        const cut = j < 4 ? [3, 2, 1, 0][j] : 0;
        for (let i = -5 + cut; i <= 5; i++) put(i === 5 ? 0x9a6a3a : i % 3 === 0 ? 0xc89860 : i < -2 ? 0xf0d0a0 : 0xdcb47c, x + i, y - 21 + j);
      }
      put(0xe8c890, x - 3, y - 22, 6, 1);
      blob(put, x, y, 9, 2, (d) => (d > 0.6 ? 0xd09650 : 0xe8b46c));
    },
    // cactus en fleurs (Maracachi)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      put(0x2e6a2a, x - 2, y - 18, 5, 18);
      put(0x5aac4a, x - 1, y - 18, 2, 18);
      put(0x2e6a2a, x - 7, y - 12, 5, 3);
      put(0x2e6a2a, x - 7, y - 16, 3, 5);
      put(0x5aac4a, x - 6, y - 16, 1, 5);
      put(0x2e6a2a, x + 3, y - 9, 5, 3);
      put(0x2e6a2a, x + 6, y - 14, 3, 6);
      put(0x5aac4a, x + 7, y - 14, 1, 6);
      for (const [dx, dy] of [[0, -19], [-6, -17], [7, -15]]) {
        put(0xf05a8a, x + dx, y + dy, 2, 1);
        put(0xffe066, x + dx, y + dy);
      }
    },
    // tête de statue ensablée
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      blob(put, x, y - 7, 8, 8, (d, dx, dy) => (dy > 4 ? null : d > 0.85 ? 0x8a5a2a : dx < -2 && dy < 0 ? 0xf0d0a0 : 0xd4a870));
      put(0x5a3a1a, x - 4, y - 9, 2, 2);
      put(0x5a3a1a, x + 2, y - 9, 2, 2);
      put(0x8a5a2a, x - 2, y - 4, 4, 1);
      blob(put, x, y - 2, 11, 3, (d, _dx, dy) => (dy < 0 && d > 0.5 ? 0xf8dca0 : 0xe8b46c));
    },
  ],
  meanville: [
    // petite grande roue
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 2);
      for (const s of [-1, 1]) for (let j = 0; j < 22; j++) put(0x4a5260, x + s * Math.round(j * 0.45), y - j);
      const cy = y - 24;
      for (let a = 0; a < 70; a++) {
        const t = (a / 70) * Math.PI * 2;
        put(0xd8dce4, x + Math.round(Math.cos(t) * 13), cy + Math.round(Math.sin(t) * 13));
      }
      for (let k = 0; k < 8; k++) {
        const t = (k / 8) * Math.PI * 2;
        for (let i = 1; i < 13; i++) if (i % 2) put(0xa8aebc, x + Math.round(Math.cos(t) * i), cy + Math.round(Math.sin(t) * i));
        const gx = x + Math.round(Math.cos(t) * 13);
        const gy = cy + Math.round(Math.sin(t) * 13);
        put([0xe84a3a, 0xffcb05, 0x4a9ae8, 0x6ac078][k % 4], gx - 1, gy, 3, 3);
      }
      blob(put, x, cy, 2, 2, (d) => (d > 0.5 ? 0x8a90a0 : 0xffe066));
    },
    // chariot de ballons
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0xe84a3a, x - 6, y - 8, 12, 6);
      put(0xffffff, x - 6, y - 6, 12, 1);
      for (const dx of [-4, 3]) blob(put, x + dx, y - 1, 1.6, 1.6, (d) => (d > 0.5 ? 0x2a2a32 : 0x6a6a78));
      for (const [dx, dy, c] of [[-6, -24, 0xff5a8a], [0, -28, 0x5ac8ff], [6, -23, 0xffe066], [-2, -20, 0x8aff8a]] as const) {
        for (let i = 0; i < -dy - 10; i++) put(0xd8d8d8, x + Math.round((dx * i) / (-dy - 8)), y - 9 - i);
        blob(put, x + dx, y + dy, 3, 3.6, (d, ddx, ddy) => (ddx < 0 && ddy < 0 && d < 0.5 ? 0xffffff : c));
      }
    },
    // lampadaire électrique et guirlande
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 5, 1);
      put(0x2a2a3a, x - 1, y - 26, 3, 26);
      put(0x5a5a6a, x - 1, y - 26, 1, 26);
      blob(put, x, y - 29, 3.5, 3.5, (d) => (d > 0.7 ? 0xd8a020 : 0xfff3b0));
      for (let i = 0; i < 14; i++) {
        const py = y - 24 + Math.round(Math.sin((i / 14) * Math.PI) * 4);
        put(0x3a3a4a, x + 2 + i, py);
        if (i % 3 === 1) put([0xe84a3a, 0xffcb05, 0x4a9ae8][Math.floor(i / 3) % 3], x + 2 + i, py + 1, 2, 2);
      }
    },
  ],
  tour_celeste: [
    // pierre tombale fleurie
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      blob(put, x, y - 14, 6, 4, (d, dx) => (d > 0.8 ? 0x5a5270 : dx < -1 ? 0xd8d2e4 : 0xa8a0bc));
      put(0x5a5270, x - 6, y - 14, 12, 13);
      put(0xa8a0bc, x - 5, y - 14, 10, 12);
      put(0xd8d2e4, x - 5, y - 14, 2, 12);
      put(0x6a6280, x - 2, y - 11, 4, 1);
      put(0x6a6280, x - 3, y - 8, 6, 1);
      for (const [dx, c] of [[-4, 0xf0a8c8], [-2, 0xffffff], [3, 0xf0a8c8]] as const) {
        put(0x3e8a36, x + dx, y - 1, 1, 2);
        put(c, x + dx, y - 2);
      }
    },
    // bougies d'offrande
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (const [dx, h] of [[-5, 6], [-1, 9], [3, 7], [6, 4]] as const) {
        put(0xe8dcc8, x + dx, y - h, 2, h);
        put(0xffffff, x + dx, y - h, 1, h);
        put(0x2a2a2a, x + dx, y - h - 1);
        put(0xffb030, x + dx, y - h - 3, 1, 2);
        put(0xfff3b0, x + dx, y - h - 2);
      }
    },
    // lanterne de pierre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x6a6280, x - 5, y - 3, 10, 3);
      put(0x8a82a0, x - 2, y - 12, 4, 9);
      put(0x6a6280, x - 6, y - 14, 12, 2);
      put(0x8a82a0, x - 4, y - 20, 8, 6);
      put(0xffd890, x - 2, y - 19, 4, 3);
      put(0x6a6280, x - 7, y - 22, 14, 2);
      put(0xa8a0bc, x - 5, y - 24, 10, 2);
      put(0xa8a0bc, x - 1, y - 26, 2, 2);
    },
  ],
  volucite: [
    // réverbère de la grande ville
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 4, 1);
      put(0x2a2c34, x - 1, y - 30, 3, 30);
      put(0x5a5e68, x - 1, y - 30, 1, 30);
      put(0x2a2c34, x - 2, y - 31, 12, 2);
      put(0x3a3e48, x + 6, y - 30, 5, 2);
      put(0xfff3b0, x + 7, y - 28, 3, 1);
      put(0x2a2c34, x - 3, y - 2, 7, 2);
    },
    // poubelle débordante (Miamiasme n'est pas loin)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      put(0x3a5a3a, x - 5, y - 11, 10, 11);
      put(0x5a8a5a, x - 5, y - 11, 2, 11);
      for (let j = 2; j < 11; j += 3) put(0x2a4a2a, x - 5, y - 11 + j, 10, 1);
      put(0x2a3a2a, x - 6, y - 13, 12, 2);
      for (const [dx, dy, c] of [[-3, -15, 0xd8d8c8], [1, -16, 0x8ab8e0], [4, -14, 0xe8c040]] as const) put(c, x + dx, y + dy, 2, 2);
      put(0xd8d8c8, x + 7, y - 1, 3, 1);
    },
    // cône et barrière de chantier
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 11, 2);
      for (const dx of [-9, 9]) put(0x3a3a42, x + dx, y - 10, 1, 10);
      for (let i = -9; i <= 9; i++) {
        put(Math.floor((i + 9) / 3) % 2 ? 0xffffff : 0xe84a3a, x + i, y - 10, 1, 2);
        put(Math.floor((i + 9) / 3) % 2 ? 0xe84a3a : 0xffffff, x + i, y - 6, 1, 2);
      }
      for (let j = 0; j < 8; j++) {
        const hw = Math.max(0, 3 - Math.floor(j / 2.7));
        put(j % 3 === 1 ? 0xffffff : 0xf07a1a, x + 12 - hw, y - 1 - j, hw * 2 + 1, 1);
      }
    },
  ],
  mont_fore: [
    // stalagmite de glace
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let j = 0; j < 22; j++) {
        const half = Math.max(0, Math.round(6 - j * 0.28));
        for (let i = -half; i <= half; i++) put(i < -half / 2 ? 0xffffff : i > half / 2 ? 0x6aa8d0 : 0xb0dcf4, x + i, y - j);
      }
      for (const [dx, h] of [[-8, 8], [7, 10]] as const)
        for (let j = 0; j < h; j++) {
          const half = Math.max(0, Math.round(2.5 - j * 0.3));
          for (let i = -half; i <= half; i++) put(i < 0 ? 0xe8f8ff : 0x8ac0e0, x + dx + i, y - j);
        }
    },
    // rocher givré
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      blob(put, x, y - 6, 10, 6, (d, dx, dy) => (dy < -3 ? 0xf4fbff : d > 0.8 ? 0x3a4452 : dx < -2 ? 0x8a94a2 : 0x6a7482));
      for (let i = -9; i <= 9; i++) if ((i + 20) % 4 === 0) put(0xc8e8f8, x + i, y - 2, 1, 2);
    },
    // sapin enneigé
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x4a3020, x - 1, y - 4, 3, 4);
      for (let k = 0; k < 4; k++) {
        const top = y - 6 - k * 6;
        const half = 9 - k * 2;
        for (let j = 0; j < 7; j++) {
          const hw = Math.round((half * (j + 1)) / 7);
          for (let i = -hw; i <= hw; i++) put(j < 2 ? 0xffffff : i > hw / 2 ? 0x1e4a3a : 0x2e6a4a, x + i, top - 6 + j);
        }
      }
    },
  ],
  tour_dragospire: [
    // stèle gravée d'un dragon
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      put(0x2e403a, x - 7, y - 26, 14, 26);
      put(0x6a8a80, x - 6, y - 25, 12, 24);
      put(0x8aa8a0, x - 6, y - 25, 2, 24);
      for (let a = 0; a < 30; a++) {
        const t = a * 0.4;
        const r = 1 + a * 0.13;
        put(0x2e403a, x + Math.round(Math.cos(t) * r), y - 14 + Math.round(Math.sin(t) * r));
      }
      put(0x3a524a, x - 4, y - 23, 8, 1);
      for (const dx of [-6, 4]) put(0x4a7a3a, x + dx, y - 3, 2, 3);
    },
    // muret effondré couvert de lierre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 12, 2);
      for (const [dx, dy, w] of [[-12, -6, 9], [-3, -6, 8], [5, -6, 7], [-8, -12, 8], [0, -12, 6]] as const) {
        put(0x2e403a, x + dx, y + dy, w, 6);
        put(0x628278, x + dx, y + dy, w - 1, 5);
        put(0x8aa8a0, x + dx, y + dy, w - 1, 1);
      }
      for (let i = -11; i < 10; i += 2) {
        const h = 2 + ((i * 7 + 20) % 6);
        for (let j = 0; j < h; j++) put(j % 2 ? 0x4a8a3a : 0x6aaa4a, x + i, y - 12 + j);
      }
    },
    // brasero antique
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x2e403a, x - 2, y - 10, 4, 10);
      put(0x2e403a, x - 6, y - 14, 12, 4);
      put(0x6a8a80, x - 6, y - 14, 12, 1);
      blob(put, x, y - 17, 4, 4, (d, _dx, dy) => (dy > 1 ? null : d < 0.3 ? 0xfff3b0 : d < 0.65 ? 0xffb030 : 0xe85a1a));
      put(0xffd24a, x, y - 22);
    },
  ],
  // ------------------------------------------------------------------ Ligue d'Unys
  arene_justice: [
    // épée plantée dans la pierre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 4, 9, 5, (d, dx, dy) => (d > 0.8 ? 0x4a4a46 : dy < -1 && dx < 2 ? 0xb8b8b0 : 0x8a8a84));
      put(0x8a92a0, x - 1, y - 22, 3, 16);
      put(0xe8ecf2, x - 1, y - 22, 1, 16);
      put(0x6a4a2a, x - 5, y - 24, 11, 2);
      put(0xc8a040, x - 5, y - 24, 11, 1);
      put(0x6a4a2a, x - 1, y - 30, 3, 6);
      put(0x5ad8a0, x, y - 31);
    },
    // menhir
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      for (let j = 0; j < 24; j++) {
        const half = j > 20 ? 3 - (j - 20) : 4;
        for (let i = -half; i <= half; i++) put(i < -1 ? 0xb8b8b0 : i > 2 ? 0x5a5a56 : 0x8a8a84, x + i, y - j);
      }
      for (let j = 4; j < 18; j += 4) put(0x4a8a3a, x - 4, y - j, 2, 2);
    },
    // touffe d'herbe et fleurs blanches
    (put, _ctx, x, y) => {
      for (let k = -4; k <= 4; k++) {
        const h = 5 + ((k * 5 + 9) % 4);
        for (let i = 0; i < h; i++) put(i > h - 2 ? 0x9ad86a : 0x4a8a3a, x + k * 2, y - i);
      }
      for (const dx of [-6, 1, 7]) put(0xffffff, x + dx, y - 8);
    },
  ],
  arene_tempete: [
    // nuage d'orage
    (put, _ctx, x, y) => {
      for (const [cx, cy, r] of [[-7, -4, 6], [2, -7, 8], [10, -3, 5]])
        blob(put, x + cx, y + cy, r, r * 0.65, (d, _dx, dy) => (dy < -r * 0.3 && d < 0.8 ? 0xa8b0c4 : d > 0.8 ? 0x3a4258 : 0x6a7288));
      for (let i = 0; i < 8; i++) put(0xffe866, x + 1 + (i % 4 < 2 ? 1 : 0), y + 1 + i);
    },
    // tourbillon de vent
    (put, _ctx, x, y) => {
      for (let j = 0; j < 22; j++) {
        const half = 1 + Math.round(j * 0.3);
        const off = Math.round(Math.sin(j * 0.6) * 2);
        for (let i = -half; i <= half; i++) if ((i + j) % 3) put(i === -half || i === half ? 0x8a94ae : 0xc8d0e4, x + i + off, y - j);
      }
    },
    // rocher frappé par la foudre
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 5, 9, 6, (d, dx, dy) => (d > 0.8 ? 0x2a2e3a : dy < -1 && dx < 1 ? 0x7a8094 : 0x52586a));
      for (let i = 0; i < 6; i++) put(0xffe866, x - 1 + (i % 2), y - 10 + i);
      put(0xffffff, x, y - 10);
    },
  ],
  arene_liberte: [
    // phare de l'île
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      for (let j = 0; j < 30; j++) {
        const half = 5 - Math.floor(j / 10);
        for (let i = -half; i <= half; i++) put(Math.floor(j / 5) % 2 ? 0xffffff : 0xe84a3a, x + i, y - j);
        put(0x8a3a2a, x + half, y - j);
      }
      put(0x3a3a44, x - 3, y - 36, 7, 6);
      put(0xfff3b0, x - 2, y - 35, 5, 4);
      put(0xe84a3a, x - 3, y - 38, 7, 2);
      put(0x3a3a44, x, y - 40, 1, 2);
    },
    // fanion de la victoire
    (put, _ctx, x, y) => {
      put(0x6a4a2a, x, y - 22, 1, 22);
      for (let j = 0; j < 9; j++) put(j % 2 ? 0xff8a2a : 0xf8a040, x + 1, y - 22 + j, 10 - j, 1);
      put(0xffffff, x + 3, y - 19, 2, 1);
    },
    // massif de fleurs orange
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      blob(put, x, y - 4, 9, 4.5, (d) => (d > 0.75 ? 0x3e8a36 : 0x5aac4a));
      for (let k = 0; k < 14; k++) {
        const fx = x + Math.round(Math.cos(k * 2.4) * (k % 8));
        const fy = y - 4 + Math.round(Math.sin(k * 2.4) * (k % 8) * 0.45);
        put(k % 3 ? 0xff8a2a : 0xffe066, fx, fy);
      }
    },
  ],
  arene_ideaux: [
    // colonne noire et blanche
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x2a2c36, x - 6, y - 3, 12, 3);
      put(0x2a2c36, x - 6, y - 30, 12, 3);
      for (let j = 0; j < 24; j++) {
        put(0xf0f2f8, x - 4, y - 27 + j, 4, 1);
        put(0x1a1c24, x, y - 27 + j, 4, 1);
      }
      put(0x4ac8ff, x - 4, y - 16, 8, 1);
    },
    // vasque à flamme bleue (Reshiram)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 7, 2);
      put(0x1a1c24, x - 2, y - 8, 4, 8);
      put(0xd8dce8, x - 6, y - 12, 12, 4);
      put(0xffffff, x - 6, y - 12, 12, 1);
      blob(put, x, y - 16, 4, 5, (d, _dx, dy) => (dy > 2 ? null : d < 0.3 ? 0xffffff : d < 0.65 ? 0x8ae0ff : 0x3a8ae8));
    },
    // éclats de foudre noire (Zekrom)
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 8, 2);
      for (const [dx, h] of [[-4, 10], [1, 15], [5, 8]] as const)
        for (let i = 0; i < h; i++) {
          put(0x14161e, x + dx + (i % 4 < 2 ? 0 : 1), y - i, 2, 1);
          if (i % 3 === 0) put(0x4ac8ff, x + dx + (i % 4 < 2 ? 0 : 1), y - i);
        }
    },
  ],
  arene_gouffre: [
    // pics de glace
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 9, 2);
      for (const [dx, h, wd] of [[-5, 14, 3], [1, 22, 4], [7, 11, 3]] as const)
        for (let j = 0; j < h; j++) {
          const half = Math.max(0, Math.round(wd - (j * wd) / h));
          for (let i = -half; i <= half; i++) put(i < 0 ? 0xe8f8ff : i > 0 ? 0x4a88b8 : 0x9ad0f0, x + dx + i, y - j);
        }
    },
    // rocher pris dans la glace
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 10, 2);
      blob(put, x, y - 6, 10, 7, (d, dx, dy) => (d > 0.85 ? 0x2a4a68 : dx < -3 && dy < 0 ? 0xd8f0ff : 0x8ac0e0));
      blob(put, x + 1, y - 5, 5, 4, (d) => (d > 0.7 ? 0x2a2e3a : 0x4a5262));
    },
    // éclat de cristal de Kyurem
    (put, ctx, x, y) => {
      shadow(ctx, x, y, 6, 2);
      for (let j = 0; j < 16; j++) {
        const half = j < 10 ? 3 : 3 - (j - 10) / 2;
        for (let i = -Math.round(half); i <= Math.round(half); i++) put(i < 0 ? 0xc8f4ff : 0x4ac8e8, x + i, y - j);
      }
      put(0xffffff, x - 1, y - 12, 1, 4);
    },
  ],
};

function decors(scene: Phaser.Scene): void {
  (Object.keys(PROPS) as LookId[]).forEach((id, n) => {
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
