import Phaser from 'phaser';
import { ECONOMY } from '../config/economy.config';
import { GACHA, RARITY_ORDER } from '../config/gacha.config';
import { RARITIES, type RarityId } from '../config/rarities.config';
import { ROSTER } from '../config/roster';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { drawPack, pullsBeforePity, type PullResult } from '../meta/gacha';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { label } from '../ui/text';

interface Shown extends PullResult {
  isNew: boolean;
  fragments: number;
}

/** Gacha : tirages x1 / x10 avec les pièces, pitié visible, animation d'ouverture. */
export class GachaScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private pityText!: Phaser.GameObjects.Text;
  private pityBar!: Phaser.GameObjects.Graphics;
  private ball!: Phaser.GameObjects.Container;
  private busy = false;
  private overlay: Phaser.GameObjects.Container | null = null;
  private buttons: Button[] = [];

  constructor() {
    super('Gacha');
  }

  create(): void {
    this.busy = false;
    this.overlay = null;
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x141022).setOrigin(0);
    // rayons lumineux qui tournent derrière la Poké Ball
    const rays = this.add.graphics({ x: width / 2, y: 230 });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      rays.fillStyle(0x3a2d6b, 0.35).slice(0, 0, 420, a, a + 0.18, false).fillPath();
    }
    this.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });

    label(this, 16, 10, 'GACHA', 26, '#ffd84a');
    this.coinsText = label(this, width - 150, 14, '', 18, '#ffd54f').setOrigin(1, 0);
    new Button(this, width - 70, 24, '← Menu', () => !this.busy && this.scene.start('Menu'), 120, 32);
    this.input.keyboard!.on('keydown-ESC', () => {
      if (this.overlay) this.closeResults();
      else if (!this.busy) this.scene.start('Menu');
    });

    this.ball = this.makeBall(width / 2, 230, 1);
    this.tweens.add({ targets: this.ball, y: 222, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // Taux
    label(this, 24, 70, 'TAUX', 14, '#9aa6c4');
    RARITY_ORDER.forEach((r, i) => {
      const rr = RARITIES[r];
      label(this, 24, 92 + i * 22, rr.label, 14, toCss(rr.color));
      label(this, 170, 92 + i * 22, `${String(GACHA.rates[r]).replace('.', ',')} %`, 14).setOrigin(1, 0);
    });
    label(this, 24, 236, `x10 : au moins un ${RARITIES[GACHA.tenPullMinRarity].label}`, 12, '#c9d3ea');
    label(this, 24, 254, `Doublon → fragments`, 12, '#c9d3ea');

    // Pitié
    this.pityBar = this.add.graphics();
    this.pityText = label(this, width / 2, 360, '', 14, '#ffd54f').setOrigin(0.5);

    const { x1, x10 } = ECONOMY.pullPrice;
    this.buttons = [
      new Button(this, width / 2 - 140, 430, `Tirage x1  (${x1} ¤)`, () => this.pull(1, x1), 250, 50),
      new Button(this, width / 2 + 140, 430, `Tirage x10  (${x10} ¤)`, () => this.pull(10, x10), 250, 50),
    ];
    label(this, width / 2 + 140, 466, `1 ${RARITIES[GACHA.tenPullMinRarity].label} garanti`, 12, toCss(RARITIES[GACHA.tenPullMinRarity].color)).setOrigin(0.5);
    this.refresh();
  }

  private refresh(): void {
    const { width } = this.scale;
    this.coinsText.setText(`¤ ${save.data.coins}`);
    const left = pullsBeforePity(save.data.gacha.pity);
    this.pityText.setText(`Légendaire garanti dans ${left} tirage${left > 1 ? 's' : ''}`);
    const ratio = save.data.gacha.pity / GACHA.pityLegendary;
    this.pityBar.clear();
    this.pityBar.fillStyle(0x0d0b16).fillRect(width / 2 - 160, 376, 320, 10);
    this.pityBar.fillStyle(RARITIES.legendaire.color).fillRect(width / 2 - 160, 376, 320 * ratio, 10);
    this.pityBar.lineStyle(1, 0x5a4a8a).strokeRect(width / 2 - 160, 376, 320, 10);
    const { x1, x10 } = ECONOMY.pullPrice;
    this.buttons[0]?.setAlpha(save.data.coins >= x1 ? 1 : 0.45);
    this.buttons[1]?.setAlpha(save.data.coins >= x10 ? 1 : 0.45);
  }

  /** Poké Ball dessinée (rouge et blanche, bouton central). */
  private makeBall(x: number, y: number, s: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    const r = 70 * s;
    g.fillStyle(0x1a1420).fillCircle(0, 0, r + 5);
    g.fillStyle(0xf5f5f5).fillCircle(0, 0, r);
    g.fillStyle(0xe53935).slice(0, 0, r, Math.PI, 0, false).fillPath();
    g.fillStyle(0xff8a80).fillEllipse(-r * 0.45, -r * 0.5, r * 0.4, r * 0.22);
    g.fillStyle(0x1a1420).fillRect(-r, -6 * s, r * 2, 12 * s);
    g.fillStyle(0x1a1420).fillCircle(0, 0, 22 * s);
    g.fillStyle(0xf5f5f5).fillCircle(0, 0, 15 * s);
    g.fillStyle(0xffffff).fillCircle(-4 * s, -4 * s, 5 * s);
    return this.add.container(x, y, [g]);
  }

  private pull(count: number, price: number): void {
    if (this.busy || this.overlay) return;
    if (!save.spend(price)) {
      this.cameras.main.shake(150, 0.006);
      this.pityText.setText('Pas assez de pièces !').setColor('#ff6b6b');
      this.time.delayedCall(900, () => this.pityText.setColor('#ffd54f') && this.refresh());
      return;
    }
    this.busy = true;
    const { results, pity } = drawPack(count, save.data.gacha.pity, ROSTER.map((p) => ({ id: p.id, rarity: p.rarity })));
    save.data.gacha.pity = pity;
    save.data.gacha.totalPulls += count;
    const shown: Shown[] = results.map((r) => {
      const isNew = !save.reallyOwned(r.id);
      const fragments = save.grant(r.id, GACHA.duplicateFragments[r.rarity]);
      return { ...r, isNew, fragments };
    });
    save.write();
    this.refresh();
    this.animateOpening(shown);
  }

  /** La Poké Ball tremble 3 fois, puis flash de la couleur de la meilleure rareté. */
  private animateOpening(shown: Shown[]): void {
    const best = shown.reduce((b, r) => (RARITY_ORDER.indexOf(r.rarity) > RARITY_ORDER.indexOf(b) ? r.rarity : b), 'commune' as RarityId);
    const color = RARITIES[best].color;
    const rare = RARITY_ORDER.indexOf(best) >= RARITY_ORDER.indexOf('epique');
    this.tweens.add({
      targets: this.ball,
      angle: { from: -18, to: 18 },
      duration: 140,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        this.ball.setAngle(0);
        const c = Phaser.Display.Color.IntegerToColor(color);
        this.cameras.main.flash(rare ? 700 : 350, c.red, c.green, c.blue);
        if (rare) {
          this.cameras.main.shake(300, 0.008);
          sfx.evolve();
        } else sfx.levelUp();
        this.showResults(shown);
      },
    });
  }

  private showResults(shown: Shown[]): void {
    const { width, height } = this.scale;
    const o = this.add.container(0, 0).setDepth(50);
    this.overlay = o;
    const shade = this.add.rectangle(0, 0, width, height, 0x05040a, 0.82).setOrigin(0).setInteractive();
    o.add(shade);
    o.add(label(this, width / 2, 36, shown.length > 1 ? 'TIRAGE x10' : 'TIRAGE', 24, '#ffd84a').setOrigin(0.5));

    const big = shown.length === 1;
    const cw = big ? 220 : 160;
    const ch = big ? 280 : 200;
    const cols = big ? 1 : 5;
    const x0 = width / 2 - ((Math.min(cols, shown.length) - 1) * (cw + 12)) / 2;
    shown.forEach((r, i) => {
      const x = x0 + (i % cols) * (cw + 12);
      const y = big ? height / 2 + 10 : 170 + Math.floor(i / cols) * (ch + 14);
      this.time.delayedCall(i * 120, () => this.card(o, x, y, cw, ch, r, big));
    });
    const hint = label(this, width / 2, height - 18, 'Clic ou Espace pour continuer', 13, '#9aa6c4').setOrigin(0.5).setAlpha(0);
    o.add(hint);
    this.time.delayedCall(shown.length * 120 + 300, () => {
      hint.setAlpha(1);
      this.busy = false;
      shade.once('pointerup', () => this.closeResults());
      this.input.keyboard!.once('keydown-SPACE', () => this.closeResults());
      this.input.keyboard!.once('keydown-ENTER', () => this.closeResults());
    });
  }

  private card(o: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, r: Shown, big: boolean): void {
    const p = ROSTER.find((e) => e.id === r.id)!;
    const rr = RARITIES[r.rarity];
    const c = this.add.container(x, y).setScale(0.3).setAlpha(0);
    const top = RARITY_ORDER.indexOf(r.rarity) >= RARITY_ORDER.indexOf('epique');
    c.add(this.add.rectangle(0, 0, w, h, 0x1a1530).setStrokeStyle(top ? 4 : 3, rr.color));
    // halo de la couleur de la rareté
    const glow = this.add.circle(0, -h * 0.12, w * 0.42, rr.color, top ? 0.35 : 0.18);
    c.add(glow);
    if (top) this.tweens.add({ targets: glow, scale: { from: 0.85, to: 1.1 }, alpha: { from: 0.4, to: 0.15 }, duration: 700, yoyo: true, repeat: -1 });
    const img = this.add.image(0, -h * 0.12, creatureKey(p.id));
    fitToSize(img, big ? 130 : 86);
    c.add(img);
    c.add(label(this, 0, h * 0.24, p.name, big ? 22 : 15).setOrigin(0.5));
    c.add(label(this, 0, h * 0.24 + (big ? 26 : 19), rr.label.toUpperCase(), big ? 13 : 11, toCss(rr.color)).setOrigin(0.5));
    const tag = r.isNew ? 'NOUVEAU !' : `+${r.fragments} fragments`;
    c.add(label(this, 0, h / 2 - (big ? 22 : 16), tag, big ? 15 : 12, r.isNew ? '#69f08a' : '#c9d3ea').setOrigin(0.5));
    if (r.guaranteed) c.add(label(this, w / 2 - 8, -h / 2 + 8, 'garanti', 10, '#ffd54f').setOrigin(1, 0));
    o.add(c);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    sfx.pick();
  }

  private closeResults(): void {
    if (!this.overlay || this.busy) return;
    this.overlay.destroy();
    this.overlay = null;
    this.refresh();
  }
}
