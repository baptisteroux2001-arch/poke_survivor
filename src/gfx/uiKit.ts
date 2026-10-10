import Phaser from 'phaser';
import { toCss } from './color';

/**
 * Kit d'interface pixel art, dessiné au démarrage (pas de fichier) :
 * fenêtres façon jeux Pokémon GBA, boutons Poké Ball, puces, cases, barres de PV.
 * Tout est dessiné avec des « gros pixels » de P×P pour garder un rendu rétro net.
 * Les éléments sont utilisés en NineSlice : les coins restent intacts à toutes les tailles.
 */
export const P = 2;

export const UI = {
  /** Palette commune de l'interface. */
  ink: 0x0b0e16,
  night: 0x141a2a,
  panel: 0x1d2436,
  panelHi: 0x283150,
  frame: 0xe6ecf6,
  frameIn: 0x5b6fa6,
  cream: 0xf8f6ea,
  creamBorder: 0x6f8fc8,
  red: 0xe53935,
  redDark: 0xb71c1c,
  blue: 0x3b6fd8,
  gold: 0xffcb05,
  goldDark: 0xc79100,
  text: '#f4f6fb',
  textDim: '#9aa6c4',
  textDark: '#25304a',
};

/** Tailles des coins (en pixels écran) pour les NineSlice. */
export const SLICE = { panel: 12, light: 12, btn: 10, card: 12, chip: 8, slot: 8, hp: { left: 26, right: 6 } };

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, color: number, x: number, y: number, w = 1, h = 1): void {
  ctx.fillStyle = toCss(color);
  ctx.fillRect(x * P, y * P, w * P, h * P);
}

/**
 * Cadre arrondi « en escalier » : couches de couleurs de l'extérieur vers l'intérieur, puis remplissage.
 * `cut` = nombre de pixels coupés dans les coins (arrondi).
 */
function frame(ctx: Ctx, w: number, h: number, layers: number[], fill: number | ((y: number) => number), cut = 2): void {
  const inside = (x: number, y: number, inset: number): boolean => {
    const c = Math.max(0, cut - inset);
    const lx = x - inset;
    const ly = y - inset;
    const rw = w - inset * 2;
    const rh = h - inset * 2;
    if (lx < 0 || ly < 0 || lx >= rw || ly >= rh) return false;
    const dx = Math.min(lx, rw - 1 - lx);
    const dy = Math.min(ly, rh - 1 - ly);
    return dx + dy >= c;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let color = -1;
      for (let k = 0; k <= layers.length; k++) {
        if (!inside(x, y, k)) break;
        color = k < layers.length ? layers[k] : typeof fill === 'function' ? fill(y) : fill;
      }
      if (color >= 0) px(ctx, color, x, y);
    }
  }
}

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w * P, h * P);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

export function generateUiKit(scene: Phaser.Scene): void {
  // Fenêtre sombre (menus, fiches) : contour noir, liseré clair, liseré bleu, fond nuit
  canvas(scene, 'ui_panel', 18, 18, (ctx) => {
    frame(ctx, 18, 18, [UI.ink, UI.frame, UI.frameIn], (y) => (y < 4 ? UI.panelHi : UI.panel), 3);
  });
  // Fenêtre claire façon boîte de dialogue Pokémon
  canvas(scene, 'ui_light', 18, 18, (ctx) => {
    frame(ctx, 18, 18, [0x2b3550, UI.creamBorder, 0xb9cdee], UI.cream, 3);
  });
  // Carte neutre (gris) : teintée avec la couleur du type ou de la rareté
  canvas(scene, 'ui_card', 18, 18, (ctx) => {
    frame(ctx, 18, 18, [0x101010, 0xffffff, 0x8a8a8a], (y) => (y < 4 ? 0x3a3a3a : 0x2c2c2c), 3);
  });
  // Case d'objet / d'attaque du HUD (teintée)
  canvas(scene, 'ui_slot', 12, 12, (ctx) => {
    frame(ctx, 12, 12, [0x101010, 0xffffff], (y) => (y < 3 ? 0x343434 : 0x242424), 2);
  });
  // Puce (filtres) : pilule teintée
  canvas(scene, 'ui_chip', 12, 10, (ctx) => {
    frame(ctx, 12, 10, [0x101010, 0xffffff], (y) => (y < 4 ? 0x5a5a5a : 0x464646), 3);
  });
  canvas(scene, 'ui_chip_on', 12, 10, (ctx) => {
    frame(ctx, 12, 10, [0x101010, 0xffffff], (y) => (y < 4 ? 0xffffff : 0xdcdcdc), 3);
  });

  // Boutons Poké Ball : rouge (principal), bleu (secondaire), doré (spécial). 3 états : normal, survol, appuyé.
  const buttons: [string, number, number, number, number][] = [
    ['red', 0xff6b5e, 0xe53935, 0xb71c1c, 0x6d0f12],
    ['blue', 0x7fa8ff, 0x3b6fd8, 0x274e9e, 0x142a57],
    ['gold', 0xfff0a0, 0xffcb05, 0xd29a00, 0x6e4c00],
    ['dark', 0x56627f, 0x343d55, 0x262d40, 0x0f131d],
  ];
  for (const [name, hi, mid, low, shadow] of buttons) {
    for (const state of ['', '_hover', '_down'] as const) {
      const lift = state === '_down' ? 0 : 2;
      const boost = state === '_hover' ? 1.12 : 1;
      const k = (c: number) => (boost === 1 ? c : brighten(c, boost));
      canvas(scene, `ui_btn_${name}${state}`, 16, 14, (ctx) => {
        // ombre portée
        if (lift) frame(ctx, 16, 14, [UI.ink], shadow, 3);
        const body = document.createElement('canvas');
        body.width = 16 * P;
        body.height = (14 - lift) * P;
        const b = body.getContext('2d')!;
        frame(b, 16, 14 - lift, [UI.ink, k(hi)], (y) => (y < 4 ? k(hi) : y < (14 - lift) / 2 + 1 ? k(mid) : k(low)), 3);
        // reflet
        b.fillStyle = 'rgba(255,255,255,0.35)';
        b.fillRect(3 * P, 2 * P, 6 * P, P);
        ctx.drawImage(body, 0, state === '_down' ? 2 * P : 0);
      });
    }
  }

  // Barre de PV façon combat Pokémon : étiquette « PV » ambre à gauche, rainure sombre
  canvas(scene, 'ui_hp', 30, 9, (ctx) => {
    frame(ctx, 30, 9, [UI.ink, 0x5c6a8c], 0x242b3f, 2);
    frame(ctx, 13, 9, [UI.ink, 0xfff1b8], (y) => (y < 4 ? 0xf8c040 : 0xe0a020), 2);
  });
}

function brighten(c: number, f: number): number {
  const r = Math.min(255, ((c >> 16) & 255) * f);
  const g = Math.min(255, ((c >> 8) & 255) * f);
  const b = Math.min(255, (c & 255) * f);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

export type PanelStyle = 'panel' | 'light' | 'card';

/** Fenêtre pixel art redimensionnable (origine en haut à gauche). */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, style: PanelStyle = 'panel', tint?: number): Phaser.GameObjects.NineSlice {
  const key = style === 'light' ? 'ui_light' : style === 'card' ? 'ui_card' : 'ui_panel';
  const c = SLICE.panel;
  const ns = scene.add.nineslice(x, y, key, undefined, w, h, c, c, c, c).setOrigin(0);
  if (tint !== undefined) ns.setTint(tint);
  return ns;
}

/** Couleur de remplissage d'une barre de PV selon le ratio (vert, jaune, rouge). */
export function hpColor(ratio: number): number {
  return ratio > 0.5 ? 0x48d058 : ratio > 0.2 ? 0xf8c828 : 0xf04030;
}

/**
 * Dessine une barre façon Pokémon dans un Graphics : remplissage + reflet en haut, sans flou.
 * (x, y, w, h) = la rainure intérieure.
 */
export function drawBarFill(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, ratio: number, color: number): void {
  const fw = Math.round(w * Phaser.Math.Clamp(ratio, 0, 1));
  if (fw <= 0) return;
  g.fillStyle(color).fillRect(x, y, fw, h);
  g.fillStyle(0xffffff, 0.35).fillRect(x, y, fw, Math.max(1, Math.floor(h / 3)));
  g.fillStyle(0x000000, 0.18).fillRect(x, y + h - P, fw, P);
}
