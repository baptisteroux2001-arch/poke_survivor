import Phaser from 'phaser';
import { SHINY_COLORS } from '../config/shiny.data';
import { save } from '../meta/save';
import { creatureKey, hasPokemonSprite } from './textures';

/** Couleurs du dessin → couleurs shiny, décodées à la première utilisation. */
const decoded = new Map<string, Map<number, number>>();

function colorMap(id: string): Map<number, number> {
  let m = decoded.get(id);
  if (!m) {
    m = new Map();
    const s = SHINY_COLORS[id] ?? '';
    for (let i = 0; i + 12 <= s.length; i += 12) m.set(parseInt(s.slice(i, i + 6), 16), parseInt(s.slice(i + 6, i + 12), 16));
    decoded.set(id, m);
  }
  return m;
}

/** Le Pokémon a une version shiny dessinée (un sprite et ses couleurs shiny). */
export function hasShiny(id: string): boolean {
  return hasPokemonSprite(id) && !!SHINY_COLORS[id];
}

/** Texture shiny d'un Pokémon, créée à la demande à partir de son sprite normal (couleurs remplacées). */
export function shinyKey(scene: Phaser.Scene, id: string): string {
  const base = creatureKey(id);
  if (!hasShiny(id)) return base;
  const key = `${base}_shiny`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get(base).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const m = colorMap(id);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const to = m.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    if (to === undefined) continue;
    d[i] = (to >> 16) & 255;
    d[i + 1] = (to >> 8) & 255;
    d[i + 2] = to & 255;
  }
  ctx.putImageData(img, 0, 0);
  scene.textures.addCanvas(key, c);
  return key;
}

/** Texture d'un Pokémon du joueur : shiny s'il l'a obtenu et l'a choisi en shiny. */
export function ownedKey(scene: Phaser.Scene, id: string): string {
  return save.shinyOn(id) ? shinyKey(scene, id) : creatureKey(id);
}

/**
 * Scintillement shiny : petites étoiles qui apparaissent et s'éteignent sur un Pokémon, de temps en temps.
 * S'arrête tout seul quand l'image est détruite (et reste discret tant qu'elle est cachée).
 */
export function shinySparkle(scene: Phaser.Scene, target: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, opts: { every?: number; burst?: number; depth?: number } = {}): Phaser.Time.TimerEvent {
  const ev = scene.time.addEvent({
    delay: opts.every ?? 700,
    loop: true,
    callback: () => {
      if (!target.scene) {
        ev.remove();
        return;
      }
      if (!target.active || !target.visible) return;
      const b = target.getBounds();
      for (let k = 0; k < (opts.burst ?? 2); k++) {
        const x = Phaser.Math.FloatBetween(b.left + b.width * 0.1, b.right - b.width * 0.1);
        const y = Phaser.Math.FloatBetween(b.top + b.height * 0.1, b.bottom - b.height * 0.15);
        const star = scene.add
          .text(x, y, '✦', { fontFamily: 'sans-serif', fontSize: `${Phaser.Math.Between(11, 17)}px`, color: Math.random() < 0.5 ? '#fff6b0' : '#ffffff', stroke: '#c08a00', strokeThickness: 2 })
          .setOrigin(0.5)
          .setDepth(opts.depth ?? target.depth + 1)
          .setScale(0.2);
        // dans un conteneur (Pokédex, cartes) : l'étoile y va aussi
        if (target.parentContainer) {
          const m = target.parentContainer.getWorldTransformMatrix();
          const local = m.applyInverse(x, y);
          star.setPosition(local.x, local.y);
          target.parentContainer.add(star);
        }
        scene.tweens.add({ targets: star, scale: 1, angle: 90, duration: 260, yoyo: true, hold: 120, ease: 'Sine.easeOut', delay: k * 140, onComplete: () => star.destroy() });
      }
    },
  });
  return ev;
}

/**
 * Motif holographique (à répéter) : une bande arc-en-ciel en diagonale avec un reflet blanc au milieu, puis du noir
 * (rien, en mode ADD) jusqu'à la bande suivante. Le motif ne dépend que de x + y, donc il se répète en x et en y ;
 * la période est plus longue que la diagonale d'une carte : le reflet balaie la carte puis disparaît un moment.
 */
export const HOLO_T = 768;

export function holoTexture(scene: Phaser.Scene): string {
  const key = 'holo_shiny';
  if (scene.textures.exists(key)) return key;
  const T = HOLO_T;
  // couleur de chaque diagonale (bande centrée sur T / 2, large d'une cinquantaine de pixels)
  const diag: number[][] = [];
  for (let u = 0; u < T; u++) {
    const d = u - T / 2;
    const glare = Math.exp(-((d / 6) ** 2));
    const k = Math.exp(-((d / 24) ** 2)) * 0.9 + 0.1 * glare;
    const rgb = Phaser.Display.Color.HSVToRGB(Phaser.Math.Clamp(d / 64 + 0.5, 0, 1) * 0.85, 0.8, 1) as Phaser.Types.Display.ColorObject;
    diag.push([rgb.r, rgb.g, rgb.b].map((v) => Math.min(255, Math.round(v * k + 255 * glare * 0.5))));
  }
  const c = document.createElement('canvas');
  c.width = c.height = T;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      // gros pixels (2×2) comme le reste du jeu
      const col = diag[(((x >> 1) + (y >> 1)) * 2) % T];
      const i = (y * T + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  scene.textures.addCanvas(key, c);
  return key;
}

/**
 * Fait balayer le reflet holographique sur un calque (tileSprite de `holoTexture`) : la bande entre par le coin
 * haut-gauche, traverse et sort en bas à droite, puis reste hors du calque jusqu'au passage suivant.
 */
export function holoSweep(scene: Phaser.Scene, layer: Phaser.GameObjects.TileSprite, duration = 2800): Phaser.Tweens.Tween {
  // la bande est sur la diagonale x + y = T/2 - tilePositionX : on part juste avant le coin (x + y = -40)
  const start = HOLO_T / 2 + 40;
  return scene.tweens.add({ targets: layer, tilePositionX: { from: start, to: start - HOLO_T }, duration, repeat: -1 });
}
