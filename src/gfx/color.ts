/** Petites aides de couleur (entiers 0xRRGGBB). */
export function shade(color: number, factor: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(factor >= 1 ? c + (255 - c) * (factor - 1) : c * factor)));
  return (f(r) << 16) | (f(g) << 8) | f(b);
}

export function toCss(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}
