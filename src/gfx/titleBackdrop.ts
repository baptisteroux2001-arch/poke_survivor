import Phaser from 'phaser';
import { seededRng } from '../utils/random';
import { DESIGN_W, SCREEN, VIEW } from '../ui/view';
import { ensureGlowTexture } from './attackFx';
import { toCss } from './color';
import { P } from './uiKit';

/**
 * Décor de l'écran titre, au coucher du soleil, en pixel art (gros pixels de P×P) :
 * ciel en dégradé tramé, soleil rayé, nuages éclairés par-dessous, montagnes enneigées,
 * forêt de sapins, prairie vallonnée, hautes herbes au premier plan.
 * Animé : parallaxe, étoiles qui scintillent, étoiles filantes, oiseaux, lucioles, brume.
 */
type Put = (c: number, x: number, y: number, w?: number, h?: number) => void;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (put: Put) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * P, h * P);
  if (!tex) return;
  const ctx = tex.getContext();
  draw((c, x, y, ww = 1, hh = 1) => {
    ctx.fillStyle = toCss(c);
    ctx.fillRect(x * P, y * P, ww * P, hh * P);
  });
  tex.refresh();
}

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const bayer = (x: number, y: number) => (BAYER[y & 3][x & 3] + 0.5) / 16;

/** Couleur d'une palette en dégradé tramé (t de 0 à 1). */
function ramp(pal: number[], t: number, x: number, y: number): number {
  const p = Phaser.Math.Clamp(t, 0, 1) * (pal.length - 1);
  const i = Math.floor(p);
  return pal[Math.min(pal.length - 1, p - i > bayer(x, y) ? i + 1 : i)];
}

function mix(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const W = 480; // largeur en gros pixels (= 960 px de mise en page)
const SKY = [0x0b0d2a, 0x141640, 0x201f56, 0x31266a, 0x4a2c78, 0x683480, 0x8c3c80, 0xb24a7a, 0xd45e6e, 0xec7e5e, 0xf8a35c, 0xffc672];
const SUN = { x: 240, y: 152, r: 24 };

/** Hauteur d'une crête qui se répète (fréquences entières sur la largeur). */
function peaks(x: number, w: number, parts: [number, number, number, number][]): number {
  let h = 0;
  for (const [amp, freq, phase, sharp] of parts) h += amp * Math.pow(1 - Math.abs(Math.sin((Math.PI * freq * x) / w + phase)), sharp);
  return h;
}

export function generateTitleTextures(scene: Phaser.Scene): void {
  ensureGlowTexture(scene);

  // ---------------------------------------------------------------- ciel
  canvas(scene, 'tt_sky', W, 270, (put) => {
    for (let y = 0; y < 270; y++) {
      const t = Math.pow(Math.min(1, y / 175), 1.15);
      for (let x = 0; x < W; x++) {
        // lueur du couchant plus forte autour du soleil
        const near = Math.max(0, 1 - Math.hypot(x - SUN.x, (y - SUN.y) * 1.6) / 190);
        put(ramp(SKY, t + near * 0.22, x, y), x, y);
      }
    }
    const rng = seededRng(42);
    for (let k = 0; k < 140; k++) {
      const x = Math.floor(rng() * W);
      const y = Math.floor(rng() * 95 * rng());
      put(rng() < 0.25 ? 0xfff3c0 : rng() < 0.5 ? 0xc8c8ff : 0x8e8ad0, x, y);
    }
    // quelques grosses étoiles en croix
    for (const [x, y] of [[40, 18], [150, 34], [262, 12], [430, 40], [96, 62], [330, 58]]) {
      put(0xffffff, x, y);
      put(0x9a9ae0, x - 1, y);
      put(0x9a9ae0, x + 1, y);
      put(0x9a9ae0, x, y - 1);
      put(0x9a9ae0, x, y + 1);
    }
    // halo tramé autour du soleil
    for (let y = SUN.y - 44; y <= SUN.y + 44; y++)
      for (let x = SUN.x - 44; x <= SUN.x + 44; x++) {
        const d = Math.hypot(x - SUN.x, y - SUN.y);
        if (d > SUN.r && d < SUN.r + 14 && (1 - (d - SUN.r) / 14) * 0.7 > bayer(x, y)) put(0xffcf86, x, y);
      }
    // soleil rayé (bandes de plus en plus larges vers le bas)
    for (let y = -SUN.r; y <= SUN.r; y++) {
      const cut = y > 2 && (y + 30) % Math.max(3, 9 - Math.floor(y / 4)) < Math.floor(y / 6) + 1;
      if (cut) continue;
      for (let x = -SUN.r; x <= SUN.r; x++) {
        if (x * x + y * y > SUN.r * SUN.r) continue;
        const t = (y + SUN.r) / (2 * SUN.r);
        put(ramp([0xfff6d0, 0xffe08a, 0xffbd62, 0xff8f50], t, x + SUN.x, y + SUN.y), SUN.x + x, SUN.y + y);
      }
    }
  });

  // ---------------------------------------------------------------- nuages (éclairés par-dessous)
  const cloud = (key: string, w: number, h: number, blobs: [number, number, number][]) =>
    canvas(scene, key, w, h, (put) => {
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!blobs.some(([bx, by, r]) => (x - bx) ** 2 + ((y - by) * 1.3) ** 2 <= r * r) || y >= h - 1) continue;
          const t = y / h;
          put(ramp([0x3a2a6a, 0x5a3a82, 0x8a4a8a, 0xc8647e, 0xf09a7a, 0xffc890], t * 1.05, x, y), x, y);
        }
    });
  cloud('tt_cloud1', 70, 18, [[12, 12, 8], [24, 9, 10], [38, 8, 11], [52, 11, 9], [62, 13, 6]]);
  cloud('tt_cloud2', 44, 14, [[10, 9, 7], [22, 7, 9], [34, 9, 7]]);
  cloud('tt_cloud3', 96, 20, [[12, 14, 9], [28, 10, 11], [46, 8, 13], [64, 11, 11], [82, 14, 9]]);

  // ---------------------------------------------------------------- montagnes lointaines enneigées
  canvas(scene, 'tt_mount_far', W, 100, (put) => {
    for (let x = 0; x < W; x++) {
      const top = Math.round(70 - peaks(x, W, [[34, 3, 0.2, 1.6], [16, 7, 1.1, 2.2], [6, 17, 0.4, 1]]));
      const next = 70 - peaks(x + 1, W, [[34, 3, 0.2, 1.6], [16, 7, 1.1, 2.2], [6, 17, 0.4, 1]]);
      const lit = next > top; // pente tournée vers le soleil (à droite)
      for (let y = top; y < 100; y++) {
        const depth = y - top;
        let c = lit ? 0x6b56a6 : 0x4c3d88;
        if (top < 40 && depth < 5 + (x % 3)) c = lit ? 0xe8dcfa : 0xa898d4; // neige
        else if (depth === 0) c = lit ? 0xb47aa8 : 0x6b56a6;
        // brume vers le bas
        const haze = (y - 60) / 40;
        if (haze > bayer(x, y)) c = mix(c, 0xb06a8e, 0.55);
        put(c, x, y);
      }
    }
  });

  // ---------------------------------------------------------------- montagnes proches
  canvas(scene, 'tt_mount_near', W, 90, (put) => {
    const parts: [number, number, number, number][] = [[26, 2, 0.9, 1.3], [14, 5, 0.1, 1.8], [5, 13, 2.1, 1]];
    for (let x = 0; x < W; x++) {
      const top = Math.round(66 - peaks(x, W, parts));
      const lit = 66 - peaks(x + 1, W, parts) > top;
      for (let y = top; y < 90; y++) {
        let c = lit ? 0x3a2c66 : 0x2a2050;
        if (y === top) c = lit ? 0xd0708a : 0x55407e; // liseré du couchant
        else if (y === top + 1 && lit) c = 0x6a4a86;
        if ((y - 55) / 35 > bayer(x, y)) c = mix(c, 0x6e3e7e, 0.5);
        put(c, x, y);
      }
    }
  });

  // ---------------------------------------------------------------- forêt de sapins
  canvas(scene, 'tt_forest', W, 44, (put) => {
    const rng = seededRng(77);
    const ground = (x: number) => Math.round(30 + 3 * Math.sin((Math.PI * 4 * x) / W));
    for (let x = 0; x < W; x++) put(0x1c1638, x, ground(x), 1, 44);
    for (let k = 0; k < 120; k++) {
      const cx = Math.floor((k / 120) * W + rng() * 3);
      const h = 10 + Math.floor(rng() * 12);
      const base = ground(cx);
      for (let dy = 0; dy < h; dy++) {
        const half = Math.floor((dy / h) * (h * 0.42)) + (dy % 3 === 2 ? 1 : 0);
        for (let dx = -half; dx <= half; dx++) put(dx > 0 && dy > 1 ? 0x241c48 : 0x17122e, (cx + dx + W) % W, base - h + dy);
      }
      put(0x7a4a7a, cx, base - h); // pointe éclairée
    }
  });

  // ---------------------------------------------------------------- prairie vallonnée
  canvas(scene, 'tt_meadow', 240, 84, (put) => {
    const rng = seededRng(5);
    const crest = (x: number) => Math.round(8 + 4 * Math.sin((Math.PI * 2 * x) / 240) + 2 * Math.sin((Math.PI * 6 * x) / 240 + 1));
    for (let x = 0; x < 240; x++) {
      const c0 = crest(x);
      for (let y = c0; y < 84; y++) {
        const d = y - c0;
        let c = ramp([0x5aa04e, 0x4a8c44, 0x3a7a3c, 0x2e6634, 0x24522c], d / 70, x, y);
        if (d === 0) c = 0xe6a060; // herbe éclairée par le couchant
        else if (d === 1) c = 0x9ab85a;
        put(c, x, y);
      }
    }
    // brins d'herbe
    for (let k = 0; k < 420; k++) {
      const x = Math.floor(rng() * 240);
      const y = crest(x) + 4 + Math.floor(rng() * 76);
      put(rng() < 0.5 ? 0x6ab45a : 0x285c32, x, y, 1, 2);
    }
    // touffes de hautes herbes
    for (let k = 0; k < 14; k++) {
      const tx = Math.floor(rng() * 230);
      const ty = crest(tx) + 14 + Math.floor(rng() * 56);
      for (let i = 0; i < 5; i++) {
        const x = tx + i * 2;
        put(0x1e4a28, x, ty + 6, 2, 1);
        put(0x4f9b54, x, ty + 1 + (i % 2), 1, 5);
        put(0x8ad47a, x, ty + (i % 2), 1, 2);
      }
    }
    // fleurs
    for (let k = 0; k < 40; k++) {
      const x = Math.floor(rng() * 238);
      const y = crest(x) + 6 + Math.floor(rng() * 74);
      const c = [0xff8ab0, 0xffe066, 0xffffff, 0xb48cff][k % 4];
      put(c, x, y);
      put(mix(c, 0x000000, 0.3), x + 1, y + 1);
    }
  });

  // ---------------------------------------------------------------- hautes herbes du premier plan
  canvas(scene, 'tt_grass', 160, 34, (put) => {
    const rng = seededRng(13);
    put(0x0c2414, 0, 26, 160, 8);
    for (let x = 0; x < 160; x++) {
      const h = 6 + Math.floor(rng() * 18);
      const lean = rng() < 0.5 ? -1 : 1;
      for (let y = 0; y < h; y++) put(y < 2 ? 0x2e6a3a : 0x0f2c18, x + Math.round((lean * y * y) / 160), 26 - y + (x % 2));
    }
  });
}

/**
 * Pose le décor animé de l'écran titre (profondeurs −100 à −88 : tout le reste passe devant).
 * Renvoie la ligne d'horizon (haut de la prairie) ; la horde de silhouettes se place à −91.
 */
export function titleBackdrop(scene: Phaser.Scene): { horizon: number } {
  generateTitleTextures(scene);
  const { height } = VIEW;
  // décor sur toute la largeur de l'écran (plus large que 960 dans la version téléphone) : x de L à L + width
  const L = SCREEN.left;
  const width = SCREEN.width;
  const R = L + width;
  // le ciel (avec son soleil) reste au centre ; une copie étirée derrière remplit les côtés
  const ox = L + (width - DESIGN_W) / 2;
  if (width > DESIGN_W) scene.add.image(L, 0, 'tt_sky').setOrigin(0).setDisplaySize(width, height).setDepth(-101);
  scene.add.image(ox, 0, 'tt_sky').setOrigin(0).setDepth(-100);

  // halo du soleil qui respire
  const sx = ox + SUN.x * P;
  const sy = SUN.y * P;
  const glow = scene.add.image(sx, sy, 'vfx_glow').setTint(0xffb060).setBlendMode(Phaser.BlendModes.ADD).setScale(5).setAlpha(0.35).setDepth(-99);
  scene.tweens.add({ targets: glow, alpha: 0.5, scale: 5.4, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  // étoiles qui scintillent
  const rng = seededRng(9);
  for (let k = 0; k < 18; k++) {
    const st = scene.add.image(L + rng() * width, rng() * 150, 'px').setScale(1 + (k % 3) * 0.5).setTint(k % 4 ? 0xd8d8ff : 0xfff3c0).setDepth(-99);
    scene.tweens.add({ targets: st, alpha: 0.15, duration: 600 + rng() * 1400, yoyo: true, repeat: -1, delay: rng() * 2000 });
  }

  // nuages (3 plans)
  const clouds = [
    { key: 'tt_cloud3', x: 140, y: 70, s: 1, v: 0.004, a: 0.75 },
    { key: 'tt_cloud1', x: 560, y: 110, s: 1, v: 0.007, a: 0.9 },
    { key: 'tt_cloud2', x: 820, y: 60, s: 1, v: 0.005, a: 0.8 },
    { key: 'tt_cloud2', x: 330, y: 200, s: 1, v: 0.011, a: 0.95 },
    { key: 'tt_cloud1', x: 980, y: 230, s: 1, v: 0.013, a: 0.95 },
  ].map((c) => ({ ...c, img: scene.add.image(c.x, c.y, c.key).setAlpha(c.a).setScale(c.s).setDepth(-97) }));

  const far = scene.add.tileSprite(L, height - 330, width, 200, 'tt_mount_far').setOrigin(0).setDepth(-96);
  const near = scene.add.tileSprite(L, height - 280, width, 180, 'tt_mount_near').setOrigin(0).setDepth(-95);
  // brume au pied des montagnes
  const mists = [0, 1, 2].map((i) =>
    scene.add.image(200 + i * 330, height - 168 + i * 6, 'vfx_glow').setTint(0xe08aa0).setBlendMode(Phaser.BlendModes.ADD).setScale(9, 0.9).setAlpha(0.22).setDepth(-94),
  );
  const forest = scene.add.tileSprite(L, height - 210, width, 88, 'tt_forest').setOrigin(0).setDepth(-93);

  // oiseaux en V
  const birds = [0, 1, 2, 3].map((i) => {
    const g = scene.add.graphics();
    g.fillStyle(0x1a1236);
    g.fillRect(-4, 0, 3, 1).fillRect(-6, -1, 2, 1).fillRect(1, 0, 3, 1).fillRect(4, -1, 2, 1).fillRect(-1, 1, 2, 1);
    g.setPosition(200 + i * 230, 120 + (i % 2) * 40 + i * 6).setScale(2).setDepth(-92);
    scene.tweens.add({ targets: g, scaleY: 0.6, duration: 220 + i * 30, yoyo: true, repeat: -1 });
    return g;
  });

  const meadow = scene.add.tileSprite(L, height - 168, width, 168, 'tt_meadow').setOrigin(0).setDepth(-90);

  // lucioles
  for (let k = 0; k < 22; k++) {
    const f = scene.add.image(L + rng() * width, height - 150 + rng() * 140, 'vfx_glow').setTint(0xfff0a0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.12 + rng() * 0.08);
    f.setAlpha(0).setDepth(-89);
    scene.tweens.add({ targets: f, alpha: { from: 0, to: 0.9 }, duration: 900 + rng() * 900, yoyo: true, repeat: -1, delay: rng() * 3000 });
    scene.tweens.add({ targets: f, x: f.x + (rng() - 0.5) * 80, y: f.y - 10 - rng() * 30, duration: 3000 + rng() * 3000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // étoile filante de temps en temps
  const shoot = () => {
    const x = 80 + Math.random() * 600;
    const y = 20 + Math.random() * 80;
    const s = scene.add.rectangle(x, y, 26, 2, 0xffffff).setRotation(0.35).setAlpha(0).setDepth(-98);
    scene.tweens.add({ targets: s, x: x + 180, y: y + 66, alpha: { from: 1, to: 0 }, duration: 700, ease: 'Quad.easeIn', onComplete: () => s.destroy() });
  };
  scene.time.addEvent({ delay: 5200, loop: true, callback: shoot });

  const grass = scene.add.tileSprite(L, height - 68, width, 68, 'tt_grass').setOrigin(0).setDepth(-88);

  scene.events.on(Phaser.Scenes.Events.UPDATE, (_t: number, dt: number) => {
    far.tilePositionX += dt * 0.003;
    near.tilePositionX += dt * 0.007;
    forest.tilePositionX += dt * 0.012;
    meadow.tilePositionX += dt * 0.02;
    grass.tilePositionX += dt * 0.045;
    for (const c of clouds) {
      c.img.x -= dt * c.v;
      if (c.img.x < L - c.img.width) c.img.x = R + c.img.width;
    }
    mists.forEach((m) => {
      m.x -= dt * 0.01;
      if (m.x < L - 220) m.x = R + 220;
    });
    birds.forEach((b, i) => {
      b.x -= dt * (0.03 + i * 0.006);
      b.y += Math.sin((b.x + i * 50) / 40) * 0.05;
      if (b.x < L - 20) b.x = R + 20 + i * 60;
    });
  });
  return { horizon: height - 168 };
}
