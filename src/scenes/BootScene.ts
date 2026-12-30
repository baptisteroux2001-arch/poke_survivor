import Phaser from 'phaser';
import { BONUSES, ATTACKS, ITEMS, type ItemDef } from '../config/augments.config';
import { ENEMIES, type EnemyId } from '../config/enemies.config';
import { GAME } from '../config/game.config';
import { RARITIES } from '../config/rarities.config';
import { ROSTER } from '../config/roster';
import { TYPES } from '../config/types.config';
import { shade } from '../gfx/color';
import { extractFromEditorGrid } from '../gfx/pixelGrid';
import { generateCommonTextures, generateCreatureTexture } from '../gfx/placeholders';
import { hasPokemonSprite, registerCustomSprite, registerPokemonSprite } from '../gfx/textures';
import { label } from '../ui/text';
import { createFxAnims, FX_SHEETS, fxRes, preloadFx } from '../gfx/fx';
import { generateUiKit } from '../gfx/uiKit';
import { generateBackdrops } from '../gfx/backdrops';
import { generateMapTextures } from '../gfx/maps';
import { generateBadges } from '../gfx/badges';
import { generateEmblems } from '../gfx/emblems';
import { installNeo, neoSlot, preloadNeo } from '../gfx/neo';
import { generateTrophies } from '../gfx/trophies';
import { setupView, VIEW } from '../ui/view';

/** Version Artifact : les sprites sont intégrés à la page (chemin → data URI). */
declare global {
  interface Window {
    __SPRITES__?: Record<string, string>;
  }
}

/**
 * Charge les sprites des Pokémon (public/sprites/pokemon/), les convertit si besoin,
 * et génère un placeholder pour ce qui n'a pas d'image.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    setupView(this);
    const { width, height } = VIEW;
    const text = label(this, width / 2, height / 2, 'Chargement…', 20).setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (v: number) => text.setText(`Chargement… ${Math.round(v * 100)} %`));

    // Images personnalisées optionnelles public/sprites/<id>.png (liste servie par Vite)
    this.load.once('filecomplete-json-spritesManifest', (_key: string, _type: string, files: unknown) => {
      if (!Array.isArray(files)) return;
      for (const file of files) {
        if (typeof file === 'string') this.load.image(`sprite_${file.replace(/\.png$/i, '')}`, `sprites/${file}`);
      }
    });
    if (import.meta.env.VITE_SANS_SPRITES !== '1') this.load.json('spritesManifest', 'sprites/manifest.json');

    for (const p of ROSTER) {
      if (p.sprite) this.load.image(`src_${p.id}`, window.__SPRITES__?.[p.sprite] ?? p.sprite);
    }
    // Icônes des attaques (et de leurs évolutions max)
    for (const id of Object.keys(ATTACKS)) {
      const path = `sprites/attacks/${id}.png`;
      this.load.image(`atk_${id}`, window.__SPRITES__?.[path] ?? path);
    }
    // Icônes des objets (et de leurs évolutions max) et des bonus de level-up (potions…)
    const itemIcons = new Set<string>();
    for (const it of Object.values(ITEMS) as ItemDef[]) itemIcons.add(it.icon).add(it.evolution.icon);
    for (const b of Object.values(BONUSES)) itemIcons.add(b.icon);
    for (const icon of itemIcons) {
      const path = `sprites/items/${icon}.png`;
      this.load.image(`item_${icon}`, window.__SPRITES__?.[path] ?? path);
    }
    // Effets d'attaque (planches d'animation pixel art)
    preloadFx(this, (path) => window.__SPRITES__?.[path] ?? path);
    preloadNeo(this);
    // Une image absente ou illisible n'est pas une erreur : le placeholder prend le relais.
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, () => {});
  }

  create(): void {
    generateCommonTextures(this);
    neoSlot(this);
    generateUiKit(this);
    generateBackdrops(this);
    generateMapTextures(this);
    generateBadges(this);
    generateEmblems(this);
    generateTrophies(this);
    installNeo(this, this.textures.getTextureKeys().filter((k) => /^(atk|item)_/.test(k)), Object.keys(FX_SHEETS).filter((k) => k !== 'fx_beam').map((key) => ({ key, res: fxRes(key) })));
    createFxAnims(this);
    this.preparePokemonSprites();
    for (const p of ROSTER) {
      if (hasPokemonSprite(p.id)) continue;
      if (this.textures.exists(`sprite_${p.id}`)) registerCustomSprite(p.id);
      else generateCreatureTexture(this, `ph_${p.id}`, p.id, p.types[0], RARITIES[p.rarity].color);
    }
    for (const id of Object.keys(ENEMIES) as EnemyId[]) {
      if (hasPokemonSprite(id) || this.textures.exists(`ph_${id}`)) continue;
      const type = ROSTER.find((p) => p.id === id)?.types[0] ?? 'normal';
      generateCreatureTexture(this, `ph_${id}`, id, type, shade(TYPES[type].color, 0.32));
    }
    this.scene.start('Login');
  }

  /**
   * Convertit les sprites (captures d'éditeur avec grille, voir gfx/pixelGrid.ts)
   * en textures `pk_<id>`. Les fichiers sur le disque ne sont pas modifiés.
   */
  private preparePokemonSprites(): void {
    const problems: string[] = [];
    for (const p of ROSTER) {
      const key = `src_${p.id}`;
      if (!this.textures.exists(key)) continue;
      const img = this.textures.get(key).getSourceImage() as HTMLImageElement;
      const res = extractFromEditorGrid(img, GAME.sprites.editorGrid);
      if (res.kind === 'converted') this.textures.addCanvas(`pk_${p.id}`, res.canvas);
      else if (res.kind === 'transparent') this.textures.addImage(`pk_${p.id}`, img);
      else {
        problems.push(p.id);
        continue;
      }
      this.textures.remove(key);
      registerPokemonSprite(p.id);
    }
    if (problems.length) console.warn('Sprites au format inconnu (placeholder utilisé) :', problems.join(', '));
  }
}
