import Phaser from 'phaser';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.7).setOrigin(0);
    label(this, width / 2, height / 2 - 100, 'PAUSE', 44, '#ffe066').setOrigin(0.5);
    new Button(this, width / 2, height / 2, 'Reprendre', () => this.resumeGame());
    new Button(this, width / 2, height / 2 + 64, 'Abandonner', () => (this.scene.get('Game') as GameScene).abandon());
    this.input.keyboard!.once('keydown-ESC', () => this.resumeGame());
  }

  private resumeGame(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}
