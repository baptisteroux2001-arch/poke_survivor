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
import { menuBackdrop } from '../gfx/backdrops';
import { drawBarFill, panel, UI } from '../gfx/uiKit';
import { Button } from '../ui/Button';
import { pokeballIcon, screenHeader } from '../ui/screen';
import { label } from '../ui/text';
import { addGlint } from '../ui/glint';
import { CaptureFx, hue, RAINBOW } from '../gfx/captureFx';
import { RES, setupView, VIEW } from '../ui/view';

interface Shown extends PullResult {
  isNew: boolean;
  fragments: number;
}

/** Une carte de résultat : dos, face, et une couche « sous la carte » pour les rayons et halos. */
interface CardSlot {
  r: Shown;
  tier: number;
  x: number;
  y: number;
  w: number;
  h: number;
  big: boolean;
  slot: Phaser.GameObjects.Container;
  under: Phaser.GameObjects.Container;
  back: Phaser.GameObjects.Container;
  backPanel: Phaser.GameObjects.NineSlice;
  front: Phaser.GameObjects.Container;
  frontPanel: Phaser.GameObjects.NineSlice;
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
  private idle: Phaser.Tweens.Tween | null = null;
  private busy = false;
  private overlay: Phaser.GameObjects.Container | null = null;
  private buttons: Button[] = [];
  private ballFx!: CaptureFx;
  private cardFx!: CaptureFx;
  /** Pénombre de la scène pendant les grosses ouvertures. */
  private dim!: Phaser.GameObjects.Rectangle;
  /** Voile qui isole la carte révélée (Légendaire, Secret). */
  private focusShade!: Phaser.GameObjects.Rectangle;
  /** Fissures sur la Poké Ball (Secret). */
  private crack!: Phaser.GameObjects.Graphics;
  /** Effets de la charge qui s'effacent à l'ouverture. */
  private fading: Phaser.GameObjects.GameObject[] = [];
  /** Numéro de l'animation en cours : « Passer » l'incrémente, ce qui annule tous les rappels en attente. */
  private gen = 0;
  /** Tirage en cours d'animation (pour l'afficher directement si on passe). */
  private pending: Shown[] | null = null;
  private skipButton!: Button;
  /** Tremblement de la Poké Ball pendant les parasites (Secret). */
  private ballJitter: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('Gacha');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    this.busy = false;
    this.overlay = null;
    this.fading = [];
    this.ballFx = new CaptureFx(this);
    this.cardFx = new CaptureFx(this);
    const { width, height } = VIEW;
    menuBackdrop(this, 0x2c1c56, 0x0c0818);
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

    // socle lumineux sous la Poké Ball
    const base = this.add.graphics();
    base.fillStyle(0x1a1236).fillEllipse(BALL_X, BALL_Y + 96, 260, 46);
    base.fillStyle(0x4a3a8a).fillEllipse(BALL_X, BALL_Y + 92, 240, 36);
    base.fillStyle(0x6c58b8).fillEllipse(BALL_X, BALL_Y + 90, 200, 24);
    base.fillStyle(0x9a86e0, 0.6).fillEllipse(BALL_X, BALL_Y + 88, 120, 10);

    this.coinsText = screenHeader(this, 'CENTRE DE CAPTURE', 0x7e57c2, undefined, () => {
      if (this.overlay) this.closeResults();
      else if (!this.busy) this.scene.start('Menu');
    });

    this.buildRatesPanel();
    this.dim = this.add.rectangle(0, 0, width, height, 0x000000, 1).setOrigin(0).setDepth(20).setAlpha(0);
    this.buildBall();


    // Pitié
    this.pityBar = this.add.graphics();
    this.pityText = label(this, width / 2, 346, '', 14, '#ffd54f').setOrigin(0.5);

    const { x1, x10 } = ECONOMY.pullPrice;
    this.buttons = [
      new Button(this, width / 2 - 140, 428, `Capture x1 · ${x1}`, () => this.pull(1, x1), 250, 52, 'red').withIcon('coin', 2.5),
      new Button(this, width / 2 + 140, 428, `Capture x10 · ${x10}`, () => this.pull(10, x10), 250, 52, 'gold').withIcon('coin', 2.5),
    ];
    label(this, width / 2 + 140, 468, `1 ${RARITIES[GACHA.tenPullMinRarity].label} garanti`, 12, toCss(RARITIES[GACHA.tenPullMinRarity].color)).setOrigin(0.5);
    label(this, width / 2, height - 22, 'Un Pokémon déjà obtenu donne des fragments, pour le monter de niveau dans le Pokédex.', 12, '#a89cd0').setOrigin(0.5);
    this.skipButton = new Button(this, width - 84, height - 30, 'Passer ▶▶', () => this.skip(), 140, 38, 'dark').setDepth(300).setVisible(false);
    this.input.keyboard!.on('keydown-SPACE', () => this.busy && this.skip());
    this.refresh();
  }

  /** Enveloppe un rappel d'animation : il ne s'exécute pas si l'animation a été passée entre-temps. */
  private live<A extends unknown[]>(fn: (...a: A) => void): (...a: A) => void {
    const g = this.gen;
    return (...a: A) => {
      if (g === this.gen) fn(...a);
    };
  }

  private startIdle(): void {
    this.idle?.remove();
    this.ball.setPosition(BALL_X, BALL_Y);
    this.idle = this.tweens.add({ targets: this.ball, y: BALL_Y - 8, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Passe l'animation : coupe tout et affiche directement les cartes retournées. */
  private skip(): void {
    if (!this.busy || !this.pending) return;
    this.gen++;
    this.tweens.killTweensOf([this.ball, this.lid, this.dim, this.glow, this.cameras.main, ...this.fading]);
    this.ballJitter?.remove();
    this.ballJitter = null;
    this.ballFx.clear();
    this.cardFx.clear();
    for (const f of this.fading) f.destroy();
    this.fading = [];
    this.overlay?.destroy();
    this.overlay = null;
    this.dim.setAlpha(0);
    this.crack.clear();
    this.lid.setAngle(-75);
    this.ball.setPosition(BALL_X, BALL_Y).setAngle(0);
    this.cameras.main.setZoom(RES);
    this.showResults(this.pending, true);
  }

  /** Panneau des taux : pierre de couleur, nom, barre et pourcentage pour chaque rareté. */
  private buildRatesPanel(): void {
    const x = 18;
    const y = 62;
    const w = 214;
    const h = 196;
    panel(this, x, y, w, h, 'panel');
    const g = this.add.graphics();
    g.fillStyle(0x7e57c2).fillRect(x + 8, y + 8, w - 16, 20);
    g.fillStyle(0xffffff, 0.3).fillRect(x + 8, y + 8, w - 16, 3);
    g.fillStyle(0x000000, 0.25).fillRect(x + 8, y + 26, w - 16, 2);
    label(this, x + w / 2, y + 17, "TAUX D'APPARITION", 13, '#ffffff').setOrigin(0.5);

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
      g.fillStyle(UI.ink).fillRect(bx - 2, ry - 5, bw + 4, 10);
      g.fillStyle(0x242b3f).fillRect(bx, ry - 3, bw, 6);
      drawBarFill(g, bx, ry - 3, bw, 6, Math.max(0.06, Math.sqrt(GACHA.rates[r]) / max), rr.color);
      label(this, x + w - 8, ry, `${String(GACHA.rates[r]).replace('.', ',')} %`, 12).setOrigin(1, 0.5);
    });
  }

  /** Poké Ball en deux moitiés (le couvercle rouge s'ouvre au tirage). */
  private buildBall(): void {
    const r = BALL_R;
    this.glow = this.add.circle(BALL_X, BALL_Y, r + 26, 0xffffff, 0.08).setDepth(24);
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
    this.crack = this.add.graphics();
    this.ball = this.add.container(BALL_X, BALL_Y, [bottom, this.lid, ring, this.button, shine, this.crack]).setDepth(25);
    this.startIdle();
  }

  private refresh(): void {
    const { width } = VIEW;
    this.coinsText.setText(`${save.data.coins}`);
    const left = pullsBeforePity(save.data.gacha.pity);
    this.pityText.setText(`Légendaire garanti dans ${left} capture${left > 1 ? 's' : ''}`);
    const ratio = save.data.gacha.pity / GACHA.pityLegendary;
    const g = this.pityBar.clear();
    const bx = width / 2 - 160;
    g.fillStyle(UI.ink).fillRect(bx - 4, 360, 328, 18);
    g.fillStyle(0x6c58b8).fillRect(bx - 2, 362, 324, 14);
    g.fillStyle(0x242b3f).fillRect(bx, 364, 320, 10);
    drawBarFill(g, bx, 364, 320, 10, ratio, RARITIES.legendaire.color);
    // graduations
    for (let k = 1; k < 6; k++) g.fillStyle(0x000000, 0.3).fillRect(bx + (320 * k) / 6 - 1, 364, 2, 10);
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
    this.pending = shown;
    this.skipButton.setVisible(true);
    this.animateOpening(shown);
  }

  /**
   * Ouverture de la Poké Ball, de plus en plus spectaculaire selon la meilleure rareté du tirage :
   * saut et 3 tremblements (toujours), étincelles (Rare+), pénombre et charge d'énergie (Épique+),
   * vrille et rayons dorés (Légendaire+). Le Secret se fait passer pour un Légendaire… puis tout
   * s'éteint, parasites, fissures arc-en-ciel et explosion.
   */
  private animateOpening(shown: Shown[]): void {
    const best = shown.reduce((b, r) => (RARITY_ORDER.indexOf(r.rarity) > RARITY_ORDER.indexOf(b) ? r.rarity : b), 'commune' as RarityId);
    const tier = RARITY_ORDER.indexOf(best);
    const secret = best === 'secret';
    const color = RARITIES[best].color;
    const tease = secret ? RARITIES.legendaire.color : color;
    const fx = this.ballFx;
    const T = (ms: number, fn: () => void) => this.time.delayedCall(ms, this.live(fn));
    this.idle?.pause();
    this.ball.setPosition(BALL_X, BALL_Y).setAngle(0);
    let t = 0;

    // pénombre pour les grosses raretés
    if (tier >= 3) this.tweens.add({ targets: this.dim, alpha: tier >= 4 ? 0.8 : 0.55, duration: 300 });

    // saut (avec vrille pour Légendaire et Secret)
    const high = tier >= 4;
    this.tweens.chain({
      targets: this.ball,
      tweens: [
        { y: BALL_Y - (high ? 60 : 30), angle: high ? 360 : 0, duration: high ? 460 : 180, ease: 'Quad.easeOut', onComplete: () => this.ball.setAngle(0) },
        { y: BALL_Y, duration: 220, ease: 'Bounce.easeOut' },
      ],
    });
    t += high ? 700 : 420;

    // 3 tremblements : le bouton s'allume de plus en plus
    const pause = tier >= 4 ? 320 : tier >= 2 ? 230 : 160;
    for (let k = 0; k < 3; k++) {
      T(t, () => {
        sfx.wiggle();
        this.tweens.add({ targets: this.ball, angle: k % 2 ? 16 : -16, duration: 110, yoyo: true, ease: 'Sine.easeInOut' });
        const last = k === 2;
        if (tier >= 1 || last) this.button.setFillStyle(tier >= 1 ? tease : 0xffffff);
        if (!last && tier >= 1) T(160, () => this.button.setFillStyle(0xf5f5f5));
        if (tier >= 1) this.glow.setFillStyle(tease);
        if (tier >= 2) fx.burst(BALL_X, BALL_Y, 4 + tier * 3, [tease, 0xffffff], 160, 40);
      });
      t += 220 + pause;
    }

    // charge d'énergie (Épique+)
    if (tier >= 3) {
      const dur = high ? 1100 : 700;
      T(t, () => {
        sfx.charge(dur / 1000, high ? 1600 : 900);
        fx.converge(BALL_X, BALL_Y, 230, [tease, 0xffffff], dur, 26);
        const rays = fx.rays(BALL_X, BALL_Y, high ? [tease, 0xfff3b0] : tease, { count: 14, radius: 440, alpha: 0, spin: 5000, depth: 22 });
        this.tweens.add({ targets: rays, alpha: 0.45, duration: dur });
        const aura = fx.track(this.add.circle(BALL_X, BALL_Y, BALL_R + 20, tease, 1).setAlpha(0).setDepth(24).setBlendMode(Phaser.BlendModes.ADD));
        this.tweens.add({ targets: aura, alpha: 0.5, scale: 1.7, duration: dur, ease: 'Sine.easeIn' });
        this.fading.push(rays, aura);
        this.tweens.add({ targets: this.ball, x: BALL_X + 3, duration: 40, yoyo: true, repeat: Math.floor(dur / 80) - 1 });
      });
      t += dur;
    }

    // le twist du Secret
    if (secret) {
      T(t, () => {
        for (const f of this.fading) this.tweens.add({ targets: f, alpha: 0, duration: 80 });
        this.button.setFillStyle(0x10121a);
        this.glow.setFillStyle(0x000000);
        this.tweens.add({ targets: this.dim, alpha: 0.95, duration: 120 });
        sfx.heartbeat();
        this.cameras.main.shake(120, 0.004);
      });
      t += 560;
      T(t, () => {
        sfx.heartbeat();
        this.cameras.main.shake(140, 0.007);
      });
      t += 480;
      T(t, () => {
        fx.glitch(1100, 46);
        sfx.glitch();
        T(550, () => sfx.glitch());
        this.cameras.main.shake(1100, 0.008);
        fx.track(this.tweens.addCounter({ from: 0, to: 5, duration: 1100, onUpdate: (tw) => this.button.setFillStyle(hue(tw.getValue()!)) }));
        this.ballJitter = fx.track(this.time.addEvent({ delay: 40, repeat: 26, callback: () => this.ball.setPosition(BALL_X + Phaser.Math.Between(-6, 6), BALL_Y + Phaser.Math.Between(-4, 4)) }));
        [0, 300, 650].forEach((d, i) => T(d, () => this.drawCracks(i + 1)));
        T(350, () => {
          sfx.charge(0.75, 2400);
          const rays = fx.rays(BALL_X, BALL_Y, RAINBOW, { count: 18, radius: 500, width: 0.07, alpha: 0, spin: 1600, depth: 22 });
          this.tweens.add({ targets: rays, alpha: 0.75, duration: 700 });
          this.fading.push(rays);
          fx.converge(BALL_X, BALL_Y, 260, RAINBOW, 700, 26);
        });
      });
      t += 1150;
    }

    T(t, () => this.burst(shown, tier, color));
  }

  /** Fissures arc-en-ciel sur la Poké Ball (Secret), de plus en plus nombreuses. */
  private drawCracks(level: number): void {
    const paths = [
      [0, 0, 14, -10, 22, -6, 36, -22, 50, -26],
      [0, 0, -12, -14, -20, -10, -30, -32, -26, -48],
      [0, 0, -16, 8, -30, 4, -44, 18, -60, 16],
      [0, 0, 10, 16, 24, 20, 30, 40, 42, 50],
      [0, 0, 4, -20, -2, -36, 6, -54],
      [0, 0, 20, 6, 36, 2, 52, 14, 64, 10],
    ];
    const g = this.crack.clear();
    paths.slice(0, level * 2).forEach((p, i) => {
      const pts = [];
      for (let k = 0; k < p.length; k += 2) pts.push({ x: p[k], y: p[k + 1] });
      g.lineStyle(7, RAINBOW[i % RAINBOW.length], 0.7).strokePoints(pts);
      g.lineStyle(3, 0xffffff, 1).strokePoints(pts);
    });
  }

  private burst(shown: Shown[], tier: number, color: number): void {
    const fx = this.ballFx;
    const secret = tier === 5;
    this.ballJitter?.remove();
    this.ballJitter = null;
    this.ball.setPosition(BALL_X, BALL_Y);
    this.tweens.add({ targets: this.lid, angle: -75, duration: 260, ease: 'Back.easeOut' });
    sfx.boom(tier >= 3);
    // colonne(s) de lumière
    const cols = secret ? RAINBOW : [color];
    cols.forEach((c, i) => {
      const w = (60 + tier * 14) * (secret ? 0.45 : 1);
      const off = secret ? (i - (cols.length - 1) / 2) * w * 0.8 : 0;
      const beam = this.add.rectangle(BALL_X + off, BALL_Y - 4, w, 560, c, 0.75).setOrigin(0.5, 1).setDepth(30).setBlendMode(Phaser.BlendModes.ADD).setScale(1, 0);
      this.tweens.add({ targets: beam, scaleY: 1, duration: 320, delay: i * 30, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: beam, alpha: 0, delay: 380 + tier * 80, duration: 400, onComplete: () => beam.destroy() });
    });
    // ondes de choc, étincelles, secousse
    const rings = [1, 1, 2, 2, 3, 5][tier];
    for (let k = 0; k < rings; k++) {
      const c = secret ? RAINBOW[k % RAINBOW.length] : k % 2 ? 0xffffff : color;
      fx.shockwave(BALL_X, BALL_Y, c, 3 + k * 1.2 + tier * 0.4, 520 + k * 80, k * 110, 35);
    }
    fx.burst(BALL_X, BALL_Y - 10, 24 + tier * 22, secret ? RAINBOW : [color, 0xffffff], 300 + tier * 40, 40);
    if (tier >= 2) this.cameras.main.shake(200 + tier * 80, 0.003 * tier);
    if (tier >= 4) fx.confetti(secret ? RAINBOW : [color, 0xfff3b0, 0xffffff], 1300, 1.5, 41);
    if (secret) {
      const cam = this.cameras.main;
      this.tweens.chain({ targets: cam, tweens: [{ zoom: RES * 1.12, duration: 120, ease: 'Quad.easeOut' }, { zoom: RES, duration: 420, ease: 'Quad.easeInOut' }] });
    }
    this.time.delayedCall(380, this.live(() => {
      fx.flash(tier >= 4 ? 0xffffff : color, tier >= 3 ? 0.8 : 0.45, tier >= 3 ? 900 : 500, 45);
      if (secret) RAINBOW.forEach((c, i) => this.time.delayedCall(120 + i * 90, this.live(() => fx.flash(c, 0.3, 260, 46))));
      if (tier < 3) sfx.levelUp();
      for (const f of this.fading) this.tweens.add({ targets: f, alpha: 0, duration: 500 });
      this.tweens.add({ targets: this.dim, alpha: 0, duration: 500 });
      this.showResults(shown);
    }));
  }

  /** Résultats : les cartes sortent de la Poké Ball face cachée, puis se retournent de la moins rare à la plus rare. */
  private showResults(shown: Shown[], instant = false): void {
    const { width, height } = VIEW;
    const o = this.add.container(0, 0).setDepth(50);
    this.overlay = o;
    const shade = this.add.rectangle(0, 0, width, height, 0x05040a, 0.84).setOrigin(0).setInteractive();
    o.add(shade);
    o.add(label(this, width / 2, 36, shown.length > 1 ? 'CAPTURE x10 !' : 'CAPTURE !', 28, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 7 }).setOrigin(0.5));

    const sorted = shown.map((r) => ({ r, tier: RARITY_ORDER.indexOf(r.rarity) })).sort((a, b) => a.tier - b.tier);
    const big = shown.length === 1;
    const cw = big ? 220 : 160;
    const ch = big ? 280 : 200;
    const cols = big ? 1 : 5;
    const x0 = width / 2 - ((Math.min(cols, shown.length) - 1) * (cw + 12)) / 2;
    const cards = sorted.map(({ r, tier }, i) => {
      const x = x0 + (i % cols) * (cw + 12);
      const y = big ? height / 2 + 10 : 170 + Math.floor(i / cols) * (ch + 14);
      return this.makeCard(o, x, y, cw, ch, r, tier, big);
    });
    // voile qui assombrit les autres cartes pendant une révélation Légendaire / Secret
    this.focusShade = this.add.rectangle(0, 0, width, height, 0x000000, 1).setOrigin(0).setAlpha(0);
    o.add(this.focusShade);

    const hint = label(this, width / 2, height - 18, 'Clic ou Espace pour continuer', 13, '#9aa6c4').setOrigin(0.5).setAlpha(0);
    o.add(hint);
    const finish = () => {
      hint.setAlpha(1);
      this.busy = false;
      this.pending = null;
      this.skipButton.setVisible(false);
      // petit délai : la touche qui a fait « Passer » ne doit pas aussi fermer l'écran
      this.time.delayedCall(150, () => {
        shade.once('pointerup', () => this.closeResults());
        this.input.keyboard!.once('keydown-SPACE', () => this.closeResults());
        this.input.keyboard!.once('keydown-ENTER', () => this.closeResults());
      });
    };

    if (instant) {
      // animation passée : toutes les cartes retournées, avec leur halo
      for (const c of cards) {
        c.back.setScale(0, 1);
        c.front.setScale(1);
        const col = RARITIES[c.r.rarity].color;
        if (c.tier >= 2) this.halo(c, c.tier >= 5 ? 0xffffff : col, 0.2 + c.tier * 0.05);
        if (c.tier >= 3) this.cardFx.rays(0, 0, c.tier >= 5 ? RAINBOW : col, { count: 12, radius: c.w * 0.9, alpha: 0.35, spin: 6000, parent: c.under });
        if (c.tier >= 5) c.frontPanel.setTint(0xff9ad5);
      }
      sfx.levelUp();
      finish();
      return;
    }

    // distribution : les cartes jaillissent de la Poké Ball
    cards.forEach((c, i) => {
      c.slot.setPosition(BALL_X, BALL_Y).setScale(0.15).setAlpha(0).setAngle(Phaser.Math.Between(-40, 40));
      this.tweens.add({ targets: c.slot, x: c.x, y: c.y, scale: 1, alpha: 1, angle: 0, delay: i * 70, duration: 340, ease: 'Back.easeOut', onStart: () => sfx.pick() });
    });
    this.time.delayedCall(cards.length * 70 + 500, this.live(() => this.revealFrom(cards, 0, finish)));
  }

  private revealFrom(cards: CardSlot[], i: number, done: () => void): void {
    if (!this.overlay) return;
    if (i >= cards.length) return done();
    this.reveal(cards[i], () => this.revealFrom(cards, i + 1, done));
  }

  /** Carte face cachée (dos Poké Ball) et sa face, prêtes à être retournées. */
  private makeCard(o: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, r: Shown, tier: number, big: boolean): CardSlot {
    const p = ROSTER.find((e) => e.id === r.id)!;
    const rr = RARITIES[r.rarity];
    const slot = this.add.container(x, y);
    const under = this.add.container(0, 0);
    const back = this.add.container(0, 0);
    const backPanel = panel(this, 0, 0, w, h, 'card', UI.red).setOrigin(0.5);
    back.add([backPanel, pokeballIcon(this, 0, 0, Math.round(w * 0.2))]);

    const front = this.add.container(0, 0).setScale(0, 1);
    const frontPanel = panel(this, 0, 0, w, h, 'card', rr.color).setOrigin(0.5);
    front.add(frontPanel);
    front.add(this.add.circle(0, -h * 0.12, w * 0.42, rr.color, tier >= 3 ? 0.3 : 0.16));
    const img = this.add.image(0, -h * 0.12, creatureKey(p.id));
    fitToSize(img, big ? 130 : 86);
    front.add(img);
    front.add(label(this, 0, h * 0.24, p.name, big ? 22 : 15).setOrigin(0.5));
    front.add(label(this, 0, h * 0.24 + (big ? 26 : 19), rr.label.toUpperCase(), big ? 13 : 11, toCss(rr.color)).setOrigin(0.5));
    const tag = r.isNew ? 'NOUVEAU !' : `+${r.fragments} fragments`;
    front.add(label(this, 0, h / 2 - (big ? 22 : 16), tag, big ? 15 : 12, r.isNew ? '#69f08a' : '#c9d3ea').setOrigin(0.5));
    if (r.guaranteed) front.add(label(this, w / 2 - 10, -h / 2 + 10, 'garanti', 10, '#ffd54f').setOrigin(1, 0));
    slot.add([under, back, front]);
    o.add(slot);
    return { r, tier, x, y, w, h, big, slot, under, back, backPanel, front, frontPanel };
  }

  /** Retourne une carte ; `pop` = grossissement au moment où elle apparaît, avant de revenir à l'échelle `base`. */
  private flip(c: CardSlot, pop = 1, onFlipped?: () => void, base = 1): void {
    const g = this.gen;
    this.tweens.chain({
      tweens: [
        { targets: c.back, scaleX: 0, duration: 110, ease: 'Quad.easeIn' },
        {
          targets: c.front,
          scaleX: 1,
          duration: 140,
          ease: 'Quad.easeOut',
          onStart: () => {
            if (pop > 1) {
              c.slot.setScale(base * pop);
              this.tweens.add({ targets: c.slot, scale: base, duration: 480, ease: 'Back.easeOut' });
            }
            if (g !== this.gen) return;
            if (onFlipped) onFlipped();
            else sfx.pick();
          },
        },
      ],
    });
  }

  /** Halo lumineux qui pulse derrière une carte. */
  private halo(c: CardSlot, color: number, alpha: number): Phaser.GameObjects.Arc {
    const h = this.add.circle(0, 0, c.w * 0.72, color, alpha).setBlendMode(Phaser.BlendModes.ADD);
    c.under.add(h);
    this.cardFx.track(this.tweens.add({ targets: h, scale: { from: 0.9, to: 1.12 }, alpha: { from: alpha, to: alpha * 0.5 }, duration: 700, yoyo: true, repeat: -1 }));
    return h;
  }

  /** Assombrit tout sauf la carte révélée. */
  private focus(c: CardSlot, alpha: number): void {
    const o = this.overlay!;
    o.bringToTop(this.focusShade);
    o.bringToTop(c.slot);
    this.tweens.add({ targets: this.focusShade, alpha, duration: 260 });
  }

  private unfocus(): void {
    this.tweens.add({ targets: this.focusShade, alpha: 0, duration: 500 });
  }

  /**
   * Révélation d'une carte selon sa rareté :
   * Commune/Peu commune : simple ; Rare : léger ; Épique : travaillé ; Légendaire : extraordinaire ; Secret : de fou.
   */
  private reveal(c: CardSlot, next: () => void): void {
    const fx = this.cardFx;
    const col = RARITIES[c.r.rarity].color;
    const T = (ms: number, fn: () => void) => this.time.delayedCall(ms, this.live(() => this.overlay && fn()));
    switch (c.tier) {
      case 0: {
        this.flip(c);
        T(130, next);
        return;
      }
      case 1: {
        this.flip(c, 1, () => {
          fx.burst(c.x, c.y, 10, [col, 0xffffff], 160);
          sfx.sparkle(0);
        });
        T(230, next);
        return;
      }
      case 2: {
        // Rare : la carte s'illumine, petite onde et reflet
        c.backPanel.setTint(col);
        this.tweens.add({ targets: c.slot, scale: 1.08, duration: 150, yoyo: true });
        T(280, () =>
          this.flip(c, 1.12, () => {
            fx.shockwave(c.x, c.y, col, 2.6, 450);
            fx.burst(c.x, c.y, 18, [col, 0xffffff], 220);
            this.halo(c, col, 0.22);
            addGlint(this, c.front, -c.w / 2, c.w / 2, 0, c.h, 2200);
            sfx.sparkle(1);
          }),
        );
        T(760, next);
        return;
      }
      case 3: {
        // Épique : la carte tremble et aspire l'énergie, puis éclate en rayons violets
        c.backPanel.setTint(col);
        sfx.charge(0.6, 900);
        fx.converge(c.x, c.y, 130, [col, 0xffffff], 600);
        this.tweens.add({ targets: c.back, x: 3, duration: 40, yoyo: true, repeat: 7 });
        this.tweens.add({ targets: c.slot, scale: 1.1, duration: 600, ease: 'Sine.easeIn' });
        T(660, () =>
          this.flip(c, 1.35, () => {
            fx.shockwave(c.x, c.y, col, 3.2, 520);
            fx.shockwave(c.x, c.y, 0xffffff, 2.4, 420, 120);
            fx.burst(c.x, c.y, 40, [col, 0xffffff, 0xe1c8ff], 300);
            fx.rays(0, 0, col, { count: 10, radius: c.w * 1.1, alpha: 0.45, spin: 7000, parent: c.under });
            this.halo(c, col, 0.32);
            fx.twinkle(c.x, c.y, c.w, c.h, [col, 0xffffff]);
            fx.flash(col, 0.25, 350, 60);
            fx.banner('ÉPIQUE !', c.y - c.h / 2 - 2, toCss(0xe1b8ff), 22, 500, false, 95, c.x);
            this.cameras.main.shake(180, 0.005);
            sfx.boom(false);
            sfx.sparkle(2);
          }),
        );
        T(1500, next);
        return;
      }
      case 4: {
        // Légendaire : pénombre, la carte vient au centre et s'élève dans des rayons dorés,
        // flash blanc, fanfare, confettis, puis elle retourne à sa place
        const st = this.stage(c);
        this.focus(c, 0.82);
        c.backPanel.setTint(col);
        sfx.heartbeat();
        this.tweens.add({ targets: c.slot, x: st.x, y: st.y, scale: st.scale, duration: 420, ease: 'Back.easeOut' });
        let rays: Phaser.GameObjects.Graphics | null = null;
        T(420, () => {
          sfx.charge(1.1, 1600);
          rays = fx.rays(0, 0, [col, 0xfff3b0], { count: 16, radius: c.w * 1.7, alpha: 0, spin: 4000, parent: c.under }).setScale(0.2);
          this.tweens.add({ targets: rays, alpha: 0.6, scale: 1, duration: 1200, ease: 'Sine.easeIn' });
          fx.converge(st.x, st.y, 230, [col, 0xffffff], 1100);
          this.tweens.add({ targets: c.slot, y: st.y - 14, scale: st.scale * 1.12, duration: 1200, ease: 'Sine.easeInOut' });
          let n = 0;
          fx.track(this.time.addEvent({ delay: 40, repeat: 28, callback: () => c.back.setX(Phaser.Math.Between(-1, 1) * (1 + (n++ / 28) * 5)) }));
        });
        T(1680, () => {
          c.back.setX(0);
          fx.flash(0xffffff, 0.95, 550, 90);
          this.cameras.main.shake(420, 0.012);
          this.flip(
            c,
            1.4,
            () => {
              for (let k = 0; k < 3; k++) fx.shockwave(st.x, st.y, k === 1 ? 0xffffff : col, 3 + k * 1.4, 620, k * 130);
              fx.burst(st.x, st.y, 80, [col, 0xffffff, 0xfff3b0], 420);
              fx.confetti([col, 0xfff3b0, 0xffffff, 0xffa000], 2200, 1.4);
              fx.banner('LÉGENDAIRE !', st.bannerY, '#ffcb05', 50, 1100);
              this.halo(c, col, 0.45);
              sfx.boom(true);
              sfx.fanfare();
              this.tweens.add({ targets: c.slot, y: st.y, duration: 500, delay: 300, ease: 'Sine.easeOut' });
            },
            st.scale,
          );
        });
        T(3700, () => this.backToSlot(c, rays, () => fx.twinkle(c.x, c.y, c.w + 20, c.h + 20, [col, 0xffffff])));
        T(4200, () => {
          this.unfocus();
          next();
        });
        return;
      }
      default: {
        // Secret : noir total, la carte vient au centre, battements de cœur, parasites, « ? ? ? »,
        // rayons arc-en-ciel, explosion de couleurs, carte irisée
        const st = this.stage(c);
        this.focus(c, 0.95);
        this.tweens.add({ targets: c.slot, x: st.x, y: st.y, scale: st.scale, duration: 420, ease: 'Back.easeOut' });
        let rays: Phaser.GameObjects.Graphics | null = null;
        let jitter: Phaser.Time.TimerEvent | null = null;
        const beat = () => {
          sfx.heartbeat();
          this.tweens.add({ targets: c.slot, scale: st.scale * 1.08, duration: 120, yoyo: true });
          this.cameras.main.shake(110, 0.005);
        };
        T(450, beat);
        T(1070, beat);
        const { width } = VIEW;
        const q = fx.track(label(this, width / 2, st.bannerY, '? ? ?', 44, '#ffffff', { strokeThickness: 8 }).setOrigin(0.5).setDepth(94).setAlpha(0));
        T(1700, () => {
          fx.glitch(1150);
          sfx.glitch();
          T(560, () => sfx.glitch());
          this.cameras.main.shake(1150, 0.007);
          jitter = fx.track(
            this.time.addEvent({
              delay: 40,
              repeat: 28,
              callback: () => {
                if (!q.active) return;
                c.slot.setX(st.x + Phaser.Math.Between(-8, 8));
                c.backPanel.setTint(hue(Math.random()));
                q.setAlpha(Math.random() < 0.7 ? 1 : 0).setX(width / 2 + Phaser.Math.Between(-6, 6)).setColor(Phaser.Display.Color.IntegerToColor(hue(Math.random())).rgba);
              },
            }),
          );
          T(520, () => {
            rays = fx.rays(0, 0, RAINBOW, { count: 18, radius: c.w * 2.2, width: 0.09, alpha: 0, spin: 1500, parent: c.under });
            this.tweens.add({ targets: rays, alpha: 0.75, duration: 600 });
            fx.converge(st.x, st.y, 300, RAINBOW, 650);
            sfx.charge(0.7, 2400);
            this.tweens.add({ targets: c.slot, scale: st.scale * 1.18, duration: 600, ease: 'Sine.easeIn' });
          });
        });
        T(2900, () => {
          jitter?.remove();
          q.destroy();
          c.slot.setX(st.x);
          fx.flash(0xffffff, 1, 650, 90);
          RAINBOW.forEach((rc, i) => this.time.delayedCall(140 + i * 90, this.live(() => fx.flash(rc, 0.3, 260, 89))));
          const cam = this.cameras.main;
          this.tweens.chain({ targets: cam, tweens: [{ zoom: RES * 1.14, duration: 120, ease: 'Quad.easeOut' }, { zoom: RES, duration: 500, ease: 'Quad.easeInOut' }] });
          cam.shake(700, 0.02);
          this.flip(
            c,
            1.5,
            () => {
              for (let k = 0; k < 5; k++) fx.shockwave(st.x, st.y, RAINBOW[k], 3 + k * 1.2, 680, k * 100);
              fx.burst(st.x, st.y, 150, RAINBOW, 520);
              fx.confetti(RAINBOW, 3500, 2.5);
              fx.banner('SECRET !!!', st.bannerY, '#ffffff', 60, 1700, true);
              const h = this.halo(c, 0xffffff, 0.45);
              fx.track(
                this.tweens.addCounter({
                  from: 0,
                  to: 1,
                  duration: 1400,
                  repeat: -1,
                  onUpdate: (tw) => {
                    const v = tw.getValue()!;
                    c.frontPanel.setTint(hue(v));
                    h.setFillStyle(hue(v + 0.5), h.fillAlpha);
                  },
                }),
              );
              sfx.boom(true);
              sfx.fanfare(true);
            },
            st.scale,
          );
        });
        T(5600, () => this.backToSlot(c, rays, () => fx.twinkle(c.x, c.y, c.w + 30, c.h + 30, RAINBOW)));
        T(6100, () => {
          this.unfocus();
          next();
        });
      }
    }
  }

  /** Où révéler une grosse carte : au centre de l'écran (agrandie), sauf si c'est déjà la carte unique au centre. */
  private stage(c: CardSlot): { x: number; y: number; scale: number; bannerY: number } {
    const { width, height } = VIEW;
    if (c.big) return { x: c.x, y: c.y, scale: 1, bannerY: c.y - c.h / 2 - 40 };
    return { x: width / 2, y: height / 2 + 30, scale: 1.45, bannerY: 74 };
  }

  /** Renvoie une carte révélée au centre vers sa place dans la grille (ses rayons rapetissent pour ne pas masquer les voisines). */
  private backToSlot(c: CardSlot, rays: Phaser.GameObjects.Graphics | null, then?: () => void): void {
    if (rays) this.tweens.add({ targets: rays, scale: 0.55, alpha: 0.35, duration: 450 });
    this.tweens.add({ targets: c.slot, x: c.x, y: c.y, scale: 1, duration: 450, ease: 'Cubic.easeInOut', onComplete: () => then?.() });
  }

  private closeResults(): void {
    if (!this.overlay || this.busy) return;
    this.cardFx.clear();
    this.ballFx.clear();
    this.overlay.destroy();
    this.overlay = null;
    this.fading = [];
    this.crack.clear();
    this.lid.setAngle(0);
    this.button.setFillStyle(0xf5f5f5);
    this.glow.setFillStyle(0xffffff);
    this.ball.setPosition(BALL_X, BALL_Y).setAngle(0);
    this.cameras.main.setZoom(RES);
    this.startIdle();
    this.refresh();
  }
}
