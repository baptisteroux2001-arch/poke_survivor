import Phaser from 'phaser';
import { music } from '../audio/music';
import type { PokemonId } from '../config/pokemon.config';
import { QUIZ, QUIZ_RESULTS, quizResult } from '../config/quiz.config';
import { ROSTER } from '../config/roster';
import { TYPES } from '../config/types.config';
import { menuBackdrop } from '../gfx/backdrops';
import { CaptureFx } from '../gfx/captureFx';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { panel, UI } from '../gfx/uiKit';
import { currentPlayer } from '../meta/profiles';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';

/**
 * Nouveau profil : quiz de personnalité (7 questions) qui propose un premier Pokémon commun.
 * Si le résultat ne plaît pas, on peut choisir n'importe quel Pokémon commun du jeu.
 */
export class QuizScene extends Phaser.Scene {
  private stage!: Phaser.GameObjects.Container;
  private choices: number[] = [];
  private proposed: PokemonId = 'bulbizarre';
  private fx!: CaptureFx;

  constructor() {
    super('Quiz');
  }

  private get commons(): PokemonId[] {
    return ROSTER.filter((p) => p.rarity === 'commune').map((p) => p.id);
  }

  create(): void {
    setupView(this);
    music.play('menu');
    menuBackdrop(this, 0x1c3a5a, 0x081420);
    this.fx = new CaptureFx(this);
    this.choices = [];
    label(this, VIEW.width / 2, 26, 'TON PREMIER POKÉMON', 24, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 6 }).setOrigin(0.5);
    this.stage = this.add.container(0, 0);
    this.intro();
  }

  private clear(): void {
    this.fx.clear();
    this.stage.removeAll(true);
    this.input.keyboard!.removeAllListeners();
  }

  // ---------------------------------------------------------------- intro

  private intro(): void {
    this.clear();
    const { width } = VIEW;
    const c = this.stage;
    c.add(panel(this, width / 2 - 330, 90, 660, 300, 'light'));
    c.add(label(this, width / 2, 130, `Bienvenue, ${currentPlayer() ?? 'dresseur'} !`, 26, UI.textDark, { strokeThickness: 0 }).setOrigin(0.5));
    c.add(
      label(this, width / 2, 220, 'Réponds à quelques questions sur toi :\nelles diront quel Pokémon te ressemble le plus.\n\nIl t’accompagnera au début de ton aventure.\nTu pourras aussi en choisir un autre à la fin.', 17, '#3a4470', {
        strokeThickness: 0,
        align: 'center',
        lineSpacing: 6,
      }).setOrigin(0.5),
    );
    // les Pokémon possibles, en ombres
    this.commons.forEach((id, i) => {
      const img = this.add.image(width / 2 - 300 + i * 50, 352, creatureKey(id)).setOrigin(0.5, 1);
      fitToSize(img, 36);
      img.setTintFill(0x3a4470).setAlpha(0.6);
      c.add(img);
      this.tweens.add({ targets: img, y: 348, duration: 500 + i * 37, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
    c.add(new Button(this, width / 2, 450, '▶ COMMENCER', () => this.question(0), 280, 52, 'red'));
    this.input.keyboard!.once('keydown-ENTER', () => this.question(0));
  }

  // ---------------------------------------------------------------- questions

  private question(q: number): void {
    this.clear();
    const { width } = VIEW;
    const c = this.stage;
    const Q = QUIZ[q];
    // progression
    QUIZ.forEach((_, i) => {
      const g = this.add.graphics();
      const x = width / 2 + (i - (QUIZ.length - 1) / 2) * 28;
      g.fillStyle(UI.ink).fillCircle(x, 62, 8);
      g.fillStyle(i < q ? UI.gold : i === q ? 0xffffff : 0x4a5478).fillCircle(x, 62, 6);
      c.add(g);
    });
    c.add(panel(this, width / 2 - 360, 84, 720, 84, 'light'));
    c.add(label(this, width / 2 - 340, 96, `QUESTION ${q + 1} / ${QUIZ.length}`, 12, '#5b6fa6', { strokeThickness: 0 }));
    c.add(label(this, width / 2, 136, Q.question, 24, UI.textDark, { strokeThickness: 0 }).setOrigin(0.5));
    Q.answers.forEach((a, i) => {
      const y = 214 + i * 74;
      const card = this.add.container(width / 2, y);
      const bg = panel(this, -340, -30, 680, 60, 'panel').setInteractive({ useHandCursor: true });
      const badge = this.add.graphics();
      badge.fillStyle(UI.ink).fillRoundedRect(-326, -18, 36, 36, 6);
      badge.fillStyle([0xe53935, 0x3b6fd8, 0x48b050, 0xf0a020][i]).fillRoundedRect(-324, -16, 32, 32, 5);
      card.add([bg, badge, label(this, -308, 0, `${i + 1}`, 18, '#ffffff').setOrigin(0.5), label(this, -270, 0, a.text, 19, '#ffffff').setOrigin(0, 0.5)]);
      card.setAlpha(0).setX(width / 2 + 40);
      this.tweens.add({ targets: card, alpha: 1, x: width / 2, duration: 260, delay: 60 * i, ease: 'Cubic.easeOut' });
      bg.on('pointerover', () => card.setScale(1.03));
      bg.on('pointerout', () => card.setScale(1));
      bg.on('pointerup', () => this.answer(q, i));
      c.add(card);
    });
    const keys = ['ONE', 'TWO', 'THREE', 'FOUR'];
    keys.forEach((k, i) => this.input.keyboard!.once(`keydown-${k}`, () => this.answer(q, i)));
    if (q > 0) c.add(new Button(this, 90, 510, '◀ Retour', () => (this.choices.pop(), this.question(q - 1)), 140, 36, 'dark'));
  }

  private answer(q: number, a: number): void {
    if (this.choices.length !== q) return;
    sfx.pick();
    this.choices.push(a);
    if (q + 1 < QUIZ.length) this.question(q + 1);
    else {
      this.proposed = quizResult(this.choices, this.commons);
      this.result();
    }
  }

  // ---------------------------------------------------------------- résultat

  private result(): void {
    this.clear();
    const { width } = VIEW;
    const c = this.stage;
    const id = this.proposed;
    const p = ROSTER.find((r) => r.id === id)!;
    const color = TYPES[p.types[0]].color;
    c.add(label(this, width / 2, 64, 'Le Pokémon qui te ressemble le plus est…', 18, '#cfe0ff').setOrigin(0.5));
    this.fx.rays(width / 2, 226, [color, 0xffffff], { count: 14, radius: 190, alpha: 0.3, spin: 12000, parent: c });
    const plat = this.add.graphics();
    plat.fillStyle(0x1e4a28).fillEllipse(width / 2, 300, 210, 40);
    plat.fillStyle(0x5aa860).fillEllipse(width / 2, 294, 196, 30);
    c.add(plat);
    const img = this.add.image(width / 2, 296, creatureKey(id)).setOrigin(0.5, 1);
    fitToSize(img, 150);
    const sy = img.scaleY;
    img.setScale(0);
    c.add(img);
    this.tweens.add({ targets: img, scaleX: sy, scaleY: sy, duration: 600, delay: 250, ease: 'Back.easeOut' });
    this.time.delayedCall(300, () => {
      sfx.fanfare(false);
      this.fx.burst(width / 2, 230, 50, [color, 0xffffff, 0xffcb05], 340, 40);
      this.fx.confetti([color, 0xffffff, 0xffcb05, 0x48d058], 1600, 1, 40);
    });
    c.add(label(this, width / 2, 346, `${p.name.toUpperCase()} !`, 38, toCss(color), { stroke: '#10121a', strokeThickness: 8 }).setOrigin(0.5));
    c.add(label(this, width / 2, 400, QUIZ_RESULTS[id] ?? '', 16, '#ffffff', { align: 'center', wordWrap: { width: 640 } }).setOrigin(0.5));
    c.add(new Button(this, width / 2 - 165, 470, `▶ Partir avec ${p.name}`, () => this.confirm(id), 300, 50, 'red'));
    c.add(new Button(this, width / 2 + 165, 470, 'Choisir un autre', () => this.chooser(id), 300, 50, 'blue'));
    this.input.keyboard!.once('keydown-ENTER', () => this.confirm(id));
  }

  // ---------------------------------------------------------------- choix libre parmi les Pokémon communs

  private chooser(start: PokemonId): void {
    this.clear();
    const { width } = VIEW;
    const c = this.stage;
    c.add(label(this, width / 2, 66, 'Choisis ton partenaire parmi les Pokémon communs', 17, '#cfe0ff').setOrigin(0.5));
    const ids = this.commons;
    const cols = 7;
    const cw = 112;
    const ch = 124;
    let picked = start;
    const frames: Phaser.GameObjects.Graphics[] = [];
    const info = this.add.container(0, 0);
    const draw = () => {
      frames.forEach((f, i) => f.setVisible(ids[i] === picked));
      info.removeAll(true);
      const p = ROSTER.find((r) => r.id === picked)!;
      info.add(label(this, width / 2, 404, p.name.toUpperCase(), 24, '#ffcb05', { stroke: '#10121a', strokeThickness: 5 }).setOrigin(0.5));
      p.types.forEach((t, k) => {
        const tx = width / 2 + (k - (p.types.length - 1) / 2) * 92;
        info.add(this.add.nineslice(tx, 434, 'ui_chip', undefined, 84, 20, 8, 8, 8, 8).setTint(TYPES[t].color));
        info.add(label(this, tx, 433, TYPES[t].label.toUpperCase(), 11, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
      });
      info.add(new Button(this, width / 2 + 150, 488, `▶ Partir avec ${p.name}`, () => this.confirm(picked), 300, 48, 'red'));
    };
    ids.forEach((id, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, ids.length - row * cols);
      const x = width / 2 + ((i % cols) - (inRow - 1) / 2) * (cw + 8);
      const y = 92 + row * (ch + 10);
      const card = this.add.container(x, y);
      const bg = panel(this, -cw / 2, 0, cw, ch, 'card', TYPES[ROSTER.find((r) => r.id === id)!.types[0]].color).setInteractive({ useHandCursor: true });
      const img = this.add.image(0, 86, creatureKey(id)).setOrigin(0.5, 1);
      fitToSize(img, 70);
      const name = label(this, 0, 106, ROSTER.find((r) => r.id === id)!.name, 13, '#ffffff').setOrigin(0.5);
      const frame = this.add.graphics();
      frame.lineStyle(4, UI.ink).strokeRect(-cw / 2 - 4, -4, cw + 8, ch + 8);
      frame.lineStyle(3, UI.gold).strokeRect(-cw / 2 - 3, -3, cw + 6, ch + 6);
      this.tweens.add({ targets: frame, alpha: 0.4, duration: 420, yoyo: true, repeat: -1 });
      frames.push(frame);
      card.add([bg, img, name, frame]);
      bg.on('pointerover', () => card.setScale(1.05));
      bg.on('pointerout', () => card.setScale(1));
      bg.on('pointerup', () => {
        picked = id;
        sfx.pick();
        draw();
      });
      c.add(card);
    });
    c.add(info);
    c.add(new Button(this, width / 2 - 170, 488, '◀ Résultat du quiz', () => this.result(), 240, 48, 'dark'));
    draw();
  }

  // ---------------------------------------------------------------- validation

  private confirm(id: PokemonId): void {
    this.input.keyboard!.removeAllListeners();
    save.data.owned = { [id]: { level: 1, fragments: 0 } };
    save.data.selected = id;
    save.data.starterChosen = true;
    save.write();
    sfx.levelUp();
    this.cameras.main.fadeOut(300, 255, 255, 255);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Menu'));
  }
}
