import Phaser from 'phaser';
import { label } from '../ui/text';
import { drawBarFill, hpColor, UI } from '../gfx/uiKit';
import { music, type TrackId } from '../audio/music';
import { ATTACKS, BONUSES, DRAW, STATUS, itemStepBonus, type AttackDef, type AttackId, type BonusId } from '../config/augments.config';
import { sfx } from '../gfx/sfx';
import { ECONOMY } from '../config/economy.config';
import { GAME } from '../config/game.config';
import { getRosterEntry } from '../config/roster';
import { save } from '../meta/save';
import { recordRun } from '../meta/achievements';
import { missionEvent } from '../meta/missions';
import { MIN_RUN_SECONDS } from '../config/missions.config';
import { allTrainingModifiers } from '../meta/training';
import { BOSSES, SPAWN, type BossRankId } from '../config/waves.config';
import { MAPS, MAP_IDS, REGION_MAPS, getMap, type FieldId, type MapDef, type MapId, type RegionId } from '../config/maps.config';
import { difficultyMultiplier, difficultySpeed, getDifficulty, type DifficultyDef, type DifficultyId } from '../config/difficulty.config';
import { ADVENTURE, HARDCORE, REGIONS, adventureMult, leagueIndex, stageBosses, stageIndex, waveSize } from '../config/adventure.config';
import { bossKit, type BossSignatureMove } from '../config/bossKits.config';
import { leagueBoss, MASTER_PHASE2, type ImpactLook } from '../config/leagueBoss.config';
import { recordLeagueClear, recordStageClear } from '../meta/adventure';
import { addPlayerXp, adventureXp, survivalXp, type XpGain } from '../meta/player';
import type { RewardBoosterId } from '../config/player.config';
import { weightedPick } from '../utils/random';
import { BossMoves } from '../game/BossMoves';
import { EnemyShot } from '../game/EnemyShot';
import { bossImpact, bossShot, dangerRing, foeImpact, foeShot, BOSS_SHEETS, leagueTextures } from '../gfx/bossFx';
import { outlinedTexture } from '../gfx/outline';
import { fxPalette, FX_SHEETS, playFx } from '../gfx/fx';
import { buildAtlas } from '../gfx/atlas';
import { neoAsh, neoGround } from '../gfx/neo';
import { drawNumberFont, NUMBER_TEXTURE, placeNumberFont } from '../gfx/numberFont';
import { creatureKey } from '../gfx/textures';
import { animateLook, lookFrames } from '../gfx/looks';
import { hasShiny, shinyKey, shinySparkle } from '../gfx/shiny';
import { SHINY } from '../config/shiny.config';
import type { EnemyId } from '../config/enemies.config';
import { TYPES } from '../config/types.config';
import { Effects } from '../gfx/effects';
import type { Attack, HitOptions } from '../game/attacks/Attack';
import { createAttack } from '../game/attacks';
import { Bullet, type BulletSpec } from '../game/Bullet';
import { computeHit } from '../game/damage';
import { Enemy } from '../game/Enemy';
import { Pickup } from '../game/Pickup';
import { Player, type MoveKeys } from '../game/Player';
import { SpatialGrid } from '../game/SpatialGrid';
import { SpawnSystem } from '../game/SpawnSystem';
import { startAttackLevel } from '../config/prestige.config';
import { addModifiers, damageTaken, xpToNext } from '../game/stats';
import { pickChoices, type Loadout, type UpgradeOption } from '../game/upgrades';
import { RES, SCREEN, VIEW } from '../ui/view';
import { PHONE_ZOOM } from '../ui/touch';
import { codesOf, onAction, type ActionId } from '../meta/keybinds';
import { AttackFx, ensureGlowTexture, GLOW, projectileTexture } from '../gfx/attackFx';
import type { StickVector } from '../ui/joystick';

/** Couleur de l'aura au sol de chaque rang de boss. */
/** Bond des boss : durée totale, et part passée accroupi avant de sauter. */
const LEAP_MS = 1100;
const LEAP_CROUCH = 0.35;
/** Tourbillon des boss (ms). */
const SPIN_MS = 1700;
/** Rayon : annonce (éventail rouge), puis balayage. Siphon : durée de l'aspiration. */
const BEAM_AIM = 900;
/** Charge d'une attaque signature (ms) : le boss s'arrête et se charge, le nom de l'attaque s'affiche. */
const SIGNATURE_CHARGE = 900;
/** Onde de choc des boss : vitesse (px/s) et demi-largeur de la brèche (radians). */
const WAVE_SPEED = 175;
const WAVE_GAP = 0.7;
const BEAM_FIRE = 1000;
const VORTEX_MS = 2200;
/** Trombes dessinées : images pleines de la planche fx_gale, en aller-retour. */
const TORNADO_FRAMES = [2, 3, 4, 3];

/** Distance d'un point à un segment. */
function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

const BOSS_AURA: Record<BossRankId, number> = { micro: 0xffe066, mini: 0xff9a3c, boss: 0xff3355, champion: 0xd050ff };

/** Paramètres de lancement d'une partie. */
export interface GameStart {
  mode?: 'infinite' | 'adventure';
  map?: MapId;
  difficulty?: DifficultyId;
  /** Aventure : monde (1-8) et étape (1-10), ou niveau de Ligue (1-5), dans une région (Kanto par défaut). */
  world?: number;
  stage?: number;
  league?: number;
  /** Aventure : région. Survie : région des cartes tirées au hasard (« melange » : les 3). */
  region?: RegionId | 'melange';
  /** Aventure : mode Hardcore. */
  hard?: boolean;
}

/** Étape d'Aventure en cours. */
export interface AdventureInfo {
  region: RegionId;
  world: number;
  stage: number;
  /** 0 hors Ligue, sinon niveau 1-5. */
  league: number;
  /** Mode Hardcore (progression à part, ennemis plus forts). */
  hard: boolean;
  /** Index global de difficulté. */
  g: number;
  /** « 1-3 » ou « L2 ». */
  label: string;
  /** « Étape 1-3 » ou « Conseil 4 — Glace ». */
  title: string;
}

export interface RunResult {
  creatureId: string;
  mapId: FieldId;
  difficulty: DifficultyId;
  mode: 'infinite' | 'adventure';
  /** Pour « Rejouer » / « Réessayer ». */
  replay: GameStart;
  /** Aventure : étape jouée, victoire, récompense, badge. */
  adventure?: AdventureInfo & { won: boolean; firstClear: boolean; reward: number; badge: boolean; round: number; booster?: RewardBoosterId | null };
  timeMs: number;
  level: number;
  kills: number;
  coins: number;
  /** XP de joueur gagnée (niveaux, récompenses). */
  playerXp?: XpGain;
  /** XP gagnée par le Pokémon joué (la même que l'XP de joueur), niveaux avant et après. */
  pokemonXp?: PokemonXpGain;
}

export interface PokemonXpGain {
  id: string;
  gained: number;
  before: { level: number; xp: number };
  after: { level: number; xp: number };
}

/** Danger mobile d'une attaque signature de boss (voir GameScene.hazards). */
interface Hazard {
  kind: 'wave' | 'tornado' | 'orb';
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Rayon (tornade, orbe) ou rayon courant de l'onde. */
  r: number;
  /** Temps restant (ms). */
  life: number;
  damage: number;
  color: number;
  /** Onde : direction de la brèche ; tornade : temps avant de pouvoir toucher à nouveau. */
  a: number;
  cd: number;
  speed: number;
  hit: boolean;
  /** Dessin (boss de la Ligue) ; sinon, tracé à la main. */
  sprite?: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
}

/** Dans l'écran, à `margin` pixels près. */
function nearView(v: Phaser.Geom.Rectangle, x: number, y: number, margin: number): boolean {
  return x > v.x - margin && x < v.right + margin && y > v.y - margin && y < v.bottom + margin;
}

export class GameScene extends Phaser.Scene {
  player!: Player;
  enemies!: Phaser.GameObjects.Group;
  effects!: Effects;
  /** Halos, traînées et éclats des attaques. */
  vfx!: AttackFx;
  /** Dessins éphémères sous les créatures (zones au sol) et au-dessus (rayons, éclairs, souffles). */
  fxBelow!: Phaser.GameObjects.Graphics;
  fxAbove!: Phaser.GameObjects.Graphics;
  attacks: Attack[] = [];
  loadout: Loadout = { attacks: {}, items: {} };
  elapsedMs = 0;
  kills = 0;
  level = 1;
  xp = 0;
  xpNeeded = 0;
  coins = 0;
  rerolls = 0;
  /** Relances gratuites restantes pour le level-up en cours (Trèfle à Quatre Feuilles). */
  freeRerolls = 0;
  /** Mode de jeu, et étape d'Aventure en cours (null en mode Survie). */
  mode: 'infinite' | 'adventure' = 'infinite';
  adventure: AdventureInfo | null = null;
  /** Aventure : manche en cours (1 à ADVENTURE.rounds). */
  round = 1;
  /** Aventure : début de la manche en cours (temps de jeu, ms), et depuis quand la manche est vidée. */
  roundStartMs = 0;
  private clearedMs = 0;
  private stageBoss: Enemy | null = null;
  private won = false;
  private startData: GameStart = {};
  private finalResult: RunResult | null = null;
  /** Statistiques de la partie (succès). */
  private bossKills = 0;
  /** Pokémon sauvages shiny vaincus pendant la partie. */
  private shinyKills = 0;
  private evolutions = 0;
  /** Carte tirée au hasard et difficulté choisie. */
  mapId: FieldId = 'prairie';
  difficultyId: DifficultyId = 'facile';
  map!: MapDef;
  difficulty!: DifficultyDef;

  private bullets!: Phaser.GameObjects.Group;
  private pickups!: Phaser.GameObjects.Group;
  /** Coffres et aimants (à part, pour ne jamais manquer de place à cause des gemmes). */
  private specials!: Phaser.GameObjects.Group;
  /** Projectiles des boss. */
  shots!: Phaser.GameObjects.Group;
  private decor!: Phaser.GameObjects.TileSprite;
  private enemyTextures = new Map<EnemyId, string>();
  /** Bonus de stat passifs pris au level-up (nombre de fois par bonus). */
  runBonuses: Partial<Record<BonusId, number>> = {};
  /** Zones au sol des boss qui vont exploser. */
  private zones: { x: number; y: number; r: number; t: number; total: number; damage: number; color: number; look?: ImpactLook }[] = [];
  /**
   * Dangers mobiles des attaques signature : ondes de choc qui s'élargissent (`wave`), tornades qui poursuivent
   * le joueur (`tornado`), orbes à tête chercheuse (`orb`).
   */
  private hazards: Hazard[] = [];
  /** Attaques signatures des boss de la Ligue. */
  private moves!: BossMoves;
  /** Sol assombri pendant une signature de la Ligue : le boss et ses attaques ressortent. */
  private veil!: Phaser.GameObjects.Rectangle;
  /** Flèches au bord de l'écran vers les boss et les coffres hors de vue. */
  private indicators!: Phaser.GameObjects.Graphics;
  private lastGem: Pickup | null = null;
  /** Valeur des butins recyclés (voir spawnPickup), ajoutée au prochain butin du même type. */
  private xpBank = 0;
  private coinBank = 0;
  private grid = new SpatialGrid<Enemy>(48);
  private spawner!: SpawnSystem;
  private keys!: MoveKeys;
  /** Joystick tactile (posé par le HUD) : direction et force, ou null. */
  touchMove: StickVector | null = null;
  private ground!: Phaser.GameObjects.TileSprite;
  private hpBar!: Phaser.GameObjects.Graphics;
  private pendingLevelUps = 0;
  private levelUpOpen = false;
  private dead = false;
  /** Vol de vie encore disponible pendant la seconde en cours. */
  private lifestealBudget = 0;
  private lifestealTimer = 0;
  private healShown = 0;
  private healTimer = 0;
  private coinsBanked = false;
  /** Survie : pièces que les Pokémon vaincus peuvent encore lâcher (débit par minute, voir ECONOMY.survivalCoins). */
  private coinBudget = 0;

  constructor() {
    super('Game');
  }

  /**
   * Zone du monde visible à l'écran. La caméra du jeu a son origine en haut à gauche (zoom ×RES) :
   * dans ce cas le `worldView` de Phaser est décalé d'une demi-largeur d'écran, on le recalcule ici.
   */
  get viewRect(): Phaser.Geom.Rectangle {
    const c = this.cameras.main;
    return this.view.setTo(c.scrollX, c.scrollY, this.play.width, this.play.height);
  }
  /**
   * Taille du terrain visible : 960×540 sur ordinateur ; dans la version téléphone, l'écran est plus large
   * et le jeu un peu zoomé (personnages plus gros), donc plus de terrain en largeur et un peu moins en hauteur.
   */
  get play(): { width: number; height: number } {
    return { width: SCREEN.width / PHONE_ZOOM, height: VIEW.height / PHONE_ZOOM };
  }
  private view = new Phaser.Geom.Rectangle();

  /** Horloge de la partie (ms), arrêtée pendant les pauses. */
  get clock(): number {
    return this.elapsedMs;
  }

  create(data?: GameStart): void {
    this.startData = { ...(data ?? {}) };
    this.mode = data?.mode === 'adventure' ? 'adventure' : 'infinite';
    this.round = 1;
    this.roundStartMs = 0;
    this.clearedMs = 0;
    this.stageBoss = null;
    this.won = false;
    this.finalResult = null;
    this.adventure = null;
    const extraBosses: EnemyId[] = [];
    if (this.mode === 'adventure') {
      // Aventure : la carte est celle du monde (ou du niveau de Ligue), la difficulté vient de l'étape
      const league = data?.league ?? 0;
      const region: RegionId = data?.region && data.region !== 'melange' ? data.region : 'kanto';
      const R = REGIONS[region];
      const pre = R.prefix;
      const hard = !!data?.hard;
      if (league) {
        const L = R.league[league - 1];
        this.mapId = L.map;
        this.adventure = { region, world: 0, stage: 0, league, hard, g: leagueIndex(league, region, hard), label: `${pre}L${league}`, title: L.title };
        extraBosses.push(L.guard, L.champion);
      } else {
        const world = data?.world ?? 1;
        const stage = data?.stage ?? 1;
        const W = R.worlds[world - 1];
        this.mapId = W.map;
        this.adventure = { region, world, stage, league: 0, hard, g: stageIndex(world, stage, region, hard), label: `${pre}${world}-${stage}`, title: `Étape ${world}-${stage}` };
        extraBosses.push(...W.bosses.flat().filter((id): id is EnemyId => !!id), W.mini, W.final);
      }
      this.difficultyId = 'facile';
    } else {
      // Mode Survie : carte au hasard (même chance pour chacune), difficulté choisie avant la partie
      this.difficultyId = data?.difficulty ?? save.data.settings.difficulty;
      // région choisie avant la partie (une des 5 régions, ou mélange de toutes)
      const region = data?.region ?? save.data.settings.survivalRegion ?? 'melange';
      const ids = region === 'melange' ? MAP_IDS : REGION_MAPS[region];
      this.mapId = data?.map ?? weightedPick(ids, (id) => MAPS[id].weight) ?? 'prairie';
    }
    this.map = getMap(this.mapId);
    // musique : thème de la carte (monde de l'Aventure ou carte de la Survie), ou du membre de la Ligue
    const lv = this.adventure?.league ? REGIONS[this.adventure.region].league[this.adventure.league - 1] : null;
    const cup = lv ? (lv.cup ?? lv.room ?? this.adventure!.league) : 0;
    music.play(lv ? ((lv.music ?? `league${cup}`) as TrackId) : ((this.map.music ?? this.mapId) as TrackId));
    this.difficulty = getDifficulty(this.difficultyId);
    // sprites des Pokémon sauvages de la carte, contournés pour bien ressortir sur ce sol
    this.enemyTextures.clear();
    for (const id of new Set([...this.map.pool.map((e) => e.enemy), ...this.map.miniBosses, ...this.map.bosses, ...extraBosses])) {
      this.enemyTextures.set(id, outlinedTexture(this, creatureKey(id), `en_${this.mapId}_${id}`, this.map.enemyOutline));
    }
    // La scène est réutilisée d'une partie à l'autre : tout l'état est remis à zéro ici.
    this.attacks = [];
    this.loadout = { attacks: {}, items: {} };
    this.elapsedMs = 0;
    this.kills = 0;
    this.bossKills = 0;
    this.shinyKills = 0;
    this.evolutions = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNeeded = xpToNext(1);
    this.coins = 0;
    this.rerolls = DRAW.startingRerolls;
    this.pendingLevelUps = 0;
    this.levelUpOpen = false;
    this.dead = false;
    this.lastGem = null;
    this.xpBank = 0;
    this.coinBank = 0;
    this.lifestealBudget = 0;
    this.lifestealTimer = 0;
    this.healShown = 0;
    this.healTimer = 0;
    this.coinsBanked = false;
    this.coinBudget = 0;
    this.zones = [];
    this.hazards = [];
    this.runBonuses = {};

    const { width, height } = this.play;
    this.ground = this.add.tileSprite(0, 0, width, height, `ground_${this.map.look ?? this.mapId}`).setOrigin(0).setScrollFactor(0).setDepth(-1e7);
    this.decor = this.add.tileSprite(0, 0, width, height, `decor_${this.map.look ?? this.mapId}`).setOrigin(0).setScrollFactor(0).setDepth(-1e7 + 1);
    neoGround(this, this.map.look ?? this.mapId, !!this.adventure?.hard, this.ground, this.decor);
    this.ash = this.adventure?.hard ? neoAsh(this, width, height) : [];
    this.createAmbient();
    this.fxBelow = this.add.graphics().setDepth(-1e6);
    this.fxAbove = this.add.graphics().setDepth(1e7 - 10).setBlendMode(Phaser.BlendModes.ADD);

    this.enemies = this.add.group({ classType: Enemy, maxSize: SPAWN.maxEnemies });
    this.bullets = this.add.group({ classType: Bullet, maxSize: 600 });
    this.pickups = this.add.group({ classType: Pickup, maxSize: GAME.gems.max });
    this.specials = this.add.group({ classType: Pickup, maxSize: 40 });
    this.shots = this.add.group({ classType: EnemyShot, maxSize: 300 });
    this.indicators = this.add.graphics().setScrollFactor(0).setDepth(1e7 - 3);

    const chosen = getRosterEntry(save.data.selected ?? '')?.id ?? GAME.starterId;
    const training = allTrainingModifiers();
    this.rerolls += training.rerolls;
    const look = save.look(chosen);
    this.player = new Player(this, 0, 0, chosen, save.owned(chosen)?.level ?? 1, training.mods, look);
    // shiny : il scintille de temps en temps ; apparences de prestige : elles s'animent
    animateLook(this, this.player, chosen, look, { every: 1100, burst: 1 });
    // caméra : zoom ×RES depuis le coin haut-gauche (les éléments fixes à l'écran gardent leurs
    // coordonnées 960×540), et suivi du joueur fait à la main dans update()
    this.cameras.main.setOrigin(0, 0).setZoom(RES * PHONE_ZOOM).setScroll(this.player.x - this.play.width / 2, this.player.y - this.play.height / 2);
    this.cameras.main.setRoundPixels(true);
    this.hpBar = this.add.graphics().setDepth(1e7 - 5);
    this.prepareAtlas();
    this.effects = new Effects(this);
    this.vfx = new AttackFx(this);
    this.moves = new BossMoves(this);
    this.veil = this.add.rectangle(0, 0, width, height, 0x05060f).setOrigin(0).setScrollFactor(0).setDepth(-1e6 - 1).setAlpha(0).setVisible(false);
    const adv = this.adventure;
    this.spawner = new SpawnSystem(
      this,
      this.map,
      adv
        ? {
            hp: () => adventureMult(adv.g, this.round).hp,
            damage: () => adventureMult(adv.g, this.round).damage,
            speed: () => adventureMult(adv.g).speed,
            waves: { poolMinutes: () => (this.round - 1) * ADVENTURE.minutesPerRound, group: ADVENTURE.waveGroup },
          }
        : {
            hp: () => this.difficultyMult * this.difficulty.hpMult,
            damage: () => this.difficultyMult * this.difficulty.damageMult,
            speed: () => difficultySpeed(this.difficulty, this.elapsedMs / 60000),
            autoBosses: this.difficulty,
          },
    );
    if (adv) this.startRoundWave();

    // prestiges du Pokémon : l'attaque de base démarre à un niveau plus haut
    this.addAttack(this.player.def.signature, startAttackLevel(save.prestige(chosen)));

    const kb = this.input.keyboard!;
    const keysOf = (id: ActionId) => codesOf(id).map((c) => kb.addKey(c));
    this.keys = { up: keysOf('up'), down: keysOf('down'), left: keysOf('left'), right: keysOf('right') };
    onAction(this, 'pause', () => this.openPause());
    this.game.events.on(Phaser.Core.Events.BLUR, this.openPause, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.openPause, this);
      for (const a of this.attacks) a.destroy();
      this.scene.stop('Hud');
    });

    this.scene.launch('Hud');
  }

  // ---------------------------------------------------------------- boucle

  update(_time: number, delta: number): void {
    if (this.dead) return;
    const dt = Math.min(delta, 50) / 1000;
    this.elapsedMs += delta;
    if (!this.adventure) {
      const SC = ECONOMY.survivalCoins;
      this.coinBudget = Math.min(SC.stock, this.coinBudget + ((SC.perMinute + SC.perMinuteGrowth * (this.elapsedMs / 60000)) * delta) / 60000);
    }
    this.fxBelow.clear();
    this.fxAbove.clear();

    const p = this.player;
    p.move(dt, this.keys, this.touchMove);
    if (p.stats.regen > 0) p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.regen * dt);
    const cam = this.cameras.main;
    const k = 1 - Math.pow(0.88, dt * 60);
    const { width: vw, height: vh } = this.play;
    cam.scrollX += (p.x - vw / 2 - cam.scrollX) * k;
    cam.scrollY += (p.y - vh / 2 - cam.scrollY) * k;
    this.ground.setTilePosition(this.cameras.main.scrollX, this.cameras.main.scrollY);
    this.decor.setTilePosition(this.cameras.main.scrollX, this.cameras.main.scrollY);
    // Hardcore : cendres rapides, sous les Pokémon et les attaques
    this.ash.forEach((a, k) => {
      const near = k === this.ash.length - 1 ? 1 : 0; // le plan le plus proche file plus vite
      const cam = this.cameras.main;
      const now = this.time.now;
      a.setTilePosition(cam.scrollX * (0.8 + near * 0.3) - now * (0.16 + near * 0.22), cam.scrollY * (0.8 + near * 0.3) + now * (0.08 + near * 0.1));
    });
    this.lifestealTimer -= dt;
    if (this.lifestealTimer <= 0) {
      this.lifestealTimer = 1;
      this.lifestealBudget = p.stats.maxHp * GAME.formulas.lifestealCapPerSecond;
    }

    this.spawner.update(delta);
    this.grid.clear();
    for (const e of this.enemies.getChildren() as Enemy[]) if (e.active) this.grid.insert(e);

    this.updateEnemies(dt);
    this.checkContact();
    for (const a of this.attacks) a.update(delta);
    for (const b of this.bullets.getChildren() as Bullet[]) if (b.active) b.step(this, dt);
    this.updatePickups(dt);
    this.updateShots(dt);
    this.updateZones(dt * 1000);
    this.updateHazards(dt * 1000);
    this.moves.update(dt * 1000);
    this.updateVeil(dt);
    this.drawIndicators();
    this.effects.update(dt);
    this.showHeals(dt);
    this.drawPlayerHp();

    if (this.adventure && !this.won) this.updateAdventure(dt * 1000);
    if (this.pendingLevelUps > 0 && !this.levelUpOpen && !this.dead && !this.won) this.openLevelUp();
  }

  /** Réunit tous les dessins de la partie dans une seule image (voir gfx/atlas.ts). */
  private prepareAtlas(): void {
    ensureGlowTexture(this);
    drawNumberFont(this);
    // projectiles de toutes les attaques, dessinés d'avance
    const shots = (Object.values(ATTACKS) as AttackDef[]).map((d) => {
      const sprite = d.params.sprite ?? (d.behavior === 'orbital' ? 'blade' : d.behavior === 'mine' ? 'rock' : 'orb');
      return projectileTexture(this, sprite, d.params.fxColor ?? TYPES[d.type].color);
    });
    // Ligue : décors et projectiles du garde et du champion
    const L = this.adventure?.league ? REGIONS[this.adventure.region].league[this.adventure.league - 1] : null;
    const leagueArt = (L ? [L.guard, L.champion] : []).flatMap((id) => {
      const def = leagueBoss(id);
      return def ? leagueTextures(this, def) : [];
    });
    buildAtlas(this, [
      ...this.enemyTextures.values(),
      ...lookFrames(this, this.player.creatureId, save.look(this.player.creatureId)),
      ...shots,
      ...Object.keys(FX_SHEETS).filter((k) => !BOSS_SHEETS.has(k)),
      ...leagueArt,
      ...GAME.gems.tiers.map((_, i) => `gem_${i}`),
      ...['coin', 'chest', 'magnet', 'enemy_orb', 'shadow', 'px', 'bubble', 'fog', GLOW, NUMBER_TEXTURE],
    ]);
    placeNumberFont(this);
  }

  private updateEnemies(dt: number): void {
    const view = this.viewRect;
    const p = this.player;
    const now = this.clock;
    const despawn2 = SPAWN.despawnDistance * SPAWN.despawnDistance;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > despawn2) {
        this.spawner.relocate(e);
        continue;
      }
      const d = Math.sqrt(d2) || 1;
      const sf = e.speedFactor(now);
      let vx = (dx / d) * e.speed * sf;
      let vy = (dy / d) * e.speed * sf;
      if (e.brain) {
        const v = this.bossStep(e, dt * 1000, now, dx / d, dy / d, sf);
        if (v) {
          vx = v[0];
          vy = v[1];
        }
      }

      // Séparation : les ennemis se repoussent pour ne pas former une seule boule (les boss foncent dans le tas).
      let n = 0;
      if (!e.boss) this.grid.forEachNear(e.x, e.y, e.radius * 2, (o) => {
        if (o === e) return;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const min = (e.radius + o.radius) * 0.85;
        const od2 = ox * ox + oy * oy;
        if (od2 < min * min && od2 > 0.0001) {
          const od = Math.sqrt(od2);
          const push = ((min - od) / min) * 90;
          vx += (ox / od) * push;
          vy += (oy / od) * push;
        }
        return ++n >= 8;
      });

      e.x += (vx + e.kbx) * dt;
      e.y += (vy + e.kby) * dt;
      const decay = Math.pow(0.0005, dt);
      e.kbx *= decay;
      e.kby *= decay;

      if (sf !== 0) e.wobble += dt * (6 + e.speed * 0.05) * Math.abs(sf);
      if (e.brain?.phase !== 'spin') e.setAngle(Math.sin(e.wobble) * 6);
      const goingLeft = dx * Math.sign(sf || 1) < 0;
      e.setFlipX(e.facesLeft ? !goingLeft : goingLeft);
      e.setDepth(e.y);
      // hors de l'écran : pas dessiné
      e.visible = nearView(view, e.x, e.y, e.displayHeight);

      if (e.flash > 0) {
        e.flash -= dt;
        if (e.flash <= 0) e.endFlash(now);
      } else {
        e.refreshTint(now);
      }

      const dot = e.tickDots(dt, now);
      if (dot > 0) {
        e.hp -= dot;
        this.effects.number(e.x, e.y - e.radius, Math.max(1, Math.round(dot)), 'dot');
        if (e.hp <= 0) this.killEnemy(e);
      }
    }
  }

  /**
   * Comportement d'un mini-boss / boss. Renvoie la vitesse à appliquer, ou null pour la poursuite normale.
   * Une attaque à la fois, chacune avec son temps de recharge :
   * - corps à corps (tous) : s'il est loin, visée (ligne rouge) puis charge ; s'il est près, élan sur place
   *   (cercle rouge) ; puis il frappe le sol autour de lui ;
   * - zone n°1 (tous) : cercles rouges au sol autour du joueur, qui explosent après un délai ;
   * - zone n°2 (boss) : onde de projectiles tout autour.
   */
  private bossStep(e: Enemy, dtMs: number, now: number, ux: number, uy: number, sf: number): [number, number] | null {
    const b = e.brain!;
    const r = BOSSES[e.rank as BossRankId];
    const p = this.player;
    // aura au sol
    const aura = b.league?.color ?? BOSS_AURA[e.rank as BossRankId];
    this.fxBelow.fillStyle(aura, 0.22 + 0.08 * Math.sin(now / 160)).fillEllipse(e.x, e.y + e.radius * 0.7, e.radius * 2.8, e.radius * 1);
    const slamR = e.radius * r.slamRadiusMult;
    const blink = () => {
      if (Math.floor(b.t / 140) !== Math.floor((b.t + dtMs) / 140)) e.hitFlash();
    };
    if (b.league && b.enraged) this.masterAura(e, now);
    // boss de fin de monde et Maîtres de la Ligue : à mi-vie, phase 2 (il attaque plus vite et lance aussitôt sa signature)
    if (b.enrage && !b.enraged && e.hp <= e.maxHp * 0.5) {
      b.enraged = true;
      this.effects.ring(e.x, e.y, 0xff3355, e.radius * 3.2);
      sfx.bossAlarm(true);
      if (b.league) {
        this.masterPhase2(e, now);
        return [0, 0];
      }
      e.tempo *= MASTER_PHASE2.worldTempo;
      b.nextSignature = now;
      this.announceBossMove(e, 'Phase 2');
      this.effects.shake(0.004, 200);
    }
    switch (b.phase) {
      case 'chase': {
        const dist = Math.hypot(p.x - e.x, p.y - e.y);
        if (now >= b.nextSignature && b.signature) {
          // attaque signature : annonce (nom de l'attaque, le boss se charge), puis l'attaque
          b.phase = 'signature';
          b.t = SIGNATURE_CHARGE;
          if (b.league) this.announceLeagueMove(e);
          else this.announceBossMove(e, b.signature.name);
          sfx.charge(0.9, 1200);
          return [0, 0];
        }
        if (now >= b.nextNova) {
          b.phase = 'nova';
          b.t = 650;
          this.effects.ring(e.x, e.y, this.bossColor(e), e.radius * 2.2, false);
          return [0, 0];
        }
        if (now >= b.nextZone) {
          b.phase = 'cast';
          b.t = 450;
          return [0, 0];
        }
        if (now >= b.nextLine) {
          b.phase = 'line';
          b.t = 500;
          return [0, 0];
        }
        if (now >= b.nextMelee && b.kit?.contact === 'leap') {
          // bond sur la position du joueur (enchaîné pour les champions)
          b.phase = 'leap';
          b.t = b.vt = LEAP_MS;
          b.combo = (r.meleeCombo ?? 1) - 1;
          b.sx = e.x;
          b.sy = e.y;
          b.tx = p.x + p.facingX * (p.moving ? 30 : 0);
          b.ty = p.y + p.facingY * (p.moving ? 30 : 0);
          b.baseScale = e.scaleX;
          return [0, 0];
        }
        if (now >= b.nextMelee && b.kit?.contact === 'spin') {
          b.phase = 'spin';
          // les champions tourbillonnent plus longtemps
          b.t = SPIN_MS * (1 + 0.4 * ((r.meleeCombo ?? 1) - 1));
          sfx.dash();
          return [0, 0];
        }
        if (now >= b.nextMelee) {
          // près : élan sur place ; loin : visée puis charge (enchaînée pour les champions)
          b.phase = dist < slamR * 1.3 ? 'windup' : 'aim';
          b.t = r.aimMs;
          // élan sur place : la frappe ne va pas plus loin que là où le joueur peut fuir
          b.sr = Math.max(e.radius + 6, Math.min(slamR, dist + this.reach(r.aimMs)));
          b.combo = (r.meleeCombo ?? 1) - 1;
          return [0, 0];
        }
        return null;
      }
      case 'aim': {
        b.dirX = ux;
        b.dirY = uy;
        const len = e.speed * r.dashSpeedMult * (r.dashMs / 1000);
        const a = 0.18 + 0.14 * Math.sin(now / 50);
        this.fxBelow.lineStyle(e.radius * 1.3, 0xff2a2a, a).lineBetween(e.x, e.y, e.x + ux * len, e.y + uy * len);
        this.fxBelow.lineStyle(2, 0xffd6cc, 0.85).lineBetween(e.x, e.y, e.x + ux * len, e.y + uy * len);
        b.t -= dtMs;
        blink();
        if (b.t <= 0) {
          b.phase = 'dash';
          b.t = r.dashMs;
          sfx.dash();
        }
        return [0, 0];
      }
      case 'dash': {
        b.t -= dtMs;
        if (Math.random() < 0.5) this.effects.spark(e.x - b.dirX * e.radius, e.y + e.radius * 0.6, 0xd8c8a8, 1);
        // arrivé sur le joueur (ou fin de la charge) : frappe
        if (b.t <= 0 || Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.radius) {
          this.bossSlam(e, slamR, r.slamDamageMult);
          if (b.combo > 0) {
            // charge suivante, visée plus courte
            b.combo--;
            b.phase = 'aim';
            b.t = r.aimMs * 0.6;
          } else {
            b.phase = 'chase';
            b.nextMelee = now + r.meleeEveryMs / e.tempo;
          }
          return [0, 0];
        }
        const v = e.speed * r.dashSpeedMult * Math.max(0, sf);
        return [b.dirX * v, b.dirY * v];
      }
      case 'windup': {
        // cercle rouge qui se remplit autour du boss
        const k = 1 - Math.max(0, b.t) / r.aimMs;
        const sr = b.sr || slamR;
        this.fxBelow.fillStyle(0xff2a2a, 0.14).fillCircle(e.x, e.y, sr);
        this.fxBelow.fillStyle(0xff2a2a, 0.22).fillCircle(e.x, e.y, sr * k);
        dangerRing(this.fxBelow, e.x, e.y, sr, 0.8);
        b.t -= dtMs;
        blink();
        if (b.t <= 0) {
          this.bossSlam(e, sr, r.slamDamageMult);
          b.phase = 'chase';
          b.nextMelee = now + r.meleeEveryMs / e.tempo;
        }
        return [0, 0];
      }
      case 'cast': {
        b.t -= dtMs;
        blink();
        if (b.t <= 0) {
          const dmg = e.damage * r.zoneDamageMult;
          // bonus de zones venant de la difficulté (le rang a déjà ses propres nombres de cercles)
          const extra = Math.max(0, b.zoneBonus - r.zoneBonus);
          b.phase = 'chase';
          b.nextZone = now + r.zoneEveryMs / e.tempo;
          switch (b.kit?.zone ?? 'circles') {
            case 'ring':
              this.bossRing(e, dmg, b.zoneBonus);
              break;
            case 'rain':
              this.bossRain(e, dmg, b.zoneBonus);
              break;
            case 'cross':
              this.bossCross(e, dmg, b.zoneBonus);
              break;
            case 'nova':
              this.bossNova(e, (r.novaShots || 10) + b.zoneBonus * 4, r.novaSpeed || 160, e.damage * (r.novaDamageMult || 0.5));
              break;
            case 'line':
              this.bossLine(e, (r.lineCount ?? 6) + b.zoneBonus, dmg);
              break;
            case 'beam':
              this.startBeam(e);
              break;
            case 'vortex':
              this.startVortex(e);
              break;
            case 'summon':
              this.bossSummon(e, r.summonCount + b.zoneBonus);
              break;
            case 'cage':
              this.bossCage(e, dmg);
              break;
            default:
              this.bossZones(e, r.zoneCount + extra * 2, r.zoneRadius, r.zoneDelayMs, dmg);
          }
        }
        return [0, 0];
      }
      case 'signature': {
        // le boss se charge (étincelles de son type qui convergent), puis lance sa signature
        b.t -= dtMs;
        blink();
        const k = Math.max(0, b.t) / SIGNATURE_CHARGE;
        const color = this.bossColor(e);
        const power = b.enraged ? 4 : b.power;
        if (b.league) this.moves.seal(e, b.league, power, 1 - k);
        this.fxAbove.lineStyle(3, color, 0.8).strokeCircle(e.x, e.y, e.radius * (1.3 + 2 * k));
        this.fxAbove.lineStyle(2, 0xffffff, 0.6).strokeCircle(e.x, e.y, e.radius * (1.1 + 1.2 * k));
        if (Math.random() < 0.5) {
          const a = Math.random() * Math.PI * 2;
          this.effects.spark(e.x + Math.cos(a) * e.radius * 2.4 * k, e.y + Math.sin(a) * e.radius * 2.4 * k, color, 1);
        }
        if (b.t <= 0) {
          b.phase = 'chase';
          b.nextSignature = now + (r.signatureEveryMs ?? 11000) / e.tempo;
          if (b.league) {
            // Ligue : il reste concentré sur sa signature, ses autres attaques attendent qu'elle soit finie
            b.phase = 'channel';
            b.t = this.moves.start(e, b.league, power, r.zoneDamageMult);
            const free = now + b.t + 700;
            b.nextSignature += b.t;
            b.nextMelee = Math.max(b.nextMelee, free);
            b.nextZone = Math.max(b.nextZone, free + 500);
            b.nextNova = Math.max(b.nextNova, free + 1200);
            b.nextLine = Math.max(b.nextLine, free + 1900);
            this.effects.ring(e.x, e.y, b.league.color, e.radius * 3);
            this.vfx.flash(e.x, e.y, b.league.color, e.radius * 2.6);
          } else if (b.signature) this.bossSignature(e, b.signature.move, b.sigLevel);
        }
        return [0, 0];
      }
      case 'channel': {
        // signature de la Ligue en cours (game/BossMoves.ts)
        b.t -= dtMs;
        if (b.league) this.moves.seal(e, b.league, b.enraged ? 4 : b.power, Math.min(1, Math.max(0, b.t) / 250));
        if (b.t <= 0) b.phase = 'chase';
        return [0, 0];
      }
      case 'beam': {
        // rayon : éventail rouge annoncé, puis le rayon le balaie
        b.t -= dtMs;
        const sweep = b.bs || Math.PI * 0.55;
        const len = 520;
        const w = 26 + b.zoneBonus * 3;
        const color = this.bossColor(e);
        if (b.t > BEAM_FIRE) {
          blink();
          const k = 1 - (b.t - BEAM_FIRE) / BEAM_AIM;
          const a0 = b.ba - sweep / 2;
          this.fxBelow.fillStyle(0xff2a2a, 0.07 + 0.06 * k);
          this.fxBelow.slice(e.x, e.y, len, a0, a0 + sweep, false);
          this.fxBelow.fillPath();
          // l'éventail se remplit dans le sens du balayage : on voit de quel côté fuir
          this.fxBelow.fillStyle(0xff2a2a, 0.16);
          this.fxBelow.slice(e.x, e.y, len, a0, a0 + sweep * k, false);
          this.fxBelow.fillPath();
          this.fxBelow.lineStyle(3, 0xffd6cc, 0.95).lineBetween(e.x, e.y, e.x + Math.cos(a0) * len, e.y + Math.sin(a0) * len);
        } else {
          const u = 1 - Math.max(0, b.t) / BEAM_FIRE;
          const a = b.ba - sweep / 2 + sweep * u;
          const x2 = e.x + Math.cos(a) * len;
          const y2 = e.y + Math.sin(a) * len;
          this.fxAbove.lineStyle(w, color, 0.6).lineBetween(e.x, e.y, x2, y2);
          this.fxAbove.lineStyle(w * 0.45, 0xffffff, 0.85).lineBetween(e.x, e.y, x2, y2);
          if (Math.random() < 0.6) this.effects.spark(x2, y2, color, 2);
          if (p.invuln <= 0 && distToSegment(p.x, p.y, e.x, e.y, x2, y2) < w / 2 + p.radius * 0.6) this.hurtPlayer(Math.round(e.damage * 0.9));
        }
        if (b.t <= 0) b.phase = 'chase';
        return [0, 0];
      }
      case 'vortex': {
        // siphon : aspire le joueur vers le boss (on peut s'en sortir en courant), le cœur brûle, puis souffle final
        b.t -= dtMs;
        const R = 240;
        const core = e.radius + 24;
        const color = this.bossColor(e);
        this.fxBelow.fillStyle(color, 0.07).fillCircle(e.x, e.y, R);
        dangerRing(this.fxBelow, e.x, e.y, R, 0.5);
        for (let k = 0; k < 4; k++) {
          const f = (now / 650 + k / 4) % 1;
          const rr = R - (R - core) * f;
          this.fxBelow.lineStyle(4, color, 0.3 + 0.6 * f).strokeCircle(e.x, e.y, rr);
        }
        this.fxBelow.fillStyle(0xff2a2a, 0.22).fillCircle(e.x, e.y, core);
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < R && d > 1) {
          // l'aspiration reste à la moitié de la vitesse du joueur : en courant, on s'en sort toujours
          const pull = Math.min(95 * (1 - (d / R) * 0.4), p.stats.moveSpeed * 0.5);
          p.x += (dx / d) * pull * (dtMs / 1000);
          p.y += (dy / d) * pull * (dtMs / 1000);
        }
        b.vt -= dtMs;
        if (b.vt <= 0) {
          b.vt = 400;
          if (d < core + p.radius && p.invuln <= 0) this.hurtPlayer(Math.round(e.damage * 0.45));
        }
        // souffle final annoncé
        const burst = 115;
        if (b.t < 600) {
          const k = 1 - Math.max(0, b.t) / 600;
          this.fxBelow.fillStyle(0xff2a2a, 0.12).fillCircle(e.x, e.y, burst);
          this.fxBelow.fillStyle(0xff2a2a, 0.22).fillCircle(e.x, e.y, burst * k);
          dangerRing(this.fxBelow, e.x, e.y, burst, 0.8);
        }
        if (b.t <= 0) {
          b.phase = 'chase';
          this.bossSlam(e, burst, 0.9);
        }
        return [0, 0];
      }
      case 'leap': {
        // accroupi (clignote), puis bond en arc jusqu'au cercle rouge, et frappe à l'arrivée
        const k = 1 - Math.max(0, b.t) / (b.vt || LEAP_MS);
        // cercle d'arrivée : on a toujours le temps d'en sortir (bonds enchaînés plus courts compris)
        const R = Math.max(e.radius + 6, Math.min(slamR, this.reach(b.vt || LEAP_MS)));
        this.fxBelow.fillStyle(0xff2a2a, 0.14).fillCircle(b.tx, b.ty, R);
        this.fxBelow.fillStyle(0xff2a2a, 0.24).fillCircle(b.tx, b.ty, R * k);
        dangerRing(this.fxBelow, b.tx, b.ty, R, 0.8);
        b.t -= dtMs;
        if (k < LEAP_CROUCH) {
          blink();
          e.setScale(b.baseScale * (1 - 0.08 * Math.sin((k / LEAP_CROUCH) * Math.PI)), b.baseScale * (1 - 0.12 * Math.sin((k / LEAP_CROUCH) * Math.PI)));
        } else {
          const u = Math.min(1, (k - LEAP_CROUCH) / (1 - LEAP_CROUCH));
          e.x = b.sx + (b.tx - b.sx) * u;
          e.y = b.sy + (b.ty - b.sy) * u;
          e.setScale(b.baseScale * (1 + 0.35 * Math.sin(u * Math.PI)));
          // ombre au sol pendant le saut
          this.fxBelow.fillStyle(0x000000, 0.25).fillEllipse(e.x, e.y + e.radius * 0.8, e.radius * 2 * (1 - 0.3 * Math.sin(u * Math.PI)), e.radius * 0.7);
        }
        if (b.t <= 0) {
          e.setScale(b.baseScale);
          e.x = b.tx;
          e.y = b.ty;
          this.bossSlam(e, R, r.slamDamageMult);
          if (b.combo > 0) {
            // bond suivant (champions), plus court
            b.combo--;
            b.t = b.vt = LEAP_MS * 0.75;
            b.sx = e.x;
            b.sy = e.y;
            b.tx = p.x + p.facingX * (p.moving ? 30 : 0);
            b.ty = p.y + p.facingY * (p.moving ? 30 : 0);
          } else {
            b.phase = 'chase';
            b.nextMelee = now + r.meleeEveryMs / e.tempo;
          }
        }
        // pendant le saut, le boss ne touche pas le joueur
        e.kbx = e.kby = 0;
        return [0, 0];
      }
      case 'spin': {
        // tourbillon : fonce vers le joueur en tournant ; l'anneau fait mal au contact
        b.t -= dtMs;
        const R = e.radius * 1.7;
        const color = this.bossColor(e);
        e.setAngle(e.angle + dtMs * 1.1);
        this.fxBelow.lineStyle(4, color, 0.55 + 0.25 * Math.sin(now / 40)).strokeCircle(e.x, e.y, R);
        dangerRing(this.fxBelow, e.x, e.y, R * 0.8, 0.8);
        if (Math.random() < 0.6) this.effects.spark(e.x + Phaser.Math.Between(-R, R), e.y + Phaser.Math.Between(-R, R) * 0.5, color, 1);
        if (Math.hypot(p.x - e.x, p.y - e.y) < R + p.radius && p.invuln <= 0) this.hurtPlayer(Math.round(e.damage * 0.8));
        if (b.t <= 0) {
          e.setAngle(0);
          b.phase = 'chase';
          b.nextMelee = now + r.meleeEveryMs / e.tempo;
          return null;
        }
        // jamais plus rapide que le joueur : on peut toujours le distancer
        const v = Math.min(e.speed * 1.55, p.stats.moveSpeed * 0.85) * Math.max(0, sf);
        return [ux * v, uy * v];
      }
      case 'nova': {
        b.t -= dtMs;
        blink();
        if (b.t <= 0) {
          b.phase = 'chase';
          b.nextNova = now + r.novaEveryMs / e.tempo;
          const waves = r.novaWaves ?? 1;
          for (let w = 0; w < waves; w++) {
            this.time.delayedCall(w * 380, () => e.active && this.bossNova(e, r.novaShots, r.novaSpeed, e.damage * r.novaDamageMult));
          }
        }
        return [0, 0];
      }
      case 'line': {
        b.t -= dtMs;
        blink();
        if (b.t <= 0) {
          b.phase = 'chase';
          b.nextLine = now + (r.lineEveryMs ?? 7000) / e.tempo;
          this.bossLine(e, r.lineCount ?? 8, e.damage * r.zoneDamageMult);
        }
        return [0, 0];
      }
    }
    return null;
  }

  /** Frappe au sol du boss : touche le joueur s'il est dans le cercle. */
  bossSlam(e: Enemy, radius: number, damageMult: number): void {
    const p = this.player;
    const color = this.bossColor(e);
    playFx(this, 'fx_explosion', e.x, e.y + e.radius * 0.3, { tint: color, scale: radius / 14, depth: e.y + 1 });
    this.effects.ring(e.x, e.y, 0xffffff, radius);
    this.effects.burst(e.x, e.y + e.radius * 0.5, 0xd8c8a8, 24);
    // tremblements des boss : légers, pour garder l'écran lisible
    this.effects.shake(0.003, 120);
    sfx.boom(true);
    if (Math.hypot(p.x - e.x, p.y - e.y) < radius + p.radius && p.invuln <= 0) this.hurtPlayer(Math.round(e.damage * damageMult));
  }

  /** Zones au sol autour du joueur : cercles rouges qui se remplissent, puis explosent. */
  private bossZones(e: Enemy, count: number, radius: number, delayMs: number, damage: number): void {
    const color = this.bossColor(e);
    for (let i = 0; i < count; i++) {
      // la 1re vise le joueur, les autres l'entourent (là où il risque d'aller)
      const a = Math.random() * Math.PI * 2;
      const d = i === 0 ? 0 : radius * Phaser.Math.FloatBetween(1.2, 2.6);
      const lead = i === 0 ? 0 : 40;
      const at = this.lead(lead);
      this.addZone(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, radius, delayMs + i * 90, damage, color, e.brain?.league?.look);
    }
    this.effects.ring(e.x, e.y, color, e.radius * 2, false);
    sfx.charge(0.5, 700);
  }

  /** Zone au sol (cercle qui se remplit puis explose) ; `look` : décor d'impact des boss de la Ligue. */
  addZone(x: number, y: number, r: number, delay: number, damage: number, color: number, look?: ImpactLook): void {
    this.zones.push({ x, y, r, t: delay, total: delay, damage: Math.max(1, Math.round(damage)), color, look });
  }

  /** Anneau de cercles autour du joueur, avec une seule sortie. */
  private bossRing(e: Enemy, damage: number, bonus = 0): void {
    const p = this.player;
    const color = this.bossColor(e);
    const n = 10 + bonus * 2;
    const gap = Math.floor(Math.random() * n);
    const off = Math.random() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      if (k === gap) continue;
      const a = off + (k / n) * Math.PI * 2;
      this.addZone(p.x + Math.cos(a) * (92 + bonus * 6), p.y + Math.sin(a) * (92 + bonus * 6), 32, 1250, damage, color, e.brain?.league?.look);
    }
    this.effects.ring(e.x, e.y, color, e.radius * 2, false);
    sfx.charge(0.5, 700);
  }

  /** Pluie de petits cercles qui tombent les uns après les autres autour du joueur. */
  private bossRain(e: Enemy, damage: number, bonus = 0): void {
    const p = this.player;
    const color = this.bossColor(e);
    for (let k = 0; k < 9 + bonus * 3; k++) {
      const a = Math.random() * Math.PI * 2;
      const d = k === 0 ? 0 : Phaser.Math.Between(30, 190);
      this.addZone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 28, 900 + k * 140, damage, color, e.brain?.league?.look);
    }
    this.effects.ring(e.x, e.y, color, e.radius * 2, false);
    sfx.charge(0.5, 700);
  }

  /** Croix d'explosions centrée sur le joueur, qui s'étend vers l'extérieur. */
  private bossCross(e: Enemy, damage: number, bonus = 0): void {
    const p = this.player;
    const color = this.bossColor(e);
    const diag = Math.random() < 0.5 ? Math.PI / 4 : 0;
    this.addZone(p.x, p.y, 30, 1000, damage, color, e.brain?.league?.look);
    for (let arm = 0; arm < 4; arm++) {
      const a = diag + (arm * Math.PI) / 2;
      for (let i = 1; i <= 4 + bonus; i++) this.addZone(p.x + Math.cos(a) * 54 * i, p.y + Math.sin(a) * 54 * i, 28, 1000 + i * 120, damage, color, e.brain?.league?.look);
    }
    this.effects.ring(e.x, e.y, color, e.radius * 2, false);
    sfx.charge(0.5, 800);
  }

  /** Ligne d'explosions qui part du boss et avance vers le joueur (puis le dépasse). */
  private bossLine(e: Enemy, count: number, damage: number): void {
    const p = this.player;
    const color = this.bossColor(e);
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    const step = 52;
    for (let i = 1; i <= count; i++) {
      for (const side of [-0.35, 0, 0.35]) {
        // trois lignes en éventail
        const aa = a + side;
        const delay = 700 + i * 110;
        this.addZone(e.x + Math.cos(aa) * step * i, e.y + Math.sin(aa) * step * i, 34, delay, damage, color, e.brain?.league?.look);
      }
    }
    this.effects.ring(e.x, e.y, color, e.radius * 2.4, false);
    sfx.charge(0.6, 900);
  }

  /** Rayon : visé sur le joueur, il balaie un éventail autour de cette direction. */
  private startBeam(e: Enemy): void {
    const b = e.brain!;
    b.phase = 'beam';
    b.ba = Math.atan2(this.player.y - e.y, this.player.x - e.x);
    b.t = BEAM_AIM + BEAM_FIRE;
    // éventail assez étroit pour qu'on ait le temps d'en sortir du côté où le rayon finit
    const full = Math.PI * 0.55;
    const d = Math.hypot(this.player.x - e.x, this.player.y - e.y);
    const room = this.reach(BEAM_AIM + BEAM_FIRE) - 13 - b.zoneBonus * 1.5 - this.player.radius;
    b.bs = d * Math.sin(full / 2) <= room ? full : Math.max(0.35, 2 * Math.asin(Math.max(0, room) / Math.max(1, d)));
    sfx.charge(0.9, 1400);
  }

  /** Siphon : aspiration vers le boss, puis souffle. */
  private startVortex(e: Enemy): void {
    const b = e.brain!;
    b.phase = 'vortex';
    b.t = VORTEX_MS;
    b.vt = 400;
    sfx.charge(1, 900);
  }

  /** Renforts : des Pokémon sauvages de la carte apparaissent en cercle autour du joueur. */
  private bossSummon(e: Enemy, count: number): void {
    const p = this.player;
    const color = this.bossColor(e);
    this.spawner.summon(p.x, p.y, count, 175, (x, y) => {
      this.effects.ring(x, y, color, 26);
      this.effects.burst(x, y, color, 10);
    });
    this.effects.ring(e.x, e.y, color, e.radius * 2.6, false);
    sfx.bossAlarm(false);
  }

  /**
   * Cage : anneaux d'explosions centrés sur le joueur, du plus grand au plus petit, avec une sortie alignée.
   * On s'en sort par la sortie, ou en restant entre deux anneaux.
   */
  private bossCage(e: Enemy, damage: number): void {
    const p = this.player;
    const color = this.bossColor(e);
    const gap = Math.random() * Math.PI * 2;
    // anneaux espacés : une bande sûre d'environ 28 px entre deux anneaux, et une sortie de deux cercles, alignée
    [230, 150, 70].forEach((R, i) => {
      const n = Math.max(6, Math.round((Math.PI * 2 * R) / 58));
      for (let k = 1; k < n - 1; k++) {
        const a = gap + (k / n) * Math.PI * 2;
        this.addZone(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, 26, 1300 + i * 400, damage, color, e.brain?.league?.look);
      }
    });
    this.effects.ring(e.x, e.y, color, e.radius * 2.4, false);
    sfx.charge(0.7, 900);
  }

  // ---------------------------------------------------------------- attaques signature (boss de l'Aventure)

  /** Lance l'attaque signature d'un boss ; `level` : 0 boss d'étape, 1 boss du milieu, 2 boss de fin de monde. */
  private bossSignature(e: Enemy, move: BossSignatureMove, level: number): void {
    const r = BOSSES[e.rank as BossRankId];
    const dmg = e.damage * r.zoneDamageMult;
    const color = this.bossColor(e);
    const live = () => e.active && !this.over;
    this.effects.ring(e.x, e.y, color, e.radius * 3);
    switch (move) {
      case 'meteor': {
        // météores l'un après l'autre sur le joueur (là où il va) ; fin de monde : un gros pour finir
        const n = 4 + level * 2;
        const every = 380 - level * 40;
        for (let i = 0; i < n; i++) this.time.delayedCall(i * every, () => live() && this.meteor(this.lead(60), 46 + level * 6, 950, dmg, color));
        if (level >= 2) this.time.delayedCall(n * every + 250, () => live() && this.meteor({ x: this.player.x, y: this.player.y }, 96, 1300, dmg * 1.3, color));
        break;
      }
      case 'spiral': {
        // bras de projectiles qui tournent autour du boss ; fin de monde : bras alternés en sens inverse
        const arms = 2 + level;
        const shots = Math.round((1800 + level * 300) / 110);
        const base = Math.random() * Math.PI * 2;
        let i = 0;
        this.time.addEvent({
          delay: 110,
          repeat: shots - 1,
          callback: () => {
            if (!live()) return;
            for (let k = 0; k < arms; k++) {
              const dir = level >= 2 && k % 2 ? -1 : 1;
              const a = base + (k / arms) * Math.PI * 2 + dir * i * 0.21;
              (this.shots.get() as EnemyShot | null)?.fire(e.x, e.y, Math.cos(a) * (150 + level * 10), Math.sin(a) * (150 + level * 10), Math.max(1, Math.round(e.damage * 0.45)), color);
            }
            if (i % 4 === 0) sfx.boom(false);
            i++;
          },
        });
        break;
      }
      case 'shockwave': {
        this.bossWaves(e, 1 + level, dmg * 1.1, color);
        break;
      }
      case 'tornado': {
        this.bossTornadoes(e, 1 + level, 30 + level * 4, 4500 + level * 500, dmg * 0.6, color);
        break;
      }
      case 'homing': {
        this.bossOrbs(e, 3 + level * 2, Math.min(105 + level * 10, this.player.stats.moveSpeed * 0.8), color);
        break;
      }
      case 'grid': {
        // lignes d'explosions qui quadrillent le terrain autour du joueur, une brèche par ligne
        const p = this.player;
        const lines = 2 + level;
        const tilt = Math.random() < 0.5 ? 0 : Math.PI / 4;
        for (let l = 0; l < lines; l++) {
          const a = tilt + (l % 2 ? Math.PI / 2 : 0);
          const off = l < 2 ? 0 : (l % 2 ? 1 : -1) * 110;
          const nx = -Math.sin(a);
          const ny = Math.cos(a);
          const steps = 14;
          const gap = Phaser.Math.Between(2, steps - 4);
          for (let s = 0; s < steps; s++) {
            if (s === gap || s === gap + 1) continue;
            const d = (s - (steps - 1) / 2) * 46;
            this.addZone(p.x + Math.cos(a) * d + nx * off, p.y + Math.sin(a) * d + ny * off, 24, 1300 + l * 250, dmg, color, e.brain?.league?.look);
          }
        }
        sfx.charge(0.7, 900);
        break;
      }
    }
  }

  /**
   * Ondes de choc qui s'élargissent depuis le boss, chacune avec une brèche qu'on a toujours le temps d'atteindre :
   * la 1re juste à côté du joueur, les suivantes décalées depuis la brèche d'avant (là où le joueur vient de passer).
   */
  bossWaves(e: Enemy, waves: number, damage: number, color: number): void {
    const uid = e.uid;
    const phase2 = e.brain?.enraged;
    let prev = 0;
    for (let w = 0; w < waves; w++) {
      this.time.delayedCall(w * 950, () => {
        // boss vaincu, ou passé en phase 2 entre-temps
        if (!e.active || e.uid !== uid || e.brain?.enraged !== phase2 || this.over) return;
        const d = Math.max(1, Math.hypot(this.player.x - e.x, this.player.y - e.y));
        const side = Math.random() < 0.5 ? -1 : 1;
        let a: number;
        if (w === 0) {
          const toPlayer = Math.atan2(this.player.y - e.y, this.player.x - e.x);
          const lateral = Math.min(this.reach((Math.max(0, d - e.radius) / WAVE_SPEED) * 1000), 90);
          a = toPlayer + side * Math.max(0, WAVE_GAP - 0.2 + Math.min(0.9, lateral / d));
        } else {
          // entre deux ondes, 950 ms pour se décaler (moins si le joueur est tout près du boss)
          const time = Math.min(950, (Math.max(0, d - e.radius) / WAVE_SPEED) * 1000);
          a = prev + side * Math.min(1, Math.min(this.reach(time), 90) / d);
        }
        prev = a;
        this.hazards.push({ kind: 'wave', x: e.x, y: e.y, vx: 0, vy: 0, r: e.radius, life: 4000, damage: Math.round(damage), color, a, cd: 0, speed: WAVE_SPEED, hit: false });
        // frappe au sol seulement à la 1re onde (annoncée par la charge du boss) ; ensuite, juste l'effet
        if (w === 0) this.bossSlam(e, e.radius * 1.4, 0.6);
        else {
          this.effects.ring(e.x, e.y, color, e.radius * 1.6);
          sfx.boom(false);
        }
      });
    }
  }

  /** Tornades plus lentes que le joueur, qui le poursuivent quelques secondes. */
  bossTornadoes(e: Enemy, n: number, r: number, life: number, damage: number, color: number): void {
    const off = Math.random() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const a = off + (k / n) * Math.PI * 2;
      const x = e.x + Math.cos(a) * e.radius * 1.5;
      const y = e.y + Math.sin(a) * e.radius * 1.5;
      const sprite = this.add.image(x, y, fxPalette(this, 'fx_gale', color), 2).setScale(r / 13).setOrigin(0.5, 0.86);
      this.hazards.push({ kind: 'tornado', x, y, vx: 0, vy: 0, r, life, damage: Math.round(damage), color, a, cd: 300 + k * 200, speed: this.player.stats.moveSpeed * 0.62, hit: false, sprite });
    }
    sfx.dash();
  }

  /** Orbes lents à tête chercheuse, lancés en éventail dans le dos du boss ; `texture` : dessin (boss de la Ligue). */
  bossOrbs(e: Enemy, n: number, speed: number, color: number, texture?: string): void {
    const toPlayer = Math.atan2(this.player.y - e.y, this.player.x - e.x);
    for (let k = 0; k < n; k++) {
      const a = toPlayer + Math.PI + (k - (n - 1) / 2) * 0.5;
      const sprite = this.add.image(e.x, e.y, texture ?? foeShot(this, color)).setScale(2.7).setDepth(1e7 - 20);
      this.hazards.push({ kind: 'orb', x: e.x, y: e.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 10, life: 4200, damage: Math.round(e.damage * 0.5), color, a, cd: 0, speed, hit: false, sprite });
    }
    sfx.boom(false);
  }

  /** Partie finie : plus aucune attaque de boss ne se lance. */
  get over(): boolean {
    return this.won || this.dead;
  }

  /** Couleur des attaques d'un boss : la sienne (Ligue), sinon celle de son type. */
  private bossColor(e: Enemy): number {
    return e.brain?.league?.color ?? TYPES[e.types[0]].color;
  }

  /** Enlève toutes les attaques de boss en cours. */
  private clearBossAttacks(): void {
    this.zones = [];
    for (const h of this.hazards) h.sprite?.destroy();
    this.hazards = [];
    for (const s of this.shots.getChildren() as EnemyShot[]) if (s.active) s.kill();
    this.moves.clear();
  }

  /** Phase 2 d'un Maître de la Ligue : l'arène se vide, il se transforme, puis lance aussitôt sa signature renforcée. */
  private masterPhase2(e: Enemy, now: number): void {
    const b = e.brain!;
    const { color, accent } = b.league!;
    this.clearBossAttacks();
    e.setScale(b.baseScale).setAngle(0).setAlpha(1);
    e.tempo *= MASTER_PHASE2.tempo;
    b.phase = 'channel';
    b.t = 1100;
    b.combo = 0;
    b.nextSignature = now + 1100;
    for (let k = 0; k < 4; k++) this.time.delayedCall(k * 220, () => e.active && this.vfx.ring(e.x, e.y, k % 2 ? accent : color, e.radius * (3 + k * 1.6), 520, 6));
    this.vfx.flash(e.x, e.y, color, 170, 500);
    this.effects.burst(e.x, e.y, accent, 40);
    this.effects.shake(0.006, 320);
    this.events.emit('boss-phase2', e);
  }

  /** Aura des Maîtres en phase 2 : anneaux de lumière qui tournent et éclats qui montent. */
  private masterAura(e: Enemy, now: number): void {
    if (this.moves.airborne(e)) return;
    const { color, accent } = e.brain!.league!;
    const y = e.y + e.radius * 0.45;
    const R = e.radius * 1.5;
    this.fxBelow.fillStyle(color, 0.2 + 0.08 * Math.sin(now / 90)).fillEllipse(e.x, y, R * 2.3, R * 1.25);
    for (let k = 0; k < 3; k++) {
      const a = now / 260 + (k * Math.PI * 2) / 3;
      this.fxAbove.fillStyle(k % 2 ? 0xffffff : accent, 0.85);
      for (let i = 0; i < 7; i++) {
        const t = a - i * 0.13;
        const s = 7 - i;
        this.fxAbove.fillRect(e.x + Math.cos(t) * R - s / 2, y - e.radius * 0.35 + Math.sin(t) * R * 0.45 - s / 2, s, s);
      }
    }
    if (Math.random() < 0.35) this.effects.spark(e.x + Phaser.Math.Between(-R, R), y, Math.random() < 0.5 ? color : accent, 1);
  }

  /** Assombrit doucement le sol pendant les signatures de la Ligue. */
  private updateVeil(dt: number): void {
    let want = 0;
    if (this.adventure?.league) {
      for (const e of this.enemies.getChildren() as Enemy[]) {
        const b = e.active ? e.brain : null;
        if (b?.league && (b.phase === 'signature' || b.phase === 'channel')) want = Math.max(want, b.power === 1 ? 0.22 : 0.38);
      }
    }
    const a = this.veil.alpha + (want - this.veil.alpha) * Math.min(1, dt * 6);
    this.veil.setAlpha(a).setVisible(a > 0.01);
  }

  /** Nom de la signature d'un boss de la Ligue : au-dessus de lui (garde), en bandeau à l'écran (champion). */
  private announceLeagueMove(e: Enemy): void {
    const { name } = e.brain!.league!;
    if (e.brain!.power === 1) this.announceBossMove(e, name);
    else this.events.emit('boss-move', e, name);
  }

  /**
   * Distance que le joueur a le temps de parcourir en `ms`, avec de la marge (65 % de sa vitesse) :
   * sert à garder toutes les attaques des boss esquivables, même avec un Pokémon lent.
   */
  reach(ms: number): number {
    return this.player.stats.moveSpeed * (ms / 1000) * 0.65;
  }

  /** Position où le joueur va (un peu devant lui s'il bouge). */
  lead(dist: number): { x: number; y: number } {
    const p = this.player;
    const k = p.moving ? dist : 0;
    return { x: p.x + p.facingX * k, y: p.y + p.facingY * k };
  }

  /** Météore : grosse ombre au sol, une boule de la couleur du boss tombe dessus et explose. */
  private meteor(at: { x: number; y: number }, radius: number, delay: number, damage: number, color: number): void {
    this.addZone(at.x, at.y, radius, delay, damage, color);
    const rock = this.add.image(at.x + 90, at.y - 340, 'vfx_glow').setTint(color).setScale(radius / 22).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 5);
    this.tweens.add({ targets: rock, x: at.x, y: at.y, duration: delay, ease: 'Quad.easeIn', onComplete: () => rock.destroy() });
  }

  /** Avance les dangers mobiles des signatures : dessin, déplacement, dégâts. */
  private updateHazards(dtMs: number): void {
    if (!this.hazards.length) return;
    const p = this.player;
    const dt = dtMs / 1000;
    this.hazards = this.hazards.filter((h) => {
      const on = this.stepHazard(h, p, dt, dtMs);
      if (!on) h.sprite?.destroy();
      return on;
    });
  }

  private stepHazard(h: Hazard, p: Player, dt: number, dtMs: number): boolean {
    {
      h.life -= dtMs;
      if (h.life <= 0) return false;
      switch (h.kind) {
        case 'wave': {
          // anneau qui grandit ; la brèche (WAVE_GAP de chaque côté) laisse passer
          h.r += h.speed * dt;
          const half = WAVE_GAP;
          const fade = Math.min(1, h.life / 400);
          this.fxBelow.lineStyle(18, h.color, 0.35 * fade);
          this.fxBelow.beginPath().arc(h.x, h.y, h.r, h.a + half, h.a + Math.PI * 2 - half, false).strokePath();
          for (const [w, c, al] of [[8, 0x14040a, 0.75], [4, 0xffe0d8, 1]] as const) {
            this.fxBelow.lineStyle(w, c, al * fade);
            this.fxBelow.beginPath().arc(h.x, h.y, h.r, h.a + half, h.a + Math.PI * 2 - half, false).strokePath();
          }
          this.fxBelow.lineStyle(2, 0xff5a5a, 0.9 * fade);
          this.fxBelow.beginPath().arc(h.x, h.y, h.r, h.a + half, h.a + Math.PI * 2 - half, false).strokePath();
          const d = Math.hypot(p.x - h.x, p.y - h.y);
          const da = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(p.y - h.y, p.x - h.x) - h.a));
          // un peu de tolérance au bord de la brèche (le centre du joueur suffit à passer)
          if (!h.hit && Math.abs(d - h.r) < 9 + p.radius * 0.6 && da > half + (p.radius * 0.5) / Math.max(1, d) && p.invuln <= 0) {
            h.hit = true;
            this.hurtPlayer(h.damage);
          }
          return h.r < 620;
        }
        case 'tornado': {
          // tourne vers le joueur (virage limité), plus lente que lui
          const want = Math.atan2(p.y - h.y, p.x - h.x);
          h.a += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - h.a), -2.2 * dt, 2.2 * dt);
          h.x += Math.cos(h.a) * h.speed * dt;
          h.y += Math.sin(h.a) * h.speed * dt;
          const spin = this.clock / 90;
          const fade = Math.min(1, h.life / 400);
          if (h.sprite) {
            // trombe dessinée : tourne sur les images pleines de la planche
            h.sprite.setFrame(TORNADO_FRAMES[Math.floor(this.clock / 80 + h.a) % TORNADO_FRAMES.length] ?? 2);
            h.sprite.setPosition(h.x, h.y + h.r * 0.35).setDepth(h.y + h.r * 0.35).setAlpha(fade).setScale((h.r / 13) * (1 + 0.05 * Math.sin(spin * 2)));
            this.fxBelow.fillStyle(h.color, 0.22 * fade).fillEllipse(h.x, h.y + h.r * 0.3, h.r * 2.3, h.r * 0.95);
          } else for (let k = 0; k < 3; k++) {
            const rr = h.r * (1 - k * 0.28);
            this.fxAbove.lineStyle(4 - k, k ? 0xffffff : h.color, (0.75 - k * 0.15) * fade);
            this.fxAbove.beginPath().arc(h.x, h.y - k * 7, rr, spin + k, spin + k + Math.PI * 1.4, false).strokePath();
          }
          this.fxBelow.fillStyle(0xff2a2a, 0.18 * fade).fillCircle(h.x, h.y, h.r);
          if (Math.random() < 0.3) this.effects.spark(h.x + Phaser.Math.Between(-h.r, h.r), h.y + Phaser.Math.Between(-h.r, h.r) * 0.5, h.color, 1);
          h.cd -= dtMs;
          if (h.cd <= 0 && Math.hypot(p.x - h.x, p.y - h.y) < h.r + p.radius * 0.6 && p.invuln <= 0) {
            h.cd = 600;
            this.hurtPlayer(h.damage);
          }
          return true;
        }
        case 'orb': {
          // tête chercheuse : vire doucement vers le joueur
          const want = Math.atan2(p.y - h.y, p.x - h.x);
          const cur = Math.atan2(h.vy, h.vx);
          const a = cur + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - cur), -2.6 * dt, 2.6 * dt);
          h.vx = Math.cos(a) * h.speed;
          h.vy = Math.sin(a) * h.speed;
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          const pulse = 1 + 0.15 * Math.sin(this.clock / 80 + h.a * 5);
          this.fxAbove.fillStyle(h.color, 0.35).fillCircle(h.x, h.y, h.r * 1.8 * pulse);
          if (h.sprite) h.sprite.setPosition(h.x, h.y).setRotation(a).setScale(2.7 * pulse);
          else {
            this.fxAbove.fillStyle(h.color, 0.9).fillCircle(h.x, h.y, h.r * pulse);
            this.fxAbove.fillStyle(0xffffff, 0.9).fillCircle(h.x, h.y, h.r * 0.45);
          }
          if (Math.hypot(p.x - h.x, p.y - h.y) < h.r + p.radius * 0.7) {
            if (p.invuln <= 0) this.hurtPlayer(h.damage);
            this.effects.burst(h.x, h.y, h.color, 8);
            return false;
          }
          return true;
        }
      }
      return false;
    }
  }

  /** Nom d'une attaque spéciale affiché au-dessus du boss. */
  private announceBossMove(e: Enemy, name: string): void {
    const t = label(this, e.x, e.y - e.radius - 26, `${name.toUpperCase()} !`, 15, '#ffcb05', { stroke: '#10121a', strokeThickness: 5 }).setOrigin(0.5).setDepth(1e7 - 2);
    this.tweens.add({ targets: t, y: t.y - 26, alpha: 0, delay: 700, duration: 600, onComplete: () => t.destroy() });
  }

  /** Avance les zones au sol des boss : dessin, puis explosion. */
  private updateZones(dtMs: number): void {
    const p = this.player;
    const g = this.fxBelow;
    this.zones = this.zones.filter((z) => {
      z.t -= dtMs;
      if (z.t > 0) {
        const k = 1 - z.t / z.total;
        g.fillStyle(0xff2a2a, 0.12).fillCircle(z.x, z.y, z.r);
        g.fillStyle(0xff2a2a, 0.25).fillCircle(z.x, z.y, z.r * k);
        dangerRing(g, z.x, z.y, z.r, 0.6 + 0.4 * Math.sin(z.t / 60));
        return true;
      }
      if (z.look) bossImpact(this, z.look, z.x, z.y, z.r, z.color);
      else foeImpact(this, z.x, z.y, z.r, z.color);
      this.effects.ring(z.x, z.y, z.color, z.r, false);
      this.effects.shake(0.0015, 70);
      if (Math.hypot(p.x - z.x, p.y - z.y) < z.r + p.radius * 0.5 && p.invuln <= 0) this.hurtPlayer(z.damage);
      return false;
    });
  }

  /** Onde de projectiles en cercle autour du boss. */
  private bossNova(e: Enemy, n: number, speed: number, damage: number): void {
    const color = this.bossColor(e);
    const league = e.brain?.league;
    const off = Math.random() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const a = off + (k / n) * Math.PI * 2;
      (this.shots.get() as EnemyShot | null)?.fire(e.x, e.y, Math.cos(a) * speed, Math.sin(a) * speed, Math.max(1, Math.round(damage)), 0xffffff, league ? bossShot(this, league) : foeShot(this, color));
    }
    this.effects.ring(e.x, e.y, color, e.radius * 3);
    this.effects.shake(0.002, 90);
    sfx.boom(false);
  }

  private updateShots(dt: number): void {
    const p = this.player;
    const r2 = (p.radius + 7) ** 2;
    for (const s of this.shots.getChildren() as EnemyShot[]) {
      if (!s.active) continue;
      s.step(dt, p);
      if (s.life <= 0) {
        s.kill();
        continue;
      }
      if ((s.x - p.x) ** 2 + (s.y - p.y) ** 2 < r2) {
        if (p.invuln <= 0) this.hurtPlayer(s.damage);
        s.kill();
      }
    }
  }

  /** Flèches au bord de l'écran vers les boss et les coffres qui ne sont pas visibles. */
  private drawIndicators(): void {
    const g = this.indicators.clear();
    const v = this.viewRect;
    const { width, height } = this.play;
    const cx = width / 2;
    const cy = height / 2;
    const arrow = (tx: number, ty: number, color: number, size: number) => {
      if (v.contains(tx, ty)) return;
      const dx = tx - (v.x + v.width / 2);
      const dy = ty - (v.y + v.height / 2);
      const m = 26;
      const k = Math.min((cx - m) / Math.max(1e-6, Math.abs(dx)), (cy - m) / Math.max(1e-6, Math.abs(dy)));
      const x = cx + dx * k;
      const y = cy + dy * k;
      const a = Math.atan2(dy, dx);
      const pt = (r: number, da: number) => ({ x: x + Math.cos(a + da) * r, y: y + Math.sin(a + da) * r });
      const tri = [pt(size, 0), pt(size * 0.8, 2.5), pt(size * 0.8, -2.5)];
      g.fillStyle(UI.ink).fillTriangle(tri[0].x, tri[0].y, tri[1].x, tri[1].y, tri[2].x, tri[2].y);
      const tri2 = [pt(size - 3, 0), pt(size * 0.8 - 3, 2.5), pt(size * 0.8 - 3, -2.5)];
      g.fillStyle(color).fillTriangle(tri2[0].x, tri2[0].y, tri2[1].x, tri2[1].y, tri2[2].x, tri2[2].y);
    };
    for (const e of this.enemies.getChildren() as Enemy[]) if (e.active && e.boss) arrow(e.x, e.y, e.rank === 'boss' ? 0xff3355 : 0xff9a3c, e.rank === 'boss' ? 16 : 13);
    for (const c of this.specials.getChildren() as Pickup[]) if (c.active && c.kind === 'chest') arrow(c.x, c.y, 0xffcb05, 11);
  }

  /** Ambiance de la carte : particules qui flottent à l'écran et légère teinte. */
  private ash: Phaser.GameObjects.TileSprite[] = [];
  private createAmbient(): void {
    const { width, height } = this.play;
    const zone = (x: number, y: number, w: number, h: number) => ({ type: 'random' as const, source: new Phaser.Geom.Rectangle(x, y, w, h) as Phaser.Types.GameObjects.Particles.RandomZoneSource });
    let cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;
    let overlay: [number, number] | null = null;
    // second émetteur (étoiles filantes de la Chute Météore)
    let extra: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig | null = null;
    switch (this.map.ambient) {
      case 'sable':
        cfg = { emitZone: zone(-60, 0, 40, height), speedX: { min: 260, max: 400 }, speedY: { min: -8, max: 24 }, lifespan: 3200, frequency: 28, scaleX: { min: 2, max: 3.5 }, scaleY: 0.6, alpha: { start: 0.55, end: 0 }, tint: [0xf4e2b0, 0xe2c27a, 0xffffff] };
        overlay = [0xffc060, 0.05];
        break;
      case 'poussiere':
        cfg = { emitZone: zone(0, 0, width, height), speedX: { min: 6, max: 30 }, speedY: { min: 4, max: 18 }, lifespan: 4000, frequency: 140, scale: { min: 0.8, max: 1.6 }, alpha: { start: 0, end: 0.5, ease: 'Sine.easeInOut' }, tint: [0xd8d0c8, 0xb8aea4] };
        break;
      case 'braises':
        cfg = { emitZone: zone(0, height * 0.3, width, height * 0.8), speedX: { min: -24, max: 24 }, speedY: { min: -120, max: -40 }, lifespan: 3200, frequency: 45, scale: { start: 1.6, end: 0.2 }, alpha: { start: 1, end: 0 }, tint: [0xff7a1a, 0xffc04a, 0xff3d00] };
        overlay = [0xff3300, 0.06];
        break;
      case 'etincelles':
        cfg = { emitZone: zone(0, 0, width, height), speedX: { min: -30, max: 30 }, speedY: { min: -30, max: 30 }, lifespan: { min: 150, max: 450 }, frequency: 70, quantity: 2, scale: { start: 1.6, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xfff59d, 0xffffff, 0x81d4fa] };
        overlay = [0x2040a0, 0.05];
        break;
      case 'brume':
        cfg = { emitZone: zone(-80, 0, width + 80, height), speedX: { min: 8, max: 24 }, speedY: { min: -4, max: 4 }, lifespan: 7000, frequency: 260, scale: { min: 3, max: 6 }, alpha: { start: 0, end: 0.1, ease: 'Sine.easeInOut' }, tint: [0xb39ddb, 0xd1c4e9] };
        overlay = [0x6040a0, 0.06];
        break;
      case 'cristaux':
        cfg = { emitZone: zone(0, 0, width, height), speedX: { min: -6, max: 6 }, speedY: { min: -22, max: -8 }, lifespan: 3200, frequency: 120, scale: { start: 1.4, end: 0.4 }, alpha: { start: 0, end: 0.8, ease: 'Sine.easeInOut' }, tint: [0x4dd0e1, 0xb2ebf2, 0xb39ddb] };
        overlay = [0x2060c0, 0.05];
        break;
      case 'bulles':
        cfg = { emitZone: zone(0, 0, width, height), speedX: { min: -8, max: 8 }, speedY: { min: -40, max: -16 }, lifespan: 2600, frequency: 90, scale: { start: 0.8, end: 1.6 }, alpha: { start: 0.5, end: 0 }, tint: [0xeaffff, 0xbfeff0] };
        overlay = [0x2060ff, 0.04];
        break;
      case 'neige':
        cfg = { emitZone: zone(-40, -20, width + 80, 20), speedX: { min: -20, max: 20 }, speedY: { min: 30, max: 70 }, lifespan: 9000, frequency: 40, scale: { min: 1, max: 2 }, alpha: { start: 0.9, end: 0.4 }, tint: [0xffffff, 0xe0f4ff] };
        overlay = [0x80c0ff, 0.05];
        break;
      case 'paillettes':
        cfg = { emitZone: zone(0, 0, width, height), speedX: { min: -6, max: 6 }, speedY: { min: -20, max: -6 }, lifespan: 2400, frequency: 60, scale: { start: 1.4, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xffcb05, 0xfff3b0, 0xff9ad8] };
        overlay = [0xffc040, 0.04];
        break;
      case 'lucioles':
        cfg = { emitZone: zone(0, 0, width, height), speedX: { min: -14, max: 14 }, speedY: { min: -12, max: 8 }, lifespan: 3600, frequency: 150, scale: { min: 1.2, max: 1.8 }, alpha: { start: 0, end: 1, ease: 'Sine.easeInOut' }, tint: [0xd8ff6a, 0xfff36a, 0xa8ff8a] };
        overlay = [0x003010, 0.07];
        break;
      case 'embruns':
        cfg = { emitZone: zone(-40, 0, 30, height), speedX: { min: 140, max: 240 }, speedY: { min: -14, max: 14 }, lifespan: 3600, frequency: 45, scale: { min: 1, max: 2.2 }, alpha: { start: 0.65, end: 0 }, tint: [0xffffff, 0xd8f6ff] };
        overlay = [0x2080c0, 0.04];
        break;
      case 'cendres':
        cfg = { emitZone: zone(-40, -20, width + 80, 20), speedX: { min: -16, max: 16 }, speedY: { min: 22, max: 50 }, lifespan: 10000, frequency: 38, scale: { min: 1, max: 2 }, alpha: { start: 0.85, end: 0.3 }, tint: [0x9a9490, 0xc8c2bc, 0x6a6460] };
        overlay = [0x803010, 0.04];
        break;
      case 'vent':
        cfg = { emitZone: zone(-60, 0, 40, height), speedX: { min: 420, max: 580 }, speedY: { min: -6, max: 14 }, lifespan: 2200, frequency: 55, scaleX: { min: 4, max: 6 }, scaleY: 0.4, alpha: { start: 0.35, end: 0 }, tint: [0xffffff, 0xdfe8f4] };
        overlay = [0x8090b0, 0.04];
        break;
      case 'feuilles':
        cfg = { emitZone: zone(-40, -20, width + 80, 20), speedX: { min: 18, max: 60 }, speedY: { min: 28, max: 60 }, lifespan: 10000, frequency: 110, scale: { min: 1.6, max: 2.4 }, rotate: { min: 0, max: 360 }, alpha: { start: 0.95, end: 0.6 }, tint: [0xe8602a, 0xf0a030, 0xc8401a, 0xf8d040] };
        overlay = [0xff9020, 0.04];
        break;
      case 'pluie':
        cfg = { emitZone: zone(-40, -30, width + 120, 20), speedX: { min: -70, max: -50 }, speedY: { min: 560, max: 700 }, lifespan: 1100, frequency: 7, quantity: 2, scaleX: 0.5, scaleY: { min: 4, max: 6 }, alpha: { start: 0.5, end: 0.25 }, tint: [0xc8e8ff, 0xffffff] };
        overlay = [0x204870, 0.07];
        break;
      case 'tempete':
        cfg = { emitZone: zone(-60, 0, 40, height), speedX: { min: 440, max: 640 }, speedY: { min: -10, max: 30 }, lifespan: 2200, frequency: 9, scaleX: { min: 3, max: 5 }, scaleY: 0.6, alpha: { start: 0.7, end: 0 }, tint: [0xf0b070, 0xe08a4a, 0xffd8a0] };
        overlay = [0xff8040, 0.08];
        break;
      case 'etoiles':
        cfg = { emitZone: zone(0, 0, width, height), speedX: { min: -4, max: 4 }, speedY: { min: -10, max: -2 }, lifespan: 2600, frequency: 90, scale: { start: 1.6, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xc8b8ff, 0xffffff, 0x8ac8ff] };
        extra = { emitZone: zone(-40, -40, width * 0.6, 40), speedX: { min: 320, max: 440 }, speedY: { min: 170, max: 240 }, lifespan: 1000, frequency: 700, scaleX: 4, scaleY: 0.7, rotate: 28, alpha: { start: 1, end: 0 }, tint: [0xffffff, 0xd8c8ff] };
        overlay = [0x4030a0, 0.06];
        break;
      case 'plumes':
        cfg = { emitZone: zone(-40, -20, width + 80, 20), speedX: { min: -30, max: 30 }, speedY: { min: 18, max: 40 }, lifespan: 11000, frequency: 160, scaleX: { min: 1, max: 1.4 }, scaleY: { min: 2.4, max: 3.2 }, rotate: { min: -40, max: 40 }, alpha: { start: 0.9, end: 0.5 }, tint: [0xffffff, 0xe8f4ff] };
        overlay = [0x80c0ff, 0.04];
        break;
      default:
        cfg = { emitZone: zone(0, 0, width, height), speedX: { min: -12, max: 12 }, speedY: { min: -14, max: 6 }, lifespan: 4200, frequency: 220, scale: { min: 0.8, max: 1.3 }, alpha: { start: 0, end: 0.7, ease: 'Sine.easeInOut' }, tint: [0xfff3b0, 0xffffff] };
    }
    this.add.particles(0, 0, this.map.ambient === 'bulles' ? 'bubble' : this.map.ambient === 'brume' ? 'fog' : 'px', cfg).setScrollFactor(0).setDepth(1e7 - 40);
    if (extra) this.add.particles(0, 0, 'px', extra).setScrollFactor(0).setDepth(1e7 - 40);
    if (overlay) this.add.rectangle(0, 0, width, height, overlay[0], overlay[1]).setOrigin(0).setScrollFactor(0).setDepth(1e7 - 41).setBlendMode(Phaser.BlendModes.ADD);
  }

  private checkContact(): void {
    const p = this.player;
    if (p.invuln > 0) return;
    let worst = 0;
    this.grid.forEachNear(p.x, p.y, p.radius + 30, (e) => {
      const r = p.radius + e.radius;
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < r * r) worst = Math.max(worst, e.boss && this.moves.airborne(e) ? 0 : e.damage);
    });
    if (worst > 0) this.hurtPlayer(worst);
  }

  hurtPlayer(raw: number): void {
    const p = this.player;
    p.invuln = GAME.player.invulnMs / 1000;
    if (Math.random() < p.stats.dodge) {
      this.effects.number(p.x, p.y - 22, 'Esquive', 'faible');
      return;
    }
    const dmg = damageTaken(raw, p.stats.defense, p.stats.armor);
    p.hp -= dmg;
    p.hurtFlash();
    this.effects.number(p.x, p.y - 20, dmg, 'player');
    this.effects.shake(0.002, 80);
    this.events.emit('player-hurt');
    if (p.hp <= 0) this.die();
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const magnet2 = p.stats.magnetRadius ** 2;
    const pick2 = GAME.player.pickupRadius ** 2;
    const chest2 = (GAME.player.pickupRadius + 12) ** 2;
    const view = this.viewRect;
    for (const list of [this.pickups, this.specials]) for (const g of list.getChildren() as Pickup[]) {
      if (!g.active) continue;
      g.visible = nearView(view, g.x, g.y, 40);
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d2 = dx * dx + dy * dy;
      if (g.kind === 'chest') {
        // un coffre ne vient pas tout seul : il faut marcher dessus
        if (Math.random() < dt * 3) this.effects.spark(g.x + Phaser.Math.Between(-10, 10), g.y - Phaser.Math.Between(0, 14), 0xffe066, 1);
        if (d2 < chest2) this.openChest(g);
        continue;
      }
      if (d2 < pick2) {
        if (g.kind === 'coin') {
          this.coins += g.value * p.stats.coinMult * this.difficulty.coinMult;
          sfx.coin();
        } else if (g.kind === 'magnet') this.activateMagnet();
        else {
          sfx.gem();
          this.gainXp(g.value);
          if (Math.random() < p.stats.gemVacuumChance) this.vacuumGems();
        }
        if (this.lastGem === g) this.lastGem = null;
        g.kill();
        continue;
      }
      if (!g.attracted && d2 < magnet2) {
        g.attracted = true;
        g.speed = -120; // petit recul avant d'être aspirée
      }
      if (g.attracted) {
        g.speed += 1400 * dt;
        const d = Math.sqrt(d2);
        const step = Math.min(d, g.speed * dt);
        g.x += (dx / d) * step;
        g.y += (dy / d) * step;
      }
    }
  }

  /** Coffre : s'ouvre et lâche des pièces, une grosse gemme d'XP ou un aimant. */
  private dropChest(x: number, y: number): void {
    (this.specials.get() as Pickup | null)?.drop('chest', x, y, 0);
  }

  private openChest(c: Pickup): void {
    const { x, y } = c;
    c.kill();
    const C = ECONOMY.chest;
    const img = this.add.image(x, y - 2, 'chest_open').setScale(2).setDepth(y);
    this.tweens.chain({
      targets: img,
      tweens: [
        { scale: 2.7, duration: 110, ease: 'Quad.easeOut' },
        { scale: 2, duration: 160, ease: 'Back.easeOut' },
        { alpha: 0, delay: 600, duration: 300 },
      ],
      onComplete: () => img.destroy(),
    });
    this.effects.burst(x, y - 8, 0xffd54f, 26);
    this.effects.ring(x, y, 0xffe066, 60, false);
    sfx.chest();
    // les coffres ne dépendent pas du débit de pièces de la Survie
    const reward = weightedPick(Object.entries(C.rewards), ([, w]) => w)?.[0] ?? 'coins';
    const n = Phaser.Math.Between(C.coins.min, C.coins.max) + Math.round(this.player.stats.luck * 0.5);
    if (reward === 'coins') {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const coin = this.spawnPickup('coin', x + Math.cos(a) * 10, y + Math.sin(a) * 10, ECONOMY.coinValue);
        if (!coin) {
          this.coins += ECONOMY.coinValue * this.player.stats.coinMult * this.difficulty.coinMult;
          continue;
        }
        coin.attracted = true;
        coin.speed = -260 - Math.random() * 120; // jaillissent puis reviennent vers le joueur
      }
      this.effects.number(x, y - 34, `+${n} pièces`, 'crit');
    } else if (reward === 'xp') {
      const value = Math.ceil(this.xpNeeded * C.xpFraction);
      const gem = this.spawnPickup('xp', x, y - 6, value);
      if (gem) {
        gem.attracted = true;
        gem.speed = -200;
      } else this.gainXp(value);
      this.effects.number(x, y - 34, 'EXP !', 'heal');
    } else if (reward === 'heart') {
      // cœur : petit soin (bien moins qu'une potion)
      const p = this.player;
      this.healPlayer(p.stats.maxHp * C.heartHeal);
      const heart = label(this, x, y - 14, '♥', 26, '#ff5a7a', { stroke: '#3a0a14', strokeThickness: 5 }).setOrigin(0.5).setDepth(1e7);
      this.tweens.add({ targets: heart, x: p.x, y: p.y - 20, scale: 0.6, alpha: 0.2, duration: 520, ease: 'Quad.easeIn', onComplete: () => heart.destroy() });
      this.effects.number(x, y - 34, `+${Math.round(C.heartHeal * 100)} % PV`, 'heal');
    } else {
      const m = this.specials.get() as Pickup | null;
      if (m) {
        const a = Math.random() * Math.PI * 2;
        m.drop('magnet', x, y, 0);
        this.tweens.add({ targets: m, x: x + Math.cos(a) * 46, y: y + Math.sin(a) * 30 - 6, duration: 380, ease: 'Quad.easeOut' });
      } else this.activateMagnet();
      this.effects.number(x, y - 34, 'AIMANT !', 'fort');
    }
  }

  /** Aimant : tout le butin lâché sur la carte (gemmes et pièces) fonce vers le joueur. */
  private activateMagnet(): void {
    const p = this.player;
    for (const g of [...(this.pickups.getChildren() as Pickup[]), ...(this.specials.getChildren() as Pickup[])]) {
      if (!g.active || (g.kind !== 'xp' && g.kind !== 'coin')) continue;
      g.attracted = true;
      g.speed = Math.max(g.speed, 250);
    }
    this.effects.ring(p.x, p.y, 0xff5252, 220);
    this.effects.number(p.x, p.y - 40, 'TOUT LE BUTIN ARRIVE !', 'crit');
    this.cameras.main.flash(180, 255, 120, 120);
    sfx.magnet();
  }

  /** Aimant Polaire : toutes les gemmes de l'écran foncent vers le joueur. */
  private vacuumGems(): void {
    const v = this.viewRect;
    for (const g of this.pickups.getChildren() as Pickup[]) {
      if (g.active && g.kind === 'xp' && v.contains(g.x, g.y)) g.attracted = true;
    }
    this.effects.ring(this.player.x, this.player.y, 0x4fc3f7, 120, false);
  }

  private drawPlayerHp(): void {
    const p = this.player;
    const w = 36;
    const x = Math.round(p.x - w / 2);
    const y = Math.round(p.y + GAME.creatureSize * 0.62);
    const ratio = Phaser.Math.Clamp(p.hp / p.stats.maxHp, 0, 1);
    const g = this.hpBar.clear();
    // cadre pixel : contour noir, rainure sombre, remplissage façon combat Pokémon
    g.fillStyle(UI.ink).fillRect(x - 2, y - 2, w + 4, 8);
    g.fillStyle(0x5c6a8c).fillRect(x - 1, y - 1, w + 2, 6);
    g.fillStyle(0x242b3f).fillRect(x, y, w, 4);
    drawBarFill(g, x, y, w, 4, ratio, hpColor(ratio));
  }

  // ---------------------------------------------------------------- outils pour les attaques

  /** Multiplicateur de difficulté actuel (monte chaque minute). */
  get difficultyMult(): number {
    return difficultyMultiplier(this.difficulty, this.elapsedMs / 60000);
  }

  /** Texture (contournée) d'un Pokémon sauvage sur cette carte ; `shiny` : sa version shiny (créée à la demande). */
  enemyTexture(id: EnemyId, shiny = false): string {
    if (shiny && hasShiny(id)) return outlinedTexture(this, shinyKey(this, id), `en_${this.mapId}_${id}_shiny`, this.map.enemyOutline);
    return this.enemyTextures.get(id) ?? creatureKey(id);
  }

  /** Un Pokémon sauvage shiny vient d'apparaître : il scintille et on l'entend. */
  markShiny(e: Enemy): void {
    e.shiny = true;
    e.shinyFx?.remove();
    e.shinyFx = shinySparkle(this, e, { every: 650, burst: 2 });
    sfx.sparkle(2);
  }

  forEachEnemyNear(x: number, y: number, radius: number, fn: (e: Enemy) => boolean | void): void {
    this.grid.forEachNear(x, y, radius, fn);
  }

  nearestEnemy(x: number, y: number, maxDist: number, exclude?: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bestD2 = maxDist * maxDist;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active || exclude?.has(e.uid)) continue;
      const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  randomEnemyNear(x: number, y: number, maxDist: number): Enemy | null {
    let chosen: Enemy | null = null;
    let seen = 0;
    const max2 = maxDist * maxDist;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active || (e.x - x) ** 2 + (e.y - y) ** 2 > max2) continue;
      seen++;
      if (Math.random() * seen < 1) chosen = e;
    }
    return chosen;
  }

  spawnBullet(owner: Attack, spec: BulletSpec): void {
    (this.bullets.get() as Bullet | null)?.fire(owner, spec);
  }

  /** Inflige un coup d'une attaque : dégâts, recul, statut, drain, vol de vie. */
  damageEnemy(e: Enemy, attack: Attack, angle: number | null, opts: HitOptions = {}): void {
    if (!e.active) return;
    const p = this.player;
    const s = attack.stats;
    const def = attack.def;
    const hit = computeHit(s.damage * (opts.mult ?? 1), p.stats, def.type, p.def.types, e.types, { alwaysCrit: attack.params.alwaysCrit });
    e.hp -= hit.amount;
    e.hitFlash();

    const a = angle ?? Math.atan2(e.y - p.y, e.x - p.x);
    let force = s.knockback * (opts.knockMult ?? 1) * e.def.knockback * (e.boss ? 0.15 : 1);
    const statusRoll = !opts.noStatus && def.status !== undefined && Math.random() < s.statusChance;
    if (statusRoll && def.status === 'recul') force += STATUS.recul.force ?? 0;
    e.kbx += Math.cos(a) * force;
    e.kby += Math.sin(a) * force;

    let heal = hit.amount * s.drain + (attack.params.healPerHit ?? 0);
    if (statusRoll && def.status === 'drain') heal += hit.amount * (STATUS.drain.heal ?? 0);
    else if (statusRoll && def.status) e.applyStatus(def.status, hit.amount, this.clock, p.stats.durationMult);
    if (p.stats.lifesteal > 0) {
      const ls = Math.min(this.lifestealBudget, hit.amount * p.stats.lifesteal);
      this.lifestealBudget -= ls;
      heal += ls;
    }
    if (heal > 0) this.healPlayer(heal, false);

    this.effects.number(e.x, e.y - e.radius, hit.amount, opts.small ? 'dot' : hit.crit ? 'crit' : hit.effectiveness);
    if (!opts.small) sfx.hit(hit.crit || hit.effectiveness === 'fort');
    if (e.hp <= 0) this.killEnemy(e);
  }

  /** Soigne le joueur. Les petits soins répétés sont regroupés en un seul nombre affiché. */
  healPlayer(amount: number, showNow = true): void {
    const p = this.player;
    const real = Math.min(amount, p.stats.maxHp - p.hp);
    if (real <= 0) return;
    p.hp += real;
    if (showNow && real >= 1) this.effects.number(p.x, p.y - 26, `+${Math.round(real)}`, 'heal');
    else this.healShown += real;
  }

  private showHeals(dt: number): void {
    this.healTimer -= dt;
    if (this.healTimer > 0) return;
    this.healTimer = 0.7;
    if (this.healShown >= 1) {
      const p = this.player;
      this.effects.number(p.x + 12, p.y - 26, `+${Math.round(this.healShown)}`, 'heal');
    }
    this.healShown = 0;
  }

  private killEnemy(e: Enemy): void {
    if (!e.active) return;
    this.kills++;
    if (!e.boss) sfx.kill();
    const p = this.player;
    if (e.boss) {
      this.bossKills++;
      // mini-boss / boss : coffre garanti, grosse gemme, pluie de pièces
      const r = BOSSES[e.rank as BossRankId];
      this.effects.burst(e.x, e.y, TYPES[e.types[0]].color, 60);
      this.effects.ring(e.x, e.y, 0xffd54f, e.radius * 4);
      this.effects.shake(0.005, 250);
      sfx.boom(true);
      this.dropGem(e.x, e.y, e.xp);
      this.dropChest(e.x + 20, e.y + 10);
      for (let i = 0; i < r.coins; i++) {
        const a = Math.random() * Math.PI * 2;
        const coin = this.spawnPickup('coin', e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8, ECONOMY.coinValue);
        if (!coin) break;
        coin.attracted = true;
        coin.speed = -300 - Math.random() * 200;
      }
      e.kill();
      // le boss de la manche 20 : c'est la victoire (annoncée à part)
      if (e === this.stageBoss) this.winStage();
      else this.events.emit('boss-defeated', e);
      return;
    }
    this.effects.burst(e.x, e.y, TYPES[e.types[0]].color, 10);
    this.dropGem(e.x, e.y, e.xp);
    if (e.shiny) {
      // Pokémon sauvage shiny : pluie de pièces et d'étoiles dorées
      this.shinyKills++;
      e.shiny = false;
      e.shinyFx?.remove();
      e.shinyFx = undefined;
      this.effects.burst(e.x, e.y, 0xffe066, 40);
      this.effects.ring(e.x, e.y, 0xffe066, e.radius * 4);
      this.effects.number(e.x, e.y - 30, '✦ SHINY', 'crit');
      sfx.sparkle(3);
      for (let i = 0; i < SHINY.enemyCoins; i++) {
        const a = Math.random() * Math.PI * 2;
        const coin = this.spawnPickup('coin', e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8, ECONOMY.coinValue);
        if (!coin) break;
        coin.attracted = true;
        coin.speed = -300 - Math.random() * 200;
      }
    }
    const coinChance = ECONOMY.coinDropChance + p.stats.luck * ECONOMY.coinDropChancePerLuck;
    // Survie : chance normale tant qu'il reste des pièces dans le débit de la minute, beaucoup plus faible ensuite
    const SC = ECONOMY.survivalCoins;
    const flowing = this.adventure || this.coinBudget >= 1;
    if (Math.random() < coinChance * (flowing ? 1 : SC.emptyChanceMult)) {
      if (!this.adventure && flowing) this.coinBudget -= 1;
      this.spawnPickup('coin', e.x + 6, e.y, ECONOMY.coinValue);
    }
    const C = ECONOMY.chest;
    if (Math.random() < C.dropChance + p.stats.luck * C.dropChancePerLuck && this.chestsOnMap() < C.maxOnMap) this.dropChest(e.x, e.y);
    e.kill();
  }

  private chestsOnMap(): number {
    let n = 0;
    for (const c of this.specials.getChildren() as Pickup[]) if (c.active && c.kind === 'chest') n++;
    return n;
  }

  /**
   * Butin au sol (gemme d'XP ou pièce). Les objets sont limités (GAME.gems.max) : quand tout est utilisé —
   * typiquement des gemmes laissées loin derrière en Survie —, le butin le plus éloigné du joueur est recyclé,
   * et sa valeur s'ajoute au prochain butin du même type. Ainsi l'XP et les pièces continuent de tomber.
   */
  private spawnPickup(kind: 'xp' | 'coin', x: number, y: number, value: number): Pickup | null {
    let g = this.pickups.get() as Pickup | null;
    if (!g) {
      const p = this.player;
      let far: Pickup | null = null;
      let fd = -1;
      for (const o of this.pickups.getChildren() as Pickup[]) {
        if (!o.active || (o.kind !== 'xp' && o.kind !== 'coin')) continue;
        const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
        if (d > fd) {
          fd = d;
          far = o;
        }
      }
      if (!far) return null;
      if (far.kind === 'xp') this.xpBank += far.value;
      else this.coinBank += far.value;
      if (this.lastGem === far) this.lastGem = null;
      far.kill();
      g = this.pickups.get() as Pickup | null;
      if (!g) return null;
    }
    const bank = kind === 'xp' ? this.xpBank : this.coinBank;
    if (kind === 'xp') this.xpBank = 0;
    else this.coinBank = 0;
    return g.drop(kind, x, y, value + bank);
  }

  private dropGem(x: number, y: number, value: number): void {
    const g = this.spawnPickup('xp', x, y, value);
    if (g) {
      this.lastGem = g;
    } else if (this.lastGem?.active) {
      this.lastGem.addValue(value); // trop de gemmes : on fusionne
    } else {
      this.gainXp(value);
    }
  }

  private die(): void {
    this.dead = true;
    const p = this.player;
    p.setTintFill(0xffffff);
    this.effects.burst(p.x, p.y, TYPES[p.def.types[0]].color, 40);
    this.effects.shake(0.008, 300);
    this.tweens.add({ targets: p, alpha: 0, angle: 90, duration: 700 });
    this.time.delayedCall(900, () => this.scene.start('GameOver', this.result()));
  }

  private result(): RunResult {
    if (this.finalResult) return this.finalResult;
    if (!this.coinsBanked) {
      this.coinsBanked = true;
      save.addCoins(Math.floor(this.coins));
      recordRun({
        kills: this.kills,
        bossKills: this.bossKills,
        shinyKills: this.shinyKills,
        evolutions: this.evolutions,
        level: this.level,
        survie: this.mode === 'infinite' ? { difficulty: this.difficultyId, seconds: this.elapsedMs / 1000 } : undefined,
      });
    }
    const a = this.adventure;
    let adventure: RunResult['adventure'];
    if (a) {
      const mode = a.hard ? 'hardcore' : 'normal';
      const clear = this.won ? (a.league ? recordLeagueClear(a.league, a.region, mode) : recordStageClear(a.world, a.stage, a.region, mode)) : { firstClear: false, reward: 0, badge: false };
      adventure = { ...a, won: this.won, round: this.round, ...clear };
    }
    const replay: GameStart = this.mode === 'adventure' ? this.startData : { difficulty: this.difficultyId, map: this.startData.map, region: this.startData.region };
    // XP de joueur : toujours gagnée, même en cas de défaite ou d'abandon
    const xp = a ? adventureXp(a, this.won, this.round, this.kills, this.bossKills) : survivalXp(this.elapsedMs / 60000, this.difficultyId, this.kills, this.bossKills);
    const playerXp = addPlayerXp(xp);
    // le Pokémon joué gagne la même XP (pas un Pokémon prêté par l'option debug)
    const id = this.player.creatureId;
    const pk = save.reallyOwned(id) ? save.addPokemonXp(id, playerXp.gained) : null;
    // missions du jour et des 30 jours
    const seconds = this.elapsedMs / 1000;
    const survivalMin = this.mode === 'infinite' ? Math.floor(seconds / 60) : 0;
    const real = this.won || seconds >= MIN_RUN_SECONDS;
    missionEvent({
      kills: this.kills,
      killsOne: this.kills,
      bosses: this.bossKills,
      stages: a && !a.league && this.won ? 1 : 0,
      hard: a?.hard && !a.league && this.won ? 1 : 0,
      league: a?.league && this.won ? 1 : 0,
      survival: survivalMin,
      survivalBest: survivalMin,
      evolutions: this.evolutions,
      level: this.level,
      runs: real ? 1 : 0,
      hero: real ? id : undefined,
      coins: Math.floor(this.coins) + (adventure?.reward ?? 0),
      xp: playerXp.gained,
    });
    const pokemonXp = pk ? { id, gained: playerXp.gained, ...pk } : undefined;
    this.finalResult = { mode: this.mode, replay, adventure, creatureId: id, mapId: this.mapId, difficulty: this.difficultyId, timeMs: this.elapsedMs, level: this.level, kills: this.kills, coins: Math.floor(this.coins), playerXp, pokemonXp };
    return this.finalResult;
  }

  // ---------------------------------------------------------------- progression

  private gainXp(value: number): void {
    this.xp += value * this.player.stats.xpMult;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.gainLevel();
    }
  }

  private gainLevel(): void {
    this.level++;
    this.xpNeeded = xpToNext(this.level);
    this.pendingLevelUps++;
  }

  private addAttack(id: AttackId, level = 1): void {
    const a = createAttack(this, id);
    while (a.level < level) a.levelUp();
    this.attacks.push(a);
    this.loadout.attacks[id] = level;
  }

  /** Tire les choix du prochain level-up. */
  drawChoices(): UpgradeOption[] {
    const p = this.player;
    return pickChoices(this.loadout, DRAW.choices, { luck: p.stats.luck });
  }

  private openLevelUp(): void {
    this.pendingLevelUps--;
    this.levelUpOpen = true;
    this.freeRerolls = this.player.stats.freeRerolls;
    sfx.levelUp();
    this.scene.pause();
    this.scene.launch('LevelUp', { level: this.level - this.pendingLevelUps, choices: this.drawChoices() });
  }

  /** Utilise une relance : renvoie de nouveaux choix (ou null s'il n'en reste pas). */
  reroll(): UpgradeOption[] | null {
    if (this.freeRerolls > 0) this.freeRerolls--;
    else if (this.rerolls > 0) this.rerolls--;
    else return null;
    return this.drawChoices();
  }

  /** Appelé par l'écran de level-up. */
  chooseUpgrade(o: UpgradeOption): void {
    const p = this.player;
    switch (o.kind) {
      case 'attack-new':
        this.addAttack(o.id);
        break;
      case 'attack-up':
        this.attacks.find((a) => a.id === o.id)?.levelUp();
        this.loadout.attacks[o.id] = o.toLevel;
        break;
      case 'attack-evolve': {
        const i = this.attacks.findIndex((a) => a.id === o.id);
        if (i >= 0) {
          this.attacks[i].destroy();
          this.attacks.splice(i, 1);
        }
        delete this.loadout.attacks[o.id];
        this.addAttack(o.to);
        this.celebrateEvolution();
        break;
      }
      case 'item-new':
      case 'item-up':
      case 'item-evolve': {
        const n = (this.loadout.items[o.id] ?? 0) + 1;
        this.loadout.items[o.id] = n;
        addModifiers(p.mods, itemStepBonus(o.id, n));
        p.refreshStats();
        if (o.kind === 'item-evolve') {
          this.celebrateEvolution();
          this.events.emit('item-evolved', o.id);
        }
        break;
      }
      case 'bonus': {
        const b = BONUSES[o.id];
        if (b.coins) this.coins += b.coins * this.difficulty.coinMult;
        if (b.heal) this.healPlayer(p.stats.maxHp * b.heal);
        const mods = b.mods;
        if (mods) {
          addModifiers(p.mods, mods);
          p.refreshStats();
          this.runBonuses[o.id] = (this.runBonuses[o.id] ?? 0) + 1;
        }
        break;
      }
    }
    this.events.emit('loadout-changed');
    this.levelUpOpen = false;
    this.scene.resume();
    this.levelUpBlast();
    if (o.kind !== 'attack-evolve' && o.kind !== 'item-evolve') sfx.pick();
  }

  /** Évolution max : flash doré, onde, son spécial. */
  private celebrateEvolution(): void {
    this.evolutions++;
    const p = this.player;
    this.cameras.main.flash(350, 255, 230, 140);
    this.effects.ring(p.x, p.y, 0xffd54f, 260);
    this.effects.number(p.x, p.y - 40, 'ÉVOLUTION MAX !', 'crit');
    sfx.evolve();
  }

  /** Feedback du level-up : onde de choc qui repousse les ennemis proches. */
  private levelUpBlast(): void {
    const p = this.player;
    p.invuln = Math.max(p.invuln, 0.8);
    this.effects.ring(p.x, p.y, 0xfff176, GAME.levelUpKnockbackRadius);
    this.grid.forEachNear(p.x, p.y, GAME.levelUpKnockbackRadius, (e) => {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > GAME.levelUpKnockbackRadius) return;
      const force = GAME.levelUpKnockback * (1 - d / GAME.levelUpKnockbackRadius) * e.def.knockback;
      e.kbx += (dx / d) * force;
      e.kby += (dy / d) * force;
    });
  }

  openPause(): void {
    if (this.dead || this.levelUpOpen || !this.scene.isActive()) return;
    this.scene.pause();
    this.scene.launch('Pause');
  }

  // ---------------------------------------------------------------- Aventure

  /** Manches : micro-boss à la manche 10, boss de l'étape à la manche 20 (le vaincre gagne l'étape). */
  private updateAdventure(dtMs: number): void {
    const A = ADVENTURE;
    if (this.round >= A.rounds) return;
    // manche vidée (vague arrivée et plus aucun Pokémon, boss compris) : la suivante arrive vite
    const cleared = this.spawner.waveLeft === 0 && !(this.enemies.getChildren() as Enemy[]).some((e) => e.active);
    this.clearedMs = cleared ? this.clearedMs + dtMs : 0;
    if (this.elapsedMs - this.roundStartMs >= A.roundSeconds * 1000 || this.clearedMs >= A.clearPauseMs) {
      this.round++;
      this.roundStartMs = this.elapsedMs;
      this.clearedMs = 0;
      this.startRoundWave();
      this.events.emit('round', this.round);
      if (this.round === A.microRound) this.spawnAdventureBoss(false);
      if (this.round === A.rounds) this.stageBoss = this.spawnAdventureBoss(true);
    }
  }

  /** Vague de la manche : nombre fixe de Pokémon (aucun à la dernière manche, seulement le boss). */
  private startRoundWave(): void {
    if (!this.adventure) return;
    this.spawner.startWave(waveSize(this.round, this.adventure), ADVENTURE.roundSeconds * 1000 * ADVENTURE.waveSpawnWindow);
  }

  private spawnAdventureBoss(final: boolean): Enemy | null {
    const a = this.adventure!;
    const A = ADVENTURE;
    let rank: BossRankId;
    let id: EnemyId;
    if (a.league) {
      const L = REGIONS[a.region].league[a.league - 1];
      rank = final ? 'champion' : 'mini';
      id = final ? L.champion : L.guard;
    } else {
      const S = stageBosses(a.world, a.stage, a.region);
      [rank, id] = final ? [S.rank, S.boss] : ['micro', S.guard];
    }
    const m = adventureMult(a.g);
    const base = A.bosses[rank];
    // Ligue : attaques propres à chaque boss (puissance : garde, Conseil 4, Maître)
    const def = a.league ? leagueBoss(id) : undefined;
    return this.spawner.spawnBossAs(rank, id, base.hp * m.hp, base.damage * m.damage, {
      speed: m.speed,
      tempo: m.bossAttack * (a.hard ? HARDCORE.bossTempo : 1),
      kit: def?.kit ?? bossKit(id),
      signature: true,
      league: def && { def, power: !final ? 1 : a.league === 5 ? 3 : 2 },
      // Hardcore : zones plus fournies
      zoneBonus: a.hard ? 1 : 0,
      title: !a.league && final && rank === 'boss' ? 'BOSS FINAL' : undefined,
    });
  }

  /** Boss de la manche 20 vaincu : l'étape est gagnée. */
  private winStage(): void {
    if (this.won || this.dead) return;
    this.won = true;
    this.stageBoss = null;
    const p = this.player;
    p.invuln = 1e9;
    // tout le butin au sol est ramassé, les Pokémon sauvages restants s'enfuient
    for (const g of this.pickups.getChildren() as Pickup[]) {
      if (!g.active) continue;
      if (g.kind === 'coin') this.coins += g.value * p.stats.coinMult * this.difficulty.coinMult;
      g.kill();
    }
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;
      this.effects.spark(e.x, e.y, 0xffffff, 3);
      e.kill();
    }
    this.clearBossAttacks();
    this.cameras.main.flash(500, 255, 240, 180);
    sfx.fanfare(this.adventure?.stage === ADVENTURE.finalStage || !!this.adventure?.league);
    this.events.emit('stage-clear');
    this.time.delayedCall(2600, () => this.scene.start('StageClear', this.result()));
  }

  /** Arrête la partie (depuis le menu pause). */
  abandon(): void {
    this.scene.stop('Pause');
    this.scene.start('GameOver', this.result());
  }
}
