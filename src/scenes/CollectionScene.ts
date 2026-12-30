import Phaser from 'phaser';
import { music } from '../audio/music';
import { ATTACKS } from '../config/augments.config';
import { RARITIES, type RarityId } from '../config/rarities.config';
import { GENERATIONS, ROSTER, type GenerationId, type RosterEntry } from '../config/roster';
import { TYPES, type TypeId } from '../config/types.config';
import { toCss } from '../gfx/color';
import { creatureKey, fitToSize } from '../gfx/textures';
import { animateLook, ownedKey } from '../gfx/looks';
import { attackIcon } from '../game/upgrades';
import { save } from '../meta/save';
import { pokePrestigeKey } from '../gfx/emblems';
import { LOOKS, MAX_POKEMON_PRESTIGE } from '../config/prestige.config';
import { sfx } from '../gfx/sfx';
import { POKEMON_LEVELS, gainPokemonXp, pokemonXpToNext, statsAtLevel } from '../config/progression.config';
import { fmtNum } from '../config/achievements.config';
import { menuBackdrop } from '../gfx/backdrops';
import { drawBarFill, panel, SLICE, UI } from '../gfx/uiKit';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { badge } from '../ui/modal';
import { openPokemonPanel } from '../ui/pokemonPanel';
import { screenHeader } from '../ui/screen';
import { keep, label } from '../ui/text';
import { PHONE } from '../ui/touch';
import { setupView, VIEW, fullScreenRect } from '../ui/view';

type OwnedFilter = 'tous' | 'possedes' | 'manquants';

const CELL_W = 68;
const CELL_H = 82;
const GRID_X = 16;
const GRID_Y = 64;
const GRID_H = 540 - GRID_Y - 8;
/** Partie visible de la grille : l'intérieur du cadre (les vignettes ne passent pas sur sa bordure). */
const MASK_TOP = GRID_Y - 3;
const MASK_BOTTOM = GRID_Y + GRID_H - 7;
const VIS_H = MASK_BOTTOM - GRID_Y;
/** Fiche à droite : collée au bord de l'écran ; la grille prend toute la place à gauche (9 colonnes sur ordinateur, plus sur un téléphone large). */
const panelX = (): number => VIEW.width - 310;
const cols = (): number => Math.floor((panelX() - GRID_X - 10) / CELL_W);

const STAT_ROWS: { key: keyof RosterEntry['stats']; label: string; color: number }[] = [
  { key: 'hp', label: 'PV', color: 0x48d058 },
  { key: 'attack', label: 'Attaque', color: 0xff7043 },
  { key: 'defense', label: 'Défense', color: 0x42a5f5 },
  { key: 'speed', label: 'Vitesse', color: 0xffd54f },
  { key: 'luck', label: 'Chance', color: 0xba68c8 },
];

/** Pokédex : tous les Pokémon du jeu, filtres, fiche détaillée. */
export class CollectionScene extends Phaser.Scene {
  private rarityFilter = new Set<RarityId>();
  private typeFilter = new Set<TypeId>();
  private genFilter = new Set<GenerationId>();
  private ownedFilter: OwnedFilter = 'tous';
  /** Seulement les Pokémon dont on a la version shiny. */
  private shinyFilter = false;
  /** Nombres de prestiges cochés (tous cochés : « Avec prestige »). */
  private prestigeFilter = new Set<number>();
  private grid!: Phaser.GameObjects.Container;
  /** Pokémon affichés (après filtres) et vignettes existantes, par position dans la liste. */
  private list: RosterEntry[] = [];
  private cells = new Map<number, Phaser.GameObjects.Container>();
  private detail!: Phaser.GameObjects.Container;
  private counter!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private filterButton!: Button;
  private upgradeAllButton!: Button;
  private filterSummary!: Phaser.GameObjects.Text;
  private filterPanel: Phaser.GameObjects.Container | null = null;
  /** Fenêtre « apparence et prestiges » ouverte : la grille derrière ne défile pas. */
  private panelOpen = false;
  private scrollY = 0;
  private maxScroll = 0;
  private selectedId: string | null = null;
  private dragStart: { y: number; scroll: number } | null = null;
  /** Pokémon qui vient de monter de niveau (pour l'animation). */
  private justLeveled: string | null = null;
  private levelParticles!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() {
    super('Collection');
  }

  create(): void {
    this.panelOpen = false;
    setupView(this);
    music.play('menu');
    menuBackdrop(this, 0x6e1418, 0x1e070b);
    // Échap ferme d'abord la fenêtre des filtres
    this.coinsText = screenHeader(this, 'POKÉDEX', UI.red, undefined, () => {
      if (this.panelOpen) return; // Échap ferme la fenêtre du Pokémon (voir modal)
      if (this.filterPanel) this.toggleFilterPanel();
      else this.scene.start('Menu');
    });
    this.counter = label(this, 232, 27, '', 12, UI.text).setOrigin(0, 0.5);
    this.filterButton = new Button(this, panelX() - 75, 27, '▼ Filtres', () => this.toggleFilterPanel(), 120, 36, 'blue');
    this.filterSummary = label(this, panelX() - 152, 27, '', 12, UI.textDim).setOrigin(1, 0.5).setVisible(false);
    // donne d'un coup leurs Super Bonbons à tous les Pokémon qui en ont
    // un peu plus étroit que les autres pour laisser la place au compteur « Obtenus … »
    this.upgradeAllButton = new Button(this, panelX() - 222, 27, '▲ Tout améliorer', () => this.upgradeAll(), 160, 36, 'gold');
    // au-dessus des vignettes de la grille : celles qui défilent sous le bandeau (masquées) restent cliquables
    this.filterButton.setDepth(10);
    this.upgradeAllButton.setDepth(10);

    // fond de la grille
    panel(this, GRID_X - 10, GRID_Y - 8, cols() * CELL_W + 14, GRID_H + 8, 'panel');
    this.grid = this.add.container(0, 0);
    const maskShape = this.make.graphics({}, false).fillRect(GRID_X - 4, MASK_TOP, cols() * CELL_W + 6, MASK_BOTTOM - MASK_TOP);
    this.grid.setMask(maskShape.createGeometryMask());
    this.detail = this.add.container(panelX(), GRID_Y - 8);

    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (!this.filterPanel && !this.panelOpen) this.scrollTo(this.scrollY + dy * 0.6);
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.filterPanel && !this.panelOpen && p.worldX < panelX() && p.worldY > GRID_Y) this.dragStart = { y: p.worldY, scroll: this.scrollY };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragStart && p.isDown) this.scrollTo(this.dragStart.scroll - (p.worldY - this.dragStart.y));
    });
    this.input.on('pointerup', () => (this.dragStart = null));

    this.levelParticles = this.add.particles(0, 0, 'px', {
      speed: { min: 60, max: 220 },
      lifespan: { min: 400, max: 800 },
      scale: { start: 2, end: 0 },
      emitting: false,
    });
    this.levelParticles.setDepth(60);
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
    const { width, height } = VIEW;
    const box = this.add.container(0, 0).setDepth(100);
    this.filterPanel = box;
    const shade = fullScreenRect(this, 0x05060a, 0.6).setInteractive();
    shade.on('pointerup', () => this.toggleFilterPanel());
    // téléphone : panneau plus large (étiquettes plus grosses), chaque groupe tient sur ses lignes
    const pw = PHONE ? Math.min(width - 40, 900) : 640;
    const px = (width - pw) / 2;
    // contenu posé de haut en bas : chaque groupe commence sous la dernière ligne du précédent, puis le panneau prend sa hauteur
    const body = this.add.container(0, 0);
    body.add(label(this, px + 20, 14, 'FILTRES', 20, UI.textDark, { strokeThickness: 0 }));
    let y = 48;

    const section = (title: string) => {
      const t = label(this, px + 20, y, title.toUpperCase(), 12, '#5b6fa6', { strokeThickness: 0 });
      y += Math.max(16, Math.ceil(t.height));
      body.add([t, this.add.rectangle(px + 20, y, pw - 40, 2, 0xb9cdee).setOrigin(0)]);
      y += 17;
    };
    const place = (chips: Chip[]) => {
      let x = px + 20;
      for (const c of chips) {
        if (x + c.chipWidth > px + pw - 20) {
          x = px + 20;
          y += 27;
        }
        c.setPosition(x + c.chipWidth / 2, y);
        x += c.chipWidth + 6;
        body.add(c);
      }
      y += 19;
    };

    section('Rareté');
    place(
      (Object.keys(RARITIES) as RarityId[]).map((id) => {
        const chip: Chip = new Chip(this, 0, 0, RARITIES[id].label, RARITIES[id].color, () => {
          this.toggle(this.rarityFilter, id);
          chip.setOn(this.rarityFilter.has(id));
          this.refresh();
        });
        return chip.setOn(this.rarityFilter.has(id));
      }),
    );

    section('Type');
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
    );

    section('Génération');
    place(
      ([1, 2, 3, 4, 5] as GenerationId[]).map((g) => {
        const chip: Chip = new Chip(this, 0, 0, `${GENERATIONS[g].label} · ${GENERATIONS[g].region}`, [0, 0xe5533d, 0x5b8fd8, 0x3fae6a, 0x8a6ad8, 0x5a5a6a][g], () => {
          this.toggle(this.genFilter, g);
          chip.setOn(this.genFilter.has(g));
          this.refresh();
        });
        return chip.setOn(this.genFilter.has(g));
      }),
    );

    section('Obtention');
    const owned: [OwnedFilter, string][] = [
      ['tous', 'Tous'],
      ['possedes', 'Obtenus'],
      ['manquants', 'Non obtenus'],
    ];
    const ownedChips: Chip[] = owned.map(([key, text]) =>
      new Chip(this, 0, 0, text, UI.blue, () => {
        this.ownedFilter = key;
        ownedChips.forEach((c, i) => c.setOn(owned[i][0] === key));
        this.refresh();
      }).setOn(this.ownedFilter === key),
    );
    place(ownedChips);

    // se combinent : « Shiny » + « Avec prestige » = les shiny qui ont au moins un prestige
    section('Shiny et prestiges');
    const shinyChip: Chip = new Chip(this, 0, 0, '✦ Shiny', LOOKS.shiny.color, () => {
      this.shinyFilter = !this.shinyFilter;
      shinyChip.setOn(this.shinyFilter);
      this.refresh();
    });
    shinyChip.setOn(this.shinyFilter);
    const prestiges = Array.from({ length: MAX_POKEMON_PRESTIGE }, (_, i) => i + 1);
    const showPrestiges = () => {
      anyPrestige.setOn(this.allPrestiges);
      prestigeChips.forEach((c, i) => c.setOn(!this.allPrestiges && this.prestigeFilter.has(prestiges[i])));
      this.refresh();
    };
    const anyPrestige: Chip = new Chip(this, 0, 0, 'Avec prestige', LOOKS.prismatique.color, () => {
      this.prestigeFilter = new Set(this.allPrestiges ? [] : prestiges);
      showPrestiges();
    });
    const prestigeChips: Chip[] = prestiges.map(
      (n) =>
        new Chip(this, 0, 0, `${n}`, LOOKS.prismatique.color, () => {
          if (this.allPrestiges) this.prestigeFilter = new Set([n]); // « Avec prestige » était coché : on ne garde que celui-ci
          else this.toggle(this.prestigeFilter, n);
          showPrestiges();
        }, undefined, { key: pokePrestigeKey(n), scale: 0.4 }),
    );
    anyPrestige.setOn(this.allPrestiges);
    prestigeChips.forEach((c, i) => c.setOn(!this.allPrestiges && this.prestigeFilter.has(prestiges[i])));
    place([shinyChip, anyPrestige, ...prestigeChips]);

    const ph = y + 52;
    const py = (height - ph) / 2;
    body.setY(py);
    box.add([shade, panel(this, px, py, pw, ph, 'light').setInteractive(), body]);

    box.add(
      new Button(this, px + pw - 250, py + ph - 30, 'Réinitialiser', () => {
        this.rarityFilter.clear();
        this.typeFilter.clear();
        this.genFilter.clear();
        this.ownedFilter = 'tous';
        this.shinyFilter = false;
        this.prestigeFilter.clear();
        this.toggleFilterPanel();
        this.refresh();
      }, 150, 36, 'blue'),
    );
    box.add(new Button(this, px + pw - 90, py + ph - 30, 'Fermer', () => this.toggleFilterPanel(), 140, 36, 'red'));
  }

  /** « Avec prestige » : n'importe quel nombre de prestiges. */
  private get allPrestiges(): boolean {
    return this.prestigeFilter.size === MAX_POKEMON_PRESTIGE;
  }

  /** Nombre de filtres actifs et résumé affiché à côté du bouton. */
  private updateFilterSummary(): void {
    const n = this.rarityFilter.size + this.typeFilter.size + this.genFilter.size + (this.ownedFilter === 'tous' ? 0 : 1) + (this.shinyFilter ? 1 : 0) + (this.allPrestiges ? 1 : this.prestigeFilter.size);
    this.filterButton.setLabel(n ? `▼ Filtres (${n})` : '▼ Filtres');
    const parts = [
      ...[...this.rarityFilter].map((r) => RARITIES[r].label),
      ...[...this.typeFilter].map((t) => TYPES[t].label),
      ...(this.ownedFilter === 'possedes' ? ['Obtenus'] : this.ownedFilter === 'manquants' ? ['Non obtenus'] : []),
      ...(this.shinyFilter ? ['Shiny'] : []),
      ...(this.allPrestiges ? ['Avec prestige'] : [...this.prestigeFilter].sort().map((n) => `Prestige ${n}`)),
    ];
    let text = parts.join(', ');
    if (text.length > 18) text = text.slice(0, 17) + '…';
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
      if (this.genFilter.size && !this.genFilter.has(p.generation)) return false;
      const owned = save.isOwned(p.id);
      if (this.ownedFilter === 'possedes' && !owned) return false;
      if (this.ownedFilter === 'manquants' && owned) return false;
      if (this.shinyFilter && !save.hasShiny(p.id)) return false;
      if (this.prestigeFilter.size && !this.prestigeFilter.has(save.prestige(p.id))) return false;
      return true;
    });
  }

  /** Pokémon qui ont des Super Bonbons à manger (et pas encore au niveau max). */
  private pendingLevels(): number {
    return ROSTER.filter((p) => {
      const o = save.data.owned[p.id];
      return o && o.candies > 0 && o.level < POKEMON_LEVELS.maxLevel;
    }).length;
  }

  /** « Tout améliorer » : chaque Pokémon mange ses Super Bonbons (sans dépasser le niveau max). */
  private upgradeAll(): void {
    let levels = 0;
    let pokemon = 0;
    for (const p of ROSTER) {
      if (!save.reallyOwned(p.id)) continue;
      const r = save.feedCandies(p.id);
      if (r.used) {
        levels += r.levels;
        pokemon++;
      }
    }
    const b = this.upgradeAllButton;
    const msg = pokemon ? `+${levels} niveau${levels > 1 ? 'x' : ''} (${pokemon} Pokémon)` : 'Aucun Super Bonbon à donner';
    const t = label(this, b.x, b.y + 30, msg, 13, pokemon ? '#69f08a' : '#c9d3ea', { stroke: '#10121a', strokeThickness: 3 }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: t.y + 14, alpha: 0, delay: 900, duration: 500, onComplete: () => t.destroy() });
    if (pokemon) {
      sfx.levelUp();
      this.levelParticles.setParticleTint(0xffd54f);
      this.levelParticles.explode(40, b.x, b.y);
      if (this.selectedId && save.data.owned[this.selectedId]) this.justLeveled = this.selectedId;
    } else sfx.pick();
    this.refresh();
  }

  private refresh(): void {
    this.updateFilterSummary();
    const pending = this.pendingLevels();
    this.upgradeAllButton.setLabel(pending ? `▲ Tout améliorer (${pending})` : '▲ Tout améliorer').setAlpha(pending ? 1 : 0.55);
    this.coinsText.setText(`${save.data.coins}`);
    const ownedCount = ROSTER.filter((p) => save.isOwned(p.id)).length;
    const shinies = save.shinyCount();
    this.counter.setText(`Obtenus ${ownedCount}/${ROSTER.length}${shinies ? `  ✦ ${shinies}` : ''}${save.debugUnlockAll ? ' (debug)' : ''}`);
    this.counter.setScale(Math.min(1, (this.upgradeAllButton.x - 86 - this.counter.x) / this.counter.width)); // ne passe pas sous « Tout améliorer »

    this.grid.removeAll(true);
    this.cells.clear();
    const list = this.visible();
    this.list = list;
    if (list.length === 0) this.grid.add(label(this, GRID_X + 200, GRID_Y + 60, 'Aucun Pokémon pour ces filtres', 16, '#7f8aa8'));
    this.maxScroll = Math.max(0, Math.ceil(list.length / cols()) * CELL_H - VIS_H);
    this.scrollTo(this.scrollY);
    this.showDetail(this.selectedId);
  }

  private scrollTo(y: number): void {
    this.scrollY = Phaser.Math.Clamp(y, 0, this.maxScroll);
    this.grid.y = -this.scrollY;
    this.syncCells();
  }

  /**
   * Vignettes : seules les rangées visibles (et une de chaque côté) existent ; elles sont créées
   * et retirées au fil du défilement (le Pokédex s'ouvre vite même avec des centaines de Pokémon).
   */
  private syncCells(): void {
    const n = cols();
    const first = Math.max(0, Math.floor(this.scrollY / CELL_H) - 1);
    const last = Math.ceil((this.scrollY + GRID_H) / CELL_H) + 1;
    for (const [i, c] of this.cells) {
      const row = Math.floor(i / n);
      if (row < first || row > last) {
        this.tweens.killTweensOf(c.list);
        c.destroy();
        this.cells.delete(i);
      }
    }
    for (let i = first * n; i < Math.min(this.list.length, (last + 1) * n); i++) {
      if (this.cells.has(i)) continue;
      const c = this.cell(this.list[i], GRID_X + (i % n) * CELL_W, GRID_Y + Math.floor(i / n) * CELL_H);
      this.cells.set(i, c);
      this.grid.add(c);
    }
  }

  private cell(p: RosterEntry, x: number, y: number): Phaser.GameObjects.Container {
    const owned = save.isOwned(p.id);
    const hidden = !owned && p.rarity === 'secret';
    const color = RARITIES[p.rarity].color;
    const c = this.add.container(x, y);
    const selected = p.id === this.selectedId;
    const cs = SLICE.card;
    const bg = this.add
      .nineslice(0, 0, 'ui_card', undefined, CELL_W - 6, CELL_H - 6, cs, cs, cs, cs)
      .setOrigin(0)
      .setTint(owned ? color : 0x5a6078);
    if (selected) {
      // curseur de sélection doré qui clignote
      const sel = this.add.graphics();
      sel.lineStyle(2, UI.ink).strokeRect(-3, -3, CELL_W, CELL_H);
      sel.lineStyle(2, UI.gold).strokeRect(-1, -1, CELL_W - 4, CELL_H - 4);
      c.add(sel);
      this.tweens.add({ targets: sel, alpha: 0.35, duration: 420, yoyo: true, repeat: -1 });
    }
    // Secret non obtenu : ni sprite ni silhouette, juste un point d'interrogation
    const img = hidden
      ? label(this, (CELL_W - 6) / 2, 30, '?', 34, toCss(color)).setOrigin(0.5)
      : this.add.image((CELL_W - 6) / 2, 30, owned ? ownedKey(this, p.id) : creatureKey(p.id));
    if (img instanceof Phaser.GameObjects.Image) {
      fitToSize(img, 50);
      if (!owned) img.setTintFill(0x4a5064).setAlpha(0.9);
    }
    // version shiny obtenue : petite étoile dorée en haut à droite
    const shinyMark = owned && save.hasShiny(p.id) ? label(this, CELL_W - 12, 4, '✦', 13, '#ffe066', { stroke: '#6a4a00', strokeThickness: 3 }).setOrigin(0.5, 0) : null;
    const num = label(this, 6, 4, `${String(p.dex).padStart(3, '0')}`, 10, '#c9d3ea', { strokeThickness: 2 });
    const o = save.owned(p.id);
    if (owned && o) {
      // badge de niveau, en bas à droite de la vignette
      const max = o.level >= POKEMON_LEVELS.maxLevel;
      const bx = CELL_W - 10;
      const by = 46;
      const g = this.add.graphics();
      g.fillStyle(UI.ink).fillRect(bx - 27, by - 8, 28, 16);
      g.fillStyle(max ? 0xffc21a : 0xffd54f).fillRect(bx - 26, by - 7, 26, 14);
      g.fillStyle(max ? 0xb07800 : 0x1d2233).fillRect(bx - 24, by - 5, 22, 10);
      c.add(g);
      c.add(label(this, bx - 13, by, max ? 'MAX' : `Nv.${o.level}`, 9, max ? '#fff3b0' : '#ffd54f', { strokeThickness: 0 }).setOrigin(0.5));
      // prestiges passés : emblème, en bas à gauche
      const pr = save.prestige(p.id);
      if (pr) c.add(this.add.image(17, 45, pokePrestigeKey(pr)).setScale(0.5));
      // flèche verte quand le Pokémon a des Super Bonbons à manger
      if (!max && save.reallyOwned(p.id) && o.candies > 0) {
        const up = label(this, CELL_W - 14, 3, '▲', 12, '#69f08a').setOrigin(0.5, 0);
        c.add(up);
        this.tweens.add({ targets: up, y: -1, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    }
    const name = label(this, (CELL_W - 6) / 2, CELL_H - 19, owned ? p.name : '???', 11, owned ? '#ffffff' : '#9aa6c4', { strokeThickness: 2 }).setOrigin(0.5);
    if (name.width > CELL_W - 14) name.setScale((CELL_W - 14) / name.width);
    c.addAt([bg, img, num, name], 0); // sous le badge de niveau et le curseur
    if (shinyMark) c.add(shinyMark);
    // prestige à passer : pastille dans le coin (l'étoile du shiny se décale)
    if (save.canPrestige(p.id)) {
      shinyMark?.setX(CELL_W - 28);
      c.add(badge(this, CELL_W - 13, 8, 1, 9));
    }
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      if (Math.abs(ptr.upY - ptr.downY) > 12) return; // c'était un défilement
      if (ptr.worldY < MASK_TOP || ptr.worldY > MASK_BOTTOM) return; // vignette cachée par le masque
      // deuxième appui sur le même Pokémon : sa fenêtre (apparence, prestiges)
      if (this.selectedId === p.id && save.reallyOwned(p.id)) return this.openPanel(p.id);
      this.selectedId = p.id;
      this.refresh();
    });
    return c;
  }

  /** Fenêtre d'un Pokémon obtenu : apparence et prestiges. */
  private openPanel(id: string): void {
    if (this.panelOpen) return;
    this.panelOpen = true;
    this.dragStart = null;
    sfx.pick();
    openPokemonPanel(this, id, () => this.refresh(), () => (this.panelOpen = false));
  }

  private showDetail(id: string | null): void {
    const D = this.detail;
    D.removeAll(true);
    const p = ROSTER.find((r) => r.id === id) ?? null;
    const w = VIEW.width - panelX() - 8;
    const h = 540 - GRID_Y;
    // Fiche façon Pokédex : boîtier rouge, écran clair pour le sprite
    D.add(panel(this, 0, 0, w, h, 'card', UI.red));
    if (!p) {
      D.add(label(this, w / 2, h / 2, 'Choisis un Pokémon', 15, UI.textDim).setOrigin(0.5));
      return;
    }
    const owned = save.isOwned(p.id);
    const hidden = !owned && p.rarity === 'secret';
    const rar = RARITIES[p.rarity];

    // voyants du Pokédex
    const leds = this.add.graphics();
    leds.fillStyle(UI.ink).fillCircle(20, 18, 9);
    leds.fillStyle(0x4fc3f7).fillCircle(20, 18, 7);
    leds.fillStyle(0xffffff, 0.8).fillCircle(17, 15, 2);
    [0xff5252, 0xffd54f, 0x69f08a].forEach((c, i) => {
      leds.fillStyle(UI.ink).fillCircle(38 + i * 12, 14, 4);
      leds.fillStyle(c).fillCircle(38 + i * 12, 14, 3);
    });
    D.add(leds);
    D.add(label(this, w - 12, 8, `N° ${String(p.dex).padStart(3, '0')}`, 13, '#ffffff').setOrigin(1, 0));

    // écran
    D.add(panel(this, 12, 32, w - 24, 104, 'light'));
    const scr = this.add.graphics();
    for (let yy = 40; yy < 130; yy += 4) scr.fillStyle(0xdfe7f2, 0.5).fillRect(18, yy, w - 36, 1);
    scr.fillStyle(0xc8d6c0).fillEllipse(w / 2, 106, 100, 14);
    D.add(scr);
    if (hidden) {
      D.add(label(this, w / 2, 82, '?', 70, toCss(rar.color)).setOrigin(0.5));
    } else {
      // au-dessus du bouton « Apparence / Prestige »
      const img = this.add.image(w / 2, 74, owned ? ownedKey(this, p.id) : creatureKey(p.id));
      fitToSize(img, 74);
      if (!owned) img.setTintFill(0x4a5064);
      D.add(img);
      if (owned) animateLook(this, img, p.id, save.look(p.id), { every: 650 });
      // Pokémon obtenu : l'écran entier ouvre la fenêtre d'apparence et de prestiges
      if (save.reallyOwned(p.id)) {
        const cs = SLICE.chip;
        const t = label(this, 0, 0, 'APPARENCE / PRESTIGE ▸', 10, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
        const bw = Math.ceil(t.width) + 22;
        const chip = this.add.nineslice(w / 2, 123, 'ui_chip', undefined, bw, 20, cs, cs, cs, cs).setTint(0x4a6ab0);
        t.setPosition(w / 2, 122);
        const zone = this.add.zone(12, 32, w - 24, 104).setOrigin(0).setInteractive({ useHandCursor: true });
        zone.on('pointerup', () => this.openPanel(p.id));
        // prestige atteint, et son emblème dessous
        const pr = save.prestige(p.id);
        if (pr) {
          const pt = label(this, 20, 40, `Prestige ${pr}`, 12, '#8a5a00', { strokeThickness: 0 });
          D.add([pt, this.add.image(20 + Math.max(26, pt.width / 2), 81, pokePrestigeKey(pr))]);
        }
        D.add([chip, t, zone]);
        // prestige à passer : pastille, comme sur le menu
        if (save.canPrestige(p.id)) D.add(badge(this, w / 2 + bw / 2 - 2, 115, 1, 9));
      }
    }
    // étiquette de rareté dans le coin de l'écran
    const rs = SLICE.chip;
    const rl = label(this, 0, 0, rar.label.toUpperCase(), 10, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
    const rw = rl.width + 14;
    D.add(this.add.nineslice(w - 20 - rw / 2, 48, 'ui_chip', undefined, rw, 18, rs, rs, rs, rs).setTint(rar.color));
    D.add(rl.setPosition(w - 20 - rw / 2, 47));

    D.add(label(this, w / 2, 150, owned ? p.name.toUpperCase() : '???', 20).setOrigin(0.5));
    if (hidden) {
      D.add(label(this, w / 2, 200, 'Pokémon secret.\nObtiens-le pour découvrir\nsa fiche.', 14, '#f0c8cc', { align: 'center' }).setOrigin(0.5, 0));
      return;
    }

    // Types
    const badgeW = 74;
    p.types.forEach((t, i) => {
      const bx = w / 2 + (i - (p.types.length - 1) / 2) * (badgeW + 6);
      D.add(this.add.nineslice(bx, 174, 'ui_chip', undefined, badgeW, 18, rs, rs, rs, rs).setTint(TYPES[t].color));
      D.add(label(this, bx, 173, TYPES[t].label.toUpperCase(), 10, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
    });

    // Stats au niveau actuel (barres relatives au maximum du Pokédex au niveau max)
    const o = save.owned(p.id);
    const level = o?.level ?? 1;
    const stats = statsAtLevel(p.stats, level);
    let y = 190;
    const bars = this.add.graphics();
    D.add(bars);
    for (const row of STAT_ROWS) {
      const max = Math.max(...ROSTER.map((r) => statsAtLevel(r.stats, POKEMON_LEVELS.maxLevel)[row.key]));
      const v = stats[row.key];
      D.add(label(this, 12, y, row.label, 12, '#f4e2e2'));
      D.add(label(this, w - 12, y, String(v), 12).setOrigin(1, 0));
      const bw = w - 128;
      bars.fillStyle(UI.ink).fillRect(74, y + 3, bw + 4, 10);
      bars.fillStyle(0x242b3f).fillRect(76, y + 5, bw, 6);
      drawBarFill(bars, 76, y + 5, bw, 6, v / max, row.color);
      y += 18;
    }

    // Attaque signature
    y += 4;
    const atk = ATTACKS[p.signature];
    const icon = attackIcon(p.signature);
    D.add(label(this, 12, y, 'ATTAQUE SIGNATURE', 11, '#ffcb05'));
    y += 18;
    const ss = SLICE.slot;
    D.add(this.add.nineslice(26, y + 12, 'ui_slot', undefined, 32, 32, ss, ss, ss, ss).setTint(icon.color));
    if (icon.image) D.add(this.add.image(26, y + 12, icon.image));
    else if (icon.texture) D.add(this.add.image(26, y + 12, icon.texture).setScale(2.5).setTint(icon.color));
    if (icon.glyph) D.add(label(this, 26, y + 12, icon.glyph, 16, toCss(icon.color)).setOrigin(0.5));
    D.add(label(this, 48, y - 2, atk.name, 14, toCss(TYPES[atk.type].color)));
    const desc = label(this, 48, y + 15, atk.description, 10, '#f4e2e2', { wordWrap: { width: w - 58 }, strokeThickness: 2 });
    D.add(desc);
    y += Math.max(42, desc.height + 20);

    // Niveau, XP et Super Bonbons
    if (!o) {
      // passe à la ligne pour rester dans la fiche (texte plus gros sur téléphone)
      D.add(label(this, 12, y, 'Non obtenu : à trouver au Booster Shop', 12, '#f0c8cc', { wordWrap: { width: w - 24 } }));
      return;
    }
    const maxed = o.level >= POKEMON_LEVELS.maxLevel;
    // Emblème de niveau : anneau doré, numéro au centre
    const ex = 34;
    const ey = y + 24;
    const emblem = this.add.container(ex, ey);
    const eg = this.add.graphics();
    eg.fillStyle(0x0b0d14).fillCircle(0, 2, 24);
    eg.fillStyle(maxed ? 0xffc21a : 0xd4a017).fillCircle(0, 0, 23);
    eg.fillStyle(0xfff3b0).fillCircle(-6, -8, 4);
    eg.fillStyle(maxed ? 0x8a5a00 : 0x1d2233).fillCircle(0, 0, 18);
    eg.lineStyle(2, 0xfff3b0, 0.8).strokeCircle(0, 0, 18);
    emblem.add(eg);
    emblem.add(label(this, 0, -9, 'NV', 9, '#ffe9a0', { strokeThickness: 2 }).setOrigin(0.5));
    emblem.add(label(this, 0, 4, String(o.level), o.level >= 100 ? 16 : 20, '#ffffff').setOrigin(0.5));
    D.add(emblem);

    // à droite de l'emblème : titre, barre d'XP du niveau, Super Bonbons en réserve
    const cx0 = 66;
    D.add(label(this, cx0, y, maxed ? 'NIVEAU MAX' : 'NIVEAU', 13, '#ffd54f'));
    D.add(label(this, w - 10, y, `${o.level} / ${POKEMON_LEVELS.maxLevel}`, 13, '#c9d3ea').setOrigin(1, 0));
    const need = pokemonXpToNext(o.level);
    const xb = this.add.graphics();
    const xbw = w - cx0 - 10;
    xb.fillStyle(UI.ink).fillRect(cx0 - 2, y + 17, xbw + 4, 16);
    xb.fillStyle(0x242b3f).fillRect(cx0, y + 19, xbw, 12);
    drawBarFill(xb, cx0, y + 19, xbw, 12, maxed ? 1 : o.xp / need, maxed ? 0xd4a017 : 0x42a5f5);
    D.add(xb);
    D.add(label(this, cx0 + xbw / 2, y + 25, save.canPrestige(p.id) ? 'Prestige disponible !' : maxed ? 'Niveau maximum !' : `${fmtNum(o.xp)} / ${fmtNum(need)} XP (en jouant)`, 10, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
    const candy = this.add.graphics();
    drawCandy(candy, cx0 + 12, y + 45);
    D.add(candy);
    const candyXp = o.candies * POKEMON_LEVELS.candyXp;
    const target = gainPokemonXp(o.level, o.xp, candyXp).level;
    const done = save.finished(p.id);
    if (done) D.add(label(this, cx0 + 28, y + 38, 'Doublons : des pièces', 11, '#c9a8ac', { strokeThickness: 2 }));
    else {
      D.add(label(this, cx0 + 28, y + 38, `${o.candies} Super Bonbon${o.candies > 1 ? 's' : ''}${maxed ? ' (gardés)' : ''}`, 12, '#ffffff'));
      D.add(label(this, w - 10, y + 39, maxed ? '' : o.candies ? `→ Nv. ${target}` : `${POKEMON_LEVELS.candyXp} XP chacun`, keep(11), !maxed && o.candies ? '#69f08a' : '#c9a8ac', { strokeThickness: 2 }).setOrigin(1, 0));
    }
    y += 56;

    if (this.justLeveled === p.id) {
      this.justLeveled = null;
      emblem.setScale(0.4);
      this.tweens.add({ targets: emblem, scale: 1, duration: 420, ease: 'Back.easeOut' });
      this.levelParticles.setParticleTint(0xffd54f);
      this.levelParticles.explode(30, panelX() + ex, GRID_Y - 8 + ey);
      sfx.levelUp();
    }

    const bw = (w - 30) / 2;
    const canFeed = !maxed && o.candies > 0 && save.reallyOwned(p.id);
    if (!maxed) {
      const up = new Button(this, 10 + bw / 2, h - 24, '▲ Donner les bonbons', () => {
        const r = save.feedCandies(p.id);
        if (!r.used) {
          sfx.pick();
          return;
        }
        if (r.levels) this.justLeveled = p.id;
        else sfx.pick();
        this.refresh();
      }, bw, 36, canFeed ? 'gold' : 'dark');
      up.setAlpha(canFeed ? 1 : 0.7);
      D.add(up);
    } else if (save.canPrestige(p.id)) {
      D.add(new Button(this, 10 + bw / 2, h - 24, `▲ Prestige ${save.prestige(p.id) + 1}`, () => this.openPanel(p.id), bw, 36, 'gold'));
    }
    const alone = save.finished(p.id);
    const isSel = save.data.selected === p.id;
    const play = new Button(this, !alone ? w - 10 - bw / 2 : w / 2, h - 24, isSel ? '✓ Choisi' : 'Jouer avec', () => {
      save.data.selected = p.id;
      save.write();
      this.refresh();
    }, !alone ? bw : w - 30, 36, isSel ? 'dark' : 'blue');
    D.add(play);
  }
}

/** Super Bonbon (pixel art) : bonbon bleu emballé, centré en (x, y). */
function drawCandy(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  // papillotes
  g.fillStyle(UI.ink).fillTriangle(x - 13, y - 7, x - 13, y + 7, x - 4, y);
  g.fillStyle(UI.ink).fillTriangle(x + 13, y - 7, x + 13, y + 7, x + 4, y);
  g.fillStyle(0xb8d0ff).fillTriangle(x - 12, y - 5, x - 12, y + 5, x - 5, y);
  g.fillStyle(0xb8d0ff).fillTriangle(x + 12, y - 5, x + 12, y + 5, x + 5, y);
  // bonbon
  g.fillStyle(UI.ink).fillCircle(x, y, 7);
  g.fillStyle(0x4a78e0).fillCircle(x, y, 6);
  g.fillStyle(0x7aa4ff).fillCircle(x - 1, y - 1, 4);
  g.fillStyle(0xffffff, 0.9).fillRect(x - 3, y - 4, 2, 2);
}
