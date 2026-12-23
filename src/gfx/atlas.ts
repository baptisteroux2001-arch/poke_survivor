import Phaser from 'phaser';
import { packBoxes } from '../utils/pack';

/**
 * Planche unique de la partie : au lancement, tous les petits dessins affichés en jeu (Pokémon sauvages de la carte,
 * gemmes, projectiles, effets, chiffres…) sont recopiés dans une seule grande image.
 * La carte graphique peut alors dessiner des centaines d'objets en un seul envoi, au lieu d'un envoi à chaque
 * changement d'image : c'est ce qui faisait chuter les images par seconde sur téléphone avec beaucoup d'ennemis.
 *
 * Rien ne change pour le reste du code : les textures gardent leur nom, seules leurs images (« frames ») pointent
 * vers la planche. À la partie suivante, elles sont remises en place et la planche est refaite pour la nouvelle carte.
 */
/** Tailles essayées, de la plus petite à la plus grande. */
const SIZES: [number, number][] = [
  [1024, 512],
  [1024, 1024],
  [2048, 1024],
  [2048, 2048],
];

interface Moved {
  frame: Phaser.Textures.Frame;
  source: Phaser.Textures.TextureSource;
  x: number;
  y: number;
}
let moved: Moved[] = [];
let current = '';
let serial = 0;

/** Remet chaque texture sur sa propre image. */
function restore(): void {
  for (const m of moved) {
    if (!m.frame.texture) continue; // texture supprimée entre-temps
    m.frame.source = m.source;
    m.frame.cutX = m.x;
    m.frame.cutY = m.y;
    m.frame.updateUVs();
  }
  moved = [];
}

/** (Re)fait la planche avec ces textures. Celles qui n'existent pas sont ignorées. */
export function buildAtlas(scene: Phaser.Scene, keys: Iterable<string>): void {
  const tm = scene.textures;
  restore();
  if (current && tm.exists(current)) tm.remove(current);
  current = '';
  if (scene.game.renderer.type !== Phaser.WEBGL) return;

  const list = [...new Set(keys)].filter((k) => tm.exists(k)).map((k) => tm.get(k));
  const boxes = list.map((t) => ({ w: t.source[0].width, h: t.source[0].height }));
  let spots: { x: number; y: number }[] | null = null;
  let size = SIZES[0];
  for (size of SIZES) if ((spots = packBoxes(boxes, size[0], size[1]))) break;
  // trop grand (ne devrait pas arriver) : chaque texture garde son image, le jeu marche comme avant
  if (!spots) return;

  const key = `planche_${++serial}`;
  const tex = tm.createCanvas(key, size[0], size[1]);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  list.forEach((t, i) => {
    const img = t.source[0].image as HTMLImageElement | HTMLCanvasElement;
    const { x, y } = spots[i];
    const { w, h } = boxes[i];
    ctx.drawImage(img, x, y);
    // bords prolongés d'un pixel : pas de liseré transparent quand le dessin est tourné ou agrandi
    ctx.drawImage(img, 0, 0, w, 1, x, y - 1, w, 1);
    ctx.drawImage(img, 0, h - 1, w, 1, x, y + h, w, 1);
    ctx.drawImage(img, 0, 0, 1, h, x - 1, y, 1, h);
    ctx.drawImage(img, w - 1, 0, 1, h, x + w, y, 1, h);
  });
  tex.refresh();
  current = key;

  const sheet = tex.source[0];
  list.forEach((t, i) => {
    for (const frame of Object.values(t.frames) as Phaser.Textures.Frame[]) {
      moved.push({ frame, source: frame.source, x: frame.cutX, y: frame.cutY });
      frame.source = sheet;
      frame.cutX += spots[i].x;
      frame.cutY += spots[i].y;
      frame.updateUVs();
    }
  });
}
