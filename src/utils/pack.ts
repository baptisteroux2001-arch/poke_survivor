/** Marge autour de chaque dessin (pixels). */
const PAD = 2;

export interface Box {
  w: number;
  h: number;
}

/** Range des rectangles par étagères (du plus haut au plus bas). Renvoie les positions, ou null si ça ne tient pas. */
export function packBoxes(boxes: readonly Box[], width: number, height: number, pad = PAD): { x: number; y: number }[] | null {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b].h - boxes[a].h);
  const out: { x: number; y: number }[] = new Array(boxes.length);
  let x = 0;
  let y = 0;
  let row = 0;
  for (const i of order) {
    const w = boxes[i].w + pad * 2;
    const h = boxes[i].h + pad * 2;
    if (w > width) return null;
    if (x + w > width) {
      x = 0;
      y += row;
      row = 0;
    }
    if (y + h > height) return null;
    out[i] = { x: x + pad, y: y + pad };
    x += w;
    row = Math.max(row, h);
  }
  return out;
}
