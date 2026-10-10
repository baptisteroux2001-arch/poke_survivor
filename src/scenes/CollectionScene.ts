import Phaser from 'phaser';
import { music } from '../audio/music';
import { ATTACKS } from '../config/augments.config';
import { RARITIES, type RarityId } from '../config/rarities.config';
import { ROSTER, type RosterEntry } from '../config/roster';
import { TYPES, type TypeId } from '../config/types.config';
import { toCss } from '../gfx/color';
import { creatureKey, fitToSize } from '../gfx/textures';
import { attackIcon } from '../game/upgrades';
import { save } from '../meta/save';
import { POKEMON_LEVELS, levelUpCost, statsAtLevel } from '../config/progression.config';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { label } from '../ui/text';

type OwnedFilter = 'tous' | 'possedes' | 'manquants';

const CELL_W = 68;
const CELL_H = 82;
const COLS = 9;
const GRID_X = 16;
const GRID_Y = 64;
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
  private filterButton!: Button;
  private filterSummary!: Phaser.GameObjects.Text;
  private filterPanel: Phaser.GameObjects.Container | null = null;
  private scrollY = 0;
  private maxScroll = 0;
  private selectedId: string | null = null;
  private dragStart: { y: number; scroll: number } | null = null;

  constructor() {
    super('Collection');
  }

  create(): void {
    music.play('menu');
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x10131c).setOrigin(0);
    label(this, 16, 10, 'COLLECTION', 26, '#ffd84a');
    this.counter = label(this, 210, 17, '', 15, '#c9d3ea');
    new Button(this, width - 70, 24, '← Menu', () => this.scene.start('Menu'), 120, 32);
    this.filterButton = new Button(this, PANEL_X - 80, 24, 'Filtres', () => this.toggleFilterPanel(), 130, 32);
    this.filterSummary = label(this, PANEL_X - 152, 24, '', 12, '#9aa6c4').setOrigin(1, 0.5);
    this.input.keyboard!.on('keydown-ESC', () => (this.filterPanel ? this.toggleFilterPanel() : this.scene.start('Menu')));

    this.grid = this.add.container(0, 0);
    const maskShape = this.make.graphics({}, false).fillRect(GRID_X - 4, GRID_Y - 4, COLS * CELL_W + 8, GRID_H + 8);
    this.grid.setMask(maskShape.createGeometryMask());
    this.panel = this.add.container(PANEL_X, GRID_Y - 4);

    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (!this.filterPanel) this.scrollTo(this.scrollY + dy * 0.6);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.filterPanel && p.x < PANEL_X && p.y > GRID_Y) this.dragStart = { y: p.y, scroll: this.scrollY };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragStart && p.isDown) this.scrollTo(this.dragStart.scroll - (p.y - this.dragStart.y));
    });
    this.input.on('pointerup', () => (this.dragStart = null));

    this.selectedId = save.data.selected;
    this.refresh();
  }

  /** Panneau de filtres : rareté, type et obtention, dans une seule fenêtre. */
  private toggleFilterPanel(): void {
    if (this.filterPanel) {
      this.filterPanel.destroy();
      this.filterPanel = null;
      return;
    }
    const { width, height } = this.scale;
    const panel = this.add.container(0, 0).setDepth(100);
    this.filterPanel = panel;
    const shade = this.add.rectangle(0, 0, width, height, 0x05060a, 0.6).setOrigin(0).setInteractive();
    shade.on('pointerup', () => this.toggleFilterPanel());
    const pw = 640;
    const ph = 330;
    const px = (width - pw) / 2;
    const py = (height - ph) / 2;
    panel.add([shade, this.add.rectangle(px, py, pw, ph, 0x161b28).setOrigin(0).setStrokeStyle(2, 0x8fa6d6).setInteractive()]);
    panel.add(label(this, px + 20, py + 14, 'FILTRES', 20, '#ffd84a'));

    const section = (title: string, y: number) => panel.add(label(this, px + 20, y, title, 13, '#9aa6c4'));
    const place = (chips: Chip[], y: number) => {
      let x = px + 20;
      let row = y;
      for (const c of chips) {
        if (x + c.chipWidth > px + pw - 20) {
          x = px + 20;
          row += 28;
        }
        c.setPosition(x + c.chipWidth / 2, row);
        x += c.chipWidth + 6;
        panel.add(c);
      }
    };

    section('Rareté', py + 52);
    place(
      (Object.keys(RARITIES) as RarityId[]).map((id) => {
        const chip: Chip = new Chip(this, 0, 0, RARITIES[id].label, RARITIES[id].color, () => {
          this.toggle(this.rarityFilter, id);
          chip.setOn(this.rarityFilter.has(id));
          this.refresh();
        });
        return chip.setOn(this.rarityFilter.has(id));
      }),
      py + 82,
    );

    section('Type', py + 112);
    place(
      (Object.keys(TYPES) as TypeId[]).map((id) => {
        const chip: Chip = new Chip(
          this,
          0,
          0,
          TYPES[id].label,
          TYPES[id].color,
          () => {
            this.toggle(this.typeFilter, id);
            chip.setOn(this.typeFilter.has(id));
            this.refresh();
          },
          70,
        );
        return chip.setOn(this.typeFilter.has(id));
      }),
      py + 142,
    );

    section('Obtention', py + 230);
    const owned: [OwnedFilter, string][] = [
      ['tous', 'Tous'],
      ['possedes', 'Obtenus'],
      ['manquants', 'Non obtenus'],
    ];
    const ownedChips: Chip[] = owned.map(([key, text]) =>
      new Chip(this, 0, 0, text, 0x8fa6d6, () => {
        this.ownedFilter = key;
        ownedChips.forEach((c, i) => c.setOn(owned[i][0] === key));
        this.refresh();
      }).setOn(this.ownedFilter === key),
    );
    place(ownedChips, py + 260);

    panel.add(
      new Button(this, px + pw - 250, py + ph - 28, 'Réinitialiser', () => {
        this.rarityFilter.clear();
        this.typeFilter.clear();
        this.ownedFilter = 'tous';
        this.toggleFilterPanel();
        this.refresh();
      }, 150, 34),
    );
    panel.add(new Button(this, px + pw - 90, py + ph - 28, 'Fermer', () => this.toggleFilterPanel(), 140, 34));
  }

  /** Nombre de filtres actifs et résumé affiché à côté du bouton. */
  private updateFilterSummary(): void {
    const n = this.rarityFilter.size + this.typeFilter.size + (this.ownedFilter === 'tous' ? 0 : 1);
    this.filterButton.setLabel(n ? `Filtres (${n})` : 'Filtres');
    const parts = [
      ...[...this.rarityFilter].map((r) => RARITIES[r].label),
      ...[...this.typeFilter].map((t) => TYPES[t].label),
      ...(this.ownedFilter === 'possedes' ? ['Obtenus'] : this.ownedFilter === 'manquants' ? ['Non obtenus'] : []),
    ];
    let text = parts.join(', ');
    if (text.length > 34) text = text.slice(0, 33) + '…';
    this.filterSummary.setText(text);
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
    this.updateFilterSummary();
    const ownedCount = ROSTER.filter((p) => save.isOwned(p.id)).length;
    this.counter.setText(`${ownedCount} / ${ROSTER.length} obtenus${save.data.settings.debugUnlockAll ? ' • debug' : ''}`);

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
    // Secret non obtenu : ni sprite ni silhouette, juste un point d'interrogation
    const img = hidden
      ? label(this, (CELL_W - 6) / 2, 30, '?', 34, toCss(color)).setOrigin(0.5)
      : this.add.image((CELL_W - 6) / 2, 30, creatureKey(p.id));
    if (img instanceof Phaser.GameObjects.Image) {
      fitToSize(img, 50);
      if (!owned) img.setTintFill(0x4a5064).setAlpha(0.9);
    }
    const num = label(this, 4, 2, `#${String(p.dex).padStart(3, '0')}`, 10, '#7f8aa8', { strokeThickness: 2 });
    const lvl = save.owned(p.id)?.level;
    if (owned && lvl && lvl > 1) c.add(label(this, CELL_W - 10, 2, `Nv${lvl}`, 10, '#ffd54f', { strokeThickness: 2 }).setOrigin(1, 0));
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

    if (hidden) {
      this.panel.add(label(this, w / 2, 70, '?', 80, toCss(rar.color)).setOrigin(0.5));
    } else {
      const img = this.add.image(w / 2, 70, creatureKey(p.id));
      fitToSize(img, 110);
      if (!owned) img.setTintFill(0x4a5064);
      this.panel.add(img);
    }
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

    // Stats au niveau actuel (barres relatives au maximum de la collection au niveau max)
    const o = save.owned(p.id);
    const level = o?.level ?? 1;
    const stats = statsAtLevel(p.stats, level);
    let y = 178;
    for (const row of STAT_ROWS) {
      const max = Math.max(...ROSTER.map((r) => statsAtLevel(r.stats, POKEMON_LEVELS.maxLevel)[row.key]));
      const v = stats[row.key];
      this.panel.add(label(this, 10, y, row.label, 12, '#c9d3ea'));
      this.panel.add(label(this, w - 10, y, String(v), 12).setOrigin(1, 0));
      this.panel.add(this.add.rectangle(74, y + 8, w - 120, 8, 0x0d1018).setOrigin(0, 0.5));
      this.panel.add(this.add.rectangle(74, y + 8, (w - 120) * (v / max), 8, row.color).setOrigin(0, 0.5));
      y += 18;
    }

    // Attaque signature
    y += 4;
    const atk = ATTACKS[p.signature];
    const icon = attackIcon(p.signature);
    this.panel.add(label(this, 10, y, 'ATTAQUE SIGNATURE', 11, '#9aa6c4'));
    y += 18;
    if (!icon.image) this.panel.add(this.add.rectangle(24, y + 12, 28, 28, 0x0d1018).setStrokeStyle(2, icon.color));
    if (icon.image) this.panel.add(this.add.image(24, y + 12, icon.image));
    else if (icon.texture) this.panel.add(this.add.image(24, y + 12, icon.texture).setScale(2.5).setTint(icon.color));
    if (icon.glyph) this.panel.add(label(this, 24, y + 12, icon.glyph, 16, toCss(icon.color)).setOrigin(0.5));
    this.panel.add(label(this, 46, y, atk.name, 14, toCss(TYPES[atk.type].color)));
    this.panel.add(label(this, 46, y + 17, atk.description, 10, '#c9d3ea', { wordWrap: { width: w - 56 }, strokeThickness: 2 }));
    y += 44;

    // Niveau et fragments
    if (!o) {
      this.panel.add(label(this, 10, y, 'Non obtenu : à trouver dans les captures', 12, '#7f8aa8'));
      return;
    }
    const cost = levelUpCost(o.level, p.rarity);
    this.panel.add(label(this, 10, y, `NIVEAU ${o.level} / ${POKEMON_LEVELS.maxLevel}`, 14, '#ffd54f'));
    for (let k = 0; k < POKEMON_LEVELS.maxLevel; k++) {
      this.panel.add(this.add.rectangle(140 + k * 15, y + 9, 12, 8, k < o.level ? 0xffd54f : 0x2a3040).setOrigin(0, 0.5));
    }
    y += 22;
    if (cost) {
      const ratio = Math.min(1, o.fragments / cost.fragments);
      this.panel.add(this.add.rectangle(10, y + 7, w - 20, 12, 0x0d1018).setOrigin(0, 0.5));
      this.panel.add(this.add.rectangle(10, y + 7, (w - 20) * ratio, 12, ratio >= 1 ? 0x69f08a : 0x7e57c2).setOrigin(0, 0.5));
      this.panel.add(label(this, w / 2, y + 7, `Fragments : ${o.fragments} / ${cost.fragments}`, 11, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
    } else {
      this.panel.add(label(this, 10, y, `Niveau max  •  Fragments : ${o.fragments}`, 12, '#c9d3ea'));
    }

    const bw = (w - 30) / 2;
    const canLevel = !!cost && o.fragments >= cost.fragments && save.data.coins >= cost.coins && save.reallyOwned(p.id);
    if (cost) {
      const up = new Button(this, 10 + bw / 2, h - 24, `▲ Niveau ${o.level + 1}`, () => {
        if (!save.levelUp(p.id, cost)) return;
        this.cameras.main.flash(250, 255, 230, 140);
        this.refresh();
      }, bw, 34);
      up.setAlpha(canLevel ? 1 : 0.45);
      this.panel.add(up);
    }
    const isSel = save.data.selected === p.id;
    const play = new Button(this, cost ? w - 10 - bw / 2 : w / 2, h - 24, isSel ? '✓ Choisi' : 'Jouer avec', () => {
      save.data.selected = p.id;
      save.write();
      this.refresh();
    }, cost ? bw : w - 30, 34);
    this.panel.add(play);
  }
}
