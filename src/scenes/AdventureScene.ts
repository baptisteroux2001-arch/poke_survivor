import Phaser from 'phaser';
import { music } from '../audio/music';
import { ADVENTURE, LEAGUE, WORLDS, leagueReward, stageReward } from '../config/adventure.config';
import type { EnemyId } from '../config/enemies.config';
import { MAPS } from '../config/maps.config';
import { getPokemon } from '../config/pokemon.config';
import { getRosterEntry } from '../config/roster';
import { GAME } from '../config/game.config';
import { menuBackdrop } from '../gfx/backdrops';
import { CaptureFx } from '../gfx/captureFx';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { generateLeagueRooms, MASTER_H, MASTER_W, ROOM_DAIS_DY, ROOM_H, ROOM_W, ROOM_WALL } from '../gfx/leagueRooms';
import { ensureGlowTexture } from '../gfx/attackFx';
import { generateIslands, generateLeagueIsland, ISLAND_CX, ISLAND_CY, ISLAND_H, ISLAND_W, LEAGUE_ISL_CX, LEAGUE_ISL_CY, LEAGUE_ISL_H, LEAGUE_ISL_W } from '../gfx/islands';
import { paintTownMap } from '../gfx/townmap';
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
  trophies,
  worldProgress,
} from '../meta/adventure';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { addGlint } from '../ui/glint';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';
import { onAction } from '../meta/keybinds';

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
/** Pastille d'un monde : devant l'île, à cheval sur la falaise. */
const NODE_DY = 36;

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

/** Mode Aventure : carte de la région (mondes, Ligue), carte de chaque monde (10 étapes), boîte à badges. */
export class AdventureScene extends Phaser.Scene {
  private view = 0;
  private selected = 1;
  private info!: Phaser.GameObjects.Container;
  private cursor!: Phaser.GameObjects.Container;
  private points: { x: number; y: number }[] = [];
  private badgeBox: Phaser.GameObjects.Container | null = null;
  /** Ligue : rectangle de chaque salle et cadre de sélection. */
  private rooms: { x: number; y: number; w: number; h: number }[] = [];
  private roomFrame: Phaser.GameObjects.Graphics | null = null;

  constructor() {
    super('Adventure');
  }

  create(data?: { world?: number }): void {
    setupView(this);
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
    c.setMask(this.make.graphics({}, false).fillRect(X, Y, W, H).createGeometryMask());

    // la mer, avec ses vaguelettes et quelques nuages
    const sea = this.add.graphics();
    c.add(sea);
    sea.fillStyle(0x3f8fd8).fillRect(X, Y, W, H);
    for (let k = 0; k < 520; k++) sea.fillStyle(k % 2 ? 0x4c9ce2 : 0x3584cc, 0.8).fillRect(X + Math.floor(Math.random() * (W / 4)) * 4, Y + Math.floor(Math.random() * (H / 4)) * 4, 4, 4);
    for (let k = 0; k < 46; k++) c.add(this.add.image(X + 10 + Math.random() * (W - 20), Y + 10 + Math.random() * (H - 20), 'tm_wave').setAlpha(0.6));

    generateIslands(this);
    generateLeagueIsland(this);
    const unlocked = WORLDS.map((_, i) => isWorldUnlocked(i + 1));
    const leagueOpen = isLeagueUnlocked();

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

    // les îles des mondes
    let current = 1;
    WORLDS.forEach((w, i) => {
      const n = i + 1;
      const [px, py] = REGION_POS[i];
      const open = unlocked[i];
      const done = badges().includes(n);
      if (open && !done) current = Math.max(current, n);
      const img = this.add.image(X + px, Y + py, `isl_${w.map}`).setOrigin(ISLAND_CX / ISLAND_W, ISLAND_CY / ISLAND_H);
      c.add(img);
      if (!open) {
        img.setTint(0x7c849c);
        // brume sur les îles pas encore découvertes
        for (const [dx, dy, sc] of [[-34, -6, 1.1], [28, 4, 1.3], [-4, 14, 1]]) {
          const fog = this.add.image(X + px + dx, Y + py + dy, 'rg_cloud').setScale(sc).setAlpha(0.8);
          c.add(fog);
          this.tweens.add({ targets: fog, x: fog.x + 6, duration: 2200 + i * 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        }
      }
      this.worldNode(c, nodes[i].x, nodes[i].y, done ? 'cleared' : open ? 'open' : 'locked', n === current && open && !done);
      // plaque du nom sous l'île
      const name = `${n}. ${MAPS[w.map].name.toUpperCase()}`;
      const sub = done ? '★ Badge' : open ? `${worldProgress(n)}/${ADVENTURE.stagesPerWorld}` : 'Fermé';
      this.plaque(c, X + px, nodes[i].y + 16, name, sub, open, done);
      const hit = this.add.zone(X + px, Y + py + 6, 170, 110).setInteractive({ useHandCursor: open });
      hit.on('pointerup', () => this.openWorld(n));
      c.add(hit);
    });

    // la Ligue sur son île volante
    {
      const [px, py] = LEAGUE_POS;
      const fly = this.add.image(X + px, Y + py, 'isl_ligue').setOrigin(LEAGUE_ISL_CX / LEAGUE_ISL_W, LEAGUE_ISL_CY / LEAGUE_ISL_H);
      if (!leagueOpen) fly.setTint(0x8890a8);
      c.add(fly);
      this.tweens.add({ targets: fly, y: Y + py - 5, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.worldNode(c, leagueNode.x, leagueNode.y, isCleared(leagueKey(LEAGUE.levels.length)) ? 'cleared' : leagueOpen ? 'open' : 'locked', leagueOpen && badges().length === WORLDS.length && !isCleared(leagueKey(LEAGUE.levels.length)));
      this.plaque(c, X + px + 168, Y + py - 4, 'LIGUE POKÉMON', leagueOpen ? `${leagueProgress()}/${LEAGUE.levels.length}` : `${WORLDS.length} badges requis`, leagueOpen, isCleared(leagueKey(LEAGUE.levels.length)));
      const hit = this.add.zone(X + px, Y + py, 180, 140).setInteractive({ useHandCursor: leagueOpen });
      hit.on('pointerup', () => this.openWorld(LEAGUE_VIEW));
      c.add(hit);
      if (leagueOpen && badges().length === WORLDS.length) current = LEAGUE_VIEW;
    }

    // le Pokémon du joueur à côté de la pastille du monde en cours
    const at = current === LEAGUE_VIEW ? leagueNode : nodes[current - 1];
    this.avatar(c, at.x - 26, at.y + 8);

    label(this, VIEW.width / 2, VIEW.height - 6, 'Clique sur une île  •  Le boss de l’étape 10 donne le badge', 12, UI.textDim).setOrigin(0.5, 1);
  }

  /** Pastille ronde d'un monde : fermé (cadenas), ouvert (Poké Ball), terminé (badge doré). */
  private worldNode(c: Phaser.GameObjects.Container, x: number, y: number, state: 'cleared' | 'open' | 'locked', current: boolean): void {
    const g = this.add.graphics();
    c.add(g);
    if (current) {
      const ring = this.add.graphics();
      ring.lineStyle(3, UI.gold).strokeCircle(0, 0, 13);
      ring.setPosition(x, y);
      c.add(ring);
      this.tweens.add({ targets: ring, scale: 1.6, alpha: 0, duration: 1100, repeat: -1, ease: 'Cubic.easeOut' });
    }
    g.fillStyle(0x000000, 0.3).fillEllipse(x, y + 10, 22, 6);
    g.fillStyle(UI.ink).fillCircle(x, y, 12);
    if (state === 'locked') {
      g.fillStyle(0x8a90a4).fillCircle(x, y, 10);
      g.fillStyle(0xa8aec0).fillCircle(x - 1, y - 1, 8);
      g.lineStyle(2, UI.ink).strokeCircle(x, y - 3, 3.5);
      g.fillStyle(UI.ink).fillRect(x - 5, y - 2, 10, 8);
      g.fillStyle(0xd8dce8).fillRect(x - 4, y - 1, 8, 6);
      g.fillStyle(UI.ink).fillRect(x - 1, y + 1, 2, 3);
    } else if (state === 'cleared') {
      g.fillStyle(0xb07800).fillCircle(x, y, 10);
      g.fillStyle(UI.gold).fillCircle(x - 0.5, y - 0.5, 8.5);
      g.fillStyle(0xfff3b0).fillCircle(x - 3, y - 3, 2.5);
      const star = label(this, x, y, '★', 14, '#7a4a00', { strokeThickness: 0 }).setOrigin(0.5);
      c.add(star);
    } else {
      g.fillStyle(0xf5f5f5).fillCircle(x, y, 10);
      g.fillStyle(UI.red).slice(x, y, 10, Math.PI, 0, false).fillPath();
      g.fillStyle(0xff8a80).fillCircle(x - 4, y - 5, 2);
      g.fillStyle(UI.ink).fillRect(x - 10, y - 1.5, 20, 3);
      g.fillStyle(UI.ink).fillCircle(x, y, 4);
      g.fillStyle(0xffffff).fillCircle(x, y, 2.5);
    }
  }

  /** Plaque lisible avec le nom d'un monde et sa progression. */
  private plaque(c: Phaser.GameObjects.Container, x: number, y: number, name: string, sub: string, open: boolean, done: boolean): void {
    // une seule ligne : nom, puis progression
    const t = label(this, 0, 0, name, 12, open ? '#ffffff' : '#c0c8dc', { strokeThickness: 3 });
    const s2 = label(this, 0, 0, sub, 12, done ? '#ffcb05' : open ? '#9fd8ff' : '#9aa6c4', { strokeThickness: 3 });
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
    this.rooms = [];
    if (this.isLeague) this.buildLeagueRooms(c, X, Y, W, H);
    else {
      this.points = STAGE_POS.map(([px, py]) => ({ x: X + px, y: Y + py }));
      paintTownMap(this, c, WORLDS[this.view - 1].map, X, Y, W, H, this.points, 7 + this.view * 13);
      this.drawRoute(c, this.points, (i) => this.unlocked(i + 2));
    }

    // étapes
    for (let s = 1; s <= this.count && !this.isLeague; s++) {
      const { x, y } = this.points[s - 1];
      const state = this.cleared(s) ? 'cleared' : this.unlocked(s) ? 'open' : 'locked';
      if (s === ADVENTURE.finalStage) this.gym(c, x, y, WORLDS[this.view - 1].badge.color, state);
      else this.townMarker(c, x, y, s === ADVENTURE.miniStage ? 11 : 8, state, s === ADVENTURE.miniStage);
      const tagY = s === ADVENTURE.finalStage ? y - 34 : y - 20;
      c.add(label(this, x, tagY, `${this.view}-${s}`, 11, state === 'locked' ? '#9aa6c4' : '#ffffff', { stroke: '#10121a', strokeThickness: 3 }).setOrigin(0.5));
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

    // curseur : anneau doré + le Pokémon du joueur (Ligue : cadre doré autour de la salle, Pokémon à la porte)
    this.cursor = this.add.container(0, 0);
    if (this.isLeague) {
      this.roomFrame = this.add.graphics();
      c.add(this.roomFrame);
      this.tweens.add({ targets: this.roomFrame, alpha: 0.55, duration: 500, yoyo: true, repeat: -1 });
      c.add(this.cursor);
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
    kb.on('keydown-ENTER', () => this.play());
  }

  private select(s: number, sound: boolean): void {
    this.selected = s;
    const p = this.points[s - 1];
    this.cursor.setPosition(p.x, p.y);
    const r = this.rooms[s - 1];
    if (r && this.roomFrame) {
      this.roomFrame.clear();
      this.roomFrame.lineStyle(5, UI.ink).strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
      this.roomFrame.lineStyle(3, UI.gold).strokeRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6);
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

  /**
   * Ligue : 5 salles vues de face, une par combat, reliées dans l'ordre (1 → 2 en bas, 3 → 4 au milieu,
   * puis la grande salle du Maître en haut). Le boss attend sur son estrade ; salle fermée = silhouette.
   */
  private buildLeagueRooms(c: Phaser.GameObjects.Container, X: number, Y: number, W: number, H: number): void {
    generateLeagueRooms(this);
    ensureGlowTexture(this);
    const bg = this.add.graphics();
    bg.fillStyle(0x15122a).fillRect(X, Y, W, H);
    for (let y = Y; y < Y + H; y += 12) for (let x = X + ((y / 12) % 2) * 12; x < X + W; x += 24) bg.fillStyle(0x1c1836).fillRect(x, y, 22, 10);
    c.add(bg);
    const cw = ROOM_W * 2;
    const ch = ROOM_H * 2;
    const gx = 18;
    const gy = 12;
    const left = X + (W - (cw * 2 + gx)) / 2;
    const rows = [Y + 6 + MASTER_H * 2 + gy + ch + gy, Y + 6 + MASTER_H * 2 + gy];
    this.rooms = [
      { x: left, y: rows[0], w: cw, h: ch },
      { x: left + cw + gx, y: rows[0], w: cw, h: ch },
      { x: left + cw + gx, y: rows[1], w: cw, h: ch },
      { x: left, y: rows[1], w: cw, h: ch },
      { x: X + (W - MASTER_W * 2) / 2, y: Y + 6, w: MASTER_W * 2, h: MASTER_H * 2 },
    ];
    this.points = this.rooms.map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h - 4 }));

    // passages entre les salles (flèches dorées)
    const arrows = this.add.graphics();
    c.add(arrows);
    const chevron = (x: number, y: number, dir: 'r' | 'l' | 'u', open: boolean) => {
      arrows.fillStyle(open ? UI.gold : 0x5a5e70);
      for (let k = 0; k < 2; k++) {
        const o = k * 7;
        if (dir === 'u') arrows.fillTriangle(x - 6, y + 3 - o, x + 6, y + 3 - o, x, y - 3 - o);
        else {
          const sx = dir === 'r' ? 1 : -1;
          arrows.fillTriangle(x - 3 * sx + o * sx, y - 6, x - 3 * sx + o * sx, y + 6, x + 3 * sx + o * sx, y);
        }
      }
    };
    const R = this.rooms;
    chevron(R[0].x + cw + gx / 2 - 4, R[0].y + ch / 2, 'r', this.unlocked(2));
    chevron(R[1].x + cw * 0.8, R[1].y - gy / 2 + 3, 'u', this.unlocked(3));
    chevron(R[2].x - gx / 2 + 4, R[2].y + ch / 2, 'l', this.unlocked(4));
    chevron(R[3].x + cw * 0.2, R[3].y - gy / 2 + 3, 'u', this.unlocked(5));

    LEAGUE.levels.forEach((L, i) => {
      const n = i + 1;
      const r = this.rooms[i];
      const open = this.unlocked(n);
      const done = this.cleared(n);
      const master = n === LEAGUE.levels.length;
      const room = this.add.image(r.x, r.y, `room_${n}`).setOrigin(0);
      c.add(room);
      if (open) this.roomAmbience(c, n, r);
      // le boss qui attend sur son estrade
      const bx = r.x + r.w / 2;
      const by = r.y + (ROOM_WALL + ROOM_DAIS_DY - 1) * 2;
      const boss = this.add.image(bx, by, creatureKey(L.champion)).setOrigin(0.5, 1);
      fitToSize(boss, master ? 70 : 58);
      c.add(boss);
      if (open) this.tweens.add({ targets: boss, y: by - 3, scaleY: boss.scaleY * 1.03, duration: 900 + n * 70, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      else boss.setTintFill(0x0c0a16).setAlpha(0.92);
      if (!open) {
        const shade = this.add.rectangle(r.x, r.y, r.w, r.h, 0x05060c, 0.5).setOrigin(0);
        c.add(shade);
        c.add(label(this, bx, by - 34, '?', 22, '#8a84a8', { strokeThickness: 3 }).setOrigin(0.5));
        c.add(label(this, bx, r.y + r.h - 16, '🔒 Fermé', 12, '#c0c8dc', { strokeThickness: 3 }).setOrigin(0.5));
      }
      // plaque : numéro et thème
      const name = master ? 'MAÎTRE DE LA LIGUE' : `${n} · ${L.title.split('—').pop()!.trim().toUpperCase()}`;
      const t = label(this, r.x + 10, r.y + 8, name, 12, '#ffffff', { strokeThickness: 3 });
      const pw = t.width + 14;
      const plate = this.add.graphics();
      plate.fillStyle(UI.ink, 0.82).fillRoundedRect(r.x + 4, r.y + 5, pw, 20, 5);
      plate.lineStyle(1, done ? UI.gold : L.trophy.color, 0.9).strokeRoundedRect(r.x + 4, r.y + 5, pw, 20, 5);
      c.add(plate);
      c.add(t.setPosition(r.x + 11, r.y + 7));
      if (done) {
        const tr = this.add.image(r.x + r.w - 30, r.y + 36, `trophy_${n}`).setScale(0.55).setOrigin(0.5, 1);
        c.add(tr);
        c.add(label(this, r.x + r.w - 30, r.y + 38, '★ Vaincu', 10, '#ffcb05', { strokeThickness: 3 }).setOrigin(0.5, 0));
      }
      const hit = this.add.zone(r.x, r.y, r.w, r.h).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.select(n, true));
      c.add(hit);
    });
  }

  /** Effets d'ambiance animés d'une salle de la Ligue. */
  private roomAmbience(c: Phaser.GameObjects.Container, n: number, r: { x: number; y: number; w: number; h: number }): void {
    const rnd = (a: number, b: number) => Phaser.Math.FloatBetween(a, b);
    const glow = (x: number, y: number, color: number, scale: number, alpha: number) => {
      const g = this.add.image(x, y, 'vfx_glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(scale).setAlpha(alpha);
      c.add(g);
      return g;
    };
    if (n === 1) {
      // flocons qui tombent
      for (let k = 0; k < 14; k++) {
        const f = this.add.rectangle(r.x + rnd(6, r.w - 6), r.y + rnd(4, r.h - 10), 2, 2, 0xffffff).setAlpha(0.9);
        c.add(f);
        this.tweens.add({ targets: f, y: r.y + r.h - 4, x: f.x + rnd(-10, 10), duration: rnd(2200, 4200), repeat: -1, delay: rnd(0, 2000), onRepeat: () => f.setY(r.y + 4) });
      }
      glow(r.x + r.w / 2, r.y + 60, 0x9ad8ff, 2.2, 0.25);
    } else if (n === 2) {
      // étincelles au sommet des bobines Tesla
      for (const [tx, ty] of [[14, ROOM_WALL + 14 - 17], [ROOM_W - 15, ROOM_WALL + 14 - 17], [26, ROOM_H - 6 - 17], [ROOM_W - 27, ROOM_H - 6 - 17]]) {
        const g = glow(r.x + tx * 2, r.y + ty * 2, 0xffe600, 0.5, 0);
        this.tweens.add({ targets: g, alpha: { from: 0.9, to: 0 }, scale: { from: 0.7, to: 0.3 }, duration: 260, repeat: -1, repeatDelay: rnd(300, 1400) });
      }
    } else if (n === 3) {
      // braises qui montent + lueur des braseros
      for (const [tx, ty] of [[12, ROOM_WALL + 14 - 11], [ROOM_W - 13, ROOM_WALL + 14 - 11], [14, ROOM_H - 6 - 11], [ROOM_W - 15, ROOM_H - 6 - 11]]) {
        const g = glow(r.x + tx * 2, r.y + ty * 2, 0xff8a2a, 0.75, 0.5);
        this.tweens.add({ targets: g, alpha: 0.25, scale: 0.6, duration: rnd(180, 320), yoyo: true, repeat: -1 });
      }
      for (let k = 0; k < 12; k++) {
        const e = this.add.rectangle(r.x + rnd(10, r.w - 10), r.y + r.h - 6, 2, 2, k % 2 ? 0xffb02a : 0xff5a1a);
        c.add(e);
        this.tweens.add({ targets: e, y: r.y + rnd(20, 60), alpha: { from: 1, to: 0 }, duration: rnd(1600, 2800), repeat: -1, delay: rnd(0, 2200) });
      }
    } else if (n === 4) {
      // orbes psychiques qui pulsent, étincelles autour de l'estrade
      for (const [tx, ty, col] of [[12, ROOM_WALL + 6, 0xf080d0], [ROOM_W - 13, ROOM_WALL + 8, 0x8ab0ff], [20, ROOM_H - 16, 0xb080ff], [ROOM_W - 21, ROOM_H - 14, 0xf080d0]] as [number, number, number][]) {
        const g = glow(r.x + tx * 2, r.y + ty * 2, col, 0.55, 0.5);
        this.tweens.add({ targets: g, alpha: 0.15, scale: 0.8, duration: rnd(700, 1100), yoyo: true, repeat: -1 });
      }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const sp = this.add.rectangle(r.x + r.w / 2 + Math.cos(a) * 54, r.y + (ROOM_WALL + ROOM_DAIS_DY + 2) * 2 + Math.sin(a) * 22, 2, 2, 0xf0c8ff);
        c.add(sp);
        this.tweens.add({ targets: sp, alpha: 0.1, duration: 500 + k * 60, yoyo: true, repeat: -1 });
      }
    } else {
      // salle du Maître : rayons de lumière dorée et paillettes
      const rays = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.12);
      for (const dx of [-170, -60, 60, 170]) rays.fillStyle(0xffe9a0).fillTriangle(r.x + r.w / 2 + dx - 10, r.y, r.x + r.w / 2 + dx + 10, r.y, r.x + r.w / 2 + dx * 1.3, r.y + r.h);
      c.add(rays);
      this.tweens.add({ targets: rays, alpha: 0.22, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      glow(r.x + r.w / 2, r.y + (ROOM_WALL + ROOM_DAIS_DY - 12) * 2, 0xff9ad8, 1.6, 0.35);
      for (let k = 0; k < 16; k++) {
        const sp = this.add.rectangle(r.x + rnd(10, r.w - 10), r.y + rnd(10, r.h - 10), 2, 2, 0xfff3b0).setAlpha(0);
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
    const { width, height } = VIEW;
    const box = this.add.container(0, 0).setDepth(100);
    const fade = !this.badgeBox;
    this.badgeBox = box;
    const shade = this.add.rectangle(0, 0, width, height, 0x05060a, 0.7).setOrigin(0).setInteractive();
    shade.on('pointerup', () => this.closeBadges());
    box.add(shade);
    const px = width / 2 - 320;
    const py = 70;
    box.add(panel(this, px, py, 640, 400, 'light').setInteractive());
    // onglets
    const tab = (i: number, text: string) =>
      box.add(new Button(this, width / 2 + (i ? 92 : -92), py + 26, text, () => i !== page && (sfx.pick(), this.openBadges(i)), 170, 34, i === page ? 'gold' : 'dark'));
    tab(0, `Badges ${badges().length}/${WORLDS.length}`);
    tab(1, `Trophées ${trophies().length}/${LEAGUE.levels.length}`);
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
    const g = this.add.graphics();
    g.fillStyle(0x6d3a1e).fillRect(px + 30, py + 54, 580, 230);
    g.fillStyle(0x8a4e2a).fillRect(px + 36, py + 60, 568, 218);
    box.add(g);
    const owned = badges();
    WORLDS.forEach((w, i) => {
      const bx = px + 100 + (i % 4) * 146;
      const by = py + 110 + Math.floor(i / 4) * 110;
      // emplacement découpé dans le cuir à la forme exacte du badge
      const key = `badge_${w.badge.shape}`;
      box.add(this.add.image(bx, by + 1, key).setScale(2.75).setTintFill(0xa86a3e));
      box.add(this.add.image(bx, by, key).setScale(2.6).setTintFill(0x2a1408));
      box.add(this.add.image(bx, by + 2, key).setScale(2.45).setTintFill(0x3e2010));
      const has = owned.includes(i + 1);
      if (has) box.add(this.add.image(bx, by, key).setScale(2.4));
      if (has) {
        const glint = this.add.container(0, 0);
        box.add(glint);
        addGlint(this, glint, bx - 20, bx + 20, by, 40, 2400 + i * 300);
      }
      box.add(label(this, bx, by + 40, has ? w.badge.name : `Monde ${i + 1}`, 11, has ? '#ffe9a0' : '#c8a080', { strokeThickness: 3 }).setOrigin(0.5, 0));
    });
    const ty = py + 342;
    box.add(label(this, px + 36, ty - 12, owned.length === WORLDS.length ? 'Tous les badges ! La Ligue t’attend.' : 'Le boss de l’étape 10 de chaque monde donne son badge.', 13, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5));
    box.add(label(this, px + 36, ty + 10, `${owned.length}/${WORLDS.length} badges`, 12, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0, 0.5));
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
    const bands = [0x161028, 0x1b1432, 0x20183a, 0x251c42, 0x2a2048];
    const ix = x0 + 10;
    const iy = y0 + 10;
    const iw = w - 20;
    const ih = h - 20;
    bands.forEach((c, k) => g.fillStyle(c).fillRect(ix, iy + (ih * k) / bands.length, iw, ih / bands.length + 1));
    box.add(g);
    const shelfY = iy + ih - 34;
    new CaptureFx(this); // textures des étincelles
    const owned = trophies();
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
      const c = LEAGUE.levels[sl.level - 1].trophy.color;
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
      const L = LEAGUE.levels[sl.level - 1];
      const x = cx + sl.dx;
      const base = sl.level === 5 ? shelfY - 14 : shelfY;
      const has = owned.includes(sl.level);
      const img = this.add.image(x, base + 4, `trophy_${sl.level}`).setOrigin(0.5, 1).setScale(sl.s);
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
    const master = owned.includes(LEAGUE.levels.length);
    box.add(label(this, px + 36, ty - 12, master ? 'Tu es Maître de la Ligue !' : 'Bats les champions de la Ligue pour remplir la vitrine.', 13, master ? '#b07800' : UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5));
    box.add(label(this, px + 36, ty + 10, `${owned.length}/${LEAGUE.levels.length} trophées  •  ${badges().length}/${WORLDS.length} badges`, 12, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0, 0.5));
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
