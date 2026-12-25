import Phaser from 'phaser';
import { music } from '../audio/music';
import { ECONOMY } from '../config/economy.config';
import { GACHA, RARITY_ORDER } from '../config/gacha.config';
import { RARITIES, type RarityId } from '../config/rarities.config';
import { GENERATIONS, ROSTER, type GenerationId } from '../config/roster';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { hasShiny, holoSweep, holoTexture, shinyKey, shinySparkle } from '../gfx/shiny';
import { SHINY } from '../config/shiny.config';
import { drawPack, drawRewardPack, drawSpecialPack, pullsBeforePity, type PullResult } from '../meta/gacha';
import { XMAS_BOOSTER } from '../config/event.config';
import { eventProgress, useEventPart } from '../meta/event';
import { REWARD_BOOSTER_IDS, REWARD_BOOSTERS, type RewardBoosterId } from '../config/player.config';
import { missionEvent } from '../meta/missions';
import { useGiftPart } from '../meta/gift';
import { rewardBoosters } from '../meta/player';
import { miniBooster } from './LevelsScene';
import { save } from '../meta/save';
import { menuBackdrop } from '../gfx/backdrops';
import { drawBarFill, panel, UI } from '../gfx/uiKit';
import { Button } from '../ui/Button';
import { screenHeader } from '../ui/screen';
import { keep, label } from '../ui/text';
import { addGlint } from '../ui/glint';
import { CaptureFx, hue, RAINBOW } from '../gfx/captureFx';
import { RES, setupView, VIEW, fullScreenRect } from '../ui/view';
import { boosterAccent, boosterTextures, type PackId, cardArtRect, cardBackTexture, cardFrontTexture, generateGachaArt, PACK_H, PACK_TEAR, PACK_W, xmasBowTexture } from '../gfx/gachaArt';

interface Shown extends PullResult {
  isNew: boolean;
  /** Doublon : Super Bonbons gagnés (ou pièces, si le Pokémon est déjà au niveau max). */
  candies: number;
  coins: number;
  /** Carte shiny (1 sur 500) ; `newShiny` : première version shiny de ce Pokémon. */
  shiny: boolean;
  newShiny: boolean;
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
  backPanel: Phaser.GameObjects.Image;
  /** Lueur colorée sur le dos (la carte « se charge » avant de se retourner). */
  backGlow: Phaser.GameObjects.Rectangle;
  front: Phaser.GameObjects.Container;
  frontPanel: Phaser.GameObjects.Image;
}

const PACK_R = 80;
/** Taille du booster à l'écran. */
const PW = PACK_W * 2;
const PH = PACK_H * 2;

/** Boosters : un par génération, avec sa mascotte. */
const BOOSTERS: Record<GenerationId, { mascot: string; title: string; titleColor: number; altar: number }> = {
  1: { mascot: 'dracaufeu', title: 'Flammes de Kanto', titleColor: 0xffe0a0, altar: 0xffa070 },
  2: { mascot: 'lugia', title: 'Vagues de Johto', titleColor: 0xe6f0ff, altar: 0x9ac4ff },
  3: { mascot: 'rayquaza', title: 'Ciel de Hoenn', titleColor: 0xfff0a8, altar: 0x8fe8a8 },
  4: { mascot: 'dialga', title: 'Diamant de Sinnoh', titleColor: 0xe0e8ff, altar: 0xa8b0ff },
  5: { mascot: 'zekrom', title: 'Noir & Blanc d\'Unys', titleColor: 0xe8f4ff, altar: 0x8ae0ff },
};
const GENS: GenerationId[] = [1, 2, 3, 4, 5];
/** Panneau des boosters : hauteur d'une ligne. */
/** Miniatures des boosters (panneau de droite, grille de 3 colonnes). */
const THUMB_S = 0.5;
const CELL_W = 80;
const CELL_H = 140;
const COLS = 3;
const PANEL_W = 16 + COLS * (CELL_W + 2) - 2;

/** Booster Shop : un booster par génération (1 à 5), ouverture x1 / x10 avec les pièces, pitié visible par booster. */
export class GachaScene extends Phaser.Scene {
  /** Centre du booster ; le haut du socle et l'ouverture (sous la bande déchirée) en découlent. */
  protected packX = 480;
  protected packY = 190;
  private get pedY(): number {
    return this.packY + 94;
  }
  private get openY(): number {
    return this.packY - PH / 2 + PACK_TEAR * 2;
  }
  private coinsText!: Phaser.GameObjects.Text;
  private pityText!: Phaser.GameObjects.Text;
  private pityBar!: Phaser.GameObjects.Graphics;
  protected pack!: Phaser.GameObjects.Container;
  /** Bande du haut du booster (se déchire à l'ouverture). */
  protected packTop!: Phaser.GameObjects.Container;
  /** Voile coloré sur le booster (il s'illumine de la couleur de la rareté). */
  private packShine!: Phaser.GameObjects.Rectangle;
  /** Booster choisi. */
  private booster: GenerationId = 1;
  /** Booster gagné avec les niveaux de joueur en cours d'ouverture (null : booster acheté). */
  private reward: RewardBoosterId | null = null;
  private rewardRows: { id: RewardBoosterId; count: Phaser.GameObjects.Text; btn: Button }[] = [];
  private boosterRows: { g: GenerationId; frame: Phaser.GameObjects.Graphics; pity: Phaser.GameObjects.Text; thumb: Phaser.GameObjects.Image }[] = [];
  private altarTint: Phaser.GameObjects.Image[] = [];
  protected glow!: Phaser.GameObjects.Arc;
  protected idle: Phaser.Tweens.Tween | null = null;
  protected busy = false;
  protected overlay: Phaser.GameObjects.Container | null = null;
  private buttons: Button[] = [];
  protected packFx!: CaptureFx;
  protected cardFx!: CaptureFx;
  /** Pénombre de la scène pendant les grosses ouvertures. */
  protected dim!: Phaser.GameObjects.Rectangle;
  /** Voile qui isole la carte révélée (Légendaire, Secret). */
  private focusShade!: Phaser.GameObjects.Rectangle;
  /** Fissures sur le booster (Secret). */
  private crack!: Phaser.GameObjects.Graphics;
  /** Effets de la charge qui s'effacent à l'ouverture. */
  protected fading: Phaser.GameObjects.GameObject[] = [];
  /** Numéro de l'animation en cours : « Passer » l'incrémente, ce qui annule tous les rappels en attente. */
  private gen = 0;
  /** Tirage en cours d'animation (pour l'afficher directement si on passe). */
  private pending: Shown[] | null = null;
  private skipButton!: Button;
  /** Tremblement du booster pendant les parasites (Secret). */
  private packJitter: Phaser.Time.TimerEvent | null = null;

  constructor(key = 'Gacha') {
    super(key);
  }

  create(): void {
    setupView(this);
    music.play('capture');
    this.busy = false;
    this.overlay = null;
    this.fading = [];
    this.packFx = new CaptureFx(this);
    this.cardFx = new CaptureFx(this);
    const { width, height } = VIEW;
    generateGachaArt(this);
    menuBackdrop(this, 0x2c1c56, 0x0c0818);
    // rayons lumineux qui tournent derrière le booster
    const rays = this.add.graphics({ x: this.packX, y: this.packY });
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

    this.buildAltar();

    this.coinsText = screenHeader(this, 'BOOSTER SHOP', 0x7e57c2, undefined, () => {
      if (this.overlay) this.closeResults();
      else if (!this.busy) this.scene.start('Menu');
    });

    this.buildRatesPanel();
    this.reward = null;
    this.buildRewardPanel();
    this.dim = fullScreenRect(this, 0x000000, 1).setDepth(20).setAlpha(0);
    this.booster = save.data.gacha.booster ?? 1;
    this.boosterRows = [];
    this.idle = null;
    this.buildGlow();
    this.buildPack();
    this.buildBoosterPanel();


    // Pitié
    this.pityBar = this.add.graphics();
    this.pityText = label(this, width / 2, 356, '', 14, '#ffd54f').setOrigin(0.5);

    const { x1, x10 } = ECONOMY.pullPrice;
    this.buttons = [
      new Button(this, width / 2 - 128, 428, `Ouvrir x1 · ${x1}`, () => this.pull(1, x1), 236, 52, 'red').withIcon('coin', 2.5),
      new Button(this, width / 2 + 128, 428, `Ouvrir x10 · ${x10}`, () => this.pull(10, x10), 236, 52, 'gold').withIcon('coin', 2.5),
    ];
    label(this, width / 2 + 128, 468, `1 ${RARITIES[GACHA.tenPullMinRarity].label} garanti`, 12, toCss(RARITIES[GACHA.tenPullMinRarity].color)).setOrigin(0.5);
    label(this, width / 2, height - 22, 'Un Pokémon déjà obtenu donne des Super Bonbons, pour le faire monter de niveau dans le Pokédex.', 12, '#a89cd0').setOrigin(0.5);
    this.buildSkip();
    this.input.keyboard!.on('keydown-LEFT', () => this.selectBooster(Math.max(1, this.booster - 1) as GenerationId));
    this.input.keyboard!.on('keydown-RIGHT', () => this.selectBooster(Math.min(GENS.length, this.booster + 1) as GenerationId));
    this.input.keyboard!.on('keydown-UP', () => this.booster > COLS && this.selectBooster((this.booster - COLS) as GenerationId));
    this.input.keyboard!.on('keydown-DOWN', () => this.booster + COLS <= GENS.length && this.selectBooster((this.booster + COLS) as GenerationId));
    this.refresh();
  }

  /** Lueur qui respire derrière le booster. */
  protected buildGlow(): void {
    this.glow = this.add.circle(this.packX, this.packY, PACK_R + 30, 0xffffff, 0.08).setDepth(24);
    this.tweens.add({ targets: this.glow, scale: { from: 0.95, to: 1.08 }, alpha: { from: 0.06, to: 0.16 }, duration: 1100, yoyo: true, repeat: -1 });
  }

  /** Bouton « Passer » (ou Espace), visible pendant une ouverture. */
  protected buildSkip(): void {
    this.skipButton = new Button(this, VIEW.width - 84, VIEW.height - 30, 'Passer ▶▶', () => this.skip(), 140, 38, 'dark').setDepth(300).setVisible(false);
    this.input.keyboard!.on('keydown-SPACE', () => this.busy && this.skip());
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
    this.pack.setPosition(this.packX, this.packY).setAngle(-2);
    this.idle = this.tweens.add({ targets: this.pack, y: this.packY - 8, angle: 2, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Passe l'animation : coupe tout et affiche directement les cartes retournées. */
  private skip(): void {
    if (!this.busy || !this.pending) return;
    this.gen++;
    this.tweens.killTweensOf([this.pack, this.packTop, this.packShine, this.dim, this.glow, this.cameras.main, ...this.fading]);
    this.packJitter?.remove();
    this.packJitter = null;
    this.packFx.clear();
    this.cardFx.clear();
    for (const f of this.fading) f.destroy();
    this.fading = [];
    this.overlay?.destroy();
    this.overlay = null;
    this.dim.setAlpha(0);
    this.crack.clear();
    this.packTop.setVisible(false);
    this.packShine.setAlpha(0);
    this.pack.setPosition(this.packX, this.packY).setAngle(0);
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
      label(this, x + 30, ry, rr.label, keep(12), toCss(rr.color)).setOrigin(0, 0.5);
      const bx = x + 118;
      const bw = 52;
      g.fillStyle(UI.ink).fillRect(bx - 2, ry - 5, bw + 4, 10);
      g.fillStyle(0x242b3f).fillRect(bx, ry - 3, bw, 6);
      drawBarFill(g, bx, ry - 3, bw, 6, Math.max(0.06, Math.sqrt(GACHA.rates[r]) / max), rr.color);
      label(this, x + w - 8, ry, `${String(GACHA.rates[r]).replace('.', ',')} %`, 12).setOrigin(1, 0.5);
    });
  }

  /**
   * Décor animé autour de la Poké Ball : deux cercles magiques qui tournent en sens inverse,
   * colonne de lumière, socle de pierre aux runes qui pulsent, poussières lumineuses (aux couleurs
   * des raretés) qui montent, et trois étincelles en orbite.
   */
  protected buildAltar(): void {
    const beam = this.add.image(this.packX, this.pedY + 18, 'gacha_beam').setOrigin(0.5, 1).setScale(3.4, 1.6).setTint(0x9a7aff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.18).setDepth(21);
    this.tweens.add({ targets: beam, alpha: 0.32, scaleX: 3.8, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const outer = this.add.image(this.packX, this.packY, 'gacha_circle').setTint(0xc4a6ff).setAlpha(0.38).setDepth(21).setBlendMode(Phaser.BlendModes.ADD);
    const inner = this.add.image(this.packX, this.packY, 'gacha_circle').setScale(0.66).setTint(0xffd98a).setAlpha(0.3).setDepth(21).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: outer, angle: 360, duration: 36000, repeat: -1 });
    this.tweens.add({ targets: inner, angle: -360, duration: 24000, repeat: -1 });
    this.tweens.add({ targets: [outer, inner], alpha: '+=0.12', duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.altarTint = [beam, outer];
    this.add.image(this.packX, this.pedY, 'gacha_pedestal').setOrigin(0.5, 0);
    const runes = this.add.image(this.packX, this.pedY, 'gacha_runes').setOrigin(0.5, 0).setTint(0x8fd8ff).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: runes, alpha: { from: 1, to: 0.35 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // poussières lumineuses qui montent du socle
    const colors = RARITY_ORDER.map((r) => RARITIES[r].color);
    this.add
      .particles(this.packX, this.pedY + 16, 'gacha_mote', {
        emitZone: { type: 'random', source: new Phaser.Geom.Ellipse(0, 0, 200, 18) as Phaser.Types.GameObjects.Particles.RandomZoneSource },
        lifespan: { min: 1800, max: 3200 },
        frequency: 90,
        speedY: { min: -55, max: -22 },
        speedX: { min: -6, max: 6 },
        alpha: { start: 0.95, end: 0 },
        scale: { start: 1, end: 0.5 },
        tint: { onEmit: () => Phaser.Utils.Array.GetRandom(colors) },
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(21);

    // étincelles en orbite : derrière le booster en haut de l'ellipse, devant en bas
    const orbit = [0, 1, 2].map((k) => ({ s: this.add.image(0, 0, 'cfx_star').setTint([0xfff3b0, 0x9ad8ff, 0xff9ad5][k]).setBlendMode(Phaser.BlendModes.ADD), a: (k / 3) * Math.PI * 2 }));
    const turn = (time: number, dt: number) => {
      for (const o of orbit) {
        o.a += dt * 0.0011;
        const sn = Math.sin(o.a);
        o.s.setPosition(this.packX + Math.cos(o.a) * 118, this.packY + 30 + sn * 30 + (this.pack?.y ?? this.packY) - this.packY);
        o.s.setDepth(sn > 0 ? 26 : 23).setScale(1.2 + sn * 0.5 + Math.sin(time * 0.01 + o.a * 3) * 0.25).setAlpha(this.overlay ? 0 : 0.9);
      }
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, turn);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.UPDATE, turn));
  }

  /** La carte face cachée se charge de la couleur de sa rareté (avant de se retourner). */
  private chargeBack(c: CardSlot, color: number): void {
    c.backGlow.setFillStyle(color, 1).setAlpha(0.42);
  }

  /**
   * Effets de la face d'une carte, de plus en plus riches avec la rareté :
   * Rare : reflet qui balaie la carte et légère lueur ; Épique : lueur qui pulse et étincelles sur les bords ;
   * Légendaire : paillettes dorées qui scintillent ; Secret : calque holographique arc-en-ciel et lueur irisée.
   */
  private decorate(c: CardSlot): void {
    const t = c.tier;
    if (t < 2) return;
    const fx = this.cardFx;
    const col = RARITIES[c.r.rarity].color;
    const pre = c.frontPanel.preFX;
    if (pre) {
      pre.setPadding(16);
      const glow = pre.addGlow(t >= 5 ? hue(0) : col, [0, 0, 2, 3, 4, 4.5][t], 0, false, 0.1, t >= 4 ? 14 : 10);
      fx.track(this.tweens.add({ targets: glow, outerStrength: glow.outerStrength * 1.9, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
      if (t >= 5) fx.track(this.tweens.addCounter({ from: 0, to: 1, duration: 1600, repeat: -1, onUpdate: (tw) => (glow.color = hue(tw.getValue()!)) }));
      pre.addShine([0, 0, 0.4, 0.5, 0.6, 0.75][t], 0.3, 3);
    } else addGlint(this, c.front, -c.w / 2, c.w / 2, 0, c.h, 2200);

    // calque animé sur l'image : paillettes (Légendaire), holographie (Secret)
    if (t >= 4) {
      const art = cardArtRect(c.r.rarity, c.w, c.h);
      const holo = t >= 5;
      const layer = this.add.tileSprite(art.centerX, art.centerY, art.width, art.height, holo ? 'gcard_holo' : 'gcard_glitter').setBlendMode(Phaser.BlendModes.ADD).setAlpha(holo ? 0.2 : 0.5);
      c.front.addAt(layer, 1);
      fx.track(this.tweens.add({ targets: layer, tilePositionX: holo ? 96 : 0, tilePositionY: holo ? 96 : -80, duration: holo ? 2600 : 5000, repeat: -1 }));
      fx.track(this.tweens.add({ targets: layer, alpha: holo ? 0.34 : 0.85, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }

    // étincelles qui naissent sur le bord de la carte
    if (t >= 3) {
      const colors = t >= 5 ? RAINBOW : t >= 4 ? [0xffffff, 0xfff3b0, col] : [0xffffff, col];
      fx.track(
        this.time.addEvent({
          delay: [0, 0, 0, 230, 140, 100][t],
          loop: true,
          callback: () => {
            if (!c.front.active) return;
            const side = Phaser.Math.Between(0, 3);
            const u = Math.random() - 0.5;
            const x = side < 2 ? u * c.w : (side === 2 ? -0.5 : 0.5) * c.w;
            const y = side < 2 ? (side === 0 ? -0.5 : 0.5) * c.h : u * c.h;
            const s = this.add.image(x, y, 'cfx_star').setTint(Phaser.Utils.Array.GetRandom(colors)).setScale(0).setBlendMode(Phaser.BlendModes.ADD);
            c.front.add(s);
            this.tweens.add({ targets: s, scale: Phaser.Math.FloatBetween(0.8, t >= 4 ? 1.6 : 1.2), angle: 90, duration: 260, yoyo: true, onComplete: () => s.destroy() });
          },
        }),
      );
    }
  }

  /**
   * Booster de la génération choisie : aluminium en tourbillon, soudures dentelées, logo, mascotte au centre,
   * reflet qui balaie l'emballage, et bande du haut prédécoupée qui se déchire à l'ouverture.
   */
  private buildPack(): void {
    this.idle?.remove();
    this.idle = null;
    if (this.pack?.active) this.pack.destroy();

    const g = this.booster;
    const xmas = this.reward === 'noel';
    const style = this.packStyle();
    const tex = boosterTextures(this, style);
    const accent = boosterAccent(style);
    const body = this.add.image(0, -PH / 2 + PACK_TEAR * 2, tex.body).setOrigin(0.5, 0);
    body.preFX?.addShine(0.45, 0.25, 5);
    const topImg = this.add.image(0, 0, tex.top).setOrigin(0, 0);
    topImg.preFX?.addShine(0.45, 0.25, 5);
    this.packTop = this.add.container(-PW / 2, -PH / 2, [topImg]);
    // le nœud du booster de Noël part avec la bande déchirée
    if (xmas) this.packTop.add(this.add.image(PW / 2, 5, xmasBowTexture(this)).setScale(0.9));

    // mascotte devant un halo, au cœur du tourbillon
    const halo = this.add.circle(0, 4, 50, accent, 0.28).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: halo, scale: 1.15, alpha: 0.42, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const mascot = this.add.image(0, 8, creatureKey(xmas ? XMAS_BOOSTER.mascot : BOOSTERS[g].mascot));
    fitToSize(mascot, 108);
    const logo = label(this, 0, -PH / 2 + 19 * 2 + 1, 'POKÉMON', 21, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 6 }).setOrigin(0.5);
    const R = this.reward ? REWARD_BOOSTERS[this.reward] : null;
    const sub = label(this, 0, -PH / 2 + 31 * 2, (R ? R.name : BOOSTERS[g].title).toUpperCase(), xmas ? 12 : 10, toCss(R ? 0xffffff : BOOSTERS[g].titleColor), xmas ? { stroke: '#7a0a18', strokeThickness: 4 } : { strokeThickness: 3 }).setOrigin(0.5);
    if (sub.width > PW - 10) sub.setScale((PW - 10) / sub.width);
    const ribbonText = xmas ? 'TOUTES LES RÉGIONS' : R ? `1 ${RARITIES[R.rarity].label.toUpperCase()} GARANTI` : `GÉNÉRATION ${g}`;
    const ribbon = label(this, 0, PH / 2 - 17 * 2 + 1, ribbonText, 12, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5);
    if (ribbon.width > PW - 12) ribbon.setScale((PW - 12) / ribbon.width);
    this.packShine = this.add.rectangle(0, 0, PW - 4, PH - 4, 0xffffff, 1).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.crack = this.add.graphics();
    this.pack = this.add.container(this.packX, this.packY, [halo, body, mascot, logo, sub, ribbon, this.packTop, this.packShine, this.crack]).setDepth(25);
    this.glow.setFillStyle(accent);
    for (const img of this.altarTint) img.setTint(xmas ? 0x8fe8a8 : BOOSTERS[g].altar);
    this.startIdle();
  }

  /** Emballage du booster : celui de la génération, ou celui du booster spécial gagné. */
  private packStyle(): PackId {
    const special: Partial<Record<RewardBoosterId, PackId>> = { epique: 6, legendaire: 7, secret: 8, noel: 9 };
    return (this.reward && special[this.reward]) || this.booster;
  }

  /** Panneau des boosters gagnés avec les niveaux de joueur (sous les taux) : une fiche par booster, nombre et « Ouvrir ». */
  private buildRewardPanel(): void {
    const x = 18;
    const y = 266;
    const w = 214;
    const h = 208;
    panel(this, x, y, w, h, 'panel');
    const g = this.add.graphics();
    g.fillStyle(0x2e9e6a).fillRect(x + 8, y + 8, w - 16, 20);
    g.fillStyle(0xffffff, 0.3).fillRect(x + 8, y + 8, w - 16, 3);
    g.fillStyle(0x000000, 0.25).fillRect(x + 8, y + 26, w - 16, 2);
    label(this, x + w / 2, y + 17, 'BOOSTERS GAGNÉS', 13, '#ffffff').setOrigin(0.5);
    this.rewardRows = REWARD_BOOSTER_IDS.map((id, i) => {
      const B = REWARD_BOOSTERS[id];
      const ry = y + 54 + i * 38;
      // fiche : fond sombre, liseré de la couleur du booster
      const card = this.add.graphics();
      card.fillStyle(UI.ink).fillRoundedRect(x + 8, ry - 17, w - 16, 34, 6);
      card.fillStyle(0x1c2236).fillRoundedRect(x + 9, ry - 16, w - 18, 32, 5);
      card.fillStyle(B.color, 0.9).fillRect(x + 10, ry - 15, 3, 30);
      miniBooster(this, x + 30, ry, id, 30);
      label(this, x + 46, ry - 7, B.name.replace('Booster ', ''), 13, toCss(B.color)).setOrigin(0, 0.5);
      const count = label(this, x + 46, ry + 8, '', 11, UI.textDim).setOrigin(0, 0.5);
      const btn = new Button(this, x + w - 40, ry, 'Ouvrir', () => this.openReward(id), 60, 26, 'gold');
      return { id, count, btn };
    });
    label(this, x + w / 2, y + h - 12, '5 cartes du booster choisi à droite', keep(10), UI.textDim).setOrigin(0.5);
  }

  /** Ouvre un booster gagné : 5 cartes de la génération choisie (10 de toutes pour celui de Noël), la garantie de rareté du booster. */
  protected openReward(id: RewardBoosterId): void {
    if (this.busy || this.overlay) return;
    const rb = rewardBoosters();
    if (rb[id] <= 0) {
      this.cameras.main.shake(120, 0.004);
      return;
    }
    rb[id] -= 1;
    this.reward = id;
    this.buildPack();
    this.pull(REWARD_BOOSTERS[id].cards, 0, id);
  }

  /** Allume le booster d'une couleur (null : éteint). */
  private light(color: number | null, alpha = 0.32): void {
    if (color === null) this.packShine.setAlpha(0);
    else this.packShine.setFillStyle(color).setAlpha(alpha);
  }

  /**
   * Face d'un booster (emballage, mascotte, logo POKÉMON, titre, ruban) rendue une fois dans une texture lissée,
   * pour l'afficher en miniature dans le panneau sans que les textes deviennent illisibles.
   */
  private boosterFace(g: GenerationId): string {
    const key = `booster_face_${g}`;
    if (this.textures.exists(key)) return key;
    const tex = boosterTextures(this, g);
    const halo = this.add.circle(0, 4, 50, boosterAccent(g), 0.28);
    const body = this.add.image(0, -PH / 2 + PACK_TEAR * 2, tex.body).setOrigin(0.5, 0);
    const mascot = this.add.image(0, 8, creatureKey(BOOSTERS[g].mascot));
    fitToSize(mascot, 108);
    // textes un peu plus gros que sur le grand booster : ils restent lisibles une fois réduits
    const logo = label(this, 0, -PH / 2 + 19 * 2 + 1, 'POKÉMON', 23, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 6 }).setOrigin(0.5);
    const sub = label(this, 0, -PH / 2 + 31 * 2 + 1, BOOSTERS[g].title.toUpperCase(), 12, toCss(BOOSTERS[g].titleColor), { strokeThickness: 3 }).setOrigin(0.5);
    if (sub.width > PW - 12) sub.setScale((PW - 12) / sub.width);
    const ribbon = label(this, 0, PH / 2 - 17 * 2 + 1, `GÉNÉRATION ${g}`, 14, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5);
    if (ribbon.width > PW - 16) ribbon.setScale((PW - 16) / ribbon.width);
    const top = this.add.image(-PW / 2, -PH / 2, tex.top).setOrigin(0, 0);
    const face = this.add.container(PW / 2, PH / 2, [halo, body, mascot, logo, sub, ribbon, top]);
    const dt = this.textures.addDynamicTexture(key, PW, PH)!;
    dt.draw(face);
    dt.setFilter(Phaser.Textures.FilterMode.LINEAR);
    face.destroy();
    return key;
  }

  /** Panneau de choix du booster (à droite) : les boosters en miniature, avec région, nombre de Pokémon et pitié. */
  private buildBoosterPanel(): void {
    const x = VIEW.width - 18 - PANEL_W;
    const y = 62;
    const w = PANEL_W;
    const h = 38 + Math.ceil(GENS.length / COLS) * (CELL_H + 2);
    panel(this, x, y, w, h, 'panel');
    const g = this.add.graphics();
    g.fillStyle(0x7e57c2).fillRect(x + 8, y + 8, w - 16, 20);
    g.fillStyle(0xffffff, 0.3).fillRect(x + 8, y + 8, w - 16, 3);
    g.fillStyle(0x000000, 0.25).fillRect(x + 8, y + 26, w - 16, 2);
    label(this, x + w / 2, y + 17, 'BOOSTERS', 13, '#ffffff').setOrigin(0.5);
    this.boosterRows = GENS.map((gen) => {
      const { cx, cy } = this.cellPos(gen);
      const frame = this.add.graphics();
      const thumb = this.add.image(cx + CELL_W / 2, cy + 5, this.boosterFace(gen)).setOrigin(0.5, 0).setScale(THUMB_S);
      const n = ROSTER.filter((p) => p.generation === gen).length;
      const ty = cy + 5 + PH * THUMB_S;
      label(this, cx + CELL_W / 2, ty + 8, `${GENERATIONS[gen].region} · ${n}`, 10, '#c9d3ea').setOrigin(0.5);
      const pity = label(this, cx + CELL_W / 2, ty + 21, '', 10, '#ffd54f').setOrigin(0.5);
      const zone = this.add.zone(cx, cy, CELL_W, CELL_H).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => this.selectBooster(gen));
      zone.on('pointerover', () => gen !== this.booster && thumb.setScale(THUMB_S * 1.05));
      zone.on('pointerout', () => thumb.setScale(THUMB_S));
      return { g: gen, frame, pity, thumb };
    });
    this.drawBoosterRows();
  }

  /** Coin haut-gauche de la case du booster dans la grille. */
  private cellPos(g: GenerationId): { cx: number; cy: number } {
    const i = g - 1;
    return { cx: VIEW.width - 18 - PANEL_W + 8 + (i % COLS) * (CELL_W + 2), cy: 62 + 34 + Math.floor(i / COLS) * (CELL_H + 2) };
  }

  private drawBoosterRows(): void {
    for (const row of this.boosterRows) {
      const { cx, cy } = this.cellPos(row.g);
      const on = row.g === this.booster;
      const f = row.frame.clear();
      f.fillStyle(on ? 0x3a2a78 : 0x000000, on ? 0.9 : 0.22).fillRect(cx, cy, CELL_W, CELL_H);
      if (on) f.lineStyle(2, 0xffd54f, 1).strokeRect(cx + 1, cy + 1, CELL_W - 2, CELL_H - 2);
      row.thumb.setAlpha(on ? 1 : 0.8).setScale(THUMB_S);
      row.pity.setText(`Légendaire : ${pullsBeforePity(this.pityOf(row.g))}`);
      row.pity.setScale(Math.min(1, (CELL_W - 4) / row.pity.width));
    }
  }

  private selectBooster(g: GenerationId): void {
    if (g === this.booster || this.busy || this.overlay) return;
    this.booster = g;
    save.data.gacha.booster = g;
    save.write();
    sfx.pick();
    this.buildPack();
    // le nouveau booster tombe sur le socle
    this.pack.setY(this.packY - 40).setAlpha(0);
    this.idle?.pause();
    this.tweens.add({ targets: this.pack, y: this.packY, alpha: 1, duration: 320, ease: 'Bounce.easeOut', onComplete: () => this.startIdle() });
    this.packFx.burst(this.packX, this.packY + 60, 14, [boosterAccent(g), 0xffffff], 140, 26);
    this.drawBoosterRows();
    this.refresh();
  }

  private pityOf(g: GenerationId): number {
    const gc = save.data.gacha;
    return g === 1 ? gc.pity : g === 2 ? (gc.pity2 ?? 0) : g === 3 ? (gc.pity3 ?? 0) : g === 4 ? (gc.pity4 ?? 0) : (gc.pity5 ?? 0);
  }

  private setPity(g: GenerationId, pity: number): void {
    if (g === 1) save.data.gacha.pity = pity;
    else if (g === 2) save.data.gacha.pity2 = pity;
    else if (g === 3) save.data.gacha.pity3 = pity;
    else if (g === 4) save.data.gacha.pity4 = pity;
    else save.data.gacha.pity5 = pity;
  }

  protected refresh(): void {
    const { width } = VIEW;
    this.coinsText.setText(`${save.data.coins}`);
    const pity = this.pityOf(this.booster);
    const left = pullsBeforePity(pity);
    this.pityText.setText(`Légendaire garanti dans ${left} carte${left > 1 ? 's' : ''} (booster ${GENERATIONS[this.booster].region})`);
    const ratio = pity / GACHA.pityLegendary;
    const g = this.pityBar.clear();
    const bx = width / 2 - 160;
    g.fillStyle(UI.ink).fillRect(bx - 4, 368, 328, 18);
    g.fillStyle(0x6c58b8).fillRect(bx - 2, 370, 324, 14);
    g.fillStyle(0x242b3f).fillRect(bx, 372, 320, 10);
    drawBarFill(g, bx, 372, 320, 10, ratio, RARITIES.legendaire.color);
    // graduations
    for (let k = 1; k < 6; k++) g.fillStyle(0x000000, 0.3).fillRect(bx + (320 * k) / 6 - 1, 372, 2, 10);
    const { x1, x10 } = ECONOMY.pullPrice;
    this.buttons[0]?.setAlpha(save.data.coins >= x1 ? 1 : 0.45);
    this.buttons[1]?.setAlpha(save.data.coins >= x10 ? 1 : 0.45);
    if (this.boosterRows.length) this.drawBoosterRows();
    const rb = rewardBoosters();
    for (const row of this.rewardRows) {
      const n = rb[row.id];
      row.count.setText(n ? `${n} à ouvrir` : 'aucun').setColor(n ? '#ffffff' : UI.textDim);
      row.btn.setAlpha(n ? 1 : 0.4);
    }
  }

  /** Tire `count` cartes ; `reward` : booster gagné (sa rareté garantie et jamais dépassée, sans pitié ; celui de Noël a ses propres règles). */
  private pull(count: number, price: number, reward?: RewardBoosterId): void {
    if (this.busy || (this.overlay && !reward)) return;
    if (price > 0 && !save.spend(price)) {
      this.cameras.main.shake(150, 0.006);
      this.pityText.setText('Pas assez de pièces !').setColor('#ff6b6b');
      this.time.delayedCall(900, () => {
        this.pityText.setColor('#ffd54f');
        this.refresh();
      });
      return;
    }
    this.busy = true;
    const pool = ROSTER.filter((p) => reward === 'noel' || p.generation === this.booster).map((p) => ({ id: p.id, rarity: p.rarity }));
    let results: PullResult[];
    if (reward === 'noel') results = drawSpecialPack(count, pool, XMAS_BOOSTER.rates, XMAS_BOOSTER.min);
    else if (reward) results = drawRewardPack(count, pool, REWARD_BOOSTERS[reward].rarity);
    else {
      const d = drawPack(count, this.pityOf(this.booster), pool);
      results = d.results;
      this.setPity(this.booster, d.pity);
    }
    // le booster du cadeau de Noël ne compte ni dans les missions ni dans les succès
    if (!(reward === 'secret' && useGiftPart('booster'))) {
      save.data.gacha.totalPulls += count;
      const ev = { cards: count, epics: results.filter((r) => RARITY_ORDER.indexOf(r.rarity) >= RARITY_ORDER.indexOf('epique')).length };
      // ceux du shop de Noël ne font avancer que les missions de l'événement
      if (reward && useEventPart(reward)) eventProgress(ev);
      else missionEvent(ev);
    }
    const shinyRate = SHINY.boosterRate * (reward === 'noel' ? XMAS_BOOSTER.shinyMult : 1);
    const shown: Shown[] = results.map((r) => {
      const isNew = !save.reallyOwned(r.id);
      const shiny = hasShiny(r.id) && Math.random() < shinyRate;
      const { candies, coins, newShiny } = save.grant(r.id, shiny);
      return { ...r, isNew, candies, coins, shiny, newShiny };
    });
    save.write();
    this.refresh();
    this.pending = shown;
    this.skipButton.setVisible(true);
    this.animateOpening(shown);
  }

  /**
   * Ouverture du booster, de plus en plus spectaculaire selon la meilleure rareté du tirage :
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
    const fx = this.packFx;
    const T = (ms: number, fn: () => void) => this.time.delayedCall(ms, this.live(fn));
    this.idle?.pause();
    this.pack.setPosition(this.packX, this.packY).setAngle(0);
    let t = 0;

    // pénombre pour les grosses raretés
    if (tier >= 3) this.tweens.add({ targets: this.dim, alpha: tier >= 4 ? 0.8 : 0.55, duration: 300 });

    // saut (avec vrille pour Légendaire et Secret)
    const high = tier >= 4;
    this.tweens.chain({
      targets: this.pack,
      tweens: [
        { y: this.packY - (high ? 60 : 30), angle: high ? 360 : 0, duration: high ? 460 : 180, ease: 'Quad.easeOut', onComplete: () => this.pack.setAngle(0) },
        { y: this.packY, duration: 220, ease: 'Bounce.easeOut' },
      ],
    });
    t += high ? 700 : 420;

    // 3 tremblements : le bouton s'allume de plus en plus
    const pause = tier >= 4 ? 320 : tier >= 2 ? 230 : 160;
    for (let k = 0; k < 3; k++) {
      T(t, () => {
        sfx.crinkle();
        this.tweens.add({ targets: this.pack, angle: k % 2 ? 9 : -9, scaleX: 0.94, duration: 110, yoyo: true, ease: 'Sine.easeInOut' });
        const last = k === 2;
        if (tier >= 1 || last) this.light(tier >= 1 ? tease : 0xffffff, tier >= 1 ? 0.2 + k * 0.08 : 0.15);
        if (!last) T(160, () => this.light(null));
        if (tier >= 1) this.glow.setFillStyle(tease);
        if (tier >= 2) fx.burst(this.packX, this.packY, 4 + tier * 3, [tease, 0xffffff], 160, 40);
      });
      t += 220 + pause;
    }

    // charge d'énergie (Épique+)
    if (tier >= 3) {
      const dur = high ? 1100 : 700;
      T(t, () => {
        sfx.charge(dur / 1000, high ? 1600 : 900);
        fx.converge(this.packX, this.packY, 230, [tease, 0xffffff], dur, 26);
        // couronne d'étoiles qui se resserre et éclairs qui frappent le booster
        const rays = fx.starRing(this.packX, this.packY, high ? [tease, 0xfff3b0, 0xffffff] : [tease, 0xffffff], { count: high ? 12 : 10, radius: 150, spin: 3600, size: 1.8, alpha: 0, depth: 22 }).setScale(1.5);
        this.tweens.add({ targets: rays, alpha: 1, scale: 1, duration: dur, ease: 'Sine.easeIn' });
        fx.storm(this.packX, this.packY, 110, [tease, 0xffffff], { every: high ? 70 : 110, duration: dur, depth: 26, inward: 0.75, onBolt: () => Math.random() < 0.4 && sfx.zap() });
        const aura = fx.track(this.add.circle(this.packX, this.packY, PACK_R + 20, tease, 1).setAlpha(0).setDepth(24).setBlendMode(Phaser.BlendModes.ADD));
        this.tweens.add({ targets: aura, alpha: 0.3, scale: 1.6, duration: dur, ease: 'Sine.easeIn' });
        this.fading.push(rays, aura);
        this.tweens.add({ targets: this.pack, x: this.packX + 3, duration: 40, yoyo: true, repeat: Math.floor(dur / 80) - 1 });
      });
      t += dur;
    }

    // le twist du Secret
    if (secret) {
      T(t, () => {
        for (const f of this.fading) this.tweens.add({ targets: f, alpha: 0, duration: 80 });
        // tout s'éteint : le booster devient noir
        this.light(null);
        this.packShine.setBlendMode(Phaser.BlendModes.NORMAL).setFillStyle(0x10121a).setAlpha(0.7);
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
        this.packShine.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
        fx.track(this.tweens.addCounter({ from: 0, to: 5, duration: 1100, onUpdate: (tw) => this.packShine.setFillStyle(hue(tw.getValue()!)) }));
        this.packJitter = fx.track(this.time.addEvent({ delay: 40, repeat: 26, callback: () => this.pack.setPosition(this.packX + Phaser.Math.Between(-6, 6), this.packY + Phaser.Math.Between(-4, 4)) }));
        [0, 300, 650].forEach((d, i) => T(d, () => this.drawCracks(i + 1)));
        // coup de tonnerre sur le booster
        T(120, () => {
          fx.bolt(this.packX + 40, -20, this.packX, this.packY - 60, 0xffffff, { width: 5, branches: 2, depth: 27, duration: 360 });
          fx.flash(0xffffff, 0.5, 300, 45);
          sfx.thunder();
        });
        T(350, () => {
          sfx.charge(0.75, 2400);
          const rays = fx.starRing(this.packX, this.packY, RAINBOW, { count: 14, radius: 175, spin: 1400, size: 2, alpha: 0, depth: 22 }).setScale(1.6);
          this.tweens.add({ targets: rays, alpha: 1, scale: 0.9, duration: 700, ease: 'Sine.easeIn' });
          this.fading.push(rays);
          fx.storm(this.packX, this.packY, 110, [...RAINBOW, 0xffffff], { every: 50, duration: 750, width: 3, depth: 26, inward: 0.7, onBolt: () => Math.random() < 0.4 && sfx.zap() });
          fx.converge(this.packX, this.packY, 260, RAINBOW, 700, 26);
        });
      });
      t += 1150;
    }

    T(t, () => this.burst(shown, tier, color));
  }

  /** Fissures arc-en-ciel sur le booster (Secret), de plus en plus nombreuses. */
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
    const fx = this.packFx;
    const secret = tier === 5;
    this.packJitter?.remove();
    this.packJitter = null;
    this.pack.setPosition(this.packX, this.packY).setAngle(0).setScale(1);
    this.light(color, 0.25);
    this.tweens.add({ targets: this.packShine, alpha: 0, duration: 500 });
    // la bande prédécoupée se déchire de droite à gauche, puis s'envole
    sfx.tear();
    this.tweens.chain({
      targets: this.packTop,
      tweens: [
        { angle: -22, y: -PH / 2 - 6, duration: 170, ease: 'Quad.easeOut' },
        { x: -PW / 2 + 150, y: -PH / 2 - 120, angle: -75, alpha: 0, duration: 460, ease: 'Quad.easeIn' },
      ],
    });
    fx.burst(this.packX, this.openY, 10, [0xffffff, color], 120, 30);
    sfx.boom(tier >= 3);
    // colonne(s) de lumière
    const cols = secret ? RAINBOW : [color];
    cols.forEach((c, i) => {
      const w = (60 + tier * 14) * (secret ? 0.45 : 1);
      const off = secret ? (i - (cols.length - 1) / 2) * w * 0.8 : 0;
      const beam = this.add.rectangle(this.packX + off, this.openY + 2, w * 0.9, 560, c, 0.75).setOrigin(0.5, 1).setDepth(30).setBlendMode(Phaser.BlendModes.ADD).setScale(1, 0);
      this.tweens.add({ targets: beam, scaleY: 1, duration: 320, delay: 120 + i * 30, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: beam, alpha: 0, delay: 380 + tier * 80, duration: 400, onComplete: () => beam.destroy() });
    });
    // ondes de choc, étincelles, secousse
    const rings = [1, 1, 2, 2, 3, 5][tier];
    for (let k = 0; k < rings; k++) {
      const c = secret ? RAINBOW[k % RAINBOW.length] : k % 2 ? 0xffffff : color;
      fx.shockwave(this.packX, this.openY, c, 3 + k * 1.2 + tier * 0.4, 520 + k * 80, 120 + k * 110, 35);
    }
    fx.burst(this.packX, this.openY, 24 + tier * 22, secret ? RAINBOW : [color, 0xffffff], 300 + tier * 40, 40);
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

  /** Résultats : les cartes sortent du booster face cachée, puis se retournent de la moins rare à la plus rare. */
  private showResults(shown: Shown[], instant = false): void {
    const { width, height } = VIEW;
    const o = this.add.container(0, 0).setDepth(50);
    this.overlay = o;
    const shade = fullScreenRect(this, 0x05040a, 0.84).setInteractive();
    o.add(shade);
    const title = this.reward ? `${REWARD_BOOSTERS[this.reward].name.toUpperCase()} !` : shown.length > 1 ? 'BOOSTER x10 !' : 'BOOSTER x1 !';
    o.add(label(this, width / 2, 36, title, 28, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 7 }).setOrigin(0.5));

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
    this.focusShade = fullScreenRect(this, 0x000000, 1).setAlpha(0);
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
        if (c.tier >= 3) this.cardFx.starRing(0, 0, c.tier >= 5 ? RAINBOW : [col, 0xffffff], { count: c.tier >= 4 ? 12 : 9, radius: c.h * 0.58, spin: 8000, size: 1.4, alpha: 0.9, parent: c.under });
        this.decorate(c);
        if (c.r.shiny) this.halo(c, 0xffe066, 0.28);
      }
      sfx.levelUp();
      finish();
      return;
    }

    // distribution : les cartes jaillissent de l'ouverture du booster
    cards.forEach((c, i) => {
      c.slot.setPosition(this.packX, this.openY + 30).setScale(0.3, 0.15).setAlpha(0).setAngle(Phaser.Math.Between(-25, 25));
      this.tweens.add({ targets: c.slot, x: c.x, y: c.y, scale: 1, alpha: 1, angle: 0, delay: i * 70, duration: 340, ease: 'Back.easeOut', onStart: () => sfx.pick() });
    });
    this.time.delayedCall(cards.length * 70 + 500, this.live(() => this.revealFrom(cards, 0, finish)));
  }

  private revealFrom(cards: CardSlot[], i: number, done: () => void): void {
    if (!this.overlay) return;
    if (i >= cards.length) return done();
    const next = () => this.revealFrom(cards, i + 1, done);
    // carte shiny : une pause pour en profiter avant la suivante
    this.reveal(cards[i], cards[i].r.shiny ? () => this.time.delayedCall(900, this.live(() => this.overlay && next())) : next);
  }

  /** Carte face cachée (dos Poké Ball) et sa face, prêtes à être retournées. */
  private makeCard(o: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, r: Shown, tier: number, big: boolean): CardSlot {
    const p = ROSTER.find((e) => e.id === r.id)!;
    const rr = RARITIES[r.rarity];
    const slot = this.add.container(x, y);
    const under = this.add.container(0, 0);
    const back = this.add.container(0, 0);
    const backPanel = this.add.image(0, 0, cardBackTexture(this, w, h));
    backPanel.preFX?.addShine(0.35, 0.3, 4);
    const backGlow = this.add.rectangle(0, 0, w - 10, h - 10, 0xffffff, 1).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    back.add([backPanel, backGlow]);

    const front = this.add.container(0, 0).setScale(0, 1);
    const frontPanel = this.add.image(0, 0, cardFrontTexture(this, r.rarity, w, h));
    front.add(frontPanel);
    if (r.shiny) {
      // carte holographique : un reflet arc-en-ciel balaie la carte, derrière le Pokémon et les textes (il ne les recouvre pas)
      const holo = this.add.tileSprite(0, 0, w - 10, h - 10, holoTexture(this)).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.75);
      front.add(holo);
      this.cardFx.track(holoSweep(this, holo));
    }
    const img = this.add.image(0, -h * 0.12, r.shiny ? shinyKey(this, p.id) : creatureKey(p.id));
    fitToSize(img, big ? 130 : 86);
    front.add(img);
    if (r.shiny) {
      // carte shiny : étiquette dorée et étoiles qui scintillent sur le Pokémon
      front.add(label(this, -w / 2 + 10, -h / 2 + 10, '✦ SHINY', big ? 13 : 10, '#ffe066', { stroke: '#6a4a00', strokeThickness: 3 }).setOrigin(0, 0));
      shinySparkle(this, img, { every: 600 });
    }
    front.add(label(this, 0, h * 0.24, p.name, big ? 22 : 15).setOrigin(0.5));
    front.add(label(this, 0, h * 0.24 + (big ? 26 : 19), rr.label.toUpperCase(), big ? 13 : 11, toCss(rr.color)).setOrigin(0.5));
    const tag = r.isNew ? 'NOUVEAU !' : r.newShiny ? 'NOUVEAU SHINY !' : r.coins ? `Max : +${r.coins} pièces` : `+${r.candies} ${big ? 'Super Bonbons' : 'bonbons'}`;
    front.add(label(this, 0, h / 2 - (big ? 22 : 16), tag, big ? 15 : 12, r.isNew ? '#69f08a' : r.newShiny ? '#ffe066' : '#c9d3ea').setOrigin(0.5));
    if (r.guaranteed) front.add(label(this, w / 2 - 10, -h / 2 + 10, 'garanti', 10, '#ffd54f').setOrigin(1, 0));
    slot.add([under, back, front]);
    o.add(slot);
    return { r, tier, x, y, w, h, big, slot, under, back, backPanel, backGlow, front, frontPanel };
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
            if (c.r.shiny && g === this.gen) this.shinyReveal(c);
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

  /** Carte shiny retournée : pluie d'étoiles dorées, bandeau et son. */
  private shinyReveal(c: CardSlot): void {
    const fx = this.cardFx;
    const gold = [0xffe066, 0xffffff, 0xfff6b0];
    fx.starBurst(c.x, c.y, 14, gold, 200, 96);
    fx.twinkle(c.x, c.y, c.w, c.h, gold);
    fx.shockwave(c.x, c.y, 0xffe066, 2.8, 480);
    this.halo(c, 0xffe066, 0.28);
    fx.banner('✦ SHINY ! ✦', c.y - c.h / 2 - 2, '#ffe066', c.big ? 26 : 20, 900, false, 97, c.x);
    sfx.sparkle(3);
    this.time.delayedCall(180, () => sfx.sparkle(2));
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
    const zap = () => Math.random() < 0.45 && sfx.zap();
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
        this.chargeBack(c, col);
        this.tweens.add({ targets: c.slot, scale: 1.08, duration: 150, yoyo: true });
        T(280, () =>
          this.flip(c, 1.12, () => {
            fx.shockwave(c.x, c.y, col, 2.6, 450);
            fx.burst(c.x, c.y, 18, [col, 0xffffff], 220);
            this.halo(c, col, 0.22);
            this.decorate(c);
            sfx.sparkle(1);
          }),
        );
        T(760, next);
        return;
      }
      case 3: {
        // Épique : la carte tremble, des éclairs violets crépitent autour, puis elle éclate dans une couronne d'étoiles
        this.chargeBack(c, col);
        sfx.charge(0.6, 900);
        fx.converge(c.x, c.y, 130, [col, 0xffffff], 600);
        fx.storm(c.x, c.y, c.w * 0.62, [col, 0xffffff, 0xe1c8ff], { every: 75, duration: 600, width: 3, depth: 96, onBolt: zap });
        this.tweens.add({ targets: c.back, x: 3, duration: 40, yoyo: true, repeat: 7 });
        this.tweens.add({ targets: c.slot, scale: 1.1, duration: 600, ease: 'Sine.easeIn' });
        T(660, () =>
          this.flip(c, 1.35, () => {
            fx.shockwave(c.x, c.y, col, 3.2, 520);
            fx.shockwave(c.x, c.y, 0xffffff, 2.4, 420, 120);
            fx.burst(c.x, c.y, 40, [col, 0xffffff, 0xe1c8ff], 300);
            fx.starBurst(c.x, c.y, 10, [col, 0xffffff, 0xe1c8ff], 220, 96);
            fx.starRing(0, 0, [col, 0xffffff, 0xe1c8ff], { count: 9, radius: c.h * 0.58, spin: 8000, size: 1.4, parent: c.under });
            this.halo(c, col, 0.32);
            this.decorate(c);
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
        // Légendaire : pénombre, la carte vient au centre ; trois éclairs dorés la frappent pendant qu'une couronne
        // d'étoiles se resserre autour d'elle ; flash blanc, pluie d'étoiles, fanfare, puis elle retourne à sa place
        const st = this.stage(c);
        const gold = [col, 0xfff3b0, 0xffffff];
        this.focus(c, 0.82);
        this.chargeBack(c, col);
        sfx.heartbeat();
        this.tweens.add({ targets: c.slot, x: st.x, y: st.y, scale: st.scale, duration: 420, ease: 'Back.easeOut' });
        let ring: Phaser.GameObjects.Container | null = null;
        const half = (c.h * st.scale) / 2;
        T(420, () => {
          sfx.charge(1.1, 1600);
          ring = fx.starRing(0, 0, gold, { count: 12, radius: c.h * 0.62, spin: 2600, size: 1.7, alpha: 0, parent: c.under }).setScale(1.9);
          this.tweens.add({ targets: ring, alpha: 1, scale: 1, duration: 1200, ease: 'Sine.easeIn' });
          fx.converge(st.x, st.y, 230, [col, 0xffffff], 1100);
          fx.storm(st.x, st.y, c.w * st.scale * 0.6, gold, { every: 95, duration: 1150, width: 3.5, depth: 96, onBolt: zap });
          [0, 430, 820].forEach((d, k) =>
            T(d, () => {
              fx.bolt(st.x + Phaser.Math.Between(-160, 160), -20, st.x + Phaser.Math.Between(-24, 24), st.y - half, k === 2 ? 0xffffff : 0xffe14d, { width: 3.5 + k, branches: 2, depth: 96, duration: 320 });
              fx.flash(0xfff3b0, 0.18 + k * 0.08, 220, 89);
              this.cameras.main.shake(140, 0.004 + k * 0.002);
              sfx.thunder();
            }),
          );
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
              fx.starBurst(st.x, st.y, 20, gold, 440, 96);
              fx.confetti([col, 0xfff3b0, 0xffffff, 0xffa000], 2200, 1.4);
              fx.banner('LÉGENDAIRE !', st.bannerY, '#ffcb05', 50, 1100);
              this.halo(c, col, 0.45);
              this.decorate(c);
              sfx.boom(true);
              sfx.fanfare();
              this.tweens.add({ targets: c.slot, y: st.y, duration: 500, delay: 300, ease: 'Sine.easeOut' });
            },
            st.scale,
          );
        });
        T(3700, () => this.backToSlot(c, ring, () => fx.twinkle(c.x, c.y, c.w + 20, c.h + 20, [col, 0xffffff])));
        T(4200, () => {
          this.unfocus();
          next();
        });
        return;
      }
      default: {
        // Secret : noir total, la carte vient au centre ; deux battements de cœur où elle luit faiblement ;
        // un coup de tonnerre la frappe, « ? ? ? » et parasites, un orage arc-en-ciel l'entoure et une couronne
        // d'étoiles se resserre en tournant de plus en plus vite ; un instant de silence où tout est aspiré dans
        // la carte… puis une supernova : explosion d'étoiles, carte holographique, couronne arc-en-ciel.
        const st = this.stage(c);
        const { width } = VIEW;
        const half = (c.h * st.scale) / 2;
        this.focus(c, 0.95);
        this.tweens.add({ targets: c.slot, x: st.x, y: st.y, scale: st.scale, duration: 420, ease: 'Back.easeOut' });
        let ring: Phaser.GameObjects.Container | null = null;
        let jitter: Phaser.Time.TimerEvent | null = null;
        let tint: Phaser.Tweens.Tween | null = null;
        const beat = (k: number) => {
          sfx.heartbeat();
          this.tweens.add({ targets: c.slot, scale: st.scale * 1.08, duration: 120, yoyo: true });
          c.backGlow.setFillStyle(0xffffff, 1).setAlpha(0.18 + k * 0.12);
          this.tweens.add({ targets: c.backGlow, alpha: 0, duration: 450 });
          this.cameras.main.shake(110, 0.005);
        };
        T(450, () => beat(0));
        T(1050, () => beat(1));
        const q = fx.track(label(this, width / 2, st.bannerY, '? ? ?', 44, '#ffffff', { strokeThickness: 8 }).setOrigin(0.5).setDepth(94).setAlpha(0));
        // le coup de tonnerre
        T(1600, () => {
          fx.bolt(st.x + 40, -30, st.x, st.y - half * 0.4, 0xffffff, { width: 7, branches: 3, depth: 96, duration: 480 });
          fx.bolt(st.x - 70, -30, st.x - 10, st.y - half, 0xb44dff, { width: 4, branches: 1, depth: 96, duration: 400 });
          fx.flash(0xffffff, 0.75, 380, 89);
          sfx.thunder();
          this.cameras.main.shake(380, 0.014);
          tint = fx.track(this.tweens.addCounter({ from: 0, to: 1, duration: 700, repeat: -1, onUpdate: (tw) => this.chargeBack(c, hue(tw.getValue()!)) }));
          fx.glitch(1250);
          sfx.glitch();
          T(600, () => sfx.glitch());
          jitter = fx.track(
            this.time.addEvent({
              delay: 40,
              repeat: 30,
              callback: () => {
                if (!q.active) return;
                c.slot.setX(st.x + Phaser.Math.Between(-7, 7));
                q.setAlpha(Math.random() < 0.7 ? 1 : 0).setX(width / 2 + Phaser.Math.Between(-6, 6)).setColor(Phaser.Display.Color.IntegerToColor(hue(Math.random())).rgba);
              },
            }),
          );
          // orage arc-en-ciel, de plus en plus dense
          fx.storm(st.x, st.y, c.w * st.scale * 0.62, RAINBOW, { every: 110, duration: 650, width: 3.5, depth: 96, onBolt: zap });
          T(650, () => fx.storm(st.x, st.y, c.w * st.scale * 0.58, [...RAINBOW, 0xffffff], { every: 45, duration: 600, width: 4, depth: 96, inward: 0.7, onBolt: zap }));
          // la couronne d'étoiles se resserre en accélérant
          ring = fx.starRing(0, 0, RAINBOW, { count: 14, radius: c.h * 0.66, spin: 1300, size: 1.9, alpha: 0, parent: c.under }).setScale(2.2);
          this.tweens.add({ targets: ring, alpha: 1, scale: 1, duration: 1250, ease: 'Sine.easeIn' });
          fx.converge(st.x, st.y, 300, RAINBOW, 1250);
          T(450, () => sfx.charge(0.8, 2400));
          this.tweens.add({ targets: c.slot, scale: st.scale * 1.18, duration: 1250, ease: 'Sine.easeIn' });
        });
        // silence : tout est aspiré dans la carte
        T(2900, () => {
          jitter?.remove();
          tint?.remove();
          q.destroy();
          c.slot.setX(st.x);
          this.tweens.add({ targets: this.focusShade, alpha: 1, duration: 120 });
          if (ring) this.tweens.add({ targets: ring, scale: 0, angle: '+=180', duration: 300, ease: 'Back.easeIn' });
          this.tweens.add({ targets: c.slot, scale: st.scale * 0.92, duration: 300, ease: 'Back.easeIn' });
          c.backGlow.setFillStyle(0xffffff, 1);
          this.tweens.add({ targets: c.backGlow, alpha: 1, duration: 300 });
        });
        // supernova
        T(3250, () => {
          ring?.destroy();
          this.tweens.add({ targets: this.focusShade, alpha: 0.95, duration: 400 });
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
              fx.starBurst(st.x, st.y, 34, [...RAINBOW, 0xffffff], 520, 96);
              T(220, () => fx.starBurst(st.x, st.y, 18, [...RAINBOW, 0xffffff], 300, 96));
              fx.confetti(RAINBOW, 3500, 2.5);
              fx.banner('SECRET !!!', st.bannerY, '#ffffff', 60, 1700, true);
              ring = fx.starRing(0, 0, RAINBOW, { count: 12, radius: c.h * 0.6, spin: 5000, size: 1.6, parent: c.under });
              fx.storm(st.x, st.y, c.w * st.scale * 0.62, RAINBOW, { every: 380, duration: 2200, width: 3, depth: 96, inward: 0 });
              const h = this.halo(c, 0xffffff, 0.45);
              this.decorate(c);
              fx.track(this.tweens.addCounter({ from: 0, to: 1, duration: 1400, repeat: -1, onUpdate: (tw) => h.setFillStyle(hue(tw.getValue()! + 0.5), h.fillAlpha) }));
              this.tweens.add({ targets: c.backGlow, alpha: 0, duration: 200 });
              sfx.boom(true);
              sfx.fanfare(true);
            },
            st.scale,
          );
        });
        T(5900, () => this.backToSlot(c, ring, () => fx.twinkle(c.x, c.y, c.w + 30, c.h + 30, RAINBOW)));
        T(6400, () => {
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
  private backToSlot(c: CardSlot, rays: Phaser.GameObjects.Container | null, then?: () => void): void {
    if (rays) this.tweens.add({ targets: rays, scale: 0.55, alpha: 0.35, duration: 450 });
    this.tweens.add({ targets: c.slot, x: c.x, y: c.y, scale: 1, duration: 450, ease: 'Cubic.easeInOut', onComplete: () => then?.() });
  }

  protected closeResults(): void {
    if (!this.overlay || this.busy) return;
    this.cardFx.clear();
    this.packFx.clear();
    this.overlay.destroy();
    this.overlay = null;
    this.fading = [];
    this.cameras.main.setZoom(RES);
    // un booster neuf tombe sur le socle
    this.reward = null;
    this.buildPack();
    this.pack.setY(this.packY - 40).setAlpha(0);
    this.idle?.pause();
    this.tweens.add({ targets: this.pack, y: this.packY, alpha: 1, duration: 360, ease: 'Bounce.easeOut', onComplete: () => this.startIdle() });
    this.refresh();
  }
}
