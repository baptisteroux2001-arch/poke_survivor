import Phaser from 'phaser';
import { music } from '../audio/music';
import { getRosterEntry } from '../config/roster';
import { fitToSize } from '../gfx/textures';
import { ownedKey } from '../gfx/shiny';
import { menuBackdrop } from '../gfx/backdrops';
import { getMap } from '../config/maps.config';
import { getDifficulty } from '../config/difficulty.config';
import { toCss } from '../gfx/color';
import { ADVENTURE } from '../config/adventure.config';
import { panel, UI } from '../gfx/uiKit';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import type { RunResult } from './GameScene';
import { setupView, VIEW } from '../ui/view';
import { achievementToast } from '../ui/achievementToast';
import { xpSummary } from '../ui/xpSummary';

/** Écran de fin de partie perdue (K.O.) ou abandonnée. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(result: RunResult): void {
    setupView(this);
    // nouveaux paliers de succès atteints pendant la partie
    achievementToast(this, 1600);
    music.play('menu');
    const { width, height } = VIEW;
    menuBackdrop(this, 0x3a1020, 0x0c0610);
    label(this, width / 2, 62, 'K.O. !', 58, '#ff5a4e', { stroke: '#3a0a10', strokeThickness: 10 }).setOrigin(0.5);

    const id = result.creatureId;
    const name = getRosterEntry(id)?.name ?? '';
    label(this, width / 2, 103, `${name} est K.O. !`, 16, '#f0c8cc').setOrigin(0.5);
    // Pokémon couché sur sa plateforme de combat
    const plat = this.add.graphics();
    plat.fillStyle(0x1e4a28).fillEllipse(width / 2, 192, 150, 34);
    plat.fillStyle(0x3a7d45).fillEllipse(width / 2, 188, 140, 26);
    const img = this.add.image(width / 2, 172, ownedKey(this, id)).setAngle(90).setAlpha(0.9);
    fitToSize(img, 72);
    panel(this, width / 2 - 220, 222, 440, 138, 'light');

    const s = Math.floor(result.timeMs / 1000);
    const map = getMap(result.mapId);
    const diff = getDifficulty(result.difficulty);
    const adv = result.adventure;
    label(this, width / 2, 124, `${map.name}  •  ${adv ? adv.title : diff.label}`, 14, toCss(map.color)).setOrigin(0.5);
    const lines = [
      `Pièces ramassées : ${result.coins}`,
      adv ? `Manche atteinte : ${adv.round} / ${ADVENTURE.rounds}` : `Temps survécu : ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`,
      `Niveau atteint : ${result.level}`,
      `Ennemis vaincus : ${result.kills}`,
    ];
    lines.forEach((l, i) => {
      const [k, v] = l.split(' : ');
      label(this, width / 2 - 196, 236 + i * 29, k, 18, UI.textDark, { strokeThickness: 0 });
      label(this, width / 2 + 196, 236 + i * 29, v, 18, i === 0 ? '#b07800' : UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0);
    });

    xpSummary(this, width / 2 - 220, 366, 440, result.playerXp, result.pokemonXp);

    const replay = () => this.scene.start('Game', result.replay);
    new Button(this, width / 2 - 135, height - 42, adv ? '▶ Réessayer' : '▶ Rejouer', replay, 240, 46, 'red');
    if (adv) new Button(this, width / 2 + 135, height - 42, 'Carte', () => this.scene.start('Adventure', { world: adv.league ? 9 : adv.world }), 240, 46, 'blue');
    else new Button(this, width / 2 + 135, height - 42, 'Menu', () => this.scene.start('Menu'), 240, 46, 'blue');
    this.input.keyboard!.once('keydown-ENTER', replay);
    this.input.keyboard!.once('keydown-SPACE', replay);
  }
}
