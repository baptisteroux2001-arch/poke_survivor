import Phaser from 'phaser';
import { music } from '../audio/music';
import { ADVENTURE, HARDCORE, REGIONS, hardcoreBooster, leagueReward, stageBosses, stageReward, type AdventureMode, type LeagueLevel, type WorldDef } from '../config/adventure.config';
import { REWARD_BOOSTERS } from '../config/player.config';
import type { EnemyId } from '../config/enemies.config';
import { MAPS, REGION_IDS, getMap, type MapId, type RegionId } from '../config/maps.config';
import { getPokemon } from '../config/pokemon.config';
import { getRosterEntry } from '../config/roster';
import { GAME } from '../config/game.config';
import { menuBackdrop } from '../gfx/backdrops';
import { CaptureFx } from '../gfx/captureFx';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { generateLeagueRooms, MASTER_H, ROOM_DAIS_DY, ROOM_H, ROOM_W, ROOM_WALL } from '../gfx/leagueRooms';
import { ensureGlowTexture } from '../gfx/attackFx';
import { generateGyms, generateIslands, generateWorldMap, GYM_BX, GYM_BY, GYM_H, GYM_W, generateLeagueIsland, ISLAND_CX, ISLAND_CY, ISLAND_H, ISLAND_W, LEAGUE_ISL_CX, LEAGUE_ISL_CY, LEAGUE_ISL_H, LEAGUE_ISL_W } from '../gfx/islands';
import { panel, UI } from '../gfx/uiKit';
import {
  adventureMode,
  isHardcoreUnlocked,
  setAdventureMode,
  leagueReveal,
  isRegionUnlocked,
  previousRegion,
  isRevealed,
  markRevealed,
  pendingReveal,
  roomReveal,
  worldReveal,
  badges,
  clearCount,
  isCleared,
  isLeagueLevelUnlocked,
  isLeagueUnlocked,
  isStageUnlocked,
  isWorldUnlocked,
  leagueKey,
  leagueProgress,
  stageKey,
  trophies,
  worldProgress,
} from '../meta/adventure';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { addGlint } from '../ui/glint';
import { screenHeader } from '../ui/screen';
import { bossSignature } from '../config/bossKits.config';
import { leagueBoss } from '../config/leagueBoss.config';
import { keep, label } from '../ui/text';
import { designLeft, DESIGN_W, setupCenteredView, shiftSince, VIEW, fullScreenRect } from '../ui/view';
import { onAction } from '../meta/keybinds';
import { miniBooster } from './LevelsScene';
import { hardcoreTexture } from '../gfx/hardcoreArt';

/** Vue 0 = carte de la région, 1 à 8 = un monde, 9 = la Ligue. */
const LEAGUE_VIEW = 9;

/**
 * Carte de la région (zone 912×440) : 8 îles alignées sur deux rangées (centre de la surface),
 * reliées par une route maritime en serpentin, et la Ligue sur une île volante tout en haut.
 */
const REGION_POS: [number, number][] = [
  [126, 342],
  [346, 342],
  [566, 342],
  [786, 342],
  [786, 192],
  [566, 192],
  [346, 192],
  [126, 192],
];
const LEAGUE_POS: [number, number] = [456, 78];
/** Marqueur carré d'un monde : devant l'île, à cheval sur la falaise. */
const NODE_DY = 36;

/** Positions des 10 étapes d'un monde (zone 604×454), en serpentin sur la grande île. */
const STAGE_POS: [number, number][] = [
  [140, 350],
  [234, 384],
  [330, 350],
  [306, 270],
  [190, 250],
  [150, 160],
  [262, 108],
  [372, 168],
  [470, 248],
  [500, 140],
];

/** Hardcore : teinte (assombrie, rougie) des îles et des cartes des mondes. */
const HC_TINT = 0xd89aa2;

/** Mode Aventure : carte de la région (mondes, Ligue), carte de chaque monde (10 étapes), boîte à badges. */
export class AdventureScene extends Phaser.Scene {
  /** Région affichée (onglets Kanto, Johto, Hoenn). */
  private region: RegionId = 'kanto';
  /** Mode affiché : Normal ou Hardcore (bascule en haut à droite de la carte de la région). */
  private mode: AdventureMode = 'normal';
  private view = 0;
  private selected = 1;
  private info!: Phaser.GameObjects.Container;
  private cursor!: Phaser.GameObjects.Container;
  private points: { x: number; y: number }[] = [];
  private badgeBox: Phaser.GameObjects.Container | null = null;
  /** Ligue : rectangle de chaque salle et cadre de sélection. */
  private rooms: { x: number; y: number; w: number; h: number }[] = [];
  private roomFrame: Phaser.GameObjects.Graphics | null = null;
  /** Ligue : la tour qui défile, et ses limites. */
  private tower: Phaser.GameObjects.Container | null = null;
  /** Glissement en cours sur la tour de la Ligue (pour ne pas choisir l'étage sous le doigt). */
  private towerDragged = false;
  private towerSpan: { top: number; bottom: number; viewTop: number; viewH: number } | null = null;
  /** Animations de déverrouillage à jouer à l'ouverture de l'écran (îles, étages), dans l'ordre. */
  private reveals: (() => Promise<void>)[] = [];

  constructor() {
    super('Adventure');
  }

  private get hard(): boolean {
    return this.mode === 'hardcore';
  }

  private get worlds(): WorldDef[] {
    return REGIONS[this.region].worlds;
  }

  private get levels(): LeagueLevel[] {
    return REGIONS[this.region].league;
  }

  /** Texture d'un badge : version « lave » en Hardcore. */
  private badgeKey(shape: string): string {
    return this.hard ? hardcoreTexture(this, `badge_${shape}`) : `badge_${shape}`;
  }

  /** Texture d'un trophée : version « lave » en Hardcore. */
  private trophyKey(cup: number): string {
    return this.hard ? hardcoreTexture(this, `trophy_${cup}`) : `trophy_${cup}`;
  }

  /** Origine verticale « posé au sol » d'une texture (les versions Hardcore ont une marge pour leur lueur). */
  private bottomOrigin(key: string): number {
    return key.startsWith('hc_') ? 1 - 4 / this.textures.get(key).getSourceImage().height : 1;
  }

  /** Décor de la salle d'un niveau de la Ligue (voir LeagueLevel.room). */
  private room(level: number): number {
    return this.levels[level - 1]?.room ?? level;
  }

  /** Forme du trophée d'un niveau de la Ligue. */
  private cup(level: number): number {
    const L = this.levels[level - 1];
    return L?.cup ?? L?.room ?? level;
  }

  create(data?: { world?: number; region?: RegionId }): void {
    // cartes dessinées en 960 de large : centrées sur un écran de téléphone plus large (fond et en-tête aux bords)
    setupCenteredView(this);
    music.play('menu');
    this.mode = adventureMode();
    const wanted = data?.region ?? save.data.settings.adventureRegion ?? 'kanto';
    this.region = isRegionUnlocked(wanted) ? wanted : 'kanto';
    if (save.data.settings.adventureRegion !== this.region) {
      save.data.settings.adventureRegion = this.region;
      save.write();
    }
    this.view = data?.world ?? 0;
    if (this.view >= 1 && this.view <= this.worlds.length && !isWorldUnlocked(this.view, this.region)) this.view = 0;
    if (this.view === LEAGUE_VIEW && !isLeagueUnlocked(this.region)) this.view = 0;
    this.badgeBox = null;
    this.reveals = [];
    this.tower = null;
    this.towerSpan = null;
    this.roomFrame = null;
    const before = this.children.list.length;
    menuBackdrop(this, 0x1a2a4a, 0x08101e);

    const back = () => {
      if (this.badgeBox) this.closeBadges();
      else if (this.view) this.scene.restart({ world: 0, region: this.region });
      else this.scene.start('Menu');
    };
    const rname = REGIONS[this.region].name;
    const title = this.view === 0 ? 'AVENTURE' : this.view === LEAGUE_VIEW ? 'LIGUE' : `MONDE ${this.view}`;
    // carte de la région : les onglets des régions prennent la place du sous-titre
    const rfull = this.hard ? `${rname} ${HARDCORE.name}` : rname;
    const sub = this.view === 0 ? undefined : this.view === LEAGUE_VIEW ? `${rfull} · 5 combats contre les plus forts` : `${rfull} · ${MAPS[this.worlds[this.view - 1].map].name}`;
    const color = this.hard ? HARDCORE.color : this.view === 0 ? REGIONS[this.region].color : this.view === LEAGUE_VIEW ? 0x7e57c2 : MAPS[this.worlds[this.view - 1].map].color;
    screenHeader(this, title, color, sub, back, this.view ? '◀ Carte' : '◀ Menu', this.view === 0).setText(`${save.data.coins}`);
    if (this.view === 0) this.regionTabs();
    new Button(this, VIEW.width - 324, 27, `★ Badges ${badges(this.region).length}/${this.worlds.length}`, () => this.openBadges(), 104, 36, 'gold');
    // fond et en-tête : mis en page sur tout l'écran
    shiftSince(this, before, designLeft());

    if (this.view === 0) this.buildRegion();
    else this.buildWorld();
    this.playReveals();
  }

  // ------------------------------------------------------------------ onglets des régions

  /** Onglets des 5 régions (Kanto … Unys) : une région s'ouvre en devenant Maître de la Ligue de la précédente. */
  private regionTabs(): void {
    REGION_IDS.forEach((r, i) => {
      const R = REGIONS[r];
      const open = isRegionUnlocked(r);
      const on = r === this.region;
      const x = 232 + i * 76;
      const b = new Button(this, x, 27, open ? R.name.toUpperCase() : `🔒 ${R.name.toUpperCase()}`, () => this.openRegion(r), 72, 34, on ? 'gold' : open ? 'blue' : 'dark');
      if (!open) b.setAlpha(0.7);
      // nouvelle région pas encore visitée : pastille qui clignote
      if (open && !on && pendingReveal(worldReveal(1, r))) {
        const dot = this.add.circle(x + 30, 13, 6, 0xe53935).setStrokeStyle(2, 0xffffff);
        this.tweens.add({ targets: dot, scale: 1.3, duration: 400, yoyo: true, repeat: -1 });
      }
    });
  }

  private openRegion(r: RegionId): void {
    if (r === this.region) return;
    if (!isRegionUnlocked(r)) {
      this.cameras.main.shake(120, 0.004);
      const prev = previousRegion(r)!;
      this.toast(`Deviens Maître de la Ligue${this.hard ? ' Hardcore' : ''} de ${REGIONS[prev].name} pour ouvrir ${REGIONS[r].name}`);
      return;
    }
    sfx.pick();
    this.scene.restart({ world: 0, region: r });
  }

  /**
   * Bascule Normal / Hardcore, en haut à droite de la carte de la région. Le Hardcore s'ouvre en devenant
   * Maître de la Ligue d'Unys : pastille rouge tant qu'il n'a pas été visité.
   */
  private modeSwitch(): void {
    const open = isHardcoreUnlocked();
    const pick = (m: AdventureMode) => {
      if (m === this.mode) return;
      if (m === 'hardcore' && !open) {
        this.cameras.main.shake(120, 0.004);
        this.toast(`Deviens Maître de la Ligue d'Unys pour débloquer le mode ${HARDCORE.name}`);
        return;
      }
      sfx.pick();
      setAdventureMode(m);
      this.scene.restart({ world: 0, region: this.region });
    };
    new Button(this, 774, 92, 'NORMAL', () => pick('normal'), 80, 30, this.hard ? 'blue' : 'gold');
    const b = new Button(this, 874, 92, open ? 'HARDCORE' : '🔒 HARDCORE', () => pick('hardcore'), 112, 30, this.hard ? 'red' : open ? 'blue' : 'dark');
    if (!open) b.setAlpha(0.75);
    if (open && !this.hard && pendingReveal(worldReveal(1, 'kanto', 'hardcore'))) {
      const dot = this.add.circle(926, 79, 6, 0xe53935).setStrokeStyle(2, 0xffffff);
      this.tweens.add({ targets: dot, scale: 1.3, duration: 400, yoyo: true, repeat: -1 });
    }
  }

  /** Hardcore : voile pourpre et braises qui montent sur la carte (dans le conteneur masqué). */
  private hardcoreAmbience(c: Phaser.GameObjects.Container, X: number, Y: number, W: number, H: number): void {
    if (!this.hard) return;
    const veil = this.add.graphics();
    veil.fillStyle(0x5a0018, 0.2).fillRect(X, Y, W, H);
    // bords plus sombres
    for (let k = 0; k < 6; k++) veil.lineStyle(6, 0x2a0008, 0.22 - k * 0.03).strokeRect(X + 3 + k * 6, Y + 3 + k * 6, W - 6 - k * 12, H - 6 - k * 12);
    c.add(veil);
    ensureGlowTexture(this);
    for (let k = 0; k < 44; k++) {
      // braise : un petit halo orangé, qui monte en s'allumant puis s'éteint, et repart d'ailleurs
      const e = this.add.image(0, 0, 'vfx_glow').setTint([0xff6a2a, 0xffa040, 0xff3a3a][k % 3]).setBlendMode(Phaser.BlendModes.ADD).setScale(0.16 + Math.random() * 0.14).setAlpha(0);
      c.add(e);
      const rise = () => {
        e.setPosition(X + Math.random() * W, Y + H * (0.3 + Math.random() * 0.75));
        const d = 3000 + Math.random() * 3000;
        this.tweens.add({ targets: e, y: e.y - 80 - Math.random() * 140, x: e.x + Phaser.Math.Between(-24, 24), duration: d, onComplete: rise });
        this.tweens.add({ targets: e, alpha: 1, duration: d * 0.3, ease: 'Sine.easeOut', onComplete: () => this.tweens.add({ targets: e, alpha: 0, duration: d * 0.7, ease: 'Sine.easeIn' }) });
      };
      this.time.delayedCall(Math.random() * 900, rise);
    }
  }

  /** Petit message en bas de l'écran. */
  private toast(text: string): void {
    const t = label(this, DESIGN_W / 2, VIEW.height - 40, text, 14, '#ffffff', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5).setDepth(400);
    this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 500, onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------------ carte de la région

  private buildRegion(): void {
    const X = 24;
    const Y = 66;
    const W = 912;
    const H = 440;
    panel(this, X - 8, Y - 8, W + 16, H + 16, 'panel');
    const c = this.add.container(0, 0);
    c.setMask(this.make.graphics({}, false).fillRect(X, Y, W, H).createGeometryMask());

    // seulement les îles de cette région (les autres sont dessinées à leur tour)
    generateIslands(this, this.worlds.map((w) => w.map));
    generateLeagueIsland(this);
    // la mer, avec ses vaguelettes
    const sea = this.add.graphics();
    c.add(sea);
    // Hardcore : mer assombrie, tirant sur le pourpre
    const [seaC, seaL, seaD] = REGIONS[this.region].sea.map((col) => (this.hard ? mix(col, 0x3a0820, 0.6) : col));
    sea.fillStyle(seaC).fillRect(X, Y, W, H);
    for (let k = 0; k < 520; k++) sea.fillStyle(k % 2 ? seaL : seaD, 0.8).fillRect(X + Math.floor(Math.random() * (W / 4)) * 4, Y + Math.floor(Math.random() * (H / 4)) * 4, 4, 4);
    for (let k = 0; k < 46; k++) c.add(this.add.image(X + 10 + Math.random() * (W - 20), Y + 10 + Math.random() * (H - 20), 'rg_wave').setAlpha(0.6));

    const unlocked = this.worlds.map((_, i) => isWorldUnlocked(i + 1, this.region));
    const leagueOpen = isLeagueUnlocked(this.region);

    // route maritime (pointillés) d'une pastille à l'autre, puis la montée vers la Ligue
    const nodes = REGION_POS.map(([px, py]) => ({ x: X + px, y: Y + py + NODE_DY }));
    const leagueNode = { x: X + LEAGUE_POS[0] - 62, y: Y + LEAGUE_POS[1] + 34 };
    const route = this.add.graphics();
    c.add(route);
    const dots = (pts: { x: number; y: number }[], open: boolean, gold = false) => {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const n = Math.max(1, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 12));
        for (let k = 0; k <= n; k++) {
          const x = a.x + ((b.x - a.x) * k) / n;
          const y = a.y + ((b.y - a.y) * k) / n;
          route.fillStyle(0x1a2a40, 0.6).fillRect(x - 3, y - 3, 6, 6);
          route.fillStyle(gold ? (open ? UI.gold : 0x9aa0b0) : open ? 0xfff3c8 : 0x9a9488).fillRect(x - 2, y - 2, 4, 4);
        }
      }
    };
    for (let i = 1; i < nodes.length; i++) dots([nodes[i - 1], nodes[i]], unlocked[i]);
    dots([nodes[nodes.length - 1], { x: nodes[nodes.length - 1].x, y: Y + 112 }, { x: leagueNode.x - 40, y: Y + 112 }, leagueNode], leagueOpen, true);

    // les îles des mondes (cachées sous les nuages, avec un cadenas, tant qu'elles ne sont pas dévoilées)
    this.worlds.forEach((w, i) => {
      const n = i + 1;
      const [px, py] = REGION_POS[i];
      const open = unlocked[i];
      const done = badges(this.region).includes(n);
      const key = worldReveal(n, this.region);
      const hidden = !isRevealed(key);
      const img = this.add.image(X + px, Y + py, `isl_${w.map}`).setOrigin(ISLAND_CX / ISLAND_W, ISLAND_CY / ISLAND_H);
      if (this.hard) img.setTint(HC_TINT);
      c.add(img);
      const name = `${n}. ${MAPS[w.map].name.toUpperCase()}`;
      const sub = done ? '★ Badge' : `${worldProgress(n, this.region)}/${ADVENTURE.stagesPerWorld}`;
      const state = done ? 'cleared' : 'open';
      if (!hidden) {
        this.townMarker(c, nodes[i].x, nodes[i].y, 10, state);
        this.plaque(c, X + px, nodes[i].y + 16, name, sub, true, done);
      } else {
        const reveal = this.hiddenIsland(c, img, X + px, Y + py, nodes[i], 10, X + px, nodes[i].y + 16, name, sub, state, 'Fermé');
        if (pendingReveal(key)) this.reveals.push(() => reveal(key));
      }
      const hit = this.add.zone(X + px, Y + py + 6, 170, 110).setInteractive({ useHandCursor: open });
      hit.on('pointerup', () => this.openWorld(n));
      c.add(hit);
    });

    // la Ligue sur son île volante
    {
      const [px, py] = LEAGUE_POS;
      const fly = this.add.image(X + px, Y + py, this.region === 'kanto' ? 'isl_ligue' : `isl_ligue_${this.region}`).setOrigin(LEAGUE_ISL_CX / LEAGUE_ISL_W, LEAGUE_ISL_CY / LEAGUE_ISL_H);
      if (this.hard) fly.setTint(HC_TINT);
      c.add(fly);
      this.tweens.add({ targets: fly, y: Y + py - 5, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const champion = isCleared(leagueKey(this.levels.length, this.region));
      const sub = `${leagueProgress(this.region)}/${this.levels.length}`;
      if (isRevealed(leagueReveal(this.region))) {
        this.townMarker(c, leagueNode.x, leagueNode.y, 11, champion ? 'cleared' : 'open');
        this.plaque(c, X + px + 168, Y + py - 4, this.region === 'kanto' ? 'LIGUE POKÉMON' : `LIGUE DE ${REGIONS[this.region].name.toUpperCase()}`, sub, true, champion);
      } else {
        const reveal = this.hiddenIsland(c, fly, X + px, Y + py - 10, leagueNode, 11, X + px + 168, Y + py - 4, this.region === 'kanto' ? 'LIGUE POKÉMON' : `LIGUE DE ${REGIONS[this.region].name.toUpperCase()}`, sub, champion ? 'cleared' : 'open', `${this.worlds.length} badges requis`);
        if (pendingReveal(leagueReveal(this.region))) this.reveals.push(() => reveal(leagueReveal(this.region)));
      }
      const hit = this.add.zone(X + px, Y + py, 180, 140).setInteractive({ useHandCursor: leagueOpen });
      hit.on('pointerup', () => this.openWorld(LEAGUE_VIEW));
      c.add(hit);
    }

    this.hardcoreAmbience(c, X, Y, W, H);
    this.modeSwitch();
    const hint = this.hard
      ? `${HARDCORE.name} : ennemis bien plus forts dès le départ  •  1re victoire : badge = ${REWARD_BOOSTERS[HARDCORE.boosters.badge].name}, Conseil 4 = ${REWARD_BOOSTERS[HARDCORE.boosters.conseil].name}, Maître = ${REWARD_BOOSTERS[HARDCORE.boosters.master].name}`
      : `${REGIONS[this.region].name} : gagne les 8 badges, puis affronte la Ligue  •  Le boss de l’étape 10 donne le badge`;
    const ht = label(this, DESIGN_W / 2, VIEW.height - 6, hint, 12, this.hard ? '#ff9aa4' : UI.textDim).setOrigin(0.5, 1);
    ht.setScale(Math.min(1, (DESIGN_W - 32) / ht.width));
  }

  /**
   * Île pas encore dévoilée : grisée, sous les nuages, cadenas au centre, marqueur gris et plaque « Fermé ».
   * Renvoie l'animation de déverrouillage (cadenas qui s'ouvre, nuages qui s'écartent, couleurs qui reviennent).
   */
  private hiddenIsland(
    c: Phaser.GameObjects.Container,
    img: Phaser.GameObjects.Image,
    cx: number,
    cy: number,
    node: { x: number; y: number },
    half: number,
    plaqueX: number,
    plaqueY: number,
    name: string,
    sub: string,
    state: 'cleared' | 'open',
    lockedSub: string,
  ): (key: string) => Promise<void> {
    img.setTint(0x6e7690);
    const clouds: Phaser.GameObjects.Image[] = [];
    for (const [dx, dy, sc] of [[-50, -10, 1.6], [6, -22, 1.7], [52, -6, 1.6], [-26, 14, 1.8], [34, 18, 1.7], [-62, 22, 1.2], [70, 24, 1.2], [0, 2, 1.5]]) {
      const cl = this.add.image(cx + dx, cy + dy, 'rg_cloud').setScale(sc).setAlpha(0.9);
      c.add(cl);
      this.tweens.add({ targets: cl, x: cl.x + 6, duration: 2200 + Math.abs(dx) * 12, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      clouds.push(cl);
    }
    const lock = this.padlock(cx, cy - 4, 1.1);
    c.add(lock);
    const lockedMarker = this.add.container(0, 0);
    c.add(lockedMarker);
    this.townMarker(lockedMarker, node.x, node.y, half, 'locked');
    const lockedPlaque = this.add.container(0, 0);
    c.add(lockedPlaque);
    this.plaque(lockedPlaque, plaqueX, plaqueY, name, lockedSub, false, false);
    return (key: string) =>
      new Promise<void>((resolve) => {
        this.unlockAnim(lock, clouds, () => {
          // les couleurs de l'île reviennent, marqueur et plaque passent à « ouvert »
          const tint = { t: 0 };
          this.tweens.add({
            targets: tint,
            t: 1,
            duration: 700,
            onUpdate: () => {
              const col = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.IntegerToColor(0x6e7690), Phaser.Display.Color.IntegerToColor(this.hard ? HC_TINT : 0xffffff), 1, tint.t);
              img.setTint(Phaser.Display.Color.GetColor(col.r, col.g, col.b));
            },
            onComplete: () => (this.hard ? img.setTint(HC_TINT) : img.clearTint()),
          });
          const fx = new CaptureFx(this);
          fx.shockwave(cx, cy, 0xfff3b0, 4, 600, 0, 120);
          lockedMarker.destroy();
          lockedPlaque.destroy();
          const m = this.add.container(0, 0).setAlpha(0);
          c.add(m);
          this.townMarker(m, node.x, node.y, half, state);
          this.plaque(m, plaqueX, plaqueY, name, sub, true, state === 'cleared');
          this.tweens.add({ targets: m, alpha: 1, duration: 500 });
          sfx.fanfare(false);
        }, () => {
          markRevealed(key);
          resolve();
        });
      });
  }

  /** Plaque lisible avec le nom d'un monde et sa progression. */
  private plaque(c: Phaser.GameObjects.Container, x: number, y: number, name: string, sub: string, open: boolean, done: boolean): void {
    // une seule ligne : nom, puis progression
    const t = label(this, 0, 0, name, keep(12), open ? '#ffffff' : '#c0c8dc', { strokeThickness: 3 });
    const s2 = label(this, 0, 0, sub, keep(12), done ? '#ffcb05' : open ? '#9fd8ff' : '#9aa6c4', { strokeThickness: 3 });
    const gap = 8;
    const w = t.width + gap + s2.width + 18;
    const bg = this.add.graphics();
    bg.fillStyle(UI.ink, 0.8).fillRoundedRect(x - w / 2, y - 1, w, 21, 6);
    bg.lineStyle(1, done ? UI.gold : 0x5b6fa6, 0.9).strokeRoundedRect(x - w / 2, y - 1, w, 21, 6);
    c.add(bg);
    c.add(t.setOrigin(0, 0).setPosition(x - w / 2 + 9, y + 2));
    c.add(s2.setOrigin(0, 0).setPosition(x - w / 2 + 9 + t.width + gap, y + 2));
  }

  private openWorld(n: number): void {
    const open = n === LEAGUE_VIEW ? isLeagueUnlocked(this.region) : isWorldUnlocked(n, this.region);
    if (!open) {
      this.cameras.main.shake(120, 0.004);
      return;
    }
    sfx.pick();
    this.scene.restart({ world: n, region: this.region });
  }

  // ------------------------------------------------------------------ carte d'un monde / de la Ligue

  private get isLeague(): boolean {
    return this.view === LEAGUE_VIEW;
  }

  private get count(): number {
    return this.isLeague ? this.levels.length : ADVENTURE.stagesPerWorld;
  }

  private unlocked(s: number): boolean {
    return this.isLeague ? isLeagueLevelUnlocked(s, this.region) : isStageUnlocked(this.view, s, this.region);
  }

  private cleared(s: number): boolean {
    return isCleared(this.isLeague ? leagueKey(s, this.region) : stageKey(this.view, s, this.region));
  }

  private buildWorld(): void {
    const X = 24;
    const Y = 66;
    const W = 604;
    const H = 454;
    panel(this, X - 8, Y - 8, W + 16, H + 16, 'panel');
    const c = this.add.container(0, 0);
    c.setMask(this.make.graphics({}, false).fillRect(X, Y, W, H).createGeometryMask());
    this.rooms = [];
    if (this.isLeague) this.buildLeagueRooms(c, X, Y, W, H);
    else {
      this.points = STAGE_POS.map(([px, py]) => ({ x: X + px, y: Y + py }));
      const wmap = this.add.image(X, Y, generateWorldMap(this, this.worlds[this.view - 1].map, STAGE_POS)).setOrigin(0);
      // Hardcore : la carte s'assombrit et rougit
      if (this.hard) wmap.setTint(HC_TINT);
      c.add(wmap);
      // tronçons de route pas encore ouverts : assombris
      const lock = this.add.graphics();
      c.add(lock);
      for (let i = 1; i < this.points.length; i++) {
        if (this.unlocked(i + 1)) continue;
        const a = this.points[i - 1];
        const b = this.points[i];
        lock.lineStyle(9, 0x10121a, 0.45).lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    this.hardcoreAmbience(c, X, Y, W, H);

    // étapes
    for (let s = 1; s <= this.count && !this.isLeague; s++) {
      const { x, y } = this.points[s - 1];
      const state = this.cleared(s) ? 'cleared' : this.unlocked(s) ? 'open' : 'locked';
      if (s === ADVENTURE.finalStage) this.gym(c, x, y, this.worlds[this.view - 1].map, state);
      else this.townMarker(c, x, y, s === ADVENTURE.miniStage ? 11 : 8, state, s === ADVENTURE.miniStage);
      const tagY = s === ADVENTURE.finalStage ? y - 58 : y - 20;
      c.add(label(this, x, tagY, `${this.view}-${s}`, 11, state === 'locked' ? '#9aa6c4' : '#ffffff', { stroke: '#10121a', strokeThickness: 3 }).setOrigin(0.5));
      const fin = s === ADVENTURE.finalStage;
      const hit = this.add.zone(x, fin ? y - 14 : y, fin ? 80 : 48, fin ? 76 : 48).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.select(s, true));
      c.add(hit);
    }

    // badge du monde, en haut à gauche de la carte
    if (!this.isLeague) {
      const b = this.worlds[this.view - 1].badge;
      const has = badges(this.region).includes(this.view);
      const img = this.add.image(0, 0, this.badgeKey(b.shape)).setScale(1.2);
      if (!has) img.setTintFill(0x3a3f52);
      const hc = this.hard ? `${HARDCORE.name} · ` : '';
      const name = label(this, 0, 0, b.name, 12, has ? '#ffcb05' : UI.textDim);
      const how = label(this, 0, 0, has ? `${hc}Obtenu !` : this.hard ? `${hc}boss de l’étape 10` : 'Bats le boss de l’étape 10', 10, has ? '#69f08a' : this.hard ? '#ff8a96' : '#7f8aa8');
      // l'encart suit la taille du badge et des textes (plus gros sur téléphone)
      const textH = name.height + how.height + 1;
      const h = Math.ceil(Math.max(img.displayHeight, textH)) + 16;
      const tx = X + 6 + 10 + Math.ceil(img.displayWidth) + 8;
      const box = panel(this, X + 6, Y + 6, tx + Math.ceil(Math.max(name.width, how.width)) + 14 - (X + 6), h, 'panel');
      img.setPosition(X + 16 + img.displayWidth / 2, Y + 6 + h / 2);
      name.setPosition(tx, Y + 6 + (h - textH) / 2);
      how.setPosition(tx, name.y + name.height + 1);
      this.children.moveBelow(box, img);
    }

    // curseur : anneau doré + le Pokémon du joueur (Ligue : cadre doré autour de la salle, Pokémon à la porte)
    this.cursor = this.add.container(0, 0);
    if (this.isLeague) {
      this.roomFrame = this.add.graphics();
      this.tower!.add(this.roomFrame);
      this.tweens.add({ targets: this.roomFrame, alpha: 0.55, duration: 500, yoyo: true, repeat: -1 });
      this.tower!.add(this.cursor);
      this.avatar(this.cursor, 0, 0);
    } else {
      const ring = this.add.graphics();
      ring.lineStyle(3, UI.ink).strokeCircle(0, 0, 21);
      ring.lineStyle(2, UI.gold).strokeCircle(0, 0, 20);
      this.cursor.add(ring);
      this.tweens.add({ targets: ring, scale: 1.12, alpha: 0.6, duration: 450, yoyo: true, repeat: -1 });
      this.avatar(this.cursor, 0, -22);
    }

    // fiche de l'étape à droite
    panel(this, 640, 58, 312, 470, 'light');
    this.info = this.add.container(0, 0);

    // étape sélectionnée par défaut : la prochaine à jouer
    let first = 1;
    for (let s = 1; s <= this.count; s++) if (this.unlocked(s)) first = s;
    for (let s = 1; s <= this.count; s++) if (this.unlocked(s) && !this.cleared(s)) {
      first = s;
      break;
    }
    this.select(first, false);

    const kb = this.input.keyboard!;
    const move = (d: number) => this.select(Phaser.Math.Clamp(this.selected + d, 1, this.count), true);
    onAction(this, 'left', () => move(-1));
    onAction(this, 'right', () => move(1));
    if (this.isLeague) {
      // la tour : haut = étage suivant
      onAction(this, 'up', () => move(1));
      onAction(this, 'down', () => move(-1));
    }
    kb.on('keydown-ENTER', () => this.play());
  }

  /** Joue les animations de déverrouillage en attente, l'une après l'autre (écran bloqué pendant ce temps). */
  private playReveals(): void {
    if (!this.reveals.length) return;
    const blocker = this.add.zone(designLeft(), 0, VIEW.width, VIEW.height).setOrigin(0).setInteractive().setDepth(500);
    const run = async () => {
      await new Promise((r) => this.time.delayedCall(350, r));
      for (const reveal of this.reveals) await reveal();
      this.reveals = [];
      blocker.destroy();
    };
    void run();
  }

  private select(s: number, sound: boolean): void {
    this.selected = s;
    const p = this.points[s - 1];
    // arène : le Pokémon attend devant la porte, sur le chemin
    const atGym = !this.isLeague && s === ADVENTURE.finalStage;
    this.cursor.setPosition(p.x, atGym ? p.y + 24 : p.y);
    const r = this.rooms[s - 1];
    if (r && this.roomFrame) {
      this.roomFrame.clear();
      this.roomFrame.lineStyle(5, UI.ink).strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
      this.roomFrame.lineStyle(3, UI.gold).strokeRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6);
      const span = this.towerSpan!;
      this.scrollTower(span.viewTop + span.viewH / 2 - (r.y + r.h / 2), sound || this.reveals.length > 0);
    }
    if (sound) sfx.pick();
    this.refreshInfo();
  }

  private refreshInfo(): void {
    const c = this.info;
    c.removeAll(true);
    const s = this.selected;
    const x0 = 656;
    const cx = 796;
    const dark = { strokeThickness: 0 };
    const open = this.unlocked(s);
    // étage de la Ligue encore caché : on ne dévoile ni le boss ni les Pokémon sauvages
    const secret = this.isLeague && !isRevealed(roomReveal(s, this.region));
    const done = clearCount(this.isLeague ? leagueKey(s, this.region) : stageKey(this.view, s, this.region));

    let title: string;
    let tag: string;
    let tagColor: number;
    let boss: EnemyId;
    let guard: EnemyId;
    let pool: EnemyId[];
    let reward: number;
    if (this.isLeague) {
      const L = this.levels[s - 1];
      title = s === this.levels.length ? (secret ? 'SOMMET' : 'MAÎTRE') : secret ? `ÉTAGE ${s}` : `CONSEIL 4 — ${s}`;
      tag = secret ? '? ? ?' : L.title.split('—').pop()!.trim().toUpperCase();
      tagColor = 0x7e57c2;
      boss = L.champion;
      guard = L.guard;
      pool = getMap(L.map).pool.map((e) => e.enemy);
      reward = leagueReward(s, done === 0, this.region, this.hard);
    } else {
      const W = this.worlds[this.view - 1];
      title = `ÉTAPE ${this.view}-${s}`;
      const fin = s === ADVENTURE.finalStage;
      const mid = s === ADVENTURE.miniStage;
      tag = fin ? 'BOSS FINAL' : mid ? 'BOSS' : 'ÉTAPE';
      tagColor = fin ? 0xe53935 : mid ? 0xff9a3c : 0x3b6fd8;
      ({ boss, guard } = stageBosses(this.view, s, this.region));
      pool = MAPS[W.map].pool.map((e) => e.enemy);
      reward = stageReward(this.view, s, done === 0, this.region, this.hard);
    }

    c.add(label(this, cx, 82, title, 20, UI.textDark, dark).setOrigin(0.5));
    if (this.hard) {
      tag = `${HARDCORE.name.toUpperCase()} · ${tag}`;
      tagColor = HARDCORE.color;
    }
    const tagT = label(this, 0, 0, tag, 11, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
    const tw = tagT.width + 18;
    c.add(this.add.nineslice(cx, 106, 'ui_chip', undefined, tw, 20, 8, 8, 8, 8).setTint(tagColor));
    c.add(tagT.setPosition(cx, 105));

    // boss de la manche 20 sur sa plateforme
    const plat = this.add.graphics();
    plat.fillStyle(0x9cc890).fillEllipse(cx, 186, 120, 26);
    plat.fillStyle(0xc4e4b4).fillEllipse(cx, 183, 104, 18);
    c.add(plat);
    const img = this.add.image(cx, 182, creatureKey(boss)).setOrigin(0.5, 1);
    fitToSize(img, 70);
    if (!open) img.setTintFill(0x5a6078);
    c.add(img);
    if (secret) {
      img.setVisible(false);
      c.add(label(this, cx, 150, '?', 44, '#8a84a8', { strokeThickness: 0 }).setOrigin(0.5));
    }
    const known = open && !secret;
    // attaque signature du boss final (et du garde, dans la Ligue)
    const move = (this.isLeague ? leagueBoss(boss) : null)?.name ?? bossSignature(boss).name;
    const guardMove = this.isLeague ? leagueBoss(guard)?.name : undefined;
    const bl = label(this, cx, 196, `Manche ${ADVENTURE.rounds} : ${known ? `${getPokemon(boss).name} · ${move}` : '???'}`, 13, UI.textDark, dark).setOrigin(0.5, 0);
    c.add(bl.setScale(Math.min(1, 290 / bl.width)));
    const gl = label(this, cx, 214, `Manche ${ADVENTURE.microRound} : ${known ? `${getPokemon(guard).name}${guardMove ? ` · ${guardMove}` : ''}` : '???'}`, 11, '#5b6fa6', dark).setOrigin(0.5, 0);
    c.add(gl.setScale(Math.min(1, 290 / gl.width)));

    // Pokémon sauvages
    c.add(label(this, x0, 242, 'POKÉMON SAUVAGES', 11, '#5b6fa6', dark));
    const uniq = [...new Set(pool)].slice(0, 7);
    if (secret) c.add(label(this, x0 + 18, 268, '? ? ?', 16, '#8a90a4', dark));
    else uniq.forEach((id, i) => {
      const im = this.add.image(x0 + 18 + i * 40, 282, creatureKey(id)).setOrigin(0.5, 1);
      fitToSize(im, 30);
      if (!open) im.setTintFill(0x8a90a4);
      c.add(im);
    });

    // infos
    c.add(label(this, x0, 300, `${ADVENTURE.rounds} manches de ${ADVENTURE.roundSeconds} s`, 12, UI.textDark, dark));
    c.add(this.add.image(x0 + 8, 334, 'coin').setScale(2.5));
    c.add(label(this, x0 + 22, 326, `+${reward} pièces`, 15, '#b07800', dark));
    c.add(label(this, x0 + 22, 344, done ? 'déjà gagnée : récompense réduite' : 'première victoire', 10, '#7f8aa8', dark));
    // Hardcore : booster de la 1re victoire (boss de fin de monde, Conseil 4, Maître)
    const booster = this.hard ? hardcoreBooster(this.isLeague ? 0 : s, this.isLeague ? s : 0, this.region) : null;
    if (booster) {
      c.add(miniBooster(this, x0 + 8, 374, booster, 26).setAlpha(done ? 0.45 : 1));
      c.add(label(this, x0 + 22, 366, `+1 ${REWARD_BOOSTERS[booster].name}`, 14, done ? '#8a90a4' : '#8a3ad8', dark));
      c.add(label(this, x0 + 22, 383, done ? 'déjà gagné' : 'à la première victoire', 10, '#7f8aa8', dark));
    }
    const status = done ? `✓ Terminée (×${done})` : open ? 'Nouvelle étape !' : '🔒 Gagne l’étape précédente';
    c.add(label(this, cx, booster ? 414 : 384, status, 14, done ? '#2e9e44' : open ? '#c62828' : '#7f8aa8', dark).setOrigin(0.5));

    const btn = new Button(this, cx, 470, '▶ JOUER', () => this.play(), 240, 52, open ? 'red' : 'dark');
    if (!open) btn.setAlpha(0.6);
    c.add(btn);
  }

  private play(): void {
    if (this.badgeBox || !this.unlocked(this.selected)) {
      this.cameras.main.shake(120, 0.004);
      return;
    }
    const hard = this.hard;
    const data = this.isLeague ? { mode: 'adventure' as const, league: this.selected, region: this.region, hard } : { mode: 'adventure' as const, world: this.view, stage: this.selected, region: this.region, hard };
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', data));
  }

  // ------------------------------------------------------------------ éléments de carte

  /** Marqueur de ville carré (rouge = gagné, blanc qui clignote = à jouer, gris = fermé). */
  private townMarker(c: Phaser.GameObjects.Container, x: number, y: number, half: number, state: 'cleared' | 'open' | 'locked', special = false): void {
    const g = this.add.graphics();
    const fill = state === 'cleared' ? (special ? 0xff7a1a : 0xe53935) : state === 'open' ? 0xffffff : 0x6a6e80;
    g.fillStyle(UI.ink).fillRect(x - half - 2, y - half - 2, half * 2 + 4, half * 2 + 4);
    g.fillStyle(fill).fillRect(x - half, y - half, half * 2, half * 2);
    g.fillStyle(0xffffff, state === 'locked' ? 0.15 : 0.5).fillRect(x - half, y - half, half * 2, 3);
    g.fillStyle(0x000000, 0.2).fillRect(x - half, y + half - 3, half * 2, 3);
    c.add(g);
    if (special) c.add(label(this, x, y, '!', half + 6, state === 'open' ? '#e53935' : '#ffffff', { strokeThickness: 3 }).setOrigin(0.5));
    if (state === 'cleared') c.add(label(this, x + half, y - half, '✓', 11, '#ffcb05', { strokeThickness: 3 }).setOrigin(0.5));
    if (state === 'open') this.tweens.add({ targets: g, alpha: 0.45, duration: 420, yoyo: true, repeat: -1 });
  }

  /** Arène du boss de fin (étape 10), à la thématique du monde (texture `gym_<carte>`). */
  private gym(c: Phaser.GameObjects.Container, x: number, y: number, map: MapId, state: 'cleared' | 'open' | 'locked'): void {
    generateGyms(this);
    ensureGlowTexture(this);
    const img = this.add.image(x, y + 16, `gym_${map}`).setOrigin(GYM_BX / GYM_W, GYM_BY / GYM_H);
    c.add(img);
    if (state === 'locked') img.setTint(0x7a8094);
    if (state === 'cleared') c.add(label(this, x + 30, y - 46, '★', 16, '#ffcb05', { strokeThickness: 3 }).setOrigin(0.5));
    if (state === 'open') {
      const glow = this.add.image(x, y - 6, 'vfx_glow').setTint(0xfff3b0).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2).setAlpha(0.25);
      c.addAt(glow, c.getIndex(img));
      this.tweens.add({ targets: glow, alpha: 0.6, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /**
   * Ligue : une tour dont chaque étage est la salle d'un conseil (le Maître au sommet). On monte d'étage
   * en étage ; les étages pas encore dévoilés sont cachés sous la brume, avec un cadenas, et s'ouvrent
   * avec une animation après la victoire à l'étage du dessous.
   */
  private buildLeagueRooms(c: Phaser.GameObjects.Container, X: number, Y: number, W: number, H: number): void {
    generateLeagueRooms(this);
    generateIslands(this, []);
    ensureGlowTexture(this);
    // ciel de nuit derrière la tour (fixe)
    const sky = this.add.graphics();
    const bands = [0x0b0d2a, 0x121540, 0x1a1b52, 0x241f62, 0x2e2470];
    bands.forEach((col, k) => sky.fillStyle(col).fillRect(X, Y + (H * k) / bands.length, W, H / bands.length + 1));
    for (let k = 0; k < 70; k++) sky.fillStyle(k % 5 ? 0xb8b8f0 : 0xfff3c0, 0.8).fillRect(X + Math.random() * W, Y + Math.random() * H, 2, 2);
    c.add(sky);

    const tower = this.add.container(0, 0);
    c.add(tower);
    this.tower = tower;
    const K = 1.5; // échelle des salles (1 gros pixel = 3 px)
    const rw = ROOM_W * 2 * K;
    const left = X + Math.round((W - rw) / 2);
    const slab = 18;
    const roofH = 130;
    const heights = this.levels.map((_, i) => (i === this.levels.length - 1 ? MASTER_H : ROOM_H) * 2 * K);
    // étages du bas (1) vers le haut (5)
    let y = Y + roofH + heights.reduce((a, b) => a + b + slab, 0);
    const baseY = y;
    this.rooms = [];
    for (let i = 0; i < heights.length; i++) {
      y -= heights[i] + slab;
      this.rooms[i] = { x: left, y: y + slab, w: rw, h: heights[i] };
    }
    const top = this.rooms[this.rooms.length - 1].y - roofH;
    this.towerSpan = { top, bottom: baseY + 92, viewTop: Y, viewH: H };
    this.points = this.rooms.map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h - 6 }));

    // corps de la tour : murs de pierre de chaque côté, dalles entre les étages
    const body = this.add.graphics();
    tower.add(body);
    const wx0 = left - 46;
    const wx1 = left + rw + 46;
    body.fillStyle(0x2a2440).fillRect(wx0, top + roofH - 10, wx1 - wx0, baseY - top - roofH + 10);
    for (let yy = top + roofH - 10; yy < baseY; yy += 12) {
      const off = ((yy - top) / 12) % 2 ? 0 : 12;
      for (let xx = wx0 + off; xx < wx1; xx += 24) body.fillStyle(0x3a3258).fillRect(xx, yy, 22, 10);
    }
    body.fillStyle(0x1a1630).fillRect(wx0, top + roofH - 10, 6, baseY - top - roofH + 10).fillRect(wx1 - 6, top + roofH - 10, 6, baseY - top - roofH + 10);
    for (const r of this.rooms) {
      body.fillStyle(0x10121a).fillRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
      body.fillStyle(0x6a6088).fillRect(wx0, r.y + r.h + 4, wx1 - wx0, slab - 8);
      body.fillStyle(0x9a90b8).fillRect(wx0, r.y + r.h + 4, wx1 - wx0, 2);
    }
    // toit pointu, flèche et drapeau au sommet (couleurs de la région : violet à Kanto, vermillon à Johto, jade à Hoenn, bleu roi à Sinnoh, noir et blanc à Unys)
    const [roofL, roofD, flag] = { kanto: [0x7e57c2, 0x5a3a96, 0xe53935], johto: [0xd8503a, 0xa0302a, 0xffcb05], hoenn: [0x2aa878, 0x1a7454, 0x4ab8f0], sinnoh: [0x4a5ad8, 0x2e3a98, 0xd8e0ff], unys: [0xe8ecf8, 0x2a2c36, 0x4ac8ff] }[this.region];
    const roof = this.add.graphics();
    tower.add(roof);
    const cx = left + rw / 2;
    roof.fillStyle(0x10121a).fillTriangle(wx0 - 14, top + roofH - 6, wx1 + 14, top + roofH - 6, cx, top + 6);
    roof.fillStyle(roofL).fillTriangle(wx0 - 8, top + roofH - 10, wx1 + 8, top + roofH - 10, cx, top + 14);
    roof.fillStyle(roofD).fillTriangle(cx, top + roofH - 10, wx1 + 8, top + roofH - 10, cx, top + 14);
    roof.fillStyle(this.region === 'hoenn' ? 0x9ae8c8 : 0xffcb05).fillRect(wx0 - 10, top + roofH - 12, wx1 - wx0 + 20, 4);
    roof.fillStyle(0x10121a).fillCircle(cx, top + roofH - 40, 15);
    roof.fillStyle(0xf5f5f5).fillCircle(cx, top + roofH - 40, 13);
    roof.fillStyle(0xe53935).slice(cx, top + roofH - 40, 13, Math.PI, 0, false).fillPath();
    roof.fillStyle(0x10121a).fillRect(cx - 13, top + roofH - 42, 26, 4).fillCircle(cx, top + roofH - 40, 5);
    roof.fillStyle(0xffffff).fillCircle(cx, top + roofH - 40, 3);
    roof.fillStyle(0x3a2a10).fillRect(cx - 1, top - 20, 3, 30);
    roof.fillStyle(flag).fillTriangle(cx + 2, top - 20, cx + 26, top - 13, cx + 2, top - 6);
    if (this.region === 'johto') {
      // Johto : toit de pagode, débords relevés et second auvent doré
      roof.fillStyle(0x10121a).fillTriangle(wx0 - 22, top + roofH - 6, wx0 - 4, top + roofH - 18, wx0 - 4, top + roofH - 6).fillTriangle(wx1 + 22, top + roofH - 6, wx1 + 4, top + roofH - 18, wx1 + 4, top + roofH - 6);
      roof.fillStyle(roofL).fillTriangle(wx0 - 18, top + roofH - 8, wx0 - 4, top + roofH - 16, wx0 - 4, top + roofH - 8).fillTriangle(wx1 + 18, top + roofH - 8, wx1 + 4, top + roofH - 16, wx1 + 4, top + roofH - 8);
      roof.fillStyle(0xffcb05).fillRect(cx - (wx1 - wx0) / 4, top + roofH * 0.55, (wx1 - wx0) / 2, 3);
    } else if (this.region === 'sinnoh') {
      // Sinnoh : flèche de diamant et neige sur le toit
      roof.fillStyle(0x10121a).fillTriangle(cx - 8, top + 2, cx + 8, top + 2, cx, top - 18);
      roof.fillStyle(0xd8e0ff).fillTriangle(cx - 6, top + 1, cx + 6, top + 1, cx, top - 14);
      roof.fillStyle(0x8ab0ff).fillTriangle(cx, top + 1, cx + 6, top + 1, cx, top - 14);
      for (let k = 0; k < 9; k++) roof.fillStyle(0xffffff, 0.9).fillCircle(wx0 + ((wx1 - wx0) * (k + 0.5)) / 9, top + roofH - 13, 4);
    } else if (this.region === 'hoenn') {
      // Hoenn : flèche de jade et liseré de nuages au pied du toit
      roof.fillStyle(0x10121a).fillRect(cx - 5, top - 2, 10, 20);
      roof.fillStyle(0x4ad8a0).fillRect(cx - 3, top, 6, 18);
      for (let k = 0; k < 6; k++) roof.fillStyle(0xffffff, 0.85).fillCircle(wx0 + ((wx1 - wx0) * (k + 0.5)) / 6, top + roofH - 10, 7);
    }
    // entrée au pied de la tour
    const base = this.add.graphics();
    tower.add(base);
    base.fillStyle(0x3a7a34).fillRect(X, baseY + 30, W, 60);
    base.fillStyle(0x6cc05a).fillRect(X, baseY + 30, W, 4);
    base.fillStyle(0x2a2440).fillRect(wx0, baseY, wx1 - wx0, 34);
    base.fillStyle(0x10121a).fillRoundedRect(cx - 26, baseY - 2, 52, 36, { tl: 26, tr: 26, bl: 0, br: 0 });
    base.fillStyle(0xffe9a0).fillRoundedRect(cx - 20, baseY + 4, 40, 30, { tl: 20, tr: 20, bl: 0, br: 0 });
    base.fillStyle(0xd84a3a).fillRect(cx - 12, baseY + 34, 24, 30);
    tower.add(label(this, cx, baseY + 74, this.region === 'kanto' ? 'LIGUE POKÉMON' : `LIGUE DE ${REGIONS[this.region].name.toUpperCase()}`, 14, '#ffcb05', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5));

    this.levels.forEach((L, i) => {
      const n = i + 1;
      const r = this.rooms[i];
      const done = this.cleared(n);
      const master = n === this.levels.length;
      const key = roomReveal(n, this.region);
      const hidden = !isRevealed(key);
      const room = this.add.image(r.x, r.y, `room_${this.room(n)}`).setOrigin(0).setScale(K);
      tower.add(room);
      const ambience = this.add.container(0, 0);
      tower.add(ambience);
      this.roomAmbience(ambience, this.room(n), r, K * 2);
      // le boss qui attend sur son estrade
      const bx = r.x + r.w / 2;
      const by = r.y + (ROOM_WALL + ROOM_DAIS_DY - 1) * 2 * K;
      const boss = this.add.image(bx, by, creatureKey(L.champion)).setOrigin(0.5, 1);
      fitToSize(boss, master ? 92 : 78);
      tower.add(boss);
      this.tweens.add({ targets: boss, y: by - 3, duration: 900 + n * 70, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // plaque : étage et thème
      const name = master ? 'SOMMET · MAÎTRE DE LA LIGUE' : `ÉTAGE ${n} · ${L.title.split('—').pop()!.trim().toUpperCase()}`;
      const t = label(this, 0, 0, name, 12, '#ffffff', { strokeThickness: 3 });
      const plate = this.add.graphics();
      plate.fillStyle(UI.ink, 0.85).fillRoundedRect(r.x + 6, r.y + 6, t.width + 14, 20, 5);
      plate.lineStyle(1, done ? UI.gold : L.trophy.color, 0.9).strokeRoundedRect(r.x + 6, r.y + 6, t.width + 14, 20, 5);
      tower.add(plate);
      tower.add(t.setPosition(r.x + 13, r.y + 8));
      if (done) {
        const tk = this.trophyKey(this.cup(n));
        tower.add(this.add.image(r.x + r.w - 34, r.y + 46, tk).setScale(0.7).setOrigin(0.5, this.bottomOrigin(tk)));
        tower.add(label(this, r.x + r.w - 34, r.y + 48, '★ Vaincu', 11, '#ffcb05', { strokeThickness: 3 }).setOrigin(0.5, 0));
      }
      const hit = this.add.zone(r.x, r.y, r.w, r.h).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => !this.towerDragged && this.select(n, true));
      tower.add(hit);
      // étage pas encore dévoilé : brume, nuages et cadenas par-dessus (le boss n'est pas visible)
      if (hidden) {
        const cover = this.fogCover(tower, r);
        boss.setVisible(false);
        ambience.setVisible(false);
        if (pendingReveal(key)) this.reveals.push(() => this.revealRoom(n, cover, boss, ambience));
      }
    });

    // molette, ou glisser au doigt / à la souris : faire défiler la tour
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.scrollTower(this.tower!.y - dy * 0.6, false));
    let drag: { y: number; from: number } | null = null;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      drag = { y: p.worldY, from: this.tower!.y };
      this.towerDragged = false;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!drag || !p.isDown) return;
      // au-delà de quelques pixels, c'est un glissement : l'étage sous le doigt n'est pas choisi
      if (Math.abs(p.worldY - drag.y) > 8) this.towerDragged = true;
      if (this.towerDragged) this.scrollTower(drag.from + (p.worldY - drag.y), false);
    });
    this.input.on('pointerup', () => (drag = null));
  }

  /** Fait défiler la tour (y = décalage du conteneur), dans les limites. */
  private scrollTower(y: number, animate: boolean): void {
    const t = this.tower;
    const span = this.towerSpan;
    if (!t || !span) return;
    const min = span.viewTop + span.viewH - span.bottom;
    const max = span.viewTop - span.top + 6;
    const target = Phaser.Math.Clamp(y, min, max);
    this.tweens.killTweensOf(t);
    if (animate) this.tweens.add({ targets: t, y: target, duration: 520, ease: 'Cubic.easeInOut' });
    else t.y = target;
  }

  /** Brume, nuages et cadenas sur un étage de la tour pas encore dévoilé. */
  private fogCover(parent: Phaser.GameObjects.Container, r: { x: number; y: number; w: number; h: number }): Phaser.GameObjects.Container {
    const cover = this.add.container(0, 0);
    parent.add(cover);
    cover.add(this.add.rectangle(r.x, r.y, r.w, r.h, 0x0c0a1a, 1).setOrigin(0));
    for (let k = 0; k < 9; k++) {
      const cl = this.add.image(r.x + 30 + ((k * 53) % (r.w - 40)), r.y + 24 + ((k * 37) % (r.h - 40)), 'rg_cloud').setScale(2.2).setTint(0x8a80b0).setAlpha(0.55);
      cover.add(cl);
      this.tweens.add({ targets: cl, x: cl.x + 10, duration: 2400 + k * 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    cover.add(label(this, r.x + r.w / 2, r.y + r.h / 2 + 36, '? ? ?', 16, '#8a84a8', { strokeThickness: 3 }).setOrigin(0.5));
    const lock = this.padlock(r.x + r.w / 2, r.y + r.h / 2 - 4, 1.6);
    cover.add(lock);
    cover.setData('lock', lock);
    return cover;
  }

  /** Cadenas pixel art (anse séparée pour l'animation d'ouverture). */
  private padlock(x: number, y: number, k = 1): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setScale(k);
    const shackle = this.add.graphics();
    shackle.lineStyle(5, 0x10121a).strokeRoundedRect(-8, -18, 16, 20, 7);
    shackle.lineStyle(3, 0xc8ccd8).strokeRoundedRect(-8, -18, 16, 20, 7);
    const body = this.add.graphics();
    body.fillStyle(0x10121a).fillRoundedRect(-13, -5, 26, 21, 3);
    body.fillStyle(0xffcb05).fillRoundedRect(-11, -3, 22, 17, 2);
    body.fillStyle(0xfff3b0).fillRect(-11, -3, 22, 3);
    body.fillStyle(0xb07800).fillRect(-11, 11, 22, 3);
    body.fillStyle(0x10121a).fillCircle(0, 4, 3).fillRect(-1, 4, 2, 6);
    c.add([shackle, body]);
    c.setData('shackle', shackle);
    return c;
  }

  /** Animation de déverrouillage : le cadenas tremble, s'ouvre et éclate, la brume se dissipe. */
  private unlockAnim(lock: Phaser.GameObjects.Container, clouds: Phaser.GameObjects.GameObject[], onOpen: () => void, done: () => void): void {
    const fx = new CaptureFx(this);
    const shackle = lock.getData('shackle') as Phaser.GameObjects.Graphics;
    this.tweens.chain({
      targets: lock,
      tweens: [
        { angle: -14, duration: 90 },
        { angle: 14, duration: 90, yoyo: true, repeat: 2 },
        { angle: 0, duration: 80 },
      ],
      onComplete: () => {
        sfx.levelUp();
        this.tweens.add({ targets: shackle, y: -9, duration: 160, ease: 'Back.easeOut' });
        this.time.delayedCall(260, () => {
          const m = lock.getWorldTransformMatrix();
          fx.burst(m.tx, m.ty, 40, [0xffcb05, 0xffffff, 0x9ad8ff], 300, 120);
          this.tweens.add({ targets: lock, scale: lock.scale * 1.6, alpha: 0, duration: 320, ease: 'Quad.easeOut' });
          onOpen();
          clouds.forEach((cl, k) => {
            const o = cl as unknown as Phaser.GameObjects.Image;
            this.tweens.killTweensOf(o);
            this.tweens.add({ targets: o, x: o.x + (k % 2 ? 1 : -1) * (60 + k * 8), y: o.y - 14, alpha: 0, duration: 900, ease: 'Cubic.easeOut' });
          });
          this.time.delayedCall(950, done);
        });
      },
    });
  }

  /** Dévoile un étage de la tour (après la victoire à l'étage du dessous). */
  private revealRoom(n: number, cover: Phaser.GameObjects.Container, boss: Phaser.GameObjects.Image, ambience: Phaser.GameObjects.Container): Promise<void> {
    return new Promise((resolve) => {
      this.select(n, false);
      this.time.delayedCall(650, () => {
        const lock = cover.getData('lock') as Phaser.GameObjects.Container;
        const rest = cover.list.filter((o) => o !== lock);
        this.unlockAnim(lock, rest as Phaser.GameObjects.GameObject[], () => {
          ambience.setVisible(true).setAlpha(0);
          this.tweens.add({ targets: ambience, alpha: 1, duration: 800 });
          boss.setVisible(true).setScale(boss.scaleX * 0.2);
          this.tweens.add({ targets: boss, scale: boss.scaleX * 5, duration: 520, delay: 200, ease: 'Back.easeOut' });
          sfx.fanfare(false);
        }, () => {
          markRevealed(roomReveal(n, this.region));
          cover.destroy();
          this.refreshInfo();
          resolve();
        });
      });
    });
  }

  /** Effets d'ambiance animés d'une salle de la Ligue (`k` = pixels de mise en page par gros pixel de la salle). */
  private roomAmbience(c: Phaser.GameObjects.Container, n: number, r: { x: number; y: number; w: number; h: number }, k: number): void {
    const rnd = (a: number, b: number) => Phaser.Math.FloatBetween(a, b);
    const glow = (x: number, y: number, color: number, scale: number, alpha: number) => {
      const g = this.add.image(x, y, 'vfx_glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setAlpha(alpha);
      c.add(g);
      return g;
    };
    const at = (tx: number, ty: number): [number, number] => [r.x + tx * k, r.y + ty * k];
    if (n === 1) {
      for (let q = 0; q < 16; q++) {
        const f = this.add.rectangle(r.x + rnd(6, r.w - 6), r.y + rnd(4, r.h - 10), 3, 3, 0xffffff).setAlpha(0.9);
        c.add(f);
        this.tweens.add({ targets: f, y: r.y + r.h - 4, x: f.x + rnd(-12, 12), duration: rnd(2400, 4400), repeat: -1, delay: rnd(0, 2000), onRepeat: () => f.setY(r.y + 4) });
      }
      glow(r.x + r.w / 2, r.y + r.h * 0.45, 0x9ad8ff, 3, 0.25);
    } else if (n === 2) {
      for (const [tx, ty] of [[14, ROOM_WALL + 14 - 17], [ROOM_W - 15, ROOM_WALL + 14 - 17], [26, ROOM_H - 6 - 17], [ROOM_W - 27, ROOM_H - 6 - 17]]) {
        const g = glow(...at(tx, ty), 0xffe600, 0.7, 0);
        this.tweens.add({ targets: g, alpha: { from: 0.9, to: 0 }, scale: { from: 1, to: 0.4 }, duration: 260, repeat: -1, repeatDelay: rnd(300, 1400) });
      }
    } else if (n === 3) {
      for (const [tx, ty] of [[12, ROOM_WALL + 14 - 11], [ROOM_W - 13, ROOM_WALL + 14 - 11], [14, ROOM_H - 6 - 11], [ROOM_W - 15, ROOM_H - 6 - 11]]) {
        const g = glow(...at(tx, ty), 0xff8a2a, 1, 0.5);
        this.tweens.add({ targets: g, alpha: 0.25, scale: 0.8, duration: rnd(180, 320), yoyo: true, repeat: -1 });
      }
      for (let q = 0; q < 14; q++) {
        const e = this.add.rectangle(r.x + rnd(10, r.w - 10), r.y + r.h - 6, 3, 3, q % 2 ? 0xffb02a : 0xff5a1a);
        c.add(e);
        this.tweens.add({ targets: e, y: r.y + rnd(30, 90), alpha: { from: 1, to: 0 }, duration: rnd(1600, 2800), repeat: -1, delay: rnd(0, 2200) });
      }
    } else if (n === 4) {
      for (const [tx, ty, col] of [[12, ROOM_WALL + 6, 0xf080d0], [ROOM_W - 13, ROOM_WALL + 8, 0x8ab0ff], [20, ROOM_H - 16, 0xb080ff], [ROOM_W - 21, ROOM_H - 14, 0xf080d0]] as [number, number, number][]) {
        const g = glow(...at(tx, ty), col, 0.75, 0.5);
        this.tweens.add({ targets: g, alpha: 0.15, scale: 1, duration: rnd(700, 1100), yoyo: true, repeat: -1 });
      }
      for (let q = 0; q < 10; q++) {
        const a = (q / 10) * Math.PI * 2;
        const [ox, oy] = at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY + 2);
        const sp = this.add.rectangle(ox + Math.cos(a) * 30 * k, oy + Math.sin(a) * 12.6 * k, 3, 3, 0xf0c8ff);
        c.add(sp);
        this.tweens.add({ targets: sp, alpha: 0.1, duration: 500 + q * 60, yoyo: true, repeat: -1 });
      }
    } else if (n === 6) {
      // Sanctuaire de Celebi : lucioles vertes qui flottent, feuilles qui tombent, halo irisé autour de l'estrade
      for (let q = 0; q < 18; q++) {
        const f = this.add.rectangle(r.x + rnd(8, r.w - 8), r.y + rnd(8, r.h - 8), 3, 3, q % 3 ? 0xd8ff6a : 0xa8ff8a).setAlpha(0);
        c.add(f);
        this.tweens.add({ targets: f, alpha: 1, x: f.x + rnd(-10, 10), y: f.y + rnd(-8, 8), duration: rnd(700, 1300), yoyo: true, repeat: -1, delay: rnd(0, 2400) });
      }
      for (let q = 0; q < 10; q++) {
        const l = this.add.rectangle(r.x + rnd(6, r.w - 6), r.y + 4, 3, 2, [0x6ad87a, 0x9ae860, 0x3ab858][q % 3]);
        c.add(l);
        this.tweens.add({ targets: l, y: r.y + r.h - 6, x: l.x + rnd(-24, 24), angle: 360, duration: rnd(3200, 5200), repeat: -1, delay: rnd(0, 3000), onRepeat: () => l.setY(r.y + 4) });
      }
      const halo = glow(...at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY - 12), 0x8affb0, 2.4, 0.3);
      this.tweens.addCounter({ from: 0, to: 1, duration: 4000, repeat: -1, onUpdate: (tw) => halo.setTint(Phaser.Display.Color.HSVToRGB(0.25 + 0.5 * tw.getValue()!, 0.45, 1).color) });
    } else if (n === 7) {
      // Sommet du Pilier Céleste : nuages qui passent, rafales de vent, lueur verte de Rayquaza
      for (let q = 0; q < 5; q++) {
        const cl = this.add.image(r.x + rnd(0, r.w), r.y + rnd(r.h * 0.45, r.h - 8), 'rg_cloud').setScale(rnd(1.2, 1.8)).setAlpha(0.45);
        c.add(cl);
        this.tweens.add({ targets: cl, x: r.x + r.w + 40, duration: rnd(7000, 11000), repeat: -1, delay: rnd(0, 4000), onRepeat: () => cl.setX(r.x - 40) });
      }
      for (let q = 0; q < 8; q++) {
        const w = this.add.rectangle(r.x - 20, r.y + rnd(10, r.h - 10), 18, 1, 0xffffff).setAlpha(0.5);
        c.add(w);
        this.tweens.add({ targets: w, x: r.x + r.w + 20, alpha: 0, duration: rnd(700, 1100), repeat: -1, delay: rnd(0, 3000), repeatDelay: rnd(400, 1600) });
      }
      const g = glow(...at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY - 12), 0x5ae890, 2.2, 0.3);
      this.tweens.add({ targets: g, alpha: 0.55, scale: 2.6, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (n === 8) {
      // Salle cosmique : étoiles qui scintillent, étoiles filantes, lueur violette et orange de Deoxys
      for (let q = 0; q < 24; q++) {
        const st = this.add.rectangle(r.x + rnd(6, r.w - 6), r.y + rnd(6, r.h - 6), 2, 2, q % 4 ? 0xe8e0ff : 0xffd0a0).setAlpha(0);
        c.add(st);
        this.tweens.add({ targets: st, alpha: 1, duration: rnd(300, 700), yoyo: true, repeat: -1, delay: rnd(0, 3000), repeatDelay: rnd(300, 2000) });
      }
      for (let q = 0; q < 3; q++) {
        const sh = this.add.rectangle(r.x + rnd(0, r.w * 0.5), r.y + rnd(4, r.h * 0.4), 14, 2, 0xffffff).setAngle(28).setAlpha(0);
        c.add(sh);
        this.tweens.add({ targets: sh, x: sh.x + 120, y: sh.y + 64, alpha: { from: 1, to: 0 }, duration: 800, repeat: -1, delay: rnd(0, 3000), repeatDelay: rnd(1800, 3600), onRepeat: () => sh.setPosition(r.x + rnd(0, r.w * 0.5), r.y + rnd(4, r.h * 0.4)) });
      }
      const g1 = glow(...at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY - 12), 0xb070f0, 2.4, 0.35);
      const g2 = glow(...at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY - 12), 0xff8a3a, 1.4, 0.2);
      this.tweens.add({ targets: [g1, g2], alpha: 0.12, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (n === 9) {
      // Abysses de Lugia : bulles qui montent, reflets de l'eau, plumes d'argent qui flottent
      for (let q = 0; q < 16; q++) {
        const b = this.add.circle(r.x + rnd(8, r.w - 8), r.y + r.h - 6, rnd(1, 2.4), 0xd8f6ff, 0).setStrokeStyle(1, 0xd8f6ff, 0.8);
        c.add(b);
        this.tweens.add({ targets: b, y: r.y + rnd(8, 40), x: b.x + rnd(-8, 8), duration: rnd(2400, 4200), repeat: -1, delay: rnd(0, 3000), onRepeat: () => b.setY(r.y + r.h - 6) });
      }
      for (let q = 0; q < 4; q++) {
        const f = this.add.rectangle(r.x + rnd(10, r.w - 10), r.y + rnd(10, r.h * 0.6), 2, 6, 0xe8f0ff).setAlpha(0.8);
        c.add(f);
        this.tweens.add({ targets: f, y: f.y + 16, angle: 40, duration: rnd(2200, 3200), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      const g = glow(...at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY - 12), 0x6ab8ff, 2.4, 0.3);
      this.tweens.add({ targets: g, alpha: 0.12, scale: 2.8, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (n === 10) {
      // Chambre des Golems : les points des emblèmes s'allument l'un après l'autre, poussière dans l'air
      for (let q = 0; q < 14; q++) {
        const d = this.add.rectangle(r.x + rnd(8, r.w - 8), r.y + rnd(4, ROOM_WALL * k - 4), 2, 2, [0xd8a060, 0x9ad8ff, 0xd0d8e8][q % 3]).setAlpha(0);
        c.add(d);
        this.tweens.add({ targets: d, alpha: 1, duration: 300, yoyo: true, repeat: -1, delay: q * 220, repeatDelay: 2600 });
      }
      for (let q = 0; q < 10; q++) {
        const p = this.add.rectangle(r.x + rnd(8, r.w - 8), r.y + rnd(10, r.h - 10), 2, 2, 0xd8c8a8).setAlpha(0);
        c.add(p);
        this.tweens.add({ targets: p, alpha: 0.6, x: p.x + rnd(6, 16), duration: rnd(1600, 2600), yoyo: true, repeat: -1, delay: rnd(0, 2000) });
      }
      for (const [col, dx] of [[0xd8a060, -0.25], [0x9ad8ff, 0], [0xd0d8e8, 0.25]] as [number, number][]) {
        const gl = glow(...at(ROOM_W * (0.5 + dx), ROOM_WALL * 0.45), col, 0.9, 0.25);
        this.tweens.add({ targets: gl, alpha: 0.05, duration: 1200, yoyo: true, repeat: -1, delay: (dx + 0.25) * 2400 });
      }
    } else if (n === 11) {
      // Île du Sud : reflets du couchant, pétales, la Rosée Âme qui pulse en rouge et bleu
      for (let q = 0; q < 12; q++) {
        const pe = this.add.rectangle(r.x + rnd(6, r.w - 6), r.y + rnd(4, r.h * 0.3), 3, 2, q % 2 ? 0xffb0d0 : 0xfff0a0);
        c.add(pe);
        this.tweens.add({ targets: pe, y: r.y + r.h - 6, x: pe.x + rnd(10, 40), angle: 360, duration: rnd(3600, 5600), repeat: -1, delay: rnd(0, 3000), onRepeat: () => pe.setY(r.y + 4) });
      }
      const red = glow(...at(ROOM_W / 2 - 6, ROOM_WALL + ROOM_DAIS_DY - 14), 0xff5a7a, 1.2, 0.35);
      const blue = glow(...at(ROOM_W / 2 + 6, ROOM_WALL + ROOM_DAIS_DY - 14), 0x5a8aff, 1.2, 0.15);
      this.tweens.add({ targets: red, alpha: 0.1, duration: 900, yoyo: true, repeat: -1 });
      this.tweens.add({ targets: blue, alpha: 0.4, duration: 900, yoyo: true, repeat: -1 });
      const sun = glow(r.x + r.w / 2, r.y + 10, 0xffa040, 3, 0.2);
      this.tweens.add({ targets: sun, alpha: 0.32, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (n === 12) {
      // Lacs Sacrés : les trois gemmes (jaune, rose, bleue) qui brillent tour à tour, brume sur l'eau
      [0xffe066, 0xff8ad8, 0x6ab8ff].forEach((col, q) => {
        const g = glow(...at(ROOM_W / 2 + (q - 1) * 22, ROOM_WALL * 0.55), col, 1, 0.1);
        this.tweens.add({ targets: g, alpha: 0.55, scale: 1.3, duration: 700, yoyo: true, repeat: -1, delay: q * 700, repeatDelay: 700 });
      });
      for (let q = 0; q < 5; q++) {
        const m = this.add.image(r.x + rnd(0, r.w), r.y + rnd(r.h * 0.5, r.h - 6), 'rg_cloud').setScale(rnd(1.4, 2)).setAlpha(0.18);
        c.add(m);
        this.tweens.add({ targets: m, x: m.x + rnd(20, 40), alpha: 0.32, duration: rnd(3000, 5000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    } else if (n === 13) {
      // Île Nouvelle Lune : fumée noire du cauchemar qui monte, lueur de lune qui pulse
      for (let q = 0; q < 12; q++) {
        const sm = this.add.circle(r.x + rnd(6, r.w - 6), r.y + r.h - 4, rnd(3, 6), 0x140a20, 0.6);
        c.add(sm);
        this.tweens.add({ targets: sm, y: r.y + rnd(10, 40), scale: 2, alpha: 0, duration: rnd(2600, 4200), repeat: -1, delay: rnd(0, 3000), onRepeat: () => sm.setY(r.y + r.h - 4).setScale(1).setAlpha(0.6) });
      }
      const moon = glow(r.x + r.w * 0.78, r.y + 14, 0xf0d8ff, 1.6, 0.35);
      this.tweens.add({ targets: moon, alpha: 0.15, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (n === 14) {
      // Mont Abrupt : bulles de lave qui éclatent, braises qui montent
      for (let q = 0; q < 16; q++) {
        const e = this.add.rectangle(r.x + rnd(8, r.w - 8), r.y + r.h - 6, 3, 3, q % 2 ? 0xffb02a : 0xff5a1a);
        c.add(e);
        this.tweens.add({ targets: e, y: r.y + rnd(20, 70), alpha: { from: 1, to: 0 }, duration: rnd(1400, 2600), repeat: -1, delay: rnd(0, 2400) });
      }
      const g = glow(...at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY - 12), 0xff6a1a, 2.4, 0.3);
      this.tweens.add({ targets: g, alpha: 0.5, scale: 2.7, duration: 500, yoyo: true, repeat: -1 });
    } else if (n === 15) {
      // Colonnes Lances : les deux failles (temps bleu, espace rose) qui palpitent, poussière d'étoiles
      const blue = glow(r.x + r.w * 0.3, r.y + 16, 0x6a8aff, 1.8, 0.35);
      const pink = glow(r.x + r.w * 0.7, r.y + 16, 0xff7ad8, 1.8, 0.15);
      this.tweens.add({ targets: blue, alpha: 0.1, duration: 1300, yoyo: true, repeat: -1 });
      this.tweens.add({ targets: pink, alpha: 0.45, duration: 1300, yoyo: true, repeat: -1 });
      for (let q = 0; q < 18; q++) {
        const st = this.add.rectangle(r.x + rnd(6, r.w - 6), r.y + rnd(4, r.h - 6), 2, 2, q % 2 ? 0xc8d4ff : 0xffd0f0).setAlpha(0);
        c.add(st);
        this.tweens.add({ targets: st, alpha: 1, duration: 400, yoyo: true, repeat: -1, delay: rnd(0, 3000), repeatDelay: rnd(400, 2000) });
      }
    } else if (n === 16) {
      // Salle de l'Origine : la roue dorée d'Arceus qui rayonne, ombres de la Distorsion sur les bords
      const halo = glow(...at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY - 14), 0xffe9a0, 2.8, 0.35);
      this.tweens.add({ targets: halo, alpha: 0.6, scale: 3.2, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      for (let q = 0; q < 20; q++) {
        const sp = this.add.rectangle(r.x + rnd(10, r.w - 10), r.y + rnd(10, r.h - 10), 3, 3, 0xfff3b0).setAlpha(0);
        c.add(sp);
        this.tweens.add({ targets: sp, alpha: 1, y: sp.y - 10, duration: 600, yoyo: true, repeat: -1, delay: rnd(0, 3000), repeatDelay: rnd(400, 2000) });
      }
      for (const side of [0, 1]) {
        const sh = glow(r.x + (side ? r.w - 6 : 6), r.y + r.h * 0.6, 0x8a2ad8, 1.6, 0.25);
        this.tweens.add({ targets: sh, alpha: 0.05, duration: 1100 + side * 300, yoyo: true, repeat: -1 });
      }
    } else {
      const rays = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.12);
      for (const dx of [-0.3, -0.1, 0.1, 0.3]) rays.fillStyle(0xffe9a0).fillTriangle(r.x + r.w * (0.5 + dx) - 10, r.y, r.x + r.w * (0.5 + dx) + 10, r.y, r.x + r.w * (0.5 + dx * 1.4), r.y + r.h);
      c.add(rays);
      this.tweens.add({ targets: rays, alpha: 0.22, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      glow(...at(ROOM_W / 2, ROOM_WALL + ROOM_DAIS_DY - 12), 0xff9ad8, 2.2, 0.35);
      for (let q = 0; q < 18; q++) {
        const sp = this.add.rectangle(r.x + rnd(10, r.w - 10), r.y + rnd(10, r.h - 10), 3, 3, 0xfff3b0).setAlpha(0);
        c.add(sp);
        this.tweens.add({ targets: sp, alpha: 1, duration: 400, yoyo: true, repeat: -1, delay: rnd(0, 3000), repeatDelay: rnd(600, 2400) });
      }
    }
  }

  /** Le Pokémon choisi par le joueur, qui sautille. */
  private avatar(c: Phaser.GameObjects.Container, x: number, y: number): void {
    const id = getRosterEntry(save.data.selected ?? '')?.id ?? GAME.starterId;
    const img = this.add.image(x, y, creatureKey(id)).setOrigin(0.5, 1);
    fitToSize(img, 34);
    c.add(img);
    this.tweens.add({ targets: img, y: y - 4, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ------------------------------------------------------------------ boîte à badges

  private openBadges(page = 0): void {
    this.badgeBox?.destroy();
    const width = DESIGN_W;
    const box = this.add.container(0, 0).setDepth(100);
    const fade = !this.badgeBox;
    this.badgeBox = box;
    const shade = fullScreenRect(this, 0x05060a, 0.7).setInteractive();
    shade.x += designLeft();
    shade.on('pointerup', () => this.closeBadges());
    box.add(shade);
    const px = width / 2 - 320;
    const py = 70;
    box.add(panel(this, px, py, 640, 400, 'light').setInteractive());
    // onglets
    const tab = (i: number, text: string) =>
      box.add(new Button(this, width / 2 + (i ? 92 : -92), py + 26, text, () => i !== page && (sfx.pick(), this.openBadges(i)), 170, 34, i === page ? 'gold' : 'dark'));
    const hc = this.hard ? ' HC' : '';
    tab(0, `Badges${hc} ${badges(this.region).length}/${this.worlds.length}`);
    tab(1, `Trophées${hc} ${trophies(this.region).length}/${this.levels.length}`);
    if (page === 0) this.badgePage(box, px, py);
    else this.trophyPage(box, px, py);
    box.add(new Button(this, px + 530, py + 342, 'Fermer', () => this.closeBadges(), 140, 40, 'blue'));
    if (fade) {
      box.setAlpha(0);
      this.tweens.add({ targets: box, alpha: 1, duration: 160 });
      sfx.pick();
    }
  }

  /** Page 1 : l'étui en cuir et les 8 badges. */
  private badgePage(box: Phaser.GameObjects.Container, px: number, py: number): void {
    // étui en cuir (Hardcore : cuir noir à coutures rouges)
    const hard = this.hard;
    const g = this.add.graphics();
    g.fillStyle(hard ? 0x24080e : 0x6d3a1e).fillRect(px + 30, py + 54, 580, 230);
    g.fillStyle(hard ? 0x3a1018 : 0x8a4e2a).fillRect(px + 36, py + 60, 568, 218);
    if (hard) for (let x = px + 42; x < px + 598; x += 10) g.fillStyle(0xd8283a, 0.8).fillRect(x, py + 64, 5, 2).fillRect(x, py + 272, 5, 2);
    box.add(g);
    if (hard) ensureGlowTexture(this);
    const owned = badges(this.region);
    this.worlds.forEach((w, i) => {
      const bx = px + 100 + (i % 4) * 146;
      const by = py + 110 + Math.floor(i / 4) * 110;
      // emplacement découpé dans le cuir à la forme exacte du badge
      const key = `badge_${w.badge.shape}`;
      const has = owned.includes(i + 1);
      if (hard && has) {
        // badge Hardcore : il brûle d'un halo rouge
        const glow = this.add.image(bx, by, 'vfx_glow').setTint(0xff3a2a).setBlendMode(Phaser.BlendModes.ADD).setScale(2.3).setAlpha(0.55);
        box.add(glow);
        this.tweens.add({ targets: glow, alpha: 0.95, scale: 2.6, duration: 700 + i * 40, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      box.add(this.add.image(bx, by + 1, key).setScale(2.75).setTintFill(hard ? 0x6a2030 : 0xa86a3e));
      box.add(this.add.image(bx, by, key).setScale(2.6).setTintFill(hard ? 0x0e0306 : 0x2a1408));
      box.add(this.add.image(bx, by + 2, key).setScale(2.45).setTintFill(hard ? 0x1a060c : 0x3e2010));
      // badge Hardcore : version « lave » (voir gfx/hardcoreArt)
      if (has) box.add(this.add.image(bx, by, this.badgeKey(w.badge.shape)).setScale(2.4));
      if (has) {
        const glint = this.add.container(0, 0);
        box.add(glint);
        addGlint(this, glint, bx - 20, bx + 20, by, 40, 2400 + i * 300);
      }
      box.add(label(this, bx, by + 40, has ? w.badge.name : `Monde ${i + 1}`, 11, has ? (hard ? '#ffb0a0' : '#ffe9a0') : hard ? '#a07080' : '#c8a080', { strokeThickness: 3 }).setOrigin(0.5, 0));
    });
    const ty = py + 342;
    box.add(label(this, px + 36, ty - 12, owned.length === this.worlds.length ? 'Tous les badges ! La Ligue t’attend.' : hard ? `Chaque badge ${HARDCORE.name} donne aussi un ${REWARD_BOOSTERS[HARDCORE.boosters.badge].name}.` : 'Le boss de l’étape 10 de chaque monde donne son badge.', 13, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5));
    box.add(label(this, px + 36, ty + 10, `${owned.length}/${this.worlds.length} badges${hard ? ` ${HARDCORE.name}` : ''}`, 12, hard ? '#c62838' : '#5b6fa6', { strokeThickness: 0 }).setOrigin(0, 0.5));
  }

  /** Page 2 : la vitrine des trophées de la Ligue (4 conseils, la coupe du Maître au centre). */
  private trophyPage(box: Phaser.GameObjects.Container, px: number, py: number): void {
    const x0 = px + 30;
    const y0 = py + 54;
    const w = 580;
    const h = 236;
    const g = this.add.graphics();
    // cadre en bois verni
    g.fillStyle(0x2a160a).fillRect(x0 - 2, y0 - 2, w + 4, h + 4);
    g.fillStyle(0x6b3a1a).fillRect(x0, y0, w, h);
    g.fillStyle(0x8d5228).fillRect(x0, y0, w, 3);
    // fond de velours (dégradé en bandes)
    const bands = this.hard ? [0x22060c, 0x2a0810, 0x320a14, 0x3a0c18, 0x420e1c] : [0x161028, 0x1b1432, 0x20183a, 0x251c42, 0x2a2048];
    const ix = x0 + 10;
    const iy = y0 + 10;
    const iw = w - 20;
    const ih = h - 20;
    bands.forEach((c, k) => g.fillStyle(c).fillRect(ix, iy + (ih * k) / bands.length, iw, ih / bands.length + 1));
    box.add(g);
    const shelfY = iy + ih - 34;
    new CaptureFx(this); // textures des étincelles
    const owned = trophies(this.region);
    const slots = [
      { level: 1, dx: -228, s: 1.25 },
      { level: 2, dx: -118, s: 1.25 },
      { level: 5, dx: 0, s: 1.7 },
      { level: 3, dx: 118, s: 1.25 },
      { level: 4, dx: 228, s: 1.25 },
    ];
    const cx = px + 320;
    // projecteurs au-dessus des trophées gagnés
    const lights = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    box.add(lights);
    for (const sl of slots) {
      if (!owned.includes(sl.level)) continue;
      const x = cx + sl.dx;
      const c = this.levels[sl.level - 1].trophy.color;
      for (let k = 0; k < 4; k++) {
        const spread = 18 + k * 9 + (sl.level === 5 ? 10 : 0);
        lights.fillStyle(c, 0.05).fillTriangle(x - 4, iy, x + 4, iy, x + spread, shelfY).fillTriangle(x - 4, iy, x - spread, shelfY, x + spread, shelfY);
      }
      lights.fillStyle(c, 0.12).fillEllipse(x, shelfY, 70 + (sl.level === 5 ? 30 : 0), 10);
    }
    // étagère + estrade du Maître
    const sh = this.add.graphics();
    sh.fillStyle(0x4a2814).fillRect(ix, shelfY, iw, 8);
    sh.fillStyle(0x8d5228).fillRect(ix, shelfY, iw, 2);
    sh.fillStyle(0x2a160a).fillRect(ix, shelfY + 8, iw, 3);
    sh.fillStyle(0x3e2010).fillRect(ix, shelfY + 11, iw, ih - (shelfY + 11 - iy));
    sh.fillStyle(0x6b3a1a).fillRect(cx - 50, shelfY - 14, 100, 14);
    sh.fillStyle(0xb07800).fillRect(cx - 50, shelfY - 14, 100, 2);
    sh.fillStyle(0x3e2010).fillRect(cx - 50, shelfY - 2, 100, 2);
    box.add(sh);
    for (const sl of slots) {
      const L = this.levels[sl.level - 1];
      const x = cx + sl.dx;
      const base = sl.level === 5 ? shelfY - 14 : shelfY;
      const has = owned.includes(sl.level);
      const tk = this.trophyKey(this.cup(sl.level));
      const img = this.add.image(x, base + 4, tk).setOrigin(0.5, this.bottomOrigin(tk)).setScale(sl.s);
      if (!has) img.setTintFill(0x0a0814).setAlpha(0.9);
      box.add(img);
      if (has) {
        const glint = this.add.container(0, 0);
        box.add(glint);
        addGlint(this, glint, x - 24, x + 24, base - img.displayHeight / 2, img.displayHeight * 0.7, 2600 + sl.level * 350);
        // petites étincelles
        const star = this.add.image(x + Phaser.Math.Between(-16, 16), base - img.displayHeight * 0.75, 'cfx_star').setScale(0).setTint(0xffffff);
        box.add(star);
        this.tweens.add({ targets: star, scale: { from: 0, to: 1 }, alpha: { from: 1, to: 0 }, duration: 700, delay: sl.level * 400, repeat: -1, repeatDelay: 1800 });
      } else {
        box.add(label(this, x, base - img.displayHeight / 2, '?', 22, '#4a4268', { strokeThickness: 0 }).setOrigin(0.5));
      }
      box.add(label(this, x, shelfY + 16, has ? L.trophy.name : L.title.replace('Conseil 4 — ', 'Conseil '), 11, has ? toCss(L.trophy.color) : '#8a7a9a', { strokeThickness: 3 }).setOrigin(0.5, 0));
    }
    // reflets de la vitre
    const glass = this.add.graphics();
    glass.fillStyle(0xffffff, 0.05).fillTriangle(ix + 40, iy, ix + 90, iy, ix, iy + 120).fillTriangle(ix + 110, iy, ix + 130, iy, ix + 20, iy + 150);
    glass.fillStyle(0xffffff, 0.04).fillTriangle(ix + iw - 120, iy + ih, ix + iw - 60, iy + ih, ix + iw, iy + ih - 110);
    box.add(glass);
    const ty = py + 342;
    const master = owned.includes(this.levels.length);
    box.add(label(this, px + 36, ty - 12, master ? `Tu es Maître de la Ligue${this.hard ? ` ${HARDCORE.name}` : ''} !` : 'Bats les champions de la Ligue pour remplir la vitrine.', 13, master ? '#b07800' : UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5));
    box.add(label(this, px + 36, ty + 10, `${owned.length}/${this.levels.length} trophées  •  ${badges(this.region).length}/${this.worlds.length} badges`, 12, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0, 0.5));
  }

  private closeBadges(): void {
    this.badgeBox?.destroy();
    this.badgeBox = null;
  }
}

/** Mélange de deux couleurs (t = 0 : a, t = 1 : b). */
function mix(a: number, b: number, t: number): number {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Couleur d'un monde (pour d'autres écrans). */
export function worldColor(world: number, region: RegionId = 'kanto'): number {
  const W = REGIONS[region].worlds;
  return world >= 1 && world <= W.length ? MAPS[W[world - 1].map].color : 0x7e57c2;
}
