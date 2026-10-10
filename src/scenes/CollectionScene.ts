import Phaser from 'phaser';
import { ATTACKS } from '../config/augments.config';
import { RARITIES, type RarityId } from '../config/rarities.config';
import { ROSTER, type RosterEntry } from '../config/roster';
import { TYPES, type TypeId } from '../config/types.config';
import { toCss } from '../gfx/color';
import { creatureKey, fitToSize } from '../gfx/textures';
import { attackIcon } from '../game/upgrades';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { label } from '../ui/text';

type OwnedFilter = 'tous' | 'possedes' | 'manquants';

const CELL_W = 68;
const CELL_H = 82;
const COLS = 9;
const GRID_X = 16;
const GRID_Y = 116;
const GRID_H = 540 - GRID_Y - 8;
const PANEL_X = 650;

const STAT_ROWS: { key: keyof RosterEntry['stats']; label: string; color: number }[] = [
  { key: 'hp', label: 'PV', color: 0x5ee36b },
  { key: 'attack', label: 'Attaque', color: 0xff7043 },
  { key: 'defense', label: 'Défense', color: 0x42a5f5 },
  { key: 'speed', label: 'Vitesse', color: 0xffd54f },
  { key: 'luck', label: 'Chance', color: 0xba68c8 },
];

/** Collection : tous les Pokémon du jeu, filtres, fiche détaillée. */
export class CollectionScene extends Phaser.Scene {
  private rarityFilter = new Set<RarityId>();
  private typeFilter = new Set<TypeId>();
  private ownedFilter: OwnedFilter = 'tous';
  private grid!: Phaser.GameObjects.Container;
  private panel!: Phaser.GameObjects.Container;
  private counter!: Phaser.GameObjects.Text;
  private ownedChips: Chip[] = [];
  private scrollY = 0;
  private maxScroll = 0;
  private selectedId: string | null = null;
  private dragStart: { y: number; scroll: number } | null = null;

  constructor() {
    super('Collection');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x10131c).setOrigin(0);
    label(this, 16, 10, 'COLLECTION', 26, '#ffd84a');
    this.counter = label(this, 210, 17, '', 15, '#c9d3ea');
    new Button(this, width - 70, 24, '← Menu', () => this.scene.start('Menu'), 120, 32);
    this.input.keyboard!.once('keydown-ESC', () => this.scene.start('Menu'));

    this.buildFilters();

    this.grid = this.add.container(0, 0);
    const maskShape = this.make.graphics({}, false).fillRect(GRID_X - 4, GRID_Y - 4, COLS * CELL_W + 8, GRID_H + 8);
    this.grid.setMask(maskShape.createGeometryMask());
    this.panel = this.add.container(PANEL_X, GRID_Y - 4);

    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.scrollTo(this.scrollY + dy * 0.6));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x < PANEL_X && p.y > GRID_Y) this.dragStart = { y: p.y, scroll: this.scrollY };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragStart && p.isDown) this.scrollTo(this.dragStart.scroll - (p.y - this.dragStart.y));
    });
    this.input.on('pointerup', () => (this.dragStart = null));

    this.selectedId = save.data.selected;
    this.refresh();
  }

  private buildFilters(): void {
    let x = 16;
    const y1 = 58;
    for (const id of Object.keys(RARITIES) as RarityId[]) {
      const r = RARITIES[id];
      const chip = new Chip(this, 0, y1, r.label, r.color, () => {
        this.toggle(this.rarityFilter, id);
        chip.setOn(this.rarityFilter.has(id));
        this.refresh();
      });
      chip.x = x + chip.chipWidth / 2;
      x += chip.chipWidth + 6;
    }
    x += 14;
    const owned: [OwnedFilter, string][] = [
      ['tous', 'Tous'],
      ['possedes', 'Obtenus'],
      ['manquants', 'Non obtenus'],
    ];
    this.ownedChips = owned.map(([key, text]) => {
      const chip = new Chip(this, 0, y1, text, 0x8fa6d6, () => {
        this.ownedFilter = key;
        this.ownedChips.forEach((c, i) => c.setOn(owned[i][0] === key));
        this.refresh();
      });
      chip.x = x + chip.chipWidth / 2;
      x += chip.chipWidth + 6;
      return chip.setOn(key === 'tous');
    });

    x = 16;
    const y2 = 88;
    for (const id of Object.keys(TYPES) as TypeId[]) {
      const t = TYPES[id];
      const chip = new Chip(
        this,
        0,
        y2,
        t.label,
        t.color,
        () => {
          this.toggle(this.typeFilter, id);
          chip.setOn(this.typeFilter.has(id));
          this.refresh();
        },
        58,
      );
      chip.x = x + 29;
      x += 62;
    }
  }

  private toggle<T>(set: Set<T>, v: T): void {
    if (set.has(v)) set.delete(v);
    else set.add(v);
  }

  private visible(): RosterEntry[] {
    return ROSTER.filter((p) => {
      if (this.rarityFilter.size && !this.rarityFilter.has(p.rarity)) return false;
      if (this.typeFilter.size && !p.types.some((t) => this.typeFilter.has(t))) return false;
      const owned = save.isOwned(p.id);
      if (this.ownedFilter === 'possedes' && !owned) return false;
      if (this.ownedFilter === 'manquants' && owned) return false;
      return true;
    });
  }

  private refresh(): void {
    const ownedCount = ROSTER.filter((p) => save.isOwned(p.id)).length;
    this.counter.setText(`${ownedCount} / ${ROSTER.length} obtenus${save.data.settings.debugUnlockAll ? '  (debug : tout débloqué)' : ''}`);

    this.grid.removeAll(true);
    const list = this.visible();
    list.forEach((p, i) => this.grid.add(this.cell(p, GRID_X + (i % COLS) * CELL_W, GRID_Y + Math.floor(i / COLS) * CELL_H)));
    if (list.length === 0) this.grid.add(label(this, GRID_X + 200, GRID_Y + 60, 'Aucun Pokémon pour ces filtres', 16, '#7f8aa8'));
    this.maxScroll = Math.max(0, Math.ceil(list.length / COLS) * CELL_H - GRID_H);
    this.scrollTo(this.scrollY);
    this.showDetail(this.selectedId);
  }

  private scrollTo(y: number): void {
    this.scrollY = Phaser.Math.Clamp(y, 0, this.maxScroll);
    this.grid.y = -this.scrollY;
  }

  private cell(p: RosterEntry, x: number, y: number): Phaser.GameObjects.Container {
    const owned = save.isOwned(p.id);
    const hidden = !owned && p.rarity === 'secret';
    const color = RARITIES[p.rarity].color;
    const c = this.add.container(x, y);
    const selected = p.id === this.selectedId;
    const bg = this.add
      .rectangle(0, 0, CELL_W - 6, CELL_H - 6, selected ? 0x2a3550 : 0x1a2030)
      .setOrigin(0)
      .setStrokeStyle(selected ? 3 : 2, owned ? color : 0x3a3f52);
    const img = this.add.image((CELL_W - 6) / 2, 30, creatureKey(p.id));
    fitToSize(img, 50);
    if (!owned) img.setTintFill(0x22252f).setAlpha(0.9);
    const num = label(this, 4, 2, `#${String(p.dex).padStart(3, '0')}`, 10, '#7f8aa8', { strokeThickness: 2 });
    const name = label(this, (CELL_W - 6) / 2, CELL_H - 18, hidden ? '???' : p.name, 11, owned ? '#ffffff' : '#7f8aa8', { strokeThickness: 2 }).setOrigin(0.5);
    if (name.width > CELL_W - 10) name.setScale((CELL_W - 10) / name.width);
    c.add([bg, img, num, name]);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      if (Math.abs(ptr.upY - ptr.downY) > 6) return; // c'était un défilement
      this.selectedId = p.id;
      this.refresh();
    });
    return c;
  }

  private showDetail(id: string | null): void {
    this.panel.removeAll(true);
    const p = ROSTER.find((r) => r.id === id) ?? null;
    const w = 960 - PANEL_X - 12;
    const h = 540 - GRID_Y - 4;
    this.panel.add(this.add.rectangle(0, 0, w, h, 0x161b28).setOrigin(0).setStrokeStyle(2, p ? RARITIES[p.rarity].color : 0x3a3f52));
    if (!p) {
      this.panel.add(label(this, w / 2, h / 2, 'Choisis un Pokémon', 15, '#7f8aa8').setOrigin(0.5));
      return;
    }
    const owned = save.isOwned(p.id);
    const hidden = !owned && p.rarity === 'secret';
    const rar = RARITIES[p.rarity];

    const img = this.add.image(w / 2, 70, creatureKey(p.id));
    fitToSize(img, 110);
    if (!owned) img.setTintFill(0x22252f);
    this.panel.add(img);
    this.panel.add(label(this, 10, 6, `N° ${String(p.dex).padStart(3, '0')}`, 12, '#9aa6c4'));
    this.panel.add(label(this, w - 10, 6, rar.label.toUpperCase(), 12, toCss(rar.color)).setOrigin(1, 0));
    this.panel.add(label(this, w / 2, 134, hidden ? '???' : p.name, 22).setOrigin(0.5));
    if (hidden) {
      this.panel.add(label(this, w / 2, 190, 'Pokémon secret.\nObtiens-le pour découvrir\nsa fiche.', 14, '#9aa6c4', { align: 'center' }).setOrigin(0.5, 0));
      return;
    }

    // Types
    const badgeW = 70;
    p.types.forEach((t, i) => {
      const bx = w / 2 + (i - (p.types.length - 1) / 2) * (badgeW + 6);
      this.panel.add(this.add.rectangle(bx, 160, badgeW, 18, TYPES[t].color).setStrokeStyle(1, 0x10121a));
      this.panel.add(label(this, bx, 160, TYPES[t].label.toUpperCase(), 11, '#10121a', { strokeThickness: 0 }).setOrigin(0.5));
    });

    // Stats (barres relatives au maximum de la collection)
    let y = 182;
    for (const row of STAT_ROWS) {
      const max = Math.max(...ROSTER.map((r) => r.stats[row.key]));
      const v = p.stats[row.key];
      this.panel.add(label(this, 10, y, row.label, 12, '#c9d3ea'));
      this.panel.add(label(this, w - 10, y, String(v), 12).setOrigin(1, 0));
      this.panel.add(this.add.rectangle(74, y + 8, w - 120, 8, 0x0d1018).setOrigin(0, 0.5));
      this.panel.add(this.add.rectangle(74, y + 8, (w - 120) * (v / max), 8, row.color).setOrigin(0, 0.5));
      y += 20;
    }

    // Attaque signature
    y += 6;
    const atk = ATTACKS[p.signature];
    const icon = attackIcon(p.signature);
    this.panel.add(label(this, 10, y, 'ATTAQUE SIGNATURE', 11, '#9aa6c4'));
    y += 18;
    this.panel.add(this.add.rectangle(24, y + 12, 28, 28, 0x0d1018).setStrokeStyle(2, icon.color));
    if (icon.texture) this.panel.add(this.add.image(24, y + 12, icon.texture).setScale(2.5).setTint(icon.color));
    if (icon.glyph) this.panel.add(label(this, 24, y + 12, icon.glyph, 16, toCss(icon.color)).setOrigin(0.5));
    this.panel.add(label(this, 46, y, atk.name, 14, toCss(TYPES[atk.type].color)));
    this.panel.add(label(this, 46, y + 17, atk.description, 10, '#c9d3ea', { wordWrap: { width: w - 56 }, strokeThickness: 2 }));
    y += 50;

    // Progression
    const o = save.owned(p.id);
    this.panel.add(label(this, 10, y, o ? `Niveau ${o.level}   •   Fragments : ${o.fragments}` : 'Non obtenu', 13, o ? '#ffffff' : '#7f8aa8'));
    if (o) {
      const isSel = save.data.selected === p.id;
      const btn = new Button(this, w / 2, h - 24, isSel ? '✓ Pokémon choisi' : 'Jouer avec', () => {
        save.data.selected = p.id;
        save.write();
        this.refresh();
      }, w - 30, 34);
      this.panel.add(btn);
    }
  }
}
