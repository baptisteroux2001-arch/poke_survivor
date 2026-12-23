import Phaser from 'phaser';

/**
 * Effets d'attaque en pixel art (public/sprites/fx/, dessinés par scripts/dessiner-effets.py).
 * Les planches sont claires : on les teinte avec la couleur du type de l'attaque.
 */
export const FX_SHEETS = {
  fx_explosion: { frames: 6, w: 32, h: 32, fps: 18 },
  fx_bolt: { frames: 3, w: 16, h: 64, fps: 20 },
  fx_meteor: { frames: 2, w: 32, h: 32, fps: 10 },
  fx_ring: { frames: 2, w: 64, h: 64, fps: 10 },
  fx_aura: { frames: 2, w: 64, h: 64, fps: 4 },
  fx_flame: { frames: 4, w: 12, h: 18, fps: 12 },
  fx_puddle: { frames: 3, w: 32, h: 32, fps: 5 },
  fx_slash: { frames: 4, w: 48, h: 48, fps: 28 },
  fx_beam: { frames: 4, w: 32, h: 16, fps: 16 },
  fx_wave: { frames: 4, w: 64, h: 24, fps: 10 },
  fx_target: { frames: 4, w: 32, h: 32, fps: 8 },
  fx_puff: { frames: 4, w: 16, h: 16, fps: 14 },
} as const;

export type FxKey = keyof typeof FX_SHEETS;

/** À appeler dans le preload de BootScene. */
export function preloadFx(scene: Phaser.Scene, resolve: (path: string) => string): void {
  for (const [key, s] of Object.entries(FX_SHEETS)) {
    scene.load.spritesheet(key, resolve(`sprites/fx/${key}.png`), { frameWidth: s.w, frameHeight: s.h });
  }
}

/** À appeler dans le create de BootScene : une animation par planche (`<clé>_anim`). */
export function createFxAnims(scene: Phaser.Scene): void {
  for (const [key, s] of Object.entries(FX_SHEETS)) {
    if (!scene.textures.exists(key) || scene.anims.exists(`${key}_anim`)) continue;
    scene.anims.create({ key: `${key}_anim`, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: s.frames - 1 }), frameRate: s.fps, repeat: 0 });
  }
}

export interface FxOptions {
  tint?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  depth?: number;
  alpha?: number;
  /** Lumineux (fusion additive). */
  glow?: boolean;
  /** Vitesse de l'animation (1 = normale). */
  speed?: number;
  originX?: number;
  originY?: number;
}

function make(scene: Phaser.Scene, key: FxKey, x: number, y: number, o: FxOptions): Phaser.GameObjects.Sprite {
  const s = scene.add.sprite(x, y, key, 0);
  s.setOrigin(o.originX ?? 0.5, o.originY ?? 0.5);
  if (o.tint !== undefined) s.setTint(o.tint);
  s.setScale(o.scaleX ?? o.scale ?? 1, o.scaleY ?? o.scale ?? 1);
  if (o.rotation) s.setRotation(o.rotation);
  // effets lumineux et normaux sur deux niveaux séparés (voir SHOT_DEPTH dans attackFx.ts)
  s.setDepth(o.depth ?? (o.glow ? 1e7 - 20 : 1e7 - 21)).setAlpha(o.alpha ?? 1);
  if (o.glow) s.setBlendMode(Phaser.BlendModes.ADD);
  return s;
}

/** Joue l'animation une fois puis supprime le sprite. */
export function playFx(scene: Phaser.Scene, key: FxKey, x: number, y: number, o: FxOptions = {}): Phaser.GameObjects.Sprite {
  const s = make(scene, key, x, y, o);
  s.play({ key: `${key}_anim`, frameRate: FX_SHEETS[key].fps * (o.speed ?? 1) });
  s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
  return s;
}

/** Sprite qui joue l'animation en boucle (à détruire soi-même). */
export function loopFx(scene: Phaser.Scene, key: FxKey, x: number, y: number, o: FxOptions = {}): Phaser.GameObjects.Sprite {
  const s = make(scene, key, x, y, o);
  s.play({ key: `${key}_anim`, repeat: -1, frameRate: FX_SHEETS[key].fps * (o.speed ?? 1), startFrame: Phaser.Math.Between(0, FX_SHEETS[key].frames - 1) });
  return s;
}
