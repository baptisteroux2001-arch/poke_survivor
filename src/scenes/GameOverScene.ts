import Phaser from 'phaser';
import { music } from '../audio/music';
import { getRosterEntry } from '../config/roster';
import { creatureKey, fitToSize } from '../gfx/textures';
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
    this.add.rectangle(0, 0, width, height, 0x0d0f14).setOrigin(0);
    label(this, width / 2, 80, 'K.O. !', 54, '#ff6b6b').setOrigin(0.5);

    const id = result.creatureId;
    const img = this.add.image(width / 2, 170, creatureKey(id)).setAngle(90).setAlpha(0.85);
    fitToSize(img, 72);
    label(this, width / 2, 222, getRosterEntry(id)?.name ?? '', 18, '#c9d3ea').setOrigin(0.5);

    const s = Math.floor(result.timeMs / 1000);
    const lines = [
      `Pièces ramassées : ${result.coins}`,
      `Temps survécu : ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`,
      `Niveau atteint : ${result.level}`,
      `Ennemis vaincus : ${result.kills}`,
    ];
    lines.forEach((l, i) => label(this, width / 2, 270 + i * 30, l, 20).setOrigin(0.5));

    const replay = () => this.scene.start('Game');
    new Button(this, width / 2 - 135, height - 80, 'Rejouer', replay);
    new Button(this, width / 2 + 135, height - 80, 'Menu', () => this.scene.start('Menu'));
    this.input.keyboard!.once('keydown-ENTER', replay);
    this.input.keyboard!.once('keydown-SPACE', replay);
  }
}
