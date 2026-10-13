import Phaser from 'phaser';
import { GAME } from '../config/game.config';
import { TYPES, type TypeId } from '../config/types.config';
import { hashString, seededRng } from '../utils/random';
import { shade, toCss } from './color';

const N = 16;

/**
 * Génère un petit monstre 16x16 symétrique, unique pour chaque id :
 * corps de la couleur du type, contour de la couleur demandée (rareté pour les
 * Pokémon jouables, contour sombre pour les sauvages).
 */
export function generateCreatureTexture(scene: Phaser.Scene, key: string, id: string, type: TypeId, outline: number): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const rng = seededRng(hashString(id));
  const body = TYPES[type].color;
  const grid = new Int8Array(N * N); // 0 vide, 1 corps
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : grid[y * N + x]);
  const set = (x: number, y: number, v: number) => {
    if (x >= 1 && y >= 1 && x < N - 1 && y < N - 1) {
      grid[y * N + x] = v;
      grid[y * N + (N - 1 - x)] = v;
    }
  };

  const w = 3.6 + rng() * 2.8; // demi-largeur
  const h = 4 + rng() * 2.4; // demi-hauteur
  const cy = 8.6 + (rng() - 0.5) * 1.2;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N / 2; x++) {
      const dx = (x + 0.5 - N / 2) / w;
      const dy = (y + 0.5 - cy) / h;
      const r = dx * dx + dy * dy;
      if (r < 0.7 + rng() * 0.45) set(x, y, 1);
    }
  }
  const top = Math.round(cy - h);
  const bottom = Math.round(cy + h);
  const side = Math.round(N / 2 - w * 0.6);
  // Oreilles / cornes
  if (rng() < 0.65) {
    const ex = side + Math.floor(rng() * 2);
    const len = 1 + Math.floor(rng() * 3);
    for (let i = 1; i <= len; i++) set(ex - (rng() < 0.3 ? 1 : 0), top - i + 1, 1);
  }
  // Pattes
  if (rng() < 0.75) {
    const fx = Math.round(N / 2 - w * 0.45);
    set(fx, bottom, 1);
    set(fx, bottom + 1, 1);
  }
  // Bras / ailes
  if (rng() < 0.45) {
    const ay = Math.round(cy + (rng() - 0.3) * 2);
    const ax = Math.round(N / 2 - w) - 1;
    set(ax, ay, 1);
    set(ax - 1, ay - 1, 1);
  }
  // Pixels isolés
  for (let y = 1; y < N - 1; y++) {
    for (let x = 1; x < N - 1; x++) {
      if (at(x, y) && !at(x - 1, y) && !at(x + 1, y) && !at(x, y - 1) && !at(x, y + 1)) grid[y * N + x] = 0;
    }
  }

  const tex = scene.textures.createCanvas(key, N, N);
  if (!tex) return;
  const ctx = tex.getContext();
  const light = shade(body, 1.35);
  const dark = shade(body, 0.7);
  const belly = shade(body, 1.7);
  const hasBelly = rng() < 0.6;
  const spots = rng() < 0.35 ? shade(body, 0.55) : -1;

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let color = -1;
      if (at(x, y)) {
        const mx = Math.min(x, N - 1 - x);
        color = body;
        if (!at(x, y - 1)) color = light;
        else if (!at(x, y + 1) || y > cy + h * 0.55) color = dark;
        else if (hasBelly && mx >= 6 && y > cy) color = belly;
        if (spots >= 0 && color === body && hashString(`${id}:${mx}:${y}`) % 9 === 0) color = spots;
      } else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) {
        color = outline;
      }
      if (color >= 0) {
        ctx.fillStyle = toCss(color);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  // Yeux
  const ey = Math.round(cy - h * 0.3);
  let ex = Math.round(N / 2 - Math.max(1.5, w * 0.4)) - 1;
  while (ex < N / 2 - 1 && !at(ex, ey)) ex++;
  for (const x of [ex, N - 1 - ex]) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, ey - 1, 1, 1);
    ctx.fillStyle = '#16161d';
    ctx.fillRect(x, ey, 1, 1);
  }
  tex.refresh();
}

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

function px(ctx: CanvasRenderingContext2D, color: number, x: number, y: number, w = 1, h = 1): void {
  ctx.fillStyle = toCss(color);
  ctx.fillRect(x, y, w, h);
}

/** Textures communes : projectiles, gemmes, particules, sol, ombre. */
export function generateCommonTextures(scene: Phaser.Scene): void {
  // Particule
  canvas(scene, 'px', 2, 2, (ctx) => px(ctx, 0xffffff, 0, 0, 2, 2));

  // Sprites d'attaques en niveaux de gris, teintés à l'affichage avec la couleur du type.
  // W = blanc, L = clair, M = moyen, D = sombre
  const SHADES: Record<string, number> = { W: 0xffffff, L: 0xdddddd, M: 0xaaaaaa, D: 0x6e6e6e };
  const SPRITES: Record<string, string[]> = {
    orb: ['..DDDD..', '.DMMMMD.', 'DMMLLMMD', 'DMLWWLMD', 'DMLWWLMD', 'DMMLLMMD', '.DMMMMD.', '..DDDD..'],
    bubble: ['..DDDD..', '.D.WW.D.', 'D.W...LD', 'D.W....D', 'D......D', 'D.....LD', '.D...LD.', '..DDDD..'],
    leaf: ['......DD', '....DLLD', '...DLMMD', '..DLMMD.', '.DLMMD..', '.DMMD...', 'DMDD....', 'D.......'],
    blade: ['...DD...', '..DLLD..', '.DLWWMD.', 'DLW..MMD', 'DM....MD', 'D......D', '........', '........'],
    star: ['...DD...', '...LL...', 'DDLWWLDD', '.DLWWLD.', '..LWWL..', '.DLMMLD.', '.DM..MD.', 'D......D'],
    bone: ['DD....DD', 'DLD..DLD', '.DLDDLD.', '..DLLD..', '..DLLD..', '.DLDDLD.', 'DLD..DLD', 'DD....DD'],
    rock: ['..DDDD..', '.DMLLMD.', 'DMLWLMMD', 'DMLLMMMD', 'DMMMMMDD', 'DMMMMDD.', '.DDMDD..', '..DDD...'],
    wisp: ['...DD...', '..DLLD..', '..DLWD..', '.DLWWLD.', 'DLWWWWLD', 'DLWWWWLD', '.DLWWLD.', '..DDDD..'],
    dart: ['........', '........', 'D.......', 'DLMMMMLW', 'DLMMMMLW', 'D.......', '........', '........'],
    gust: ['..LLLL..', '.L....L.', 'L..MM..L', 'L.M..M.L', 'L.M.WM.L', '.L.MM..L', '..L...L.', '...LLL..'],
    seed: ['...DD...', '..DMMD..', '.DMLLMD.', '.DLWLMD.', '.DMLMMD.', '.DMMMMD.', '..DMMD..', '...DD...'],
  };
  for (const [name, rows] of Object.entries(SPRITES)) {
    canvas(scene, `spr_${name}`, 8, 8, (ctx) => {
      rows.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (SHADES[ch] !== undefined) px(ctx, SHADES[ch], x, y);
        }),
      );
    });
  }

  // Pièce : « Poké Pièce », petite Poké Ball dorée (haut doré, bas or pâle, bande et bouton)
  canvas(scene, 'coin', 8, 8, (ctx) => {
    const rows = ['..xxxx..', '.xHttdx.', 'xHttttdx', 'xxxWWxxx', 'xxxWWxxx', 'xlllllex', '.xlllex.', '..xxxx..'];
    const COLORS: Record<string, number> = { x: 0x6e4600, H: 0xffe680, t: 0xffb800, d: 0xc88a00, W: 0xffffff, l: 0xfff2c4, e: 0xd8b870 };
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (COLORS[ch] !== undefined) px(ctx, COLORS[ch], x, y);
      }),
    );
  });

  // Gemmes d'XP
  GAME.gems.tiers.forEach((tier, i) => {
    canvas(scene, `gem_${i}`, 6, 8, (ctx) => {
      const rows = ['..xx..', '.xHox.', 'xHooox', 'xoooox', 'xoooox', 'xooodx', '.xodx.', '..xx..'];
      rows.forEach((row, y) =>
        [...row].forEach((ch, x) => {
          if (ch === 'x') px(ctx, shade(tier.color, 0.45), x, y);
          else if (ch === 'o') px(ctx, tier.color, x, y);
          else if (ch === 'H') px(ctx, 0xffffff, x, y);
          else if (ch === 'd') px(ctx, shade(tier.color, 0.75), x, y);
        }),
      );
    });
  });

  // Ombre
  canvas(scene, 'shadow', 12, 4, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(2, 0, 8, 4);
    ctx.fillRect(0, 1, 12, 2);
  });

  // Sol (tuile 32x32 dessinée en pixels de 2x2)
  canvas(scene, 'ground', 64, 64, (ctx) => {
    const g = GAME.ground;
    const rng = seededRng(1234);
    px(ctx, g.base, 0, 0, 64, 64);
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(rng() * 32) * 2;
      const y = Math.floor(rng() * 32) * 2;
      px(ctx, rng() < 0.5 ? g.light : g.dark, x, y, 2, 2);
    }
    for (let i = 0; i < 6; i++) {
      // touffes d'herbe
      const x = Math.floor(rng() * 30) * 2;
      const y = Math.floor(rng() * 30) * 2 + 2;
      px(ctx, g.light, x, y, 2, 2);
      px(ctx, g.light, x + 2, y - 2, 2, 2);
      px(ctx, g.light, x + 4, y, 2, 2);
    }
    for (let i = 0; i < 2; i++) {
      const x = Math.floor(rng() * 31) * 2;
      const y = Math.floor(rng() * 31) * 2;
      px(ctx, g.flowers[Math.floor(rng() * g.flowers.length)], x, y, 2, 2);
    }
  });
}
