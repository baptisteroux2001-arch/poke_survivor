import Phaser from 'phaser';
import { music } from '../audio/music';
import { RARITIES } from '../config/rarities.config';
import { getRosterEntry, ROSTER } from '../config/roster';
import { titleBackdrop } from '../gfx/titleBackdrop';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { animateLook, ownedKey } from '../gfx/looks';
import { panel, SLICE, UI } from '../gfx/uiKit';
import { save } from '../meta/save';
import { coinsBadge } from '../ui/screen';
import { currentPlayer, setCurrentPlayer } from '../meta/profiles';
import { globalLevel, pendingRewardCount, player, playerMaxed, rewardBoosters } from '../meta/player';
import { PRESTIGE_TIERS, pokePrestigeKey } from '../gfx/emblems';
import { openAccountPanel } from '../ui/accountPanel';
import { VERSION } from '../config/news.config';
import { dailyPending, loginPending, missions, monthPending, takeLate } from '../meta/missions';
import { Button } from '../ui/Button';
import { openDailyPanel, openLoginPanel, openMonthPanel } from '../ui/missionPanels';
import { openGiftPanel } from '../ui/giftPanel';
import { badge } from '../ui/modal';
import { eventAnnounceDue, eventPending, xmasEvent } from '../meta/event';
import { openEventNews, openEventPanel } from '../ui/eventPanel';
import { giftAvailable } from '../meta/gift';
import { newsDue, openNewsPanel } from '../ui/newsPanel';
import { keep, label } from '../ui/text';
import { SCREEN, setupView, VIEW } from '../ui/view';
import { onAction } from '../meta/keybinds';
import { claimableCount } from '../meta/achievements';
import { achievementToast } from '../ui/achievementToast';
import { tutorialSteps, type TutorialTarget } from '../config/tutorial.config';
import { menuTutorial } from '../ui/menuTutorial';
import { keyName, keyOf } from '../meta/keybinds';
import { IS_TOUCH } from '../ui/touch';
import { generateMenuIcons, menuIconKey, type MenuIcon } from '../gfx/menuIcons';
import { generateIslands, generateLeagueIsland } from '../gfx/islands';
import { boosterTextures, generateGachaArt, rewardPackTexture } from '../gfx/gachaArt';
import { REGIONS } from '../config/adventure.config';
import { isRegionUnlocked } from '../meta/adventure';

interface Entry {
  text: string;
  scene: string;
  icon: MenuIcon;
}

const ENTRIES: Entry[] = [
  { text: 'AVENTURE', scene: 'Adventure', icon: 'adventure' },
  { text: 'SURVIE', scene: 'Setup', icon: 'survival' },
  { text: 'POKÉDEX', scene: 'Collection', icon: 'dex' },
  { text: 'BOOSTER SHOP', scene: 'Gacha', icon: 'booster' },
  { text: 'ENTRAÎNEMENT', scene: 'Training', icon: 'training' },
  { text: 'SUCCÈS', scene: 'Achievements', icon: 'achievements' },
  { text: 'PARAMÈTRES', scene: 'Settings', icon: 'settings' },
];

type SideIcon = 'news' | 'login' | 'month' | 'daily' | 'gift' | 'event' | 'eventNews';

/** Joueur à qui la note de mise à jour a déjà été montrée depuis sa connexion. */
let newsShownTo: string | null = null;
/** Pareil pour l'annonce de l'événement. */
let eventShownTo: string | null = null;

/** Écran titre : décor au crépuscule, horde à l'horizon, Pokémon sur sa plateforme, menu à curseur. */
export class MenuScene extends Phaser.Scene {
  private cursor = 0;
  private items: Phaser.GameObjects.Text[] = [];
  private arrow!: Phaser.GameObjects.Graphics;
  private icons: Phaser.GameObjects.Image[] = [];
  /** Visite guidée en cours : le menu ne réagit plus au clavier. */
  private touring = false;
  /** Panneau « Mon profil » ouvert : le menu ne réagit plus au clavier. */
  private panelOpen = false;
  private wantTour = false;
  private coins!: Phaser.GameObjects.Text;
  private side: Phaser.GameObjects.Container | null = null;
  private gift: Phaser.GameObjects.Container | null = null;
  private targets: Partial<Record<TutorialTarget, Phaser.Geom.Rectangle>> = {};

  constructor() {
    super('Menu');
  }

  init(data: { tutorial?: boolean }): void {
    this.wantTour = !!data?.tutorial;
    // Phaser garde ces données pour les prochains `start('Menu')` sans données : on les consomme
    if (data) data.tutorial = false;
  }

  create(): void {
    this.touring = false;
    this.panelOpen = false;
    this.targets = {};
    this.side = null;
    this.gift = null;
    setupView(this);
    music.play('menu');
    const { width, height } = VIEW;

    // --- décor au coucher du soleil (parallaxe) et Pokémon qui se promènent sur la prairie
    const { horizon } = titleBackdrop(this);
    this.meadowWalkers(horizon);

    // --- logo
    const logo = this.add.container(width / 2, 78);
    const poke = label(this, 0, -26, 'POKÉ', 34, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 8 }).setOrigin(0.5);
    const surv = label(this, 0, 18, 'SURVIVOR', 62, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 12 }).setOrigin(0.5);
    const shadow = label(this, 4, 24, 'SURVIVOR', 62, '#10183a', { stroke: '#10183a', strokeThickness: 12 }).setOrigin(0.5).setAlpha(0.6);
    logo.add([shadow, poke, surv]);
    this.tweens.add({ targets: logo, y: 84, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // version du jeu, en petit (la date de construction est dans la note de mise à jour)
    label(this, width - 6, height - 4, `pokesurvivor v${VERSION}`, keep(10), '#ffffff', { strokeThickness: 2 }).setOrigin(1, 1).setAlpha(0.55).setDepth(5);
    label(this, width / 2, 146, 'Survis aux hordes sauvages', 15, '#ffe9c4', { stroke: '#3a1a40', strokeThickness: 4 }).setOrigin(0.5);

    // --- ton Pokémon sur sa plateforme de combat
    const p = getRosterEntry(save.data.selected ?? '');
    const px = 250;
    const py = height - 110;
    const base = this.add.graphics();
    base.fillStyle(0x163a20).fillEllipse(px, py + 6, 220, 48);
    base.fillStyle(0x5aa860).fillEllipse(px, py, 210, 40);
    base.fillStyle(0x7cc77c).fillEllipse(px, py - 4, 180, 26);
    if (p) {
      const hero = this.add.image(px, py - 14, ownedKey(this, p.id)).setOrigin(0.5, 1);
      fitToSize(hero, 120);
      animateLook(this, hero, p.id, save.look(p.id), { every: 800 });
      this.tweens.add({ targets: hero, scaleY: hero.scaleY * 1.04, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const info = panel(this, px - 120, py - 196, 240, 50, 'light');
      void info;
      label(this, px - 104, py - 182, p.name.toUpperCase(), 17, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
      label(this, px + 104, py - 182, `Nv.${save.owned(p.id)?.level ?? 1}`, 15, UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0.5);
      // rareté sur une puce teintée (lisible sur la fenêtre claire)
      const rl = label(this, 0, py - 163, RARITIES[p.rarity].label.toUpperCase(), 10, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
      const rw = rl.width + 14;
      const cs = SLICE.chip;
      this.add.nineslice(px - 104 + rw / 2, py - 162, 'ui_chip', undefined, rw, 16, cs, cs, cs, cs).setTint(RARITIES[p.rarity].color);
      this.children.bringToTop(rl.setX(px - 104 + rw / 2));
      // emblème de prestige du Pokémon, sur le coin de sa fenêtre
      if (save.prestige(p.id)) this.add.image(px + 90, py - 158, pokePrestigeKey(save.prestige(p.id))).setScale(0.75);
    }
    this.targets.hero = new Phaser.Geom.Rectangle(px - 128, py - 204, 256, 240);

    // --- menu à curseur, façon jeux Pokémon
    const mx = width - 300;
    const my = 172;
    panel(this, mx, my, 270, 36 + ENTRIES.length * 40, 'light');
    generateMenuIcons(this);
    this.icons = ENTRIES.map((e, i) => this.add.image(mx + 63, my + 30 + i * 40, menuIconKey(e.icon)).setScale(0.5));
    this.items = ENTRIES.map((e, i) => {
      const t = label(this, mx + 82, my + 30 + i * 40, e.text, 22, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
      t.setInteractive({ useHandCursor: true });
      t.on('pointerover', () => this.select(i));
      t.on('pointerup', () => this.activate(i));
      return t;
    });
    ENTRIES.forEach((e, i) => (this.targets[`entry:${e.scene}`] = new Phaser.Geom.Rectangle(mx + 10, this.items[i].y - 19, 250, 38)));
    // flèche dessinée (pas un caractère) : nette et entière sur tous les téléphones
    this.arrow = this.add.graphics({ x: mx + 26, y: 0 });
    this.arrow.fillStyle(0xe53935).fillTriangle(-7, -9, -7, 9, 9, 0);
    this.tweens.add({ targets: this.arrow, x: mx + 30, duration: 350, yoyo: true, repeat: -1 });
    this.select(0, true);
    // pastilles rouges : succès à récupérer, Pokémon qui peuvent passer un prestige
    const pending: Partial<Record<Entry['scene'], number>> = { Achievements: claimableCount(), Collection: save.prestigeReady() };
    ENTRIES.forEach((e, i) => {
      const n = pending[e.scene];
      if (n) badge(this, this.items[i].x + this.items[i].width + 18, this.items[i].y, n, 12);
    });
    achievementToast(this);
    this.warmUp();

    this.coins = coinsBadge(this, width - 16, 12).setText(String(save.data.coins));
    this.targets.coins = new Phaser.Geom.Rectangle(width - 152, 8, 140, 42);
    this.accountTab();
    this.sideIcons();
    this.giftBox(px, py, mx);
    this.lateToast();

    const kb = this.input.keyboard!;
    onAction(this, 'up', () => !this.touring && !this.panelOpen && this.select(this.cursor - 1));
    onAction(this, 'down', () => !this.touring && !this.panelOpen && this.select(this.cursor + 1));
    kb.on('keydown-ENTER', () => !this.touring && !this.panelOpen && this.activate(this.cursor));
    kb.on('keydown-SPACE', () => !this.touring && !this.panelOpen && this.activate(this.cursor));

    // nouveau compte (après le quiz) ou demandé : visite guidée
    if (this.wantTour || save.data.tutorialDone === false) this.time.delayedCall(450, () => this.tour());
    // à l'arrivée : l'annonce de l'événement, tant que le joueur n'est pas allé le voir
    else if (eventAnnounceDue() && eventShownTo !== currentPlayer()) {
      eventShownTo = currentPlayer();
      this.time.delayedCall(350, () => this.openSide('eventNews'));
    }
    // sinon la note de mise à jour, sauf si le joueur ne veut plus la voir
    else if (newsDue() && newsShownTo !== currentPlayer()) this.time.delayedCall(350, () => this.openSide('news'));
    newsShownTo = currentPlayer();
  }

  /**
   * Pendant que le joueur regarde le menu, prépare petit à petit les dessins les plus longs des écrans suivants
   * (îles de la région d'Aventure, boosters) : ils s'ouvrent ensuite sans attente. Un morceau toutes les 120 ms,
   * pour ne pas faire saccader le menu ; tout est gardé (textures communes à toutes les scènes).
   */
  private warmUp(): void {
    const wanted = save.data.settings.adventureRegion ?? 'kanto';
    const region = isRegionUnlocked(wanted) ? wanted : 'kanto';
    const jobs: (() => void)[] = [
      ...REGIONS[region].worlds.map((w) => () => generateIslands(this, [w.map])),
      () => generateLeagueIsland(this),
      () => generateGachaArt(this),
      ...([1, 2, 3, 4, 5] as const).map((g) => () => boosterTextures(this, g)),
    ];
    let i = 0;
    this.time.delayedCall(700, () => this.time.addEvent({ delay: 120, repeat: jobs.length - 1, callback: () => jobs[i++]?.() }));
  }

  /**
   * Icônes sous le pseudo : note de mise à jour, récompenses 7 jours, missions 30 jours, missions du jour, événement,
   * avec une pastille rouge quand il y a quelque chose à récupérer.
   */
  private sideIcons(): void {
    this.side?.destroy();
    const c = (this.side = this.add.container(0, 0));
    const st = missions();
    const list: { id: 'news' | 'login' | 'month' | 'daily'; icon: MenuIcon; text: string; n: number }[] = [
      { id: 'news', icon: 'info', text: 'Infos', n: 0 },
      { id: 'login', icon: 'login', text: '7 jours', n: loginPending(st).length },
      { id: 'month', icon: 'month', text: '30 jours', n: monthPending(st) },
      { id: 'daily', icon: 'daily', text: 'Du jour', n: dailyPending(st) },
    ];
    list.forEach((e, i) => {
      const y = 88 + i * 52;
      c.add(new Button(this, 34, y, '', () => this.openSide(e.id), 46, 46, 'blue').iconOnly(menuIconKey(e.icon), 0.67));
      c.add(label(this, 62, y - 1, e.text, 12, '#ffffff', { stroke: '#10183a', strokeThickness: 4 }).setOrigin(0, 0.5));
      if (e.n) c.add(badge(this, 54, y - 19, e.n));
      this.targets[`icon:${e.id}`] = new Phaser.Geom.Rectangle(6, y - 26, 118, 52);
    });
    // événement en cours (ou Boosters de Noël encore à ouvrir) : une icône de plus, à ses couleurs
    const ev = xmasEvent();
    if (!ev && !rewardBoosters().noel) return;
    const y = 88 + list.length * 52;
    c.add(new Button(this, 34, y, '', () => this.openSide('event'), 46, 46, 'red').iconOnly(rewardPackTexture(this, 'noel'), 0.62));
    c.add(label(this, 62, y - 1, 'Booster\nen folie', 12, '#ffe27a', { stroke: '#7a1010', strokeThickness: 4 }).setOrigin(0, 0.5));
    const n = eventPending(ev);
    if (n) c.add(badge(this, 54, y - 19, n));
    this.targets['icon:event'] = new Phaser.Geom.Rectangle(6, y - 26, 118, 52);
  }

  /** Cadeau de Noël posé dans l'herbe, entre le Pokémon et le menu, tant qu'il n'a pas été ouvert. */
  private giftBox(px: number, py: number, menuX: number): void {
    this.gift?.destroy();
    this.gift = null;
    if (!giftAvailable()) return;
    const x = (px + 105 + menuX) / 2;
    const c = (this.gift = this.add.container(x, py));
    c.add(this.add.ellipse(0, 4, 92, 18, 0x000000, 0.28));
    const halo = this.add.circle(0, -38, 58, 0xffe27a, 0.22);
    const box = this.add.image(0, 2, menuIconKey('gift')).setOrigin(0.5, 1).setScale(2);
    const t = label(this, 0, -106, 'Cadeau de Noël', 15, '#fff3b0', { stroke: '#7a1010', strokeThickness: 5 }).setOrigin(0.5);
    c.add([halo, box, t]);
    this.tweens.add({ targets: halo, scale: 1.18, alpha: 0.4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: box, y: -10, scaleY: 2.08, duration: 420, yoyo: true, repeat: -1, repeatDelay: 500, ease: 'Quad.easeOut' });
    box.setInteractive({ useHandCursor: true });
    box.on('pointerup', () => this.openSide('gift'));
  }

  /** Ouvre la fenêtre d'une des icônes sous le pseudo, ou le cadeau. */
  private openSide(id: SideIcon): void {
    if (this.panelOpen || this.touring) return;
    this.panelOpen = true;
    sfx.pick();
    const level = globalLevel();
    const change = () => {
      this.coins.setText(String(save.data.coins));
      this.sideIcons();
      if (!giftAvailable()) this.gift?.destroy();
    };
    const closed = () => {
      this.panelOpen = false;
      // un niveau de joueur gagné : le menu est redessiné (niveau, récompenses de niveau, succès)
      if (globalLevel() !== level) this.scene.restart();
    };
    if (id === 'news') openNewsPanel(this, closed);
    else if (id === 'login') openLoginPanel(this, change, closed);
    else if (id === 'gift') openGiftPanel(this, change, closed);
    else if (id === 'event') openEventPanel(this, change, closed);
    else if (id === 'eventNews') openEventNews(this, () => this.openSide('event'), closed);
    else if (id === 'month') openMonthPanel(this, change, closed);
    else openDailyPanel(this, change, closed);
  }

  /** Missions finies mais pas récupérées avant la remise à zéro : leurs récompenses ont été versées, on le dit. */
  private lateToast(): void {
    const late = takeLate();
    if (!late.length) return;
    const shown = late.length > 4 ? [...late.slice(0, 4), `et ${late.length - 4} autre${late.length > 5 ? 's' : ''}`] : late;
    const w = 330;
    const h = 40 + shown.length * 18;
    const box = this.add.container(-w - 20, 130).setDepth(1000);
    box.add(panel(this, 0, 0, w, h, 'light'));
    box.add(label(this, 14, 10, 'RÉCOMPENSES OUBLIÉES VERSÉES', 13, '#b07800', { strokeThickness: 0 }));
    shown.forEach((t, i) => {
      const l = label(this, 14, 30 + i * 18, `+ ${t}`, 12, UI.textDark, { strokeThickness: 0 });
      box.add(l.setScale(Math.min(1, (w - 28) / l.width)));
    });
    this.tweens.chain({
      targets: box,
      tweens: [
        { x: 10, duration: 420, delay: 700, ease: 'Back.easeOut' },
        { x: -w - 20, duration: 380, delay: 5000, ease: 'Quad.easeIn' },
      ],
      onComplete: () => box.destroy(),
    });
  }

  /** Visite guidée de l'écran titre ; à la fin (« C'est parti ! »), on part directement en Aventure. */
  private tour(): void {
    if (this.touring) return;
    this.touring = true;
    sfx.pick();
    const partner = getRosterEntry(save.data.selected ?? '');
    const k = (id: Parameters<typeof keyOf>[0]) => keyName(keyOf(id));
    const keys = {
      move: `${k('up')}${k('left')}${k('down')}${k('right')}`,
      choices: `${k('choice1')} à ${k('choice3')}`,
      reroll: k('reroll'),
      pause: k('pause'),
      touch: IS_TOUCH,
    };
    const steps = tutorialSteps(partner?.name ?? 'ton Pokémon', keys).filter((s) => !s.target || this.targets[s.target]);
    menuTutorial(this, steps, this.targets, partner?.id, (finished) => {
      // un peu plus tard : la touche Entrée qui ferme la visite ne doit pas aussi valider le menu
      this.time.delayedCall(80, () => (this.touring = false));
      this.wantTour = false;
      if (save.data.tutorialDone !== true) {
        save.data.tutorialDone = true;
        save.write();
      }
      if (finished) this.activate(ENTRIES.findIndex((e) => e.scene === 'Adventure'));
    });
  }

  /**
   * Pokémon (en couleur) qui se promènent sur la prairie, derrière le Pokémon du joueur : chacun marche,
   * s'arrête, fait demi-tour ; plus petits au loin. Ils suivent le défilement de la prairie.
   */
  private meadowWalkers(horizon: number): void {
    // toute la largeur de l'écran (plus large que 960 dans la version téléphone)
    const L = SCREEN.left;
    const R = L + SCREEN.width;
    const pool = Phaser.Utils.Array.Shuffle(ROSTER.filter((p) => p.id !== save.data.selected).map((p) => p.id)).slice(0, 11);
    const GROUND_DRIFT = 0.02; // défilement de la prairie (px / ms), voir titleBackdrop
    const walkers = pool.map((id, k) => {
      const y = horizon + 14 + ((k * 37) % 72);
      const t = (y - horizon) / 90; // 0 au loin, 1 tout près
      const img = this.add.image(Phaser.Math.Between(L, R), y, creatureKey(id)).setOrigin(0.5, 1);
      fitToSize(img, 26 + t * 18);
      img.setDepth(-89.95 + t * 0.9);
      const shadow = this.add.ellipse(img.x, y, img.displayWidth * 0.7, 6, 0x000000, 0.22).setDepth(img.depth - 0.001);
      const w = { img, shadow, dir: Math.random() < 0.5 ? -1 : 1, speed: 0.012 + Math.random() * 0.02, pause: 0, hop: Math.random() * 6 };
      img.setFlipX(w.dir > 0);
      return w;
    });
    this.events.on(Phaser.Scenes.Events.UPDATE, (_t: number, dt: number) => {
      for (const w of walkers) {
        w.pause -= dt;
        const moving = w.pause <= 0;
        if (moving && Math.random() < dt / 9000) {
          // petite pause, parfois demi-tour
          w.pause = 700 + Math.random() * 1600;
          if (Math.random() < 0.5) {
            w.dir = -w.dir;
            w.img.setFlipX(w.dir > 0);
          }
        }
        w.img.x += ((moving ? w.dir * w.speed : 0) - GROUND_DRIFT) * dt;
        if (w.img.x < L - 40) w.img.x = R + 40;
        if (w.img.x > R + 40) w.img.x = L - 40;
        w.hop += dt * (moving ? 0.012 : 0.004);
        const base = w.shadow.y;
        w.img.y = base - (moving ? Math.abs(Math.sin(w.hop)) * 4 : Math.abs(Math.sin(w.hop)) * 1);
        w.shadow.x = w.img.x;
      }
    });
  }

  /** Onglet du compte (en haut à gauche) : pseudo ; au clic, le panneau « Mon profil ». */
  private accountTab(): void {
    const name = currentPlayer();
    if (!name) return;
    // pseudo en haut, niveau de joueur et prestige en dessous ; l'emblème du prestige à gauche
    const lp = player();
    const t = label(this, 66, 25, name, 17, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
    const tier = PRESTIGE_TIERS[lp.prestige];
    const lv = label(this, 66, 45, `${playerMaxed(lp) ? 'Niveau MAX' : `Niveau ${lp.level}`}${lp.prestige ? ` · ${tier.name}` : ''}`, 12, '#3b6fd8', { strokeThickness: 0 }).setOrigin(0, 0.5);
    const w = Math.max(190, Math.max(t.width, lv.width) + 96);
    const bg = panel(this, 10, 8, w, 50, 'light').setInteractive({ useHandCursor: true });
    this.targets.account = new Phaser.Geom.Rectangle(6, 4, w + 8, 58);
    this.children.bringToTop(t);
    this.children.bringToTop(lv);
    this.add.circle(37, 33, 22, 0xe9e3cc).setStrokeStyle(2, 0xc9c2a6);
    this.add.image(37, 33, `emblem_${lp.prestige}`).setScale(0.6);
    label(this, 10 + w - 18, 33, '▾', 16, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0.5);
    // récompenses de niveau à récupérer : pastille rouge avec le nombre
    const pending = pendingRewardCount();
    if (pending > 0) {
      const g = this.add.graphics();
      g.fillStyle(UI.ink).fillCircle(10 + w - 2, 12, 12);
      g.fillStyle(0xe53935).fillCircle(10 + w - 2, 12, 10);
      label(this, 10 + w - 2, 11, pending > 99 ? '99+' : `${pending}`, pending > 99 ? 9 : 11, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
      this.tweens.add({ targets: g, alpha: 0.6, duration: 500, yoyo: true, repeat: -1 });
    }
    const go = (logout: boolean) => {
      if (logout) {
        newsShownTo = eventShownTo = null;
        save.unload();
        setCurrentPlayer(null);
      }
      this.scene.start('Login', logout ? { logout: true } : { switchFrom: name });
    };
    let open = false;
    bg.on('pointerup', () => {
      if (open || this.touring) return;
      open = true;
      sfx.pick();
      this.panelOpen = true;
      openAccountPanel(this, name, {
        switchAccount: () => go(false),
        logout: () => go(true),
        onClose: () => {
          open = false;
          this.panelOpen = false;
        },
      });
    });
  }

  private select(i: number, silent = false): void {
    const n = ENTRIES.length;
    this.cursor = ((i % n) + n) % n;
    this.items.forEach((t, k) => t.setColor(k === this.cursor ? '#e53935' : UI.textDark));
    this.arrow.setY(this.items[this.cursor].y);
    // icône de l'entrée choisie : petit rebond ; les autres un peu effacées
    this.icons.forEach((ic, k) => ic.setAlpha(k === this.cursor ? 1 : 0.8));
    const ic = this.icons[this.cursor];
    if (ic && !silent) {
      this.tweens.killTweensOf(ic);
      ic.setScale(0.5);
      this.tweens.add({ targets: ic, scale: 0.6, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
    }
    if (!silent) sfx.pick();
  }

  private activate(i: number): void {
    this.select(i, true);
    sfx.levelUp();
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(ENTRIES[i].scene));
  }
}
