import Phaser from 'phaser';
import { CREATURES, type CreatureId } from '../config/creatures.config';
import { ENEMIES, type EnemyId } from '../config/enemies.config';
import { RARITIES } from '../config/rarities.config';
import { TYPES } from '../config/types.config';
import { shade } from '../gfx/color';
import { generateCommonTextures, generateCreatureTexture } from '../gfx/placeholders';
import { extractFromEditorGrid } from '../gfx/pixelGrid';
import { registerCustomSprite, registerPokemonSprite } from '../gfx/textures';
import { GAME } from '../config/game.config';

/**
 * Charge les images de public/sprites/ (listées dans sprites/manifest.json)
 * et génère un placeholder pour chaque créature qui n'en a pas.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.once('filecomplete-json-spritesManifest', (_key: string, _type: string, files: unknown) => {
      if (!Array.isArray(files)) return;
      for (const file of files) {
        if (typeof file === 'string') this.load.image(`sprite_${file.replace(/\.png$/i, '')}`, `sprites/${file}`);
      }
    });
    // Dans la version Artifact, il n'y a pas de dossier sprites : placeholders uniquement.
    if (import.meta.env.VITE_SANS_SPRITES !== '1') this.load.json('spritesManifest', 'sprites/manifest.json');
    // Une image absente ou illisible n'est pas une erreur : le placeholder prend le relais.
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, () => {});
  }

  create(): void {
    generateCommonTextures(this);
    this.preparePokemonSprites();
    for (const id of Object.keys(CREATURES) as CreatureId[]) {
      const def = CREATURES[id];
      if (this.textures.exists(`pk_${id}`)) continue;
      if (this.textures.exists(`sprite_${id}`)) registerCustomSprite(id);
      else generateCreatureTexture(this, `ph_${id}`, id, def.types[0], RARITIES[def.rarity].color);
    }
    for (const id of Object.keys(ENEMIES) as EnemyId[]) {
      const def = ENEMIES[id];
      if (this.textures.exists(`sprite_${id}`)) registerCustomSprite(id);
      else generateCreatureTexture(this, `ph_${id}`, id, def.types[0], shade(TYPES[def.types[0]].color, 0.32));
    }
    this.scene.start('Menu');
  }

  /**
   * Convertit les sprites des Pokémon (captures d'éditeur avec grille, voir gfx/pixelGrid.ts)
   * en textures `pk_<id>`. Les fichiers sur le disque ne sont pas modifiés.
   */
  private preparePokemonSprites(): void {
    const problems: string[] = [];
    for (const id of Object.keys(CREATURES) as CreatureId[]) {
      const key = `src_${id}`;
      if (!this.textures.exists(key)) continue;
      const img = this.textures.get(key).getSourceImage() as HTMLImageElement;
      const res = extractFromEditorGrid(img, GAME.sprites.editorGrid);
      if (res.kind === 'converted') this.textures.addCanvas(`pk_${id}`, res.canvas);
      else if (res.kind === 'transparent') this.textures.addImage(`pk_${id}`, img);
      else {
        problems.push(id);
        continue;
      }
      this.textures.remove(key);
      registerPokemonSprite(id);
    }
    if (problems.length) console.warn('Sprites au format inconnu (placeholder utilisé) :', problems.join(', '));
  }
}
