import Phaser from 'phaser';

export interface OutlineStyle {
  /** Contour collé à la silhouette (pixels de la texture). */
  color: number;
  width: number;
  /** Liseré extérieur optionnel, pour détacher le Pokémon d'un sol sombre. */
  rim?: { color: number; alpha: number; width: number };
}

/** Marge ajoutée autour de chaque texture contournée (pixels), pour garder la bonne zone de contact. */
export const outlineMargin = new Map<string, number>();

/**
 * Crée (une seule fois) une copie de la texture `src` entourée d'un contour, et renvoie sa clé.
 * Sert à rendre les Pokémon sauvages lisibles sur tous les sols, quelle que soit leur couleur.
 */
export function outlinedTexture(scene: Phaser.Scene, src: string, key: string, style: OutlineStyle): string {
  if (scene.textures.exists(key)) return key;
  if (!scene.textures.exists(src)) return src;
  const img = scene.textures.get(src).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const w = img.width;
  const h = img.height;
  const m = style.width + (style.rim?.width ?? 0);
  const W = w + m * 2;
  const H = h + m * 2;

  // masque de la silhouette
  const tmp = document.createElement('canvas');
  tmp.width = W;
  tmp.height = H;
  const tctx = tmp.getContext('2d')!;
  tctx.drawImage(img, m, m);
  const data = tctx.getImageData(0, 0, W, H).data;
  const solid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) solid[i] = data[i * 4 + 3] > 100 ? 1 : 0;

  // distance (en anneaux) de chaque pixel vide à la silhouette, jusqu'à m
  const dist = new Uint8Array(W * H).fill(255);
  for (let i = 0; i < W * H; i++) if (solid[i]) dist[i] = 0;
  for (let ring = 1; ring <= m; ring++) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (dist[i] !== 255) continue;
        const near =
          (x > 0 && dist[i - 1] === ring - 1) ||
          (x < W - 1 && dist[i + 1] === ring - 1) ||
          (y > 0 && dist[i - W] === ring - 1) ||
          (y < H - 1 && dist[i + W] === ring - 1) ||
          (ring > 1 && x > 0 && y > 0 && dist[i - W - 1] === ring - 1) ||
          (ring > 1 && x < W - 1 && y > 0 && dist[i - W + 1] === ring - 1) ||
          (ring > 1 && x > 0 && y < H - 1 && dist[i + W - 1] === ring - 1) ||
          (ring > 1 && x < W - 1 && y < H - 1 && dist[i + W + 1] === ring - 1);
        if (near) dist[i] = ring;
      }
    }
  }

  const tex = scene.textures.createCanvas(key, W, H);
  if (!tex) return src;
  outlineMargin.set(key, m);
  const ctx = tex.getContext();
  const out = ctx.createImageData(W, H);
  const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const oc = rgb(style.color);
  const rc = style.rim ? rgb(style.rim.color) : null;
  for (let i = 0; i < W * H; i++) {
    const d = dist[i];
    if (d === 0 || d === 255) continue;
    const o = i * 4;
    if (d <= style.width) {
      out.data.set([oc[0], oc[1], oc[2], 255], o);
    } else if (rc && style.rim) {
      out.data.set([rc[0], rc[1], rc[2], Math.round(style.rim.alpha * 255)], o);
    }
  }
  ctx.putImageData(out, 0, 0);
  ctx.drawImage(img, m, m);
  tex.refresh();
  return key;
}
