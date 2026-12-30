import Phaser from 'phaser';
import { toCss } from '../gfx/color';
import { SLICE } from '../gfx/uiKit';
import { neoCard } from '../gfx/neo';
import { mix } from '../gfx/attackFx';
import { describeOption, type UpgradeOption } from '../game/upgrades';
import { Button } from '../ui/Button';
import { addGlint } from '../ui/glint';
import { keep, label } from '../ui/text';
import type { GameScene } from './GameScene';
import { setupView, VIEW, fullScreenRect } from '../ui/view';
import { IS_TOUCH, PHONE } from '../ui/touch';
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
  /** Carte sur laquelle le doigt (ou la souris) s'est posé : on ne choisit qu'en relâchant sur celle-là. */
  private pressed = -1;
  private openedAt = 0;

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
    this.pressed = -1;
    this.openedAt = this.time.now;
    const { width, height } = VIEW;
    fullScreenRect(this, 0x05060a, 0.62);
    const flash = fullScreenRect(this, 0xfff3b0, 0.55);
    this.tweens.add({ targets: flash, alpha: 0, duration: 350 });

    const title = label(this, width / 2, PHONE ? 50 : 58, `NIVEAU ${data.level} !`, PHONE ? 34 : 40, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 8 }).setOrigin(0.5).setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 300, ease: 'Back.easeOut' });
    label(this, width / 2, PHONE ? 88 : 102, IS_TOUCH ? 'Touche une carte pour la choisir' : 'Choisis une augmentation', 16, '#c9d3ea').setOrigin(0.5);

    // bouton bien visible sous les cartes (clic ou touche de relance), caché quand il n'y a plus de relance
    // téléphone : bouton plus petit, comme les cartes
    this.rerollButton = PHONE
      ? new Button(this, width / 2, height - 36, '', () => this.reroll(), 236, 36, 'blue')
      : new Button(this, width / 2, height - 42, '', () => this.reroll(), 280, 42, 'blue');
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
    // téléphone : cartes plus petites, au centre, pour ne pas les toucher sans le vouloir
    const cardW = PHONE ? (n >= 4 ? 168 : 192) : n >= 4 ? 210 : 250;
    const gap = PHONE ? 18 : n >= 4 ? 16 : 26;
    const x0 = width / 2 - ((n - 1) * (cardW + gap)) / 2;
    this.pressed = -1;
    this.cards = choices.map((choice, i) => this.card(x0 + i * (cardW + gap), height / 2 + (PHONE ? 20 : 30), cardW, choice, i));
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
    // tailles : ordinateur, ou téléphone (carte plus petite, textes sans l'agrandissement automatique)
    const S = PHONE
      ? { h: 208, icon: 54, iconY: 44, img: 2, tex: 4, glyph: 26, top: 80, tag: keep(10), title: keep(16), chipW: 70, chipH: 17, chip: keep(9), stars: keep(11), desc: keep(12), note: keep(10), lineTag: 19, lineTitle: 18, lineChip: 16, lineStars: 15 }
      : { h: 300, icon: 80, iconY: 60, img: 3, tex: 6, glyph: 38, top: 108, tag: 12, title: 20, chipW: 80, chipH: 20, chip: 11, stars: 13, desc: 14, note: 11, lineTag: 25, lineTitle: 22, lineChip: 18, lineStars: 18 };
    const h = S.h;
    const gold = 0xffd54f;
    const accent = v.evolution ? gold : (v.typeColor ?? v.icon.color);
    const c = this.add.container(x, y + 40).setAlpha(0);
    const iconY = -h / 2 + S.iconY + 2;
    const head = S.iconY + S.icon / 2 + (PHONE ? 6 : 10);
    const bg = this.add.image(0, 0, neoCard(this, Math.round(w / 2) * 2, h, accent, head - (head % 2), S.iconY + 2, !!v.evolution));
    c.add(bg);
    // l'icône flotte sur un disque clair, sans case
    const disc = this.add.graphics();
    const R0 = S.icon / 2 - 2;
    const rond = (r: number, col: number, al: number) => { disc.fillStyle(col, al); for (let yy = -r; yy < r; yy += 2) { const q = Math.round(Math.sqrt(r * r - (yy + 1) ** 2) / 2) * 2; disc.fillRect(-q, iconY + yy, q * 2, 2); } };
    rond(R0 + 2, mix(accent, 0x080410, 0.7), 1);
    rond(R0, mix(accent, 0xffffff, 0.3), 1);
    rond(R0 - 4, mix(accent, 0x14102a, 0.5), 1);
    rond(R0 - 8, mix(accent, 0x14102a, 0.36), 1);
    c.add(disc);
    if (v.icon.image) c.add(this.add.image(0, iconY, v.icon.image).setScale(S.img));
    else if (v.icon.texture) c.add(this.add.image(0, iconY, v.icon.texture).setScale(S.tex).setTint(v.icon.color));
    else if (v.icon.glyph) c.add(label(this, 0, iconY, v.icon.glyph, S.glyph, toCss(v.icon.color)).setOrigin(0.5));
    if (v.evolution) {
      const k = S.icon / 80;
      c.add(label(this, 30 * k, iconY - 34 * k, '♛', Math.round(22 * k), '#ffd54f').setOrigin(0.5));
      addGlint(this, c, -30 * k, 30 * k, iconY, 64 * k, 1400);
    }

    let ty = -h / 2 + S.top + (PHONE ? 6 : 8);
    c.add(label(this, 0, ty, v.tag, S.tag, v.evolution ? '#ffd54f' : toCss(v.typeColor ?? v.icon.color)).setOrigin(0.5));
    ty += S.lineTag;
    const title = label(this, 0, ty, v.title, S.title, v.evolution ? '#fff3b0' : '#ffffff').setOrigin(0.5);
    title.setScale(Math.min(1, (w - 16) / Math.max(1, title.width)));
    c.add(title);
    ty += S.lineTitle;
    if (v.typeLabel && v.typeColor !== undefined) {
      const cs = SLICE.chip;
      c.add(this.add.nineslice(0, ty, 'ui_chip', undefined, S.chipW, S.chipH, cs, cs, cs, cs).setTint(v.typeColor));
      c.add(label(this, 0, ty, v.typeLabel.toUpperCase(), S.chip, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
      ty += S.lineChip;
    }
    if (v.stars) {
      const step = PHONE ? 15 : 18;
      for (let k = 0; k < 5; k++) {
        const gain = k >= v.stars.from && k < v.stars.to;
        const im = this.add.image((k - 2) * step, ty + 2, k < v.stars.to ? 'neo_star' : 'neo_star_off').setScale(PHONE ? 0.95 : 1.15);
        c.add(im);
        // l'étoile gagnée avec ce choix clignote
        if (gain) this.tweens.add({ targets: im, alpha: { from: 1, to: 0.35 }, duration: 420, yoyo: true, repeat: -1 });
      }
      ty += 2;
      ty += S.lineStars;
    }
    // bas de la carte : note éventuelle (et rappel de touche au clavier)
    const keyY = h / 2 - 18;
    const note = v.note ? label(this, 0, 0, v.note, S.note, v.evolution ? '#ffe066' : '#9fb2d9', { align: 'center', wordWrap: { width: w - 20 } }).setOrigin(0.5, 1) : undefined;
    const bottom = h / 2 - (IS_TOUCH ? 10 : 30);
    if (note) {
      note.setY(bottom);
      c.add(note);
    }
    const desc = label(this, 0, ty + 4, v.desc, S.desc, '#d7def0', { align: 'center', wordWrap: { width: w - (PHONE ? 20 : 28) } }).setOrigin(0.5, 0);
    // la description rétrécit si elle déborde sur la note ou le bas de la carte
    const room = (note ? bottom - note.height - 4 : bottom) - (ty + 4);
    if (desc.height > room) desc.setScale(Math.max(0.7, room / desc.height));
    c.add(desc);
    if (v.evolution) this.tweens.add({ targets: bg, alpha: { from: 0.96, to: 0.82 }, duration: 500, yoyo: true, repeat: -1 });
    if (!IS_TOUCH) c.add(label(this, 0, keyY, `[${keyName(keyOf(CHOICE_KEYS[index]))}]`, 13, '#7f8aa8').setOrigin(0.5));

    this.tweens.add({ targets: c, y, alpha: 1, duration: 260, delay: 60 + index * 60, ease: 'Back.easeOut' });
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => c.setScale(PHONE ? 1 : 1.04));
    bg.on('pointerout', () => {
      c.setScale(1);
      if (this.pressed === index) this.pressed = -1;
    });
    // on ne choisit qu'en relâchant sur la carte où l'appui a commencé, et pas dans le tout premier instant :
    // un doigt qui glissait sur le joystick quand le choix est apparu ne choisit rien tout seul
    bg.on('pointerdown', () => {
      if (this.time.now - this.openedAt < 250) return;
      this.pressed = index;
      if (PHONE) c.setScale(0.97);
    });
    bg.on('pointerup', () => {
      c.setScale(1);
      if (this.pressed !== index) return;
      this.pressed = -1;
      this.choose(choice);
    });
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
