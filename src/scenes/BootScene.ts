import Phaser from 'phaser';
import { CREATURES, type CreatureId } from '../config/creatures.config';
import { ENEMIES, type EnemyId } from '../config/enemies.config';
import { RARITIES } from '../config/rarities.config';
import { TYPES } from '../config/types.config';
import { shade } from '../gfx/color';
import { generateCommonTextures, generateCreatureTexture } from '../gfx/placeholders';
import { registerCustomSprite } from '../gfx/textures';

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
    for (const id of Object.keys(CREATURES) as CreatureId[]) {
      const def = CREATURES[id];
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
}
