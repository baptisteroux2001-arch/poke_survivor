import Phaser from 'phaser';
import { mix } from '../gfx/attackFx';
import { ATTACKS, ITEMS, ITEM_STARS, attackMaxLevel, type AttackId, type ItemId } from '../config/augments.config';
import { GAME } from '../config/game.config';
import { toCss } from '../gfx/color';
import { attackIcon, describeModifiers, isEvolvedAttack, itemIcon, itemTotal, type Icon } from '../game/upgrades';
import { addGlint } from '../ui/glint';
import { pokePrestigeKey } from '../gfx/emblems';
import { save } from '../meta/save';
import { label } from '../ui/text';
import { drawBarFill, hpColor, panel, SLICE, UI } from '../gfx/uiKit';
import type { GameScene } from './GameScene';
import type { Enemy } from '../game/Enemy';
import { getPokemon } from '../config/pokemon.config';
import { BOSSES, type BossRankId } from '../config/waves.config';
import { ADVENTURE, REGIONS } from '../config/adventure.config';
import { getMap } from '../config/maps.config';

/** Le boss le plus important est suivi par la barre de vie. */
const RANK_ORDER: Record<string, number> = { normal: 0, micro: 1, mini: 2, boss: 3, champion: 4 };
import { sfx } from '../gfx/sfx';
import { RES, SCREEN, VIEW } from '../ui/view';
import { Button } from '../ui/Button';
import { addJoystick } from '../ui/joystick';
import { IS_TOUCH } from '../ui/touch';

const SLOT = 36;
/** Boîte du Pokémon (nom, PV, EXP) en haut à gauche ; « ATTAQUES » et ses 4 cases dessous, puis les 6 cases d'objets et « OBJETS ». */
const BOX = { x: 8, y: 8, w: 258, h: 84 };
const ATTACKS_Y = 112;
const ITEMS_Y = 164;
/** Rainure intérieure de la barre de PV (dans la texture ui_hp). */
const HP = { x: BOX.x + 14, y: BOX.y + 30, w: 230, h: 18 };

/**
 * Le HUD couvre tout l'écran (plus large que 960 dans la version téléphone) : la boîte du Pokémon colle
 * au bord gauche, les compteurs au bord droit, le reste est centré.
 */
const hud = (): { width: number; height: number } => ({ width: SCREEN.width, height: VIEW.height });

/** « ×1,2 » */
function fmtMult(k: number): string {
  return `×${String(Math.round(k * 100) / 100).replace('.', ',')}`;
}

/**
 * Disposition des objets : la plus grande case qui permet de tout faire tenir
 * dans la largeur de la boîte du Pokémon, sur 2 lignes au maximum.
 */
export function itemLayout(n: number): { size: number; gap: number; perRow: number; rowH: number } {
  const width = BOX.x + BOX.w - 12;
  const gap = 4;
  const sizes = [SLOT, 30, 26, 22, 18, 15];
  for (const size of sizes) {
    const perRow = Math.floor((width + gap) / (size + gap));
    if (Math.ceil(n / perRow) <= 2 || size === sizes[sizes.length - 1]) return { size, gap, perRow, rowH: size + (size >= 26 ? 14 : 12) };
  }
  return { size: SLOT, gap, perRow: 6, rowH: SLOT + 14 };
}

/** HUD façon combat Pokémon : boîte du Pokémon avec PV et EXP, timer, compteurs, attaques et objets. */
export class HudScene extends Phaser.Scene {
  private gameScene!: GameScene;
  private bars!: Phaser.GameObjects.Graphics;
  private textTimer = 0;
  private timer!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private killsText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private icons!: Phaser.GameObjects.Container;
  private tooltip!: Phaser.GameObjects.Container;
  private shownHp = 1;
  /** Barre de vie du boss suivi (en haut, sous le timer). */
  private bossBox!: Phaser.GameObjects.Container;
  /** Barres affichées (une par boss en vie) et la liste qu'elles représentent. */
  private bossRows: { e: Enemy; bar: Phaser.GameObjects.Graphics; x: number; y: number; w: number; h: number }[] = [];
  private bossKey = '';
  /** Bandeau de signature affiché. */
  private band: Phaser.GameObjects.Container | null = null;
  /** Multiplicateur de difficulté affiché à côté du timer. */
  private multText!: Phaser.GameObjects.Text;
  private shownMult = 1;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.cameras.main.setZoom(RES).centerOn(SCREEN.width / 2, VIEW.height / 2);
    this.gameScene = this.scene.get('Game') as GameScene;
    const { width } = hud();
    this.shownHp = 1;

    // Boîte du Pokémon
    panel(this, BOX.x, BOX.y, BOX.w, BOX.h, 'light');
    const name = this.gameScene.player?.def.name.toUpperCase() ?? '';
    const nameText = label(this, BOX.x + 16, BOX.y + 17, name, 16, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
    // emblème de prestige à côté du nom
    const pr = save.prestige(this.gameScene.player?.creatureId ?? '');
    if (pr) this.add.image(nameText.x + nameText.width + 17, BOX.y + 16, pokePrestigeKey(pr)).setScale(0.5);
    this.levelText = label(this, BOX.x + BOX.w - 14, BOX.y + 17, '', 15, UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0.5);
    this.add.nineslice(HP.x, HP.y, 'ui_hp', undefined, HP.w, HP.h, SLICE.hp.left, SLICE.hp.right, 6, 6).setOrigin(0);
    label(this, HP.x + 13, HP.y + 8, 'PV', 11, '#5a3a00', { strokeThickness: 0 }).setOrigin(0.5);
    this.hpText = label(this, BOX.x + BOX.w - 14, BOX.y + 58, '', 13, UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0.5);
    label(this, BOX.x + 16, BOX.y + 72, 'EXP', 10, '#3b6fd8', { strokeThickness: 0 }).setOrigin(0, 0.5);
    this.bars = this.add.graphics();

    // Timer au centre, compteurs à droite
    panel(this, width / 2 - 64, 6, 128, 44, 'panel');
    this.timer = label(this, width / 2, 27, '00:00', 26).setOrigin(0.5);
    // multiplicateur de difficulté (monte chaque minute)
    panel(this, width / 2 + 70, 10, 70, 36, 'panel');
    this.multText = label(this, width / 2 + 105, 28, '×1', 15, toCss(this.gameScene.difficulty.color)).setOrigin(0.5);
    this.shownMult = this.gameScene.difficultyMult;
    this.multText.setText(fmtMult(this.shownMult));
    const adv = this.gameScene.adventure;
    if (adv) {
      // Aventure : la manche à la place du temps, l'étape à la place du multiplicateur
      this.timer.setFontSize(17).setY(24);
      const wc = adv.hard ? 0xff4a5a : adv.league ? 0xd050ff : getMap(REGIONS[adv.region].worlds[adv.world - 1].map).color;
      this.multText.setText(adv.hard ? `HC ${adv.label}` : adv.label).setColor(toCss(wc));
      if (adv.hard) this.multText.setFontSize(12);
    }
    // compteurs : de la place pour 5 chiffres de chaque côté, icônes décollées du cadre
    panel(this, width - 184, 6, 178, 44, 'panel');
    label(this, width - 162, 27, '☠', 16, '#ff9a9a').setOrigin(0.5);
    this.killsText = label(this, width - 148, 27, '', 15).setOrigin(0, 0.5);
    this.add.image(width - 76, 27, 'coin').setScale(2.5);
    this.coinsText = label(this, width - 63, 27, '', 15, '#ffd54f').setOrigin(0, 0.5);

    // pause au doigt (ou à la souris), à gauche des compteurs (8 px d'écart avec leur cadre)
    const pause = new Button(this, width - 212, 28, '', () => this.gameScene.openPause(), 40, 40, 'dark');
    pause.add(this.add.graphics().fillStyle(0xffffff).fillRect(-8, -11, 5, 18).fillRect(3, -11, 5, 18));

    // joystick tactile : on pose le doigt n'importe où et on glisse
    addJoystick(this, (v) => (this.gameScene.touchMove = v), () => this.gameScene.scene.isActive());
    if (IS_TOUCH) {
      const hint = label(this, width / 2, VIEW.height - 60, 'Pose ton doigt sur l’écran et glisse pour te déplacer', 16, '#ffffff', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5);
      this.tweens.add({ targets: hint, alpha: 0, delay: 4000, duration: 800, onComplete: () => hint.destroy() });
    }

    this.icons = this.add.container(0, 0);
    this.tooltip = this.add.container(0, 0).setDepth(10).setVisible(false);
    this.refreshIcons();

    // Bord rouge discret quand le joueur est touché
    const hurt = this.add.graphics().setAlpha(0);
    for (let i = 0; i < 6; i++) hurt.lineStyle(14, 0xff2a2a, 0.5 - i * 0.08).strokeRect(i * 10, i * 10, width - i * 20, VIEW.height - i * 20);
    const onHurt = () => {
      hurt.setAlpha(1);
      this.tweens.add({ targets: hurt, alpha: 0, duration: 260 });
    };
    // Barre de vie du boss
    this.bossBox = this.add.container(width / 2, 56).setVisible(false);
    this.bossRows = [];
    this.bossKey = '';
    this.band = null;

    const onBoss = (e: Enemy) => this.bossArrives(e);
    const onRound = (r: number) => this.roundUp(r);
    const onClear = () => this.stageClear();
    this.gameScene.events.on('round', onRound);
    this.gameScene.events.on('stage-clear', onClear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameScene.events.off('round', onRound);
      this.gameScene.events.off('stage-clear', onClear);
    });
    const onBossDown = (e: Enemy) => this.bossDefeated(e);
    const onMove = (e: Enemy, name: string) => this.moveBand(e, name);
    const onPhase2 = (e: Enemy) => this.moveBand(e, 'Phase 2', true);
    this.gameScene.events.on('boss-move', onMove);
    this.gameScene.events.on('boss-phase2', onPhase2);
    this.gameScene.events.on('loadout-changed', this.refreshIcons, this);
    this.gameScene.events.on('player-hurt', onHurt);
    this.gameScene.events.on('boss-spawn', onBoss);
    this.gameScene.events.on('boss-defeated', onBossDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameScene.events.off('loadout-changed', this.refreshIcons, this);
      this.gameScene.events.off('player-hurt', onHurt);
      this.gameScene.events.off('boss-spawn', onBoss);
      this.gameScene.events.off('boss-defeated', onBossDown);
      this.gameScene.events.off('boss-move', onMove);
      this.gameScene.events.off('boss-phase2', onPhase2);
    });

    this.mapIntro();
  }

  update(_t: number, dt: number): void {
    const g = this.gameScene;
    if (!g.player) return;
    const p = g.player;
    this.bars.clear();

    // PV : la barre descend en douceur, comme dans les combats Pokémon
    const hpRatio = Phaser.Math.Clamp(p.hp / p.stats.maxHp, 0, 1);
    this.shownHp += (hpRatio - this.shownHp) * Math.min(1, dt / 120);
    const gx = HP.x + SLICE.hp.left;
    const gw = HP.w - SLICE.hp.left - SLICE.hp.right;
    drawBarFill(this.bars, gx, HP.y + 4, gw, HP.h - 8, this.shownHp, hpColor(this.shownHp));
    // textes qui changent sans arrêt : au plus 8 fois par seconde (redessiner un texte est lent sur téléphone)
    this.textTimer -= dt;
    const refresh = this.textTimer <= 0;
    if (refresh) this.textTimer = 125;
    if (refresh) this.hpText.setText(`${Math.ceil(Math.max(0, p.hp))} / ${p.stats.maxHp}`);
    this.levelText.setText(`Nv.${g.level}`);

    // EXP : fine barre bleue
    const ex = BOX.x + 44;
    const ew = BOX.w - 60;
    const ey = BOX.y + 69;
    this.bars.fillStyle(0x2b3550).fillRect(ex - 2, ey - 2, ew + 4, 10);
    this.bars.fillStyle(0x1a2133).fillRect(ex, ey, ew, 6);
    drawBarFill(this.bars, ex, ey, ew, 6, g.xp / g.xpNeeded, 0x48a8f8);

    const s = Math.floor(g.elapsedMs / 1000);
    if (g.adventure) {
      // manche en cours + petite barre de progression de la manche
      const A = ADVENTURE;
      this.timer.setText(`MANCHE ${g.round}/${A.rounds}`);
      const k = g.round >= A.rounds ? 1 : Math.min(1, (g.elapsedMs - g.roundStartMs) / (A.roundSeconds * 1000));
      const bx = hud().width / 2 - 50;
      this.bars.fillStyle(0x10121a).fillRect(bx - 1, 38, 102, 6);
      drawBarFill(this.bars, bx, 39, 100, 4, k, g.round >= A.rounds ? 0xff3355 : 0xffcb05);
    } else {
      this.timer.setText(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
    }
    if (refresh) {
      this.killsText.setText(String(g.kills));
      this.coinsText.setText(String(Math.floor(g.coins)));
      // très grands nombres : réduits pour rester dans leur moitié du cadre
      this.killsText.setScale(Math.min(1, 58 / Math.max(1, this.killsText.width)));
      this.coinsText.setScale(Math.min(1, 52 / Math.max(1, this.coinsText.width)));
    }
    this.updateBossBar();
    const k = g.difficultyMult;
    if (!g.adventure && k !== this.shownMult) {
      this.shownMult = k;
      this.multText.setText(fmtMult(k));
      this.difficultyUp(k);
    }
  }

  /** Annonce : le multiplicateur de difficulté vient de monter. */
  private difficultyUp(k: number): void {
    const { width } = hud();
    const color = toCss(this.gameScene.difficulty.color);
    const t = label(this, width / 2, 150, `DIFFICULTÉ ${fmtMult(k)} !`, 28, color, { stroke: '#10121a', strokeThickness: 7 }).setOrigin(0.5).setScale(0);
    this.tweens.chain({
      targets: t,
      tweens: [
        { scale: 1.2, duration: 200, ease: 'Back.easeOut' },
        { scale: 1, duration: 120 },
        { alpha: 0, y: 130, delay: 1300, duration: 400 },
      ],
      onComplete: () => t.destroy(),
    });
    this.tweens.add({ targets: this.multText, scale: 1.5, duration: 160, yoyo: true, repeat: 2 });
    sfx.bossAlarm(false);
  }

  /** Aventure : nouvelle manche. */
  private roundUp(r: number): void {
    const { width } = hud();
    const last = r >= ADVENTURE.rounds;
    const t = label(this, width / 2, 136, last ? 'MANCHE FINALE !' : `MANCHE ${r}`, last ? 26 : 18, last ? '#ff6a7e' : '#ffcb05', { stroke: '#10121a', strokeThickness: 6 }).setOrigin(0.5).setAlpha(0);
    this.tweens.chain({
      targets: t,
      tweens: [
        { alpha: 1, y: 128, duration: 220 },
        { alpha: 0, y: 120, delay: last ? 1400 : 700, duration: 300 },
      ],
      onComplete: () => t.destroy(),
    });
    if (!last) sfx.pick();
  }

  /** Aventure : boss de l'étape vaincu. */
  private stageClear(): void {
    const { width, height } = hud();
    const t = label(this, width / 2, height / 2 - 60, 'VICTOIRE !', 64, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 12 }).setOrigin(0.5).setScale(0);
    this.tweens.add({ targets: t, scale: 1, duration: 420, ease: 'Back.easeOut' });
  }

  /** Bannière d'arrivée : nom de la carte et difficulté. */
  private mapIntro(): void {
    const g = this.gameScene;
    const { width, height } = hud();
    const box = this.add.container(width / 2, height / 2 - 70).setAlpha(0);
    const name = label(this, 0, 0, g.map.name.toUpperCase(), 52, toCss(g.map.color), { stroke: '#10121a', strokeThickness: 10 }).setOrigin(0.5);
    name.setScale(Math.min(1, (width - 80) / name.width));
    const d = g.difficulty;
    const sub = g.adventure
      ? label(this, 0, 42, `Aventure  •  ${g.adventure.title}`, 16, '#ffcb05').setOrigin(0.5)
      : label(this, 0, 42, `Survie  •  ${d.label}`, 16, toCss(d.color)).setOrigin(0.5);
    box.add([name, sub]);
    this.tweens.chain({
      targets: box,
      tweens: [
        { alpha: 1, y: height / 2 - 80, duration: 400, ease: 'Quad.easeOut' },
        { alpha: 0, y: height / 2 - 100, delay: 1800, duration: 500, ease: 'Quad.easeIn' },
      ],
      onComplete: () => box.destroy(),
    });
  }

  /** Alerte quand un mini-boss ou un boss arrive. */
  private bossArrives(e: Enemy): void {
    const big = e.rank === 'boss' || e.rank === 'champion';
    const { width, height } = hud();
    sfx.bossAlarm(big);
    // bandeaux rouges qui clignotent en haut et en bas
    const bands = this.add.graphics();
    bands.fillStyle(big ? 0xff1a3a : 0xff7a1a, 0.35).fillRect(0, 0, width, 16).fillRect(0, height - 16, width, 16);
    this.tweens.add({ targets: bands, alpha: 0.2, duration: 220, yoyo: true, repeat: 6, onComplete: () => bands.destroy() });
    const box = this.add.container(width / 2, height / 2 - 90).setScale(0);
    const t = label(this, 0, 0, `⚠ ${e.title ?? BOSSES[e.rank as BossRankId].label} ⚠`, big ? 46 : 36, big ? '#ff5a6e' : '#ffae5a', { stroke: '#2a0a10', strokeThickness: 9 }).setOrigin(0.5);
    t.setScale(Math.min(1, (width - 60) / t.width));
    const n = label(this, 0, big ? 40 : 34, getPokemon(e.enemyId).name.toUpperCase(), 20, '#ffffff').setOrigin(0.5);
    box.add([t, n]);
    this.tweens.chain({
      targets: box,
      tweens: [
        { scale: 1.15, duration: 200, ease: 'Back.easeOut' },
        { scale: 1, duration: 120 },
        { alpha: 0, delay: 1600, duration: 400 },
      ],
      onComplete: () => box.destroy(),
    });
    this.tweens.add({ targets: t, alpha: 0.4, duration: 180, yoyo: true, repeat: 5 });
  }

  /** Bandeau d'un champion de la Ligue, sous sa barre de vie : nom de sa signature, ou passage en phase 2. */
  private moveBand(e: Enemy, name: string, phase2 = false): void {
    const def = e.brain?.league;
    if (!def) return;
    this.band?.destroy();
    const { width } = hud();
    const w = Math.min(width, 620);
    const h = phase2 ? 44 : 36;
    const box = this.add.container(width / 2, 132).setAlpha(0);
    this.band = box;
    const g = this.add.graphics();
    // ruban sombre qui s'efface sur les côtés, liseré à la couleur du boss
    const dark = phase2 ? 0x3a0612 : UI.ink;
    for (const s of [-1, 1]) {
      g.fillGradientStyle(dark, dark, dark, dark, 0.82, 0, 0.82, 0).fillRect(0, -h / 2, (s * w) / 2, h);
      for (const y of [-h / 2, h / 2 - 3]) g.fillGradientStyle(def.color, def.color, def.color, def.color, 1, 0, 1, 0).fillRect(0, y, (s * w) / 2, 3);
    }
    const t = label(this, 0, 0, phase2 ? `⚠ ${name.toUpperCase()} ⚠` : `${name.toUpperCase()} !`, phase2 ? 26 : 21, phase2 ? '#ff6a7a' : toCss(mix(def.color, 0xffffff, 0.55)), { stroke: '#0a0c14', strokeThickness: 6 }).setOrigin(0.5);
    t.setScale(Math.min(1, (w - 120) / t.width));
    box.add([g, t]);
    g.setScale(0.2, 1);
    this.tweens.add({ targets: g, scaleX: 1, duration: 200, ease: 'Cubic.easeOut' });
    this.tweens.chain({
      targets: box,
      tweens: [
        { alpha: 1, duration: 120 },
        { alpha: 0, delay: phase2 ? 900 : 1300, duration: 300 },
      ],
      onComplete: () => {
        box.destroy();
        if (this.band === box) this.band = null;
      },
    });
  }

  private bossDefeated(e: Enemy): void {
    const { width, height } = hud();
    const big = e.rank === 'boss' || e.rank === 'champion';
    const t = label(this, width / 2, height / 2 - 90, `${e.title ?? BOSSES[e.rank as BossRankId].label} VAINCU !`, big ? 40 : 30, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 8 }).setOrigin(0.5).setScale(0);
    this.tweens.chain({
      targets: t,
      tweens: [
        { scale: 1.2, duration: 220, ease: 'Back.easeOut' },
        { scale: 1, duration: 120 },
        { alpha: 0, y: t.y - 30, delay: 1400, duration: 400 },
      ],
      onComplete: () => t.destroy(),
    });
    sfx.evolve();
  }

  /**
   * Barres de vie de tous les boss en vie, du plus important au moins important. Un seul : grande barre ;
   * deux : deux barres plus fines l'une sous l'autre ; trois et plus : petites barres sur deux colonnes
   * (6 au maximum, puis « +N »).
   */
  private updateBossBar(): void {
    const list = (this.gameScene.enemies.getChildren() as Enemy[])
      .filter((e) => e.active && e.boss)
      .sort((a, b) => RANK_ORDER[b.rank] - RANK_ORDER[a.rank] || a.uid - b.uid);
    const key = list.map((e) => e.uid).join(',');
    if (key !== this.bossKey) {
      this.bossKey = key;
      this.buildBossRows(list);
    }
    this.bossBox.setVisible(list.length > 0);
    for (const row of this.bossRows) {
      const e = row.e;
      const big = e.rank === 'boss' || e.rank === 'champion';
      const g = row.bar.clear();
      g.fillStyle(UI.ink).fillRect(row.x - 2, row.y - 2, row.w + 4, row.h + 4);
      g.fillStyle(0x242b3f).fillRect(row.x, row.y, row.w, row.h);
      drawBarFill(g, row.x, row.y, row.w, row.h, Math.max(0, e.hp) / e.maxHp, e.rank === 'champion' ? (e.brain?.league && e.brain.enraged ? (this.gameScene.clock % 700 < 350 ? 0xff3355 : 0xff6a4a) : 0xd050ff) : big ? 0xff3355 : e.rank === 'micro' ? 0xffd54f : 0xff9a3c);
    }
  }

  private buildBossRows(list: Enemy[]): void {
    this.bossBox.removeAll(true);
    this.bossRows = [];
    const n = list.length;
    if (!n) return;
    const shown = list.slice(0, 6);
    // taille des cadres selon le nombre de boss
    const L = n === 1 ? { w: 380, h: 48, cols: 1, font: 13, bar: 8 } : n === 2 ? { w: 320, h: 34, cols: 1, font: 11, bar: 7 } : { w: 200, h: 30, cols: 2, font: 10, bar: 6 };
    const gap = n === 1 ? 0 : 5;
    shown.forEach((e, i) => {
      const col = i % L.cols;
      const rowI = Math.floor(i / L.cols);
      // dernière ligne avec un seul boss (3, 5) : centrée
      const alone = L.cols === 2 && col === 0 && i === shown.length - 1;
      const x = L.cols === 1 || alone ? -L.w / 2 : -L.w - gap / 2 + col * (L.w + gap);
      const y = rowI * (L.h + gap);
      this.bossBox.add(panel(this, x, y, L.w, L.h, 'panel'));
      const big = e.rank === 'boss' || e.rank === 'champion';
      const name = label(this, x + L.w / 2, y + L.h * 0.32, getPokemon(e.enemyId).name.toUpperCase(), L.font, big ? '#ff9aa8' : '#ffc890').setOrigin(0.5);
      name.setScale(Math.min(1, (L.w - 30) / Math.max(1, name.width)));
      const bar = this.add.graphics();
      this.bossBox.add([name, bar]);
      const bw = L.w - 36;
      this.bossRows.push({ e, bar, x: x + 18, y: y + L.h * 0.56, w: bw, h: L.bar });
    });
    if (n > shown.length) {
      const rows = Math.ceil(shown.length / L.cols);
      this.bossBox.add(label(this, 0, rows * (L.h + gap) + 6, `+${n - shown.length} boss`, 11, '#ff9aa8').setOrigin(0.5));
    }
  }

  private refreshIcons(): void {
    this.icons.removeAll(true);
    const lo = this.gameScene.loadout;
    const caption = (y: number, text: string) => this.icons.add(label(this, 12, y, text, 10, '#ffcb05', { strokeThickness: 3 }).setOrigin(0, 0.5).setLetterSpacing(1));
    caption(ATTACKS_Y - 7, `ATTAQUES ${Object.keys(lo.attacks).length}/${GAME.maxAttacks}`);

    // Attaques : GAME.maxAttacks cases, vides (avec un +) tant qu'elles ne sont pas prises
    const attacks = Object.keys(lo.attacks) as AttackId[];
    for (let i = 0; i < GAME.maxAttacks; i++) {
      const x = 12 + i * (SLOT + 4);
      const id = attacks[i];
      if (!id) {
        this.icons.add(this.add.nineslice(x, ATTACKS_Y, 'ui_slot', undefined, SLOT, SLOT, SLICE.slot, SLICE.slot, SLICE.slot, SLICE.slot).setOrigin(0).setTint(0x6c7690).setAlpha(0.7));
        this.icons.add(label(this, x + SLOT / 2, ATTACKS_Y + SLOT / 2 - 1, '+', 22, '#aab4cc').setOrigin(0.5));
        this.hover(x, ATTACKS_Y, 'Case d\'attaque libre', [`${GAME.maxAttacks} attaques au maximum par partie.`]);
        continue;
      }
      const a = ATTACKS[id];
      const evolved = isEvolvedAttack(id);
      const lvl = lo.attacks[id] ?? 1;
      this.slot(x, ATTACKS_Y, attackIcon(id, (k) => this.textures.exists(k)), evolved);
      const text = evolved ? 'MAX' : `Niv.${lvl}`;
      this.icons.add(label(this, x + SLOT / 2, ATTACKS_Y + SLOT + 6, text, 10, evolved ? '#ffd54f' : '#c9d3ea', { strokeThickness: 2 }).setOrigin(0.5));
      this.hover(x, ATTACKS_Y, evolved ? `${a.name} ♛` : `${a.name} (niv. ${lvl} / ${attackMaxLevel(id)})`, [a.description]);
    }

    // Objets, dans l'ordre d'obtention : GAME.maxItems cases sous les attaques, vides (avec un +) tant qu'elles ne sont pas prises
    const items = Object.keys(lo.items) as ItemId[];
    const L = itemLayout(GAME.maxItems);
    for (let i = items.length; i < GAME.maxItems; i++) {
      const s = L.size;
      const x = 12 + (i % L.perRow) * (s + L.gap);
      const y = ITEMS_Y + Math.floor(i / L.perRow) * L.rowH;
      this.icons.add(this.add.nineslice(x, y, 'ui_slot', undefined, s, s, SLICE.slot, SLICE.slot, SLICE.slot, SLICE.slot).setOrigin(0).setTint(0x6c7690).setAlpha(0.7));
      this.icons.add(label(this, x + s / 2, y + s / 2 - 1, '+', 22, '#aab4cc').setOrigin(0.5));
      this.hover(x, y, "Case d'objet libre", [`${GAME.maxItems} objets différents au maximum par partie.`], s);
    }
    // sous les étoiles des objets, sans les toucher
    caption(ITEMS_Y + Math.ceil(GAME.maxItems / L.perRow) * L.rowH + 8, `OBJETS ${items.length}/${GAME.maxItems}`);
    items.forEach((id, i) => {
      const n = lo.items[id] ?? 0;
      const evolved = n > ITEM_STARS;
      const it = ITEMS[id];
      const s = L.size;
      const x = 12 + (i % L.perRow) * (s + L.gap);
      const y = ITEMS_Y + Math.floor(i / L.perRow) * L.rowH;
      this.slot(x, y, itemIcon(id, evolved), evolved, s);
      const under = y + s + (s >= 26 ? 6 : 4);
      if (evolved) {
        this.icons.add(label(this, x + s / 2, under, '♛', s >= 26 ? 13 : 10, '#ffd54f').setOrigin(0.5));
      } else if (s >= 26) {
        const step = s * 0.18;
        for (let k = 0; k < ITEM_STARS; k++) {
          this.icons.add(label(this, x + s / 2 + (k - 2) * step, under, '★', Math.max(7, Math.round(s / 4)), k < n ? '#ffd54f' : '#3a3f52', { strokeThickness: 2 }).setOrigin(0.5));
        }
      } else {
        this.icons.add(label(this, x + s / 2, under, `${n}★`, 9, '#ffd54f', { strokeThickness: 2 }).setOrigin(0.5));
      }
      const name = evolved ? `${it.evolution.name} ♛` : `${it.name} ${'★'.repeat(n)}${'☆'.repeat(ITEM_STARS - n)}`;
      this.hover(x, y, name, describeModifiers(itemTotal(id, n)), s);
    });
  }

  private slot(x: number, y: number, icon: Icon, evolved: boolean, size = SLOT): void {
    const k = size / SLOT;
    const c = Math.min(SLICE.slot, Math.floor(size / 3));
    const box = this.add.nineslice(x, y, 'ui_slot', undefined, size, size, c, c, c, c).setOrigin(0);
    box.setTint(evolved ? 0xffd54f : icon.color);
    this.icons.add(box);
    const cx = x + size / 2;
    const cy = y + size / 2;
    if (icon.image) this.icons.add(this.add.image(cx, cy, icon.image).setScale(k));
    else if (icon.texture) this.icons.add(this.add.image(cx, cy, icon.texture).setScale(2.6 * k).setTint(icon.color));
    else if (icon.glyph) this.icons.add(label(this, cx, cy, icon.glyph, Math.round(18 * k), toCss(icon.color)).setOrigin(0.5));
    if (evolved) {
      // petit reflet qui balaie l'icône
      addGlint(this, this.icons, x + 4 * k, x + size - 4 * k, cy, size - 8 * k);
    }
  }

  /** Infobulle au survol : nom et bonus total. */
  private hover(x: number, y: number, title: string, lines: string[], size = SLOT): void {
    const zone = this.add.zone(x, y, size, size).setOrigin(0).setInteractive();
    this.icons.add(zone);
    zone.on('pointerover', () => {
      this.tooltip.removeAll(true);
      const t = label(this, 14, 10, title, 14, '#c62828', { strokeThickness: 0 });
      const body = label(this, 14, 32, lines.join('\n') || '—', 12, UI.textDark, { wordWrap: { width: 260 }, strokeThickness: 0 });
      const w = Math.max(t.width, body.width) + 28;
      const h = 44 + body.height;
      this.tooltip.add([panel(this, 0, 0, w, h, 'light'), t, body]);
      this.tooltip.setPosition(Math.min(x, hud().width - w - 8), y + size + 16).setVisible(true);
    });
    zone.on('pointerout', () => this.tooltip.setVisible(false));
  }
}
