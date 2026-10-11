import Phaser from 'phaser';
import { music } from '../audio/music';
import { ENEMIES } from '../config/enemies.config';
import { RARITIES } from '../config/rarities.config';
import { getRosterEntry } from '../config/roster';
import { generateBackdrops } from '../gfx/backdrops';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { panel, SLICE, UI } from '../gfx/uiKit';
import { save } from '../meta/save';
import { coinsBadge } from '../ui/screen';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';

interface Entry {
  text: string;
  scene: string;
}

const ENTRIES: Entry[] = [
  { text: 'AVENTURE', scene: 'Adventure' },
  { text: 'MODE INFINI', scene: 'Setup' },
  { text: 'POKÉDEX', scene: 'Collection' },
  { text: 'CAPTURE', scene: 'Gacha' },
  { text: 'ENTRAÎNEMENT', scene: 'Training' },
  { text: 'PARAMÈTRES', scene: 'Settings' },
];

/** Écran titre : décor au crépuscule, horde à l'horizon, Pokémon sur sa plateforme, menu à curseur. */
export class MenuScene extends Phaser.Scene {
  private cursor = 0;
  private items: Phaser.GameObjects.Text[] = [];
  private arrow!: Phaser.GameObjects.Text;

  constructor() {
    super('Menu');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    generateBackdrops(this);
    const { width, height } = VIEW;

    // --- décor en couches (parallaxe)
    this.add.image(0, 0, 'bg_sky').setOrigin(0);
    const clouds = [0, 1, 2].map((i) =>
      this.add.image(120 + i * 330, 60 + i * 28, 'bg_cloud').setAlpha(0.85).setScale(1 + (i % 2) * 0.5),
    );
    const far = this.add.tileSprite(0, height - 300, width, 180, 'bg_mount_far').setOrigin(0);
    const near = this.add.tileSprite(0, height - 250, width, 160, 'bg_mount_near').setOrigin(0);
    // horde de Pokémon sauvages en silhouette, qui avance à l'horizon
    const ids = Object.keys(ENEMIES);
    const horde = this.add.container(0, 0);
    for (let k = 0; k < 18; k++) {
      const id = ids[k % ids.length];
      const s = this.add.image(k * 62 + Phaser.Math.Between(-12, 12), height - 172 + Phaser.Math.Between(-6, 6), creatureKey(id));
      fitToSize(s, Phaser.Math.Between(22, 30));
      s.setTintFill(0x140c26).setAlpha(0.9);
      horde.add(s);
      this.tweens.add({ targets: s, y: s.y - 3, duration: 260 + k * 7, yoyo: true, repeat: -1 });
    }
    const meadow = this.add.tileSprite(0, height - 160, width, 160, 'bg_meadow').setOrigin(0);
    this.add.rectangle(0, height - 162, width, 4, 0x1e4a28).setOrigin(0);

    this.events.on(Phaser.Scenes.Events.UPDATE, (_t: number, dt: number) => {
      far.tilePositionX += dt * 0.004;
      near.tilePositionX += dt * 0.01;
      meadow.tilePositionX += dt * 0.03;
      horde.x -= dt * 0.012;
      if (horde.x < -62 * 6) horde.x += 62 * 6;
      clouds.forEach((c, i) => {
        c.x -= dt * (0.006 + i * 0.003);
        if (c.x < -60) c.x = width + 60;
      });
    });

    // --- logo
    const logo = this.add.container(width / 2, 78);
    const poke = label(this, 0, -26, 'POKÉ', 34, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 8 }).setOrigin(0.5);
    const surv = label(this, 0, 18, 'SURVIVOR', 62, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 12 }).setOrigin(0.5);
    const shadow = label(this, 4, 24, 'SURVIVOR', 62, '#10183a', { stroke: '#10183a', strokeThickness: 12 }).setOrigin(0.5).setAlpha(0.6);
    logo.add([shadow, poke, surv]);
    this.tweens.add({ targets: logo, y: 84, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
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
      const hero = this.add.image(px, py - 14, creatureKey(p.id)).setOrigin(0.5, 1);
      fitToSize(hero, 120);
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
    }

    // --- menu à curseur, façon jeux Pokémon
    const mx = width - 300;
    const my = 172;
    panel(this, mx, my, 270, 40 + ENTRIES.length * 44, 'light');
    this.items = ENTRIES.map((e, i) => {
      const t = label(this, mx + 52, my + 32 + i * 44, e.text, 22, UI.textDark, { strokeThickness: 0 }).setOrigin(0, 0.5);
      t.setInteractive({ useHandCursor: true });
      t.on('pointerover', () => this.select(i));
      t.on('pointerup', () => this.activate(i));
      return t;
    });
    this.arrow = label(this, mx + 26, 0, '▶', 20, '#e53935', { strokeThickness: 0 }).setOrigin(0.5);
    this.tweens.add({ targets: this.arrow, x: mx + 30, duration: 350, yoyo: true, repeat: -1 });
    this.select(0, true);

    const coins = coinsBadge(this, width - 16, 12);
    coins.setText(String(save.data.coins));
    label(this, width / 2, height - 14, '↑ ↓ / ZS : choisir   •   Entrée : valider   •   En jeu : ZQSD ou flèches, Échap : pause', 12, '#cfe8c8', { stroke: '#163a20', strokeThickness: 3 }).setOrigin(0.5);

    const kb = this.input.keyboard!;
    kb.on('keydown-UP', () => this.select(this.cursor - 1));
    kb.on('keydown-Z', () => this.select(this.cursor - 1));
    kb.on('keydown-DOWN', () => this.select(this.cursor + 1));
    kb.on('keydown-S', () => this.select(this.cursor + 1));
    kb.on('keydown-ENTER', () => this.activate(this.cursor));
    kb.on('keydown-SPACE', () => this.activate(this.cursor));
  }

  private select(i: number, silent = false): void {
    const n = ENTRIES.length;
    this.cursor = ((i % n) + n) % n;
    this.items.forEach((t, k) => t.setColor(k === this.cursor ? '#e53935' : UI.textDark));
    this.arrow.setY(this.items[this.cursor].y);
    if (!silent) sfx.pick();
  }

  private activate(i: number): void {
    this.select(i, true);
    sfx.levelUp();
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(ENTRIES[i].scene));
  }
}
