import Phaser from 'phaser';
import { music } from '../audio/music';
import { ADVENTURE, LEAGUE, WORLDS, leagueReward, stageReward } from '../config/adventure.config';
import type { EnemyId } from '../config/enemies.config';
import { MAPS } from '../config/maps.config';
import { getPokemon } from '../config/pokemon.config';
import { getRosterEntry } from '../config/roster';
import { GAME } from '../config/game.config';
import { menuBackdrop } from '../gfx/backdrops';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { lookColor, paintTownMap, type TownMapStyle } from '../gfx/townmap';
import { panel, UI } from '../gfx/uiKit';
import {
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
  worldProgress,
} from '../meta/adventure';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { addGlint } from '../ui/glint';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';

/** Vue 0 = carte de la région, 1 à 8 = un monde, 9 = la Ligue. */
const LEAGUE_VIEW = 9;

/** Positions des 8 mondes et de la Ligue sur la carte de la région (zone 912×454). */
const REGION_POS: [number, number][] = [
  [110, 380],
  [270, 350],
  [430, 385],
  [600, 350],
  [780, 280],
  [630, 210],
  [450, 235],
  [270, 190],
];
const LEAGUE_POS: [number, number] = [470, 92];

/** Positions des 10 étapes d'un monde (zone 604×454), en serpentin. */
const STAGE_POS: [number, number][] = [
  [62, 392],
  [160, 412],
  [262, 372],
  [238, 290],
  [128, 246],
  [150, 150],
  [262, 108],
  [372, 160],
  [468, 220],
  [548, 116],
];
const LEAGUE_STAGE_POS: [number, number][] = [
  [80, 380],
  [220, 320],
  [150, 205],
  [320, 140],
  [500, 190],
];

/** Mode Aventure : carte de la région (mondes, Ligue), carte de chaque monde (10 étapes), boîte à badges. */
export class AdventureScene extends Phaser.Scene {
  private view = 0;
  private selected = 1;
  private info!: Phaser.GameObjects.Container;
  private cursor!: Phaser.GameObjects.Container;
  private points: { x: number; y: number }[] = [];
  private badgeBox: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('Adventure');
  }

  create(data?: { world?: number }): void {
    music.play('menu');
    this.view = data?.world ?? 0;
    if (this.view >= 1 && this.view <= WORLDS.length && !isWorldUnlocked(this.view)) this.view = 0;
    if (this.view === LEAGUE_VIEW && !isLeagueUnlocked()) this.view = 0;
    this.badgeBox = null;
    menuBackdrop(this, 0x1a2a4a, 0x08101e);

    const back = () => {
      if (this.badgeBox) this.closeBadges();
      else if (this.view) this.scene.restart({ world: 0 });
      else this.scene.start('Menu');
    };
    const title = this.view === 0 ? 'AVENTURE' : this.view === LEAGUE_VIEW ? 'LIGUE' : `MONDE ${this.view}`;
    const sub = this.view === 0 ? 'Gagne les 8 badges, puis affronte la Ligue' : this.view === LEAGUE_VIEW ? '5 combats contre les plus forts' : MAPS[WORLDS[this.view - 1].map].name;
    screenHeader(this, title, this.view === 0 ? UI.red : this.view === LEAGUE_VIEW ? 0x7e57c2 : MAPS[WORLDS[this.view - 1].map].color, sub, back, this.view ? '◀ Carte' : '◀ Menu').setText(`${save.data.coins}`);
    new Button(this, 616, 27, `★ Badges ${badges().length}/${WORLDS.length}`, () => this.openBadges(), 142, 36, 'gold');

    if (this.view === 0) this.buildRegion();
    else this.buildWorld();
  }

  // ------------------------------------------------------------------ carte de la région

  private buildRegion(): void {
    const X = 24;
    const Y = 66;
    const W = 912;
    const H = 440;
    panel(this, X - 8, Y - 8, W + 16, H + 16, 'panel');
    const c = this.add.container(0, 0);
    const mask = this.make.graphics({}, false).fillRect(X, Y, W, H);
    c.setMask(mask.createGeometryMask());

    // mer et terres
    const g = this.add.graphics();
    c.add(g);
    g.fillStyle(0x3f8fd8).fillRect(X, Y, W, H);
    for (let k = 0; k < 500; k++) g.fillStyle(k % 2 ? 0x5aa8ea : 0x2f78c0, 0.6).fillRect(X + Math.floor(Math.random() * (W / 4)) * 4, Y + Math.floor(Math.random() * (H / 4)) * 4, 4, 4);
    const all: [number, number][] = [...REGION_POS, LEAGUE_POS];
    for (const [px, py] of all) {
      g.fillStyle(0x2a5a28).fillCircle(X + px, Y + py, 84);
    }
    for (const [px, py] of all) g.fillStyle(0xd8d49a).fillCircle(X + px, Y + py, 80);
    // chaque monde a sa tache de terrain
    WORLDS.forEach((w, i) => {
      const [px, py] = REGION_POS[i];
      const col = lookColor(w.map);
      for (let k = 0; k < 6; k++) g.fillStyle(col).fillCircle(X + px + Math.cos(k) * 24, Y + py + Math.sin(k * 1.7) * 16, 44);
      const sub = this.add.container(0, 0);
      c.add(sub);
      paintTownMap(this, sub, w.map, X + px - 60, Y + py - 46, 120, 92, [{ x: X + px, y: Y + py }], 100 + i);
      const m = this.make.graphics({}, false).fillCircle(X + px, Y + py, 66);
      sub.setMask(m.createGeometryMask());
    });
    {
      const [px, py] = LEAGUE_POS;
      g.fillStyle(lookColor('ligue')).fillCircle(X + px, Y + py, 60);
    }
    for (let k = 0; k < 40; k++) c.add(this.add.image(X + 10 + Math.random() * (W - 20), Y + 10 + Math.random() * (H - 20), 'tm_wave').setAlpha(0.7));

    // route entre les mondes
    const pts = all.map(([px, py]) => ({ x: X + px, y: Y + py }));
    const unlocked = WORLDS.map((_, i) => isWorldUnlocked(i + 1));
    this.drawRoute(c, pts, (i) => (i < WORLDS.length ? unlocked[i] && (i + 1 < WORLDS.length ? unlocked[i + 1] : isLeagueUnlocked()) : false));

    // mondes
    let current = 1;
    WORLDS.forEach((w, i) => {
      const n = i + 1;
      const [px, py] = REGION_POS[i];
      const open = unlocked[i];
      const done = badges().includes(n);
      if (open && !done) current = Math.max(current, n);
      this.townMarker(c, X + px, Y + py, 13, done ? 'cleared' : open ? 'open' : 'locked');
      c.add(label(this, X + px, Y + py + 26, `${n}. ${MAPS[w.map].name.toUpperCase()}`, 12, open ? '#ffffff' : '#9aa6c4', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5, 0));
      c.add(label(this, X + px, Y + py + 42, done ? '★ Badge' : open ? `${worldProgress(n)}/${ADVENTURE.stagesPerWorld}` : '🔒', 11, done ? '#ffcb05' : '#e0e6f0', { stroke: '#10121a', strokeThickness: 3 }).setOrigin(0.5, 0));
      const hit = this.add.zone(X + px, Y + py, 90, 90).setInteractive({ useHandCursor: open });
      hit.on('pointerup', () => this.openWorld(n));
      c.add(hit);
    });
    // Ligue
    {
      const [px, py] = LEAGUE_POS;
      const open = isLeagueUnlocked();
      this.leagueBuilding(c, X + px, Y + py, 1.3, open);
      c.add(label(this, X + px, Y + py + 30, 'LIGUE POKÉMON', 13, open ? '#ffcb05' : '#9aa6c4', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5, 0));
      c.add(label(this, X + px, Y + py + 47, open ? `${leagueProgress()}/${LEAGUE.levels.length}` : `🔒 ${WORLDS.length} badges`, 11, '#e0e6f0', { stroke: '#10121a', strokeThickness: 3 }).setOrigin(0.5, 0));
      const hit = this.add.zone(X + px, Y + py, 110, 90).setInteractive({ useHandCursor: open });
      hit.on('pointerup', () => this.openWorld(LEAGUE_VIEW));
      c.add(hit);
      if (open && badges().length === WORLDS.length) current = LEAGUE_VIEW;
    }
    // le Pokémon du joueur sur le monde en cours
    const [ax, ay] = current === LEAGUE_VIEW ? LEAGUE_POS : REGION_POS[current - 1];
    this.avatar(c, X + ax, Y + ay - 16);

    label(this, this.scale.width / 2, this.scale.height - 6, 'Clique sur un monde  •  Le boss de l’étape 10 donne le badge', 12, UI.textDim).setOrigin(0.5, 1);
  }

  private openWorld(n: number): void {
    const open = n === LEAGUE_VIEW ? isLeagueUnlocked() : isWorldUnlocked(n);
    if (!open) {
      this.cameras.main.shake(120, 0.004);
      return;
    }
    sfx.pick();
    this.scene.restart({ world: n });
  }

  // ------------------------------------------------------------------ carte d'un monde / de la Ligue

  private get isLeague(): boolean {
    return this.view === LEAGUE_VIEW;
  }

  private get count(): number {
    return this.isLeague ? LEAGUE.levels.length : ADVENTURE.stagesPerWorld;
  }

  private unlocked(s: number): boolean {
    return this.isLeague ? isLeagueLevelUnlocked(s) : isStageUnlocked(this.view, s);
  }

  private cleared(s: number): boolean {
    return isCleared(this.isLeague ? leagueKey(s) : stageKey(this.view, s));
  }

  private buildWorld(): void {
    const X = 24;
    const Y = 66;
    const W = 604;
    const H = 454;
    panel(this, X - 8, Y - 8, W + 16, H + 16, 'panel');
    const c = this.add.container(0, 0);
    c.setMask(this.make.graphics({}, false).fillRect(X, Y, W, H).createGeometryMask());
    const pos = this.isLeague ? LEAGUE_STAGE_POS : STAGE_POS;
    this.points = pos.map(([px, py]) => ({ x: X + px, y: Y + py }));
    const style: TownMapStyle = this.isLeague ? 'ligue' : WORLDS[this.view - 1].map;
    paintTownMap(this, c, style, X, Y, W, H, this.points, 7 + this.view * 13);
    this.drawRoute(c, this.points, (i) => this.unlocked(i + 2));

    // étapes
    for (let s = 1; s <= this.count; s++) {
      const { x, y } = this.points[s - 1];
      const state = this.cleared(s) ? 'cleared' : this.unlocked(s) ? 'open' : 'locked';
      if (this.isLeague) this.leagueBuilding(c, x, y, s === this.count ? 1.15 : 0.85, state !== 'locked', state === 'cleared');
      else if (s === ADVENTURE.finalStage) this.gym(c, x, y, WORLDS[this.view - 1].badge.color, state);
      else this.townMarker(c, x, y, s === ADVENTURE.miniStage ? 11 : 8, state, s === ADVENTURE.miniStage);
      const tagY = this.isLeague || s === ADVENTURE.finalStage ? y - 34 : y - 20;
      c.add(label(this, x, tagY, this.isLeague ? `${s}` : `${this.view}-${s}`, 11, state === 'locked' ? '#9aa6c4' : '#ffffff', { stroke: '#10121a', strokeThickness: 3 }).setOrigin(0.5));
      const hit = this.add.zone(x, y, 48, 48).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.select(s, true));
      c.add(hit);
    }

    // badge du monde, en bas à gauche de la carte
    if (!this.isLeague) {
      const b = WORLDS[this.view - 1].badge;
      const has = badges().includes(this.view);
      panel(this, X + 6, Y + 6, 196, 44, 'panel');
      const img = this.add.image(X + 30, Y + 28, `badge_${b.shape}`).setScale(1.2);
      if (!has) img.setTintFill(0x3a3f52);
      label(this, X + 52, Y + 14, b.name, 12, has ? '#ffcb05' : UI.textDim);
      label(this, X + 52, Y + 29, has ? 'Obtenu !' : 'Bats le boss de l’étape 10', 10, has ? '#69f08a' : '#7f8aa8');
    }

    // curseur : anneau doré + le Pokémon du joueur
    this.cursor = this.add.container(0, 0);
    const ring = this.add.graphics();
    ring.lineStyle(3, UI.ink).strokeCircle(0, 0, 21);
    ring.lineStyle(2, UI.gold).strokeCircle(0, 0, 20);
    this.cursor.add(ring);
    this.tweens.add({ targets: ring, scale: 1.12, alpha: 0.6, duration: 450, yoyo: true, repeat: -1 });
    this.avatar(this.cursor, 0, -22);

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
    kb.on('keydown-LEFT', () => move(-1));
    kb.on('keydown-Q', () => move(-1));
    kb.on('keydown-RIGHT', () => move(1));
    kb.on('keydown-D', () => move(1));
    kb.on('keydown-ENTER', () => this.play());
  }

  private select(s: number, sound: boolean): void {
    this.selected = s;
    const p = this.points[s - 1];
    this.cursor.setPosition(p.x, p.y);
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
    const done = clearCount(this.isLeague ? leagueKey(s) : stageKey(this.view, s));

    let title: string;
    let tag: string;
    let tagColor: number;
    let boss: EnemyId;
    let guard: EnemyId;
    let pool: EnemyId[];
    let reward: number;
    if (this.isLeague) {
      const L = LEAGUE.levels[s - 1];
      title = s === LEAGUE.levels.length ? 'MAÎTRE' : `CONSEIL 4 — ${s}`;
      tag = L.title.split('—').pop()!.trim().toUpperCase();
      tagColor = 0x7e57c2;
      boss = L.champion;
      guard = L.guard;
      pool = MAPS[L.map].pool.map((e) => e.enemy);
      reward = leagueReward(s, done === 0);
    } else {
      const W = WORLDS[this.view - 1];
      title = `ÉTAPE ${this.view}-${s}`;
      const fin = s === ADVENTURE.finalStage;
      const mid = s === ADVENTURE.miniStage;
      tag = fin ? 'BOSS DU MONDE' : mid ? 'MINI-BOSS' : 'ÉTAPE';
      tagColor = fin ? 0xe53935 : mid ? 0xff9a3c : 0x3b6fd8;
      boss = fin ? W.final : mid ? W.mini : W.micro[1 % W.micro.length];
      guard = W.micro[0];
      pool = MAPS[W.map].pool.map((e) => e.enemy);
      reward = stageReward(this.view, s, done === 0);
    }

    c.add(label(this, cx, 82, title, 20, UI.textDark, dark).setOrigin(0.5));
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
    c.add(label(this, cx, 196, `Manche ${ADVENTURE.rounds} : ${open ? getPokemon(boss).name : '???'}`, 13, UI.textDark, dark).setOrigin(0.5, 0));
    c.add(label(this, cx, 214, `Manche ${ADVENTURE.microRound} : ${open ? getPokemon(guard).name : '???'}`, 11, '#5b6fa6', dark).setOrigin(0.5, 0));

    // Pokémon sauvages
    c.add(label(this, x0, 242, 'POKÉMON SAUVAGES', 11, '#5b6fa6', dark));
    const uniq = [...new Set(pool)].slice(0, 7);
    uniq.forEach((id, i) => {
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
    const status = done ? `✓ Terminée (×${done})` : open ? 'Nouvelle étape !' : '🔒 Gagne l’étape précédente';
    c.add(label(this, cx, 384, status, 14, done ? '#2e9e44' : open ? '#c62828' : '#7f8aa8', dark).setOrigin(0.5));

    const btn = new Button(this, cx, 470, '▶ JOUER', () => this.play(), 240, 52, open ? 'red' : 'dark');
    if (!open) btn.setAlpha(0.6);
    c.add(btn);
  }

  private play(): void {
    if (this.badgeBox || !this.unlocked(this.selected)) {
      this.cameras.main.shake(120, 0.004);
      return;
    }
    const data = this.isLeague ? { mode: 'adventure' as const, league: this.selected } : { mode: 'adventure' as const, world: this.view, stage: this.selected };
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', data));
  }

  // ------------------------------------------------------------------ éléments de carte

  /** Route façon « Carte de la Ville » : bordure sombre, chemin clair (grisé quand c'est encore fermé). */
  private drawRoute(c: Phaser.GameObjects.Container, pts: { x: number; y: number }[], segOpen: (i: number) => boolean): void {
    const g = this.add.graphics();
    c.add(g);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      g.lineStyle(11, 0x3a2a10).lineBetween(a.x, a.y, b.x, b.y);
      g.fillStyle(0x3a2a10).fillCircle(b.x, b.y, 5.5);
    }
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const open = segOpen(i - 1);
      g.lineStyle(6, open ? 0xf0dca0 : 0x9a9488).lineBetween(a.x, a.y, b.x, b.y);
      g.fillStyle(open ? 0xf0dca0 : 0x9a9488).fillCircle(b.x, b.y, 3);
      // petits pointillés le long de la route
      const steps = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 12);
      for (let k = 1; k < steps; k++) g.fillStyle(open ? 0xd8bc78 : 0x7a7468).fillRect(a.x + ((b.x - a.x) * k) / steps - 1, a.y + ((b.y - a.y) * k) / steps - 1, 2, 2);
    }
  }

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

  /** Arène du boss de fin (étape 10) : bâtiment au toit de la couleur du badge. */
  private gym(c: Phaser.GameObjects.Container, x: number, y: number, roof: number, state: 'cleared' | 'open' | 'locked'): void {
    const g = this.add.graphics();
    const r = state === 'locked' ? 0x6a6e80 : roof;
    g.fillStyle(UI.ink).fillRect(x - 20, y - 14, 40, 30);
    g.fillStyle(0xf4ecd8).fillRect(x - 18, y - 4, 36, 18);
    g.fillStyle(r).fillRect(x - 19, y - 13, 38, 10);
    g.fillStyle(0xffffff, 0.35).fillRect(x - 19, y - 13, 38, 2);
    g.fillStyle(0x3a2a10).fillRect(x - 4, y + 4, 8, 10);
    g.fillStyle(0x5b9bd5).fillRect(x - 15, y, 7, 6).fillRect(x + 8, y, 7, 6);
    // Poké Ball sur le toit
    g.fillStyle(UI.ink).fillCircle(x, y - 8, 5);
    g.fillStyle(0xffffff).fillCircle(x, y - 8, 4);
    g.fillStyle(UI.red).slice(x, y - 8, 4, Math.PI, 0, false).fillPath();
    c.add(g);
    if (state === 'cleared') c.add(label(this, x + 20, y - 16, '★', 14, '#ffcb05', { strokeThickness: 3 }).setOrigin(0.5));
    if (state === 'open') this.tweens.add({ targets: g, alpha: 0.6, duration: 420, yoyo: true, repeat: -1 });
  }

  /** Bâtiment de la Ligue (plateau). */
  private leagueBuilding(c: Phaser.GameObjects.Container, x: number, y: number, k: number, open: boolean, done = false): void {
    const g = this.add.graphics({ x, y }).setScale(k);
    const roof = open ? 0x7e57c2 : 0x6a6e80;
    g.fillStyle(UI.ink).fillRect(-26, -20, 52, 38);
    g.fillStyle(0xf4f6fb).fillRect(-24, -8, 48, 24);
    g.fillStyle(roof).fillTriangle(-28, -8, 28, -8, 0, -24);
    g.fillStyle(open ? UI.gold : 0x9aa0b0).fillRect(-24, -10, 48, 3);
    for (const px of [-18, -8, 2, 12]) g.fillStyle(0xc9d3e6).fillRect(px, -6, 4, 20);
    g.fillStyle(0x3a2a10).fillRect(-5, 4, 10, 12);
    c.add(g);
    if (done) c.add(label(this, x + 26 * k, y - 22 * k, '★', 14, '#ffcb05', { strokeThickness: 3 }).setOrigin(0.5));
    if (!open) c.add(label(this, x, y, '🔒', 14, '#ffffff').setOrigin(0.5));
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

  private openBadges(): void {
    if (this.badgeBox) return;
    const { width, height } = this.scale;
    const box = this.add.container(0, 0).setDepth(100);
    this.badgeBox = box;
    const shade = this.add.rectangle(0, 0, width, height, 0x05060a, 0.7).setOrigin(0).setInteractive();
    shade.on('pointerup', () => this.closeBadges());
    box.add(shade);
    const px = width / 2 - 320;
    const py = 70;
    box.add(panel(this, px, py, 640, 400, 'light').setInteractive());
    box.add(label(this, width / 2, py + 26, 'BOÎTE À BADGES', 20, UI.textDark, { strokeThickness: 0 }).setOrigin(0.5));
    // étui façon cuir
    const g = this.add.graphics();
    g.fillStyle(0x6d3a1e).fillRect(px + 30, py + 54, 580, 230);
    g.fillStyle(0x8a4e2a).fillRect(px + 36, py + 60, 568, 218);
    box.add(g);
    const owned = badges();
    WORLDS.forEach((w, i) => {
      const bx = px + 100 + (i % 4) * 146;
      const by = py + 110 + Math.floor(i / 4) * 110;
      const sock = this.add.graphics();
      sock.fillStyle(0x4a2814).fillCircle(bx, by, 34);
      sock.fillStyle(0x5e341c).fillCircle(bx, by - 2, 31);
      box.add(sock);
      const has = owned.includes(i + 1);
      const img = this.add.image(bx, by, `badge_${w.badge.shape}`).setScale(2.4);
      if (!has) img.setTintFill(0x3a2010).setAlpha(0.8);
      box.add(img);
      if (has) {
        const glint = this.add.container(0, 0);
        box.add(glint);
        addGlint(this, glint, bx - 20, bx + 20, by, 40, 2400 + i * 300);
      }
      box.add(label(this, bx, by + 40, has ? w.badge.name : `Monde ${i + 1}`, 11, has ? '#ffe9a0' : '#c8a080', { strokeThickness: 3 }).setOrigin(0.5, 0));
    });
    // trophée de la Ligue
    const champion = isCleared(leagueKey(LEAGUE.levels.length));
    const ty = py + 320;
    const trophy = this.add.image(px + 90, ty, 'badge_ligue').setScale(2);
    if (!champion) trophy.setTintFill(0x9aa0b0).setAlpha(0.6);
    box.add(trophy);
    box.add(label(this, px + 130, ty - 14, 'Trophée de la Ligue', 14, UI.textDark, { strokeThickness: 0 }));
    box.add(label(this, px + 130, ty + 6, champion ? 'Tu es Maître de la Ligue !' : `${owned.length}/${WORLDS.length} badges  •  Ligue ${leagueProgress()}/${LEAGUE.levels.length}`, 12, champion ? '#b07800' : '#5b6fa6', { strokeThickness: 0 }));
    box.add(new Button(this, px + 530, ty, 'Fermer', () => this.closeBadges(), 140, 40, 'blue'));
    box.setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, duration: 160 });
    sfx.pick();
  }

  private closeBadges(): void {
    this.badgeBox?.destroy();
    this.badgeBox = null;
  }
}

/** Couleur d'un monde (pour d'autres écrans). */
export function worldColor(world: number): number {
  return world >= 1 && world <= WORLDS.length ? MAPS[WORLDS[world - 1].map].color : 0x7e57c2;
}
