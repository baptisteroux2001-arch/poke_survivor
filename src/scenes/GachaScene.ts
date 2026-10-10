import Phaser from 'phaser';
import { music } from '../audio/music';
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

const BALL_X = 480;
const BALL_Y = 222;
const BALL_R = 70;

/** Centre de Capture : tirages x1 / x10 avec les pièces, pitié visible, Poké Ball qui s'ouvre. */
export class GachaScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private pityText!: Phaser.GameObjects.Text;
  private pityBar!: Phaser.GameObjects.Graphics;
  private ball!: Phaser.GameObjects.Container;
  private lid!: Phaser.GameObjects.Container;
  private button!: Phaser.GameObjects.Arc;
  private glow!: Phaser.GameObjects.Arc;
  private particles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private idle!: Phaser.Tweens.Tween;
  private busy = false;
  private overlay: Phaser.GameObjects.Container | null = null;
  private buttons: Button[] = [];

  constructor() {
    super('Gacha');
  }

  create(): void {
    music.play('menu');
    this.busy = false;
    this.overlay = null;
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x141022).setOrigin(0);
    // rayons lumineux qui tournent derrière la Poké Ball
    const rays = this.add.graphics({ x: BALL_X, y: BALL_Y });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      rays.fillStyle(0x3a2d6b, 0.35).slice(0, 0, 460, a, a + 0.18, false).fillPath();
    }
    this.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });
    // petites étoiles qui scintillent
    for (let k = 0; k < 26; k++) {
      const s = this.add.circle(Phaser.Math.Between(240, 940), Phaser.Math.Between(60, 340), Phaser.Math.FloatBetween(1, 2.2), 0xfff3b0, 0.8);
      this.tweens.add({ targets: s, alpha: 0.1, duration: Phaser.Math.Between(700, 1800), yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 1500) });
    }

    label(this, 16, 10, 'CENTRE DE CAPTURE', 26, '#ffd84a');
    this.coinsText = label(this, width - 150, 14, '', 18, '#ffd54f').setOrigin(1, 0);
    new Button(this, width - 70, 24, '← Menu', () => !this.busy && !this.overlay && this.scene.start('Menu'), 120, 32);
    this.input.keyboard!.on('keydown-ESC', () => {
      if (this.overlay) this.closeResults();
      else if (!this.busy) this.scene.start('Menu');
    });

    this.buildRatesPanel();
    this.buildBall();

    this.particles = this.add.particles(0, 0, 'px', {
      speed: { min: 120, max: 420 },
      lifespan: { min: 500, max: 1100 },
      scale: { start: 2.6, end: 0 },
      alpha: { start: 1, end: 0 },
      gravityY: 220,
      emitting: false,
    });
    this.particles.setDepth(40);

    // Pitié
    this.pityBar = this.add.graphics();
    this.pityText = label(this, width / 2, 352, '', 14, '#ffd54f').setOrigin(0.5);

    const { x1, x10 } = ECONOMY.pullPrice;
    this.buttons = [
      new Button(this, width / 2 - 140, 428, `Capture x1  (${x1} ¤)`, () => this.pull(1, x1), 250, 50),
      new Button(this, width / 2 + 140, 428, `Capture x10  (${x10} ¤)`, () => this.pull(10, x10), 250, 50),
    ];
    label(this, width / 2 + 140, 464, `1 ${RARITIES[GACHA.tenPullMinRarity].label} garanti`, 12, toCss(RARITIES[GACHA.tenPullMinRarity].color)).setOrigin(0.5);
    label(this, width / 2, height - 22, 'Un Pokémon déjà obtenu donne des fragments, pour le monter de niveau dans la Collection.', 12, '#8a80b0').setOrigin(0.5);
    this.refresh();
  }

  /** Panneau des taux : pierre de couleur, nom, barre et pourcentage pour chaque rareté. */
  private buildRatesPanel(): void {
    const x = 18;
    const y = 62;
    const w = 214;
    const h = 196;
    const g = this.add.graphics();
    g.fillStyle(0x0b0814, 0.6).fillRoundedRect(x + 3, y + 4, w, h, 12);
    g.fillStyle(0x1f1838, 0.95).fillRoundedRect(x, y, w, h, 12);
    g.lineStyle(2, 0x6a58a8).strokeRoundedRect(x, y, w, h, 12);
    g.fillStyle(0x2c2250).fillRoundedRect(x + 2, y + 2, w - 4, 28, { tl: 10, tr: 10, bl: 0, br: 0 });
    label(this, x + w / 2, y + 16, "TAUX D'APPARITION", 13, '#e8e0ff').setOrigin(0.5);

    const max = Math.sqrt(Math.max(...Object.values(GACHA.rates)));
    RARITY_ORDER.forEach((r, i) => {
      const rr = RARITIES[r];
      const ry = y + 44 + i * 25;
      // petite pierre précieuse de la couleur de la rareté
      const gem = this.add.graphics();
      gem.fillStyle(rr.color).fillPoints([{ x: x + 16, y: ry - 6 }, { x: x + 22, y: ry }, { x: x + 16, y: ry + 6 }, { x: x + 10, y: ry }], true);
      gem.fillStyle(0xffffff, 0.6).fillRect(x + 14, ry - 3, 2, 2);
      label(this, x + 30, ry, rr.label, 12, toCss(rr.color)).setOrigin(0, 0.5);
      const bx = x + 118;
      const bw = 52;
      g.fillStyle(0x0d0a18).fillRoundedRect(bx, ry - 4, bw, 8, 3);
      g.fillStyle(rr.color, 0.9).fillRoundedRect(bx, ry - 4, Math.max(4, (bw * Math.sqrt(GACHA.rates[r])) / max), 8, 3);
      label(this, x + w - 8, ry, `${String(GACHA.rates[r]).replace('.', ',')} %`, 12).setOrigin(1, 0.5);
    });
  }

  /** Poké Ball en deux moitiés (le couvercle rouge s'ouvre au tirage). */
  private buildBall(): void {
    const r = BALL_R;
    this.glow = this.add.circle(BALL_X, BALL_Y, r + 26, 0xffffff, 0.08);
    this.tweens.add({ targets: this.glow, scale: { from: 0.95, to: 1.08 }, alpha: { from: 0.06, to: 0.16 }, duration: 1100, yoyo: true, repeat: -1 });

    const bottom = this.add.graphics();
    bottom.fillStyle(0x1a1420).fillCircle(0, 0, r + 5);
    bottom.fillStyle(0xf5f5f5).fillCircle(0, 0, r);
    bottom.fillStyle(0xd7d7e0).slice(0, 0, r, 0.2, Math.PI - 0.2, false).fillPath();
    bottom.fillStyle(0x1a1420).fillRect(-r - 5, -6, (r + 5) * 2, 8);

    // couvercle : pivote autour de sa charnière (bord gauche)
    const lidG = this.add.graphics({ x: r + 5, y: 0 });
    lidG.fillStyle(0x1a1420).slice(0, 0, r + 5, Math.PI, 0, false).fillPath();
    lidG.fillStyle(0xe53935).slice(0, 0, r, Math.PI, 0, false).fillPath();
    lidG.fillStyle(0xb71c1c).slice(0, 0, r, -0.5, 0, false).fillPath();
    lidG.fillStyle(0xff8a80).fillEllipse(-r * 0.45, -r * 0.55, r * 0.42, r * 0.22);
    lidG.fillStyle(0x1a1420).fillRect(-r - 5, -6, (r + 5) * 2, 6);
    this.lid = this.add.container(-r - 5, 0, [lidG]);

    const ring = this.add.circle(0, 0, 22, 0x1a1420);
    this.button = this.add.circle(0, 0, 15, 0xf5f5f5);
    const shine = this.add.circle(-4, -4, 5, 0xffffff);
    this.ball = this.add.container(BALL_X, BALL_Y, [bottom, this.lid, ring, this.button, shine]);
    this.idle = this.tweens.add({ targets: this.ball, y: BALL_Y - 8, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private refresh(): void {
    const { width } = this.scale;
    this.coinsText.setText(`¤ ${save.data.coins}`);
    const left = pullsBeforePity(save.data.gacha.pity);
    this.pityText.setText(`Légendaire garanti dans ${left} capture${left > 1 ? 's' : ''}`);
    const ratio = save.data.gacha.pity / GACHA.pityLegendary;
    this.pityBar.clear();
    this.pityBar.fillStyle(0x0d0b16).fillRoundedRect(width / 2 - 160, 366, 320, 10, 4);
    this.pityBar.fillStyle(RARITIES.legendaire.color).fillRoundedRect(width / 2 - 160, 366, Math.max(6, 320 * ratio), 10, 4);
    this.pityBar.lineStyle(1, 0x6a58a8).strokeRoundedRect(width / 2 - 160, 366, 320, 10, 4);
    const { x1, x10 } = ECONOMY.pullPrice;
    this.buttons[0]?.setAlpha(save.data.coins >= x1 ? 1 : 0.45);
    this.buttons[1]?.setAlpha(save.data.coins >= x10 ? 1 : 0.45);
  }

  private pull(count: number, price: number): void {
    if (this.busy || this.overlay) return;
    if (!save.spend(price)) {
      this.cameras.main.shake(150, 0.006);
      this.pityText.setText('Pas assez de pièces !').setColor('#ff6b6b');
      this.time.delayedCall(900, () => {
        this.pityText.setColor('#ffd54f');
        this.refresh();
      });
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

  /**
   * Ouverture : la Poké Ball saute et tremble 3 fois, son bouton s'allume de la couleur
   * de la meilleure rareté, le couvercle s'ouvre, un rayon de lumière jaillit, puis flash.
   */
  private animateOpening(shown: Shown[]): void {
    const best = shown.reduce((b, r) => (RARITY_ORDER.indexOf(r.rarity) > RARITY_ORDER.indexOf(b) ? r.rarity : b), 'commune' as RarityId);
    const color = RARITIES[best].color;
    const tier = RARITY_ORDER.indexOf(best);
    const rare = tier >= RARITY_ORDER.indexOf('epique');
    this.idle.pause();
    this.ball.setY(BALL_Y);

    this.tweens.chain({
      targets: this.ball,
      tweens: [
        { y: BALL_Y - 30, duration: 180, ease: 'Quad.easeOut' },
        { y: BALL_Y, duration: 200, ease: 'Bounce.easeOut' },
        { angle: -16, duration: 110, yoyo: true, repeat: 0 },
        { angle: 16, duration: 110, yoyo: true, delay: 160 },
        {
          angle: -16,
          duration: 110,
          yoyo: true,
          delay: 160,
          onStart: () => this.button.setFillStyle(color),
        },
      ],
      onComplete: () => this.burst(shown, color, rare, tier),
    });
    this.tweens.add({ targets: this.button, scale: { from: 1, to: 1.25 }, duration: 160, yoyo: true, repeat: 4 });
    sfx.pick();
  }

  private burst(shown: Shown[], color: number, rare: boolean, tier: number): void {
    this.tweens.add({ targets: this.lid, angle: -75, duration: 260, ease: 'Back.easeOut' });
    // rayon de lumière
    const beam = this.add.rectangle(BALL_X, BALL_Y - 4, 60 + tier * 14, 520, color, 0.75).setOrigin(0.5, 1).setDepth(30).setBlendMode(Phaser.BlendModes.ADD).setScale(1, 0);
    this.tweens.add({ targets: beam, scaleY: 1, duration: 320, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: beam, alpha: 0, delay: 380, duration: 400, onComplete: () => beam.destroy() });
    this.particles.setParticleTint(color);
    this.particles.explode(30 + tier * 18, BALL_X, BALL_Y - 10);
    this.particles.setParticleTint(0xffffff);
    this.particles.explode(14, BALL_X, BALL_Y - 10);
    this.time.delayedCall(380, () => {
      // flash coloré qui laisse voir la scène (plus fort pour Épique et au-dessus)
      const { width, height } = this.scale;
      const flash = this.add.rectangle(0, 0, width, height, color, rare ? 0.75 : 0.5).setOrigin(0).setDepth(45);
      this.tweens.add({ targets: flash, alpha: 0, duration: rare ? 900 : 500, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
      if (rare) {
        this.cameras.main.shake(320, 0.008);
        sfx.evolve();
      } else sfx.levelUp();
      this.showResults(shown);
    });
  }

  private showResults(shown: Shown[]): void {
    const { width, height } = this.scale;
    const o = this.add.container(0, 0).setDepth(50);
    this.overlay = o;
    const shade = this.add.rectangle(0, 0, width, height, 0x05040a, 0.84).setOrigin(0).setInteractive();
    o.add(shade);
    o.add(label(this, width / 2, 36, shown.length > 1 ? 'CAPTURE x10' : 'CAPTURE', 24, '#ffd84a').setOrigin(0.5));

    const big = shown.length === 1;
    const cw = big ? 220 : 160;
    const ch = big ? 280 : 200;
    const cols = big ? 1 : 5;
    const x0 = width / 2 - ((Math.min(cols, shown.length) - 1) * (cw + 12)) / 2;
    shown.forEach((r, i) => {
      const x = x0 + (i % cols) * (cw + 12);
      const y = big ? height / 2 + 10 : 170 + Math.floor(i / cols) * (ch + 14);
      this.card(o, x, y, cw, ch, r, big, i * 160);
    });
    const hint = label(this, width / 2, height - 18, 'Clic ou Espace pour continuer', 13, '#9aa6c4').setOrigin(0.5).setAlpha(0);
    o.add(hint);
    this.time.delayedCall(shown.length * 160 + 500, () => {
      hint.setAlpha(1);
      this.busy = false;
      shade.once('pointerup', () => this.closeResults());
      this.input.keyboard!.once('keydown-SPACE', () => this.closeResults());
      this.input.keyboard!.once('keydown-ENTER', () => this.closeResults());
    });
  }

  /** Carte qui arrive face cachée (dos Poké Ball) puis se retourne. */
  private card(o: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, r: Shown, big: boolean, delay: number): void {
    const p = ROSTER.find((e) => e.id === r.id)!;
    const rr = RARITIES[r.rarity];
    const top = RARITY_ORDER.indexOf(r.rarity) >= RARITY_ORDER.indexOf('epique');

    const back = this.add.container(x, y).setScale(0.2).setAlpha(0);
    const bg = this.add.graphics();
    bg.fillStyle(0x2a1f4a).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    bg.lineStyle(3, rr.color).strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    bg.fillStyle(0xe53935).slice(0, 0, w * 0.22, Math.PI, 0, false).fillPath();
    bg.fillStyle(0xf5f5f5).slice(0, 0, w * 0.22, 0, Math.PI, false).fillPath();
    bg.fillStyle(0x1a1420).fillRect(-w * 0.22, -3, w * 0.44, 6).fillCircle(0, 0, 9);
    bg.fillStyle(0xf5f5f5).fillCircle(0, 0, 5);
    back.add(bg);
    o.add(back);

    const front = this.add.container(x, y).setScale(0, 1);
    const fg = this.add.graphics();
    fg.fillStyle(0x1a1530).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    fg.lineStyle(top ? 4 : 3, rr.color).strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    front.add(fg);
    const glow = this.add.circle(0, -h * 0.12, w * 0.42, rr.color, top ? 0.35 : 0.18);
    front.add(glow);
    if (top) this.tweens.add({ targets: glow, scale: { from: 0.85, to: 1.1 }, alpha: { from: 0.4, to: 0.15 }, duration: 700, yoyo: true, repeat: -1 });
    const img = this.add.image(0, -h * 0.12, creatureKey(p.id));
    fitToSize(img, big ? 130 : 86);
    front.add(img);
    front.add(label(this, 0, h * 0.24, p.name, big ? 22 : 15).setOrigin(0.5));
    front.add(label(this, 0, h * 0.24 + (big ? 26 : 19), rr.label.toUpperCase(), big ? 13 : 11, toCss(rr.color)).setOrigin(0.5));
    const tag = r.isNew ? 'NOUVEAU !' : `+${r.fragments} fragments`;
    front.add(label(this, 0, h / 2 - (big ? 22 : 16), tag, big ? 15 : 12, r.isNew ? '#69f08a' : '#c9d3ea').setOrigin(0.5));
    if (r.guaranteed) front.add(label(this, w / 2 - 8, -h / 2 + 8, 'garanti', 10, '#ffd54f').setOrigin(1, 0));
    o.add(front);

    this.tweens.chain({
      tweens: [
        { targets: back, scale: 1, alpha: 1, duration: 220, delay, ease: 'Back.easeOut' },
        { targets: back, scaleX: 0, duration: 120, delay: 120, ease: 'Quad.easeIn' },
        {
          targets: front,
          scaleX: 1,
          duration: 140,
          ease: 'Quad.easeOut',
          onStart: () => {
            if (top) {
              this.particles.setParticleTint(rr.color);
              this.particles.explode(24, x, y);
            }
            sfx.pick();
          },
        },
      ],
    });
  }

  private closeResults(): void {
    if (!this.overlay || this.busy) return;
    this.overlay.destroy();
    this.overlay = null;
    this.lid.setAngle(0);
    this.button.setFillStyle(0xf5f5f5);
    this.ball.setAngle(0);
    this.idle.resume();
    this.refresh();
  }
}
