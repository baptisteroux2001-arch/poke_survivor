import Phaser from 'phaser';
import { music } from '../audio/music';
import { getRosterEntry } from '../config/roster';
import { creatureKey, fitToSize } from '../gfx/textures';
import { menuBackdrop } from '../gfx/backdrops';
import { MAPS } from '../config/maps.config';
import { getDifficulty } from '../config/difficulty.config';
import { toCss } from '../gfx/color';
import { panel, UI } from '../gfx/uiKit';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import type { RunResult } from './GameScene';

/** Écran de fin (version simple ; stats complètes et pièces gagnées à l'étape 2). */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(result: RunResult): void {
    music.play('menu');
    const { width, height } = this.scale;
    menuBackdrop(this, 0x3a1020, 0x0c0610);
    label(this, width / 2, 62, 'K.O. !', 58, '#ff5a4e', { stroke: '#3a0a10', strokeThickness: 10 }).setOrigin(0.5);

    const id = result.creatureId;
    const name = getRosterEntry(id)?.name ?? '';
    label(this, width / 2, 103, `${name} est K.O. !`, 16, '#f0c8cc').setOrigin(0.5);
    // Pokémon couché sur sa plateforme de combat
    const plat = this.add.graphics();
    plat.fillStyle(0x1e4a28).fillEllipse(width / 2, 192, 150, 34);
    plat.fillStyle(0x3a7d45).fillEllipse(width / 2, 188, 140, 26);
    const img = this.add.image(width / 2, 172, creatureKey(id)).setAngle(90).setAlpha(0.9);
    fitToSize(img, 72);
    panel(this, width / 2 - 220, 222, 440, 158, 'light');

    const s = Math.floor(result.timeMs / 1000);
    const map = MAPS[result.mapId];
    const diff = getDifficulty(result.difficulty);
    label(this, width / 2, 124, `${map.name}  •  ${diff.label}`, 14, toCss(map.color)).setOrigin(0.5);
    const lines = [
      `Pièces ramassées : ${result.coins}`,
      `Temps survécu : ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`,
      `Niveau atteint : ${result.level}`,
      `Ennemis vaincus : ${result.kills}`,
    ];
    lines.forEach((l, i) => {
      const [k, v] = l.split(' : ');
      label(this, width / 2 - 196, 240 + i * 33, k, 18, UI.textDark, { strokeThickness: 0 });
      label(this, width / 2 + 196, 240 + i * 33, v, 18, i === 0 ? '#b07800' : UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0);
    });

    const replay = () => this.scene.start('Game');
    new Button(this, width / 2 - 135, height - 70, '▶ Rejouer', replay, 240, 46, 'red');
    new Button(this, width / 2 + 135, height - 70, 'Menu', () => this.scene.start('Menu'), 240, 46, 'blue');
    this.input.keyboard!.once('keydown-ENTER', replay);
    this.input.keyboard!.once('keydown-SPACE', replay);
  }
}
