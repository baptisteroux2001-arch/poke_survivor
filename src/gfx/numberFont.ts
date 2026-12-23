import Phaser from 'phaser';
import { FONT } from '../ui/text';
import { RES } from '../ui/view';

/**
 * Chiffres des dégâts, dessinés une seule fois par style (couleur et taille) dans une petite planche.
 * Un texte normal est redessiné puis renvoyé à la carte graphique à chaque coup porté : beaucoup trop lent
 * quand des centaines d'ennemis sont touchés.
 */
export type NumberKind = 'normal' | 'fort' | 'faible' | 'crit' | 'player' | 'heal' | 'dot';

export const NUMBER_STYLES: Record<NumberKind, { color: string; size: number }> = {
  normal: { color: '#ffffff', size: 14 },
  fort: { color: '#ffa040', size: 17 },
  faible: { color: '#a8a8b0', size: 12 },
  crit: { color: '#ffe94a', size: 20 },
  player: { color: '#ff5252', size: 16 },
  heal: { color: '#69f08a', size: 15 },
  dot: { color: '#d9c2ff', size: 11 },
};
const KINDS = Object.keys(NUMBER_STYLES) as NumberKind[];
const CHARS = '0123456789+!-.';
const STROKE = 3;
export const NUMBER_TEXTURE = 'chiffres_degats';
export const numberFontKey = (kind: NumberKind): string => `chiffres_${kind}`;

interface Glyph {
  x: number;
  y: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  xOffset: number;
  yOffset: number;
  xAdvance: number;
  data: object;
  kerning: object;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/** Peut s'écrire avec les chiffres pré-dessinés. */
export function isNumberText(s: string): boolean {
  for (const c of s) if (!CHARS.includes(c)) return false;
  return true;
}

/** Dessine les chiffres (à refaire à chaque partie : la police peut finir de charger après la première). */
export function drawNumberFont(scene: Phaser.Scene): void {
  const W = 512;
  const probe = document.createElement('canvas').getContext('2d')!;
  const fontOf = (k: NumberKind) => `bold ${NUMBER_STYLES[k].size * RES}px ${FONT}`;
  const edge = STROKE * RES;
  // mise en place
  const fonts = new Map<NumberKind, Record<number, Glyph>>();
  let x = 0;
  let y = 0;
  for (const k of KINDS) {
    probe.font = fontOf(k);
    const h = Math.ceil(NUMBER_STYLES[k].size * RES * 1.25 + edge);
    const chars: Record<number, Glyph> = {};
    for (const c of CHARS) {
      const adv = probe.measureText(c).width;
      const w = Math.ceil(adv + edge) + 2;
      if (x + w > W) {
        x = 0;
        y += h + 2;
      }
      chars[c.charCodeAt(0)] = { x, y, width: w, height: h, centerX: Math.floor(w / 2), centerY: Math.floor(h / 2), xOffset: 0, yOffset: 0, xAdvance: adv, data: {}, kerning: {}, u0: 0, v0: 0, u1: 0, v1: 0 };
      x += w + 1;
    }
    fonts.set(k, chars);
    x = 0;
    y += h + 2;
  }

  const tex = scene.textures.exists(NUMBER_TEXTURE) ? (scene.textures.get(NUMBER_TEXTURE) as Phaser.Textures.CanvasTexture) : scene.textures.createCanvas(NUMBER_TEXTURE, W, y);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, W, tex.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = edge;
  ctx.strokeStyle = '#10121a';
  for (const [k, chars] of fonts) {
    ctx.font = fontOf(k);
    ctx.fillStyle = NUMBER_STYLES[k].color;
    for (const c of CHARS) {
      const g = chars[c.charCodeAt(0)];
      ctx.strokeText(c, g.x + g.width / 2, g.y + g.height / 2);
      ctx.fillText(c, g.x + g.width / 2, g.y + g.height / 2);
    }
    const size = NUMBER_STYLES[k].size * RES;
    scene.cache.bitmapFont.add(numberFontKey(k), { data: { font: numberFontKey(k), size, lineHeight: chars[48].height, retroFont: false, chars }, texture: NUMBER_TEXTURE, frame: null });
  }
  tex.refresh();
  placeNumberFont(scene);
}

/** Recalcule la place des chiffres dans leur image (à appeler quand elle a été déplacée dans la planche). */
export function placeNumberFont(scene: Phaser.Scene): void {
  const f = scene.textures.getFrame(NUMBER_TEXTURE);
  if (!f) return;
  const W = f.source.width;
  const H = f.source.height;
  for (const k of KINDS) {
    const entry = scene.cache.bitmapFont.get(numberFontKey(k)) as { data: { chars: Record<number, Glyph> } } | undefined;
    if (!entry) continue;
    for (const g of Object.values(entry.data.chars)) {
      g.u0 = (f.cutX + g.x) / W;
      g.v0 = (f.cutY + g.y) / H;
      g.u1 = (f.cutX + g.x + g.width) / W;
      g.v1 = (f.cutY + g.y + g.height) / H;
    }
  }
}
