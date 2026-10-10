/**
 * Les sprites fournis sont des captures d'un éditeur de pixel art : chaque pixel
 * du dessin est un bloc de N×N, et le « fond » est la grille de l'éditeur
 * (blanc / gris clair), sans aucune transparence.
 *
 * `extractFromEditorGrid` retrouve le sprite d'origine, sans perte : un bloc d'une
 * seule couleur devient un pixel, un bloc qui contient la grille devient transparent.
 * Le fichier n'est jamais modifié : la conversion est faite au chargement du jeu.
 * Une image qui a déjà de la transparence est utilisée telle quelle.
 */

export interface GridSettings {
  /** Taille d'un pixel du dessin dans la capture. */
  block: number;
  /** Couleurs de la grille de l'éditeur (0xRRGGBB). */
  gridColors: readonly number[];
}

export type GridResult =
  | { kind: 'transparent' } // image déjà correcte
  | { kind: 'converted'; canvas: HTMLCanvasElement }
  | { kind: 'unknown' }; // ni transparente, ni au format grille : à signaler

export function extractFromEditorGrid(source: CanvasImageSource & { width: number; height: number }, settings: GridSettings): GridResult {
  const { width: w, height: h } = source;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;

  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return { kind: 'transparent' };

  const B = settings.block;
  if (w % B !== 0 || h % B !== 0) return { kind: 'unknown' };
  const grid = new Set(settings.gridColors);
  const nw = w / B;
  const nh = h / B;
  const out = document.createElement('canvas');
  const octx = out.getContext('2d')!;
  const pixels = new Uint8ClampedArray(nw * nh * 4);
  let minX = nw;
  let minY = nh;
  let maxX = -1;
  let maxY = -1;

  for (let by = 0; by < nh; by++) {
    for (let bx = 0; bx < nw; bx++) {
      const first = ((by * B) * w + bx * B) * 4;
      const r = data[first];
      const g = data[first + 1];
      const b = data[first + 2];
      let uniform = true;
      let onlyGrid = true;
      for (let y = by * B; y < by * B + B; y++) {
        for (let x = bx * B; x < bx * B + B; x++) {
          const i = (y * w + x) * 4;
          if (data[i] !== r || data[i + 1] !== g || data[i + 2] !== b) uniform = false;
          if (!grid.has((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])) onlyGrid = false;
        }
      }
      if (uniform) {
        const o = (by * nw + bx) * 4;
        pixels[o] = r;
        pixels[o + 1] = g;
        pixels[o + 2] = b;
        pixels[o + 3] = 255;
        if (bx < minX) minX = bx;
        if (by < minY) minY = by;
        if (bx > maxX) maxX = bx;
        if (by > maxY) maxY = by;
      } else if (!onlyGrid) {
        return { kind: 'unknown' }; // bloc mélangé qui n'est pas la grille : pas ce format
      }
    }
  }
  if (maxX < 0) return { kind: 'unknown' };

  // recadrage au plus près du dessin
  const full = document.createElement('canvas');
  full.width = nw;
  full.height = nh;
  full.getContext('2d')!.putImageData(new ImageData(pixels, nw, nh), 0, 0);
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  octx.drawImage(full, -minX, -minY);
  return { kind: 'converted', canvas: out };
}
