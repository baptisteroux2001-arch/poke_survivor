import Phaser from 'phaser';
import { toCss } from '../gfx/color';
import { panel, SLICE } from '../gfx/uiKit';
import { describeOption, type UpgradeOption } from '../game/upgrades';
import { Button } from '../ui/Button';
import { addGlint } from '../ui/glint';
import { label } from '../ui/text';
import type { GameScene } from './GameScene';
import { setupView, VIEW } from '../ui/view';
import { IS_TOUCH } from '../ui/touch';
import { keyName, keyOf, onAction, type ActionId } from '../meta/keybinds';

const CHOICE_KEYS: ActionId[] = ['choice1', 'choice2', 'choice3'];

interface LevelUpData {
  level: number;
  choices: UpgradeOption[];
}

/** Choix d'une augmentation (clic ou touches 1 à 3 ; bouton ou R pour relancer). */
export class LevelUpScene extends Phaser.Scene {
  private chosen = false;
  private choices: UpgradeOption[] = [];
  private cards: Phaser.GameObjects.Container[] = [];
  private rerollButton?: Button;
  private rerollKey?: Phaser.GameObjects.Container;
  private rerollPulse?: Phaser.Tweens.Tween;

  constructor() {
    super('LevelUp');
  }

  private get gameScene(): GameScene {
    return this.scene.get('Game') as GameScene;
  }

  create(data: LevelUpData): void {
    setupView(this);
    this.chosen = false;
    this.cards = [];
    const { width, height } = VIEW;
    this.add.rectangle(0, 0, width, height, 0x05060a, 0.62).setOrigin(0);
    const flash = this.add.rectangle(0, 0, width, height, 0xfff3b0, 0.55).setOrigin(0);
    this.tweens.add({ targets: flash, alpha: 0, duration: 350 });

    const title = label(this, width / 2, 58, `NIVEAU ${data.level} !`, 40, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 8 }).setOrigin(0.5).setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 300, ease: 'Back.easeOut' });
    label(this, width / 2, 102, IS_TOUCH ? 'Touche une carte pour la choisir' : 'Choisis une augmentation', 16, '#c9d3ea').setOrigin(0.5);

    // bouton bien visible sous les cartes (clic ou touche de relance), caché quand il n'y a plus de relance
    this.rerollButton = new Button(this, width / 2, height - 42, '', () => this.reroll(), 280, 42, 'blue');
    // au doigt, pas de rappel de touche du clavier
    if (!IS_TOUCH) this.rerollKey = this.keyCap(width / 2 + 140 + 26, height - 44, keyName(keyOf('reroll')));
    this.rerollPulse = this.tweens.add({ targets: this.rerollButton, scale: { from: 1, to: 1.05 }, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.showChoices(data.choices);

    CHOICE_KEYS.forEach((id, i) => onAction(this, id, () => this.choices[i] && this.choose(this.choices[i])));
    onAction(this, 'reroll', () => this.reroll());
  }

  private showChoices(choices: UpgradeOption[]): void {
    for (const c of this.cards) c.destroy();
    this.choices = choices;
    const { width, height } = VIEW;
    const n = choices.length;
    const cardW = n >= 4 ? 210 : 250;
    const gap = n >= 4 ? 16 : 26;
    const x0 = width / 2 - ((n - 1) * (cardW + gap)) / 2;
    this.cards = choices.map((choice, i) => this.card(x0 + i * (cardW + gap), height / 2 + 30, cardW, choice, i));
    const r = this.gameScene.rerolls;
    const free = this.gameScene.freeRerolls;
    const text = free > 0 ? `↻ Relance gratuite (${free})` : r > 0 ? `↻ Relancer les choix (${r})` : '';
    this.rerollButton?.setLabel(text).setVariant(free > 0 ? 'gold' : 'blue').setVisible(text !== '');
    this.rerollKey?.setVisible(text !== '');
    if (text === '') this.rerollPulse?.stop();
  }

  /** Petite touche de clavier dessinée (rappel du raccourci à côté du bouton). */
  private keyCap(x: number, y: number, name: string): Phaser.GameObjects.Container {
    const t = label(this, 0, -1, name, 14, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
    const w = Math.max(30, t.width + 14);
    const g = this.add.graphics();
    g.fillStyle(0x0d1220, 0.9).fillRoundedRect(-w / 2, -14, w, 30, 6);
    g.fillStyle(0x2a3550).fillRoundedRect(-w / 2, -16, w, 28, 6);
    g.lineStyle(2, 0x7fb8ff).strokeRoundedRect(-w / 2, -16, w, 28, 6);
    return this.add.container(x, y, [g, t]);
  }

  private card(x: number, y: number, w: number, choice: UpgradeOption, index: number): Phaser.GameObjects.Container {
    const v = describeOption(choice);
    const h = 300;
    const gold = 0xffd54f;
    const accent = v.evolution ? gold : (v.typeColor ?? v.icon.color);
    const c = this.add.container(x, y + 40).setAlpha(0);
    const bg = panel(this, 0, 0, w, h, 'panel', v.evolution ? 0xffe28a : undefined).setOrigin(0.5);
    c.add(bg);
    // bandeau supérieur aux couleurs du type (ou doré pour une évolution max)
    const band = this.add.graphics();
    band.fillStyle(accent).fillRect(-w / 2 + 8, -h / 2 + 8, w - 16, 12);
    band.fillStyle(0xffffff, 0.35).fillRect(-w / 2 + 8, -h / 2 + 8, w - 16, 3);
    band.fillStyle(0x000000, 0.25).fillRect(-w / 2 + 8, -h / 2 + 18, w - 16, 2);
    c.add(band);
    const iconY = -h / 2 + 60;
    const s = SLICE.slot;
    c.add(this.add.nineslice(0, iconY, 'ui_slot', undefined, 80, 80, s, s, s, s).setTint(v.evolution ? gold : v.icon.color));
    if (v.icon.image) c.add(this.add.image(0, iconY, v.icon.image).setScale(3));
    else if (v.icon.texture) c.add(this.add.image(0, iconY, v.icon.texture).setScale(6).setTint(v.icon.color));
    else if (v.icon.glyph) c.add(label(this, 0, iconY, v.icon.glyph, 38, toCss(v.icon.color)).setOrigin(0.5));
    if (v.evolution) {
      c.add(label(this, 30, iconY - 34, '♛', 22, '#ffd54f').setOrigin(0.5));
      addGlint(this, c, -30, 30, iconY, 64, 1400);
    }

    let ty = -h / 2 + 108;
    c.add(label(this, 0, ty, v.tag, 12, v.evolution ? '#ffd54f' : toCss(v.typeColor ?? v.icon.color)).setOrigin(0.5));
    ty += 25;
    c.add(label(this, 0, ty, v.title, 20, v.evolution ? '#fff3b0' : '#ffffff').setOrigin(0.5));
    ty += 22;
    if (v.typeLabel && v.typeColor !== undefined) {
      const cs = SLICE.chip;
      c.add(this.add.nineslice(0, ty, 'ui_chip', undefined, 80, 20, cs, cs, cs, cs).setTint(v.typeColor));
      c.add(label(this, 0, ty, v.typeLabel.toUpperCase(), 11, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
      ty += 18;
    }
    if (v.stars) {
      const star = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);
      c.add(label(this, 0, ty, `${star(v.stars.from)}  →  ${star(v.stars.to)}`, 13, '#ffd54f').setOrigin(0.5));
      ty += 18;
    }
    c.add(label(this, 0, ty + 4, v.desc, 14, '#d7def0', { align: 'center', wordWrap: { width: w - 28 } }).setOrigin(0.5, 0));
    if (v.note) c.add(label(this, 0, h / 2 - 44, v.note, 11, v.evolution ? '#ffe066' : '#9fb2d9', { align: 'center', wordWrap: { width: w - 20 } }).setOrigin(0.5));
    if (v.evolution) this.tweens.add({ targets: bg, alpha: { from: 0.96, to: 0.82 }, duration: 500, yoyo: true, repeat: -1 });
    if (!IS_TOUCH) c.add(label(this, 0, h / 2 - 18, `[${keyName(keyOf(CHOICE_KEYS[index]))}]`, 13, '#7f8aa8').setOrigin(0.5));

    this.tweens.add({ targets: c, y, alpha: 1, duration: 260, delay: 60 + index * 60, ease: 'Back.easeOut' });
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => c.setScale(1.04));
    bg.on('pointerout', () => c.setScale(1));
    bg.on('pointerup', () => this.choose(choice));
    return c;
  }

  private reroll(): void {
    if (this.chosen) return;
    const next = this.gameScene.reroll();
    if (next) this.showChoices(next);
  }

  private choose(choice: UpgradeOption): void {
    if (this.chosen) return;
    this.chosen = true;
    const game = this.gameScene;
    this.scene.stop();
    game.chooseUpgrade(choice);
  }
}
