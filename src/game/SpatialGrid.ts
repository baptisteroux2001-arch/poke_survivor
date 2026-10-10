interface Positioned {
  x: number;
  y: number;
  active: boolean;
}

/**
 * Grille de partitionnement spatial, reconstruite à chaque frame.
 * Permet de trouver les ennemis proches sans tester tous les couples.
 */
export class SpatialGrid<T extends Positioned> {
  private cells = new Map<number, T[]>();
  private spare: T[][] = [];

  constructor(private readonly cellSize = 48) {}

  private key(cx: number, cy: number): number {
    return (cx + 0x8000) * 0x10000 + (cy + 0x8000);
  }

  clear(): void {
    for (const arr of this.cells.values()) {
      arr.length = 0;
      this.spare.push(arr);
    }
    this.cells.clear();
  }

  insert(obj: T): void {
    const k = this.key(Math.floor(obj.x / this.cellSize), Math.floor(obj.y / this.cellSize));
    let arr = this.cells.get(k);
    if (!arr) {
      arr = this.spare.pop() ?? [];
      this.cells.set(k, arr);
    }
    arr.push(obj);
  }

  /** Appelle `fn` pour chaque objet actif des cases couvrant le cercle. `fn` peut renvoyer true pour arrêter. */
  forEachNear(x: number, y: number, radius: number, fn: (obj: T) => boolean | void): void {
    const s = this.cellSize;
    const x0 = Math.floor((x - radius) / s);
    const x1 = Math.floor((x + radius) / s);
    const y0 = Math.floor((y - radius) / s);
    const y1 = Math.floor((y + radius) / s);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const arr = this.cells.get(this.key(cx, cy));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const o = arr[i];
          if (o.active && fn(o) === true) return;
        }
      }
    }
  }
}
