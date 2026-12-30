import Phaser from 'phaser';
import type { ImpactLook, LeagueBossDef } from '../config/leagueBoss.config';
import { TYPES, type TypeId } from '../config/types.config';
import { projectileTexture, vivid } from './attackFx';
import { fxPalette, FX_SHEETS, loopFx, playFx, type FxKey } from './fx';

/** Impacts des boss de la Ligue : rayon utile du dessin (pixels de la planche) et hauteur du point posé au sol. */
const IMPACT: Record<ImpactLook, { r: number; oy: number }> = {
  fx_blaze: { r: 17, oy: 0.84 },
  fx_geyser: { r: 15, oy: 0.86 },
  fx_spike: { r: 19, oy: 0.86 },
  fx_crystal: { r: 19, oy: 0.86 },
  fx_shade: { r: 17, oy: 0.77 },
  fx_star: { r: 17, oy: 0.5 },
  fx_foliage: { r: 17, oy: 0.5 },
  fx_gale: { r: 17, oy: 0.86 },
  fx_thunder: { r: 15, oy: 0.92 },
};

/** Planches réservées aux boss de la Ligue : inutiles (en gris) dans la planche des autres parties. */
export const BOSS_SHEETS: ReadonlySet<string> = new Set<FxKey>([...(Object.keys(IMPACT) as ImpactLook[]), 'fx_ray']);

/** Couleurs du Jugement d'Arceus : une par plaque. */
export const PLATES = [0xff6a5a, 0xffb040, 0xffe066, 0x6ae08a, 0x62b8ff, 0xc084ff];

/** Impact au sol d'un rayon donné, colorié ; le dessin se pose sur le bas du cercle. */
export function bossImpact(scene: Phaser.Scene, look: ImpactLook, x: number, y: number, r: number, color: number): void {
  const I = IMPACT[look];
  const flat = I.oy === 0.5;
  // derrière le joueur : on voit toujours son Pokémon
  playFx(scene, look, x, y + (flat ? 0 : r * 0.35), { palette: color, scale: r / I.r, originY: I.oy, depth: y - r * 0.5, alpha: 0.95 });
}

/** Rayon : tronçons mis bout à bout (`w` : largeur du rayon), éclat à la sortie. */
export class BossRay {
  private parts: Phaser.GameObjects.Sprite[] = [];
  private halo: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number, angle: number, len: number, private readonly w: number, color: number) {
    const tile = FX_SHEETS.fx_ray.w * (w / 25);
    const n = Math.max(1, Math.round(len / tile));
    for (let i = 0; i < n; i++) {
      const d = ((i + 0.5) * len) / n;
      this.parts.push(loopFx(scene, 'fx_ray', x + Math.cos(angle) * d, y + Math.sin(angle) * d, { palette: color, rotation: angle, scaleX: len / n / FX_SHEETS.fx_ray.w, scaleY: w / 25, depth: 1e7 - 22 }));
    }
    // tous les tronçons montrent la même image : ils se raccordent
    for (const p of this.parts) p.anims.setProgress(0);
    this.halo = scene.add.image(x, y, 'vfx_glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 18);
  }

  /** `k` : ouverture du rayon (0 fermé, 1 plein). */
  open(k: number): void {
    for (const p of this.parts) p.setScale(p.scaleX, (this.w / 25) * k).setAlpha(Math.min(1, 0.4 + k));
    this.halo.setScale((this.w / 20) * k).setAlpha(k);
  }

  destroy(): void {
    for (const p of this.parts) p.destroy();
    this.halo.destroy();
  }
}

/** Projectile colorié du boss. */
export function bossShot(scene: Phaser.Scene, def: LeagueBossDef): string {
  return projectileTexture(scene, def.shape, def.color, true);
}

/** Boss et mini-boss des étapes : à chaque type sa forme de projectile et son impact au sol. */
const TYPE_ART: Record<TypeId, [string, ImpactLook]> = {
  normal: ['star', 'fx_star'], feu: ['wisp', 'fx_blaze'], eau: ['drop', 'fx_geyser'], plante: ['leaf', 'fx_foliage'], electrik: ['spark', 'fx_thunder'], glace: ['shard', 'fx_crystal'],
  combat: ['foe', 'fx_star'], poison: ['toxic', 'fx_shade'], sol: ['rock', 'fx_spike'], vol: ['gust', 'fx_gale'], psy: ['foe', 'fx_star'], insecte: ['dart', 'fx_foliage'], roche: ['rock', 'fx_spike'],
  spectre: ['wisp', 'fx_shade'], dragon: ['orb', 'fx_blaze'], acier: ['blade', 'fx_spike'], tenebres: ['crescent', 'fx_shade'],
};
const typeOf = (color: number): TypeId => (Object.keys(TYPES) as TypeId[]).find((t) => TYPES[t].color === color) ?? 'normal';
export const foeShot = (scene: Phaser.Scene, color: number): string => projectileTexture(scene, TYPE_ART[typeOf(color)][0], color, true);
export const foeImpact = (scene: Phaser.Scene, x: number, y: number, r: number, color: number): void => bossImpact(scene, TYPE_ART[typeOf(color)][1], x, y, r, vivid(color));

/** Bord d'une zone de danger : trait sombre puis trait clair, lisible sur n'importe quel sol (même rouge ou très sombre). */
export function dangerRing(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, a: number): void {
  g.lineStyle(5, 0x14040a, 0.7 * a).strokeCircle(x, y, r);
  g.lineStyle(2, 0xffd6cc, Math.min(1, 0.35 + a)).strokeCircle(x, y, r);
}

/** Dessins dont ce boss a besoin : préparés avant le combat (rien à colorier pendant) et réunis dans la planche. */
export function leagueTextures(scene: Phaser.Scene, def: LeagueBossDef): string[] {
  const beats = def.beats(4);
  const out = [fxPalette(scene, def.look, def.color), bossShot(scene, def)];
  const need = (key: FxKey, color = def.color) => out.push(fxPalette(scene, key, color));
  for (const b of beats) {
    if (b.do === 'lanes') need('fx_ray');
    if (b.do === 'tornado') need('fx_gale');
    if (b.do === 'tide') need('fx_geyser');
    if (b.do === 'pools') need('fx_flame');
    if ('fall' in b && b.fall) need('fx_meteor');
    if (b.do === 'rain' && b.rainbow) {
      for (const c of PLATES) {
        need(def.look, c);
        need('fx_meteor', c);
      }
    }
  }
  return out;
}

