import Phaser from 'phaser';
import { HARDCORE, REGIONS } from '../config/adventure.config';
import { hardcoreTexture } from '../gfx/hardcoreArt';
import { REGION_IDS, type RegionId } from '../config/maps.config';
import { music } from '../audio/music';
import { ACHIEVEMENTS, CATEGORIES, fmtNum, type AchievementCategory, type AchievementFamily } from '../config/achievements.config';
import { menuBackdrop } from '../gfx/backdrops';
import { CaptureFx } from '../gfx/captureFx';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { drawBarFill, panel, UI } from '../gfx/uiKit';
import { claim, claimAll, claimableCount, pendingTiers, tierClaimed, tierDescription, tierReached, tierTitle } from '../meta/achievements';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { screenHeader } from '../ui/screen';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';

const LIST_X = 206;
const LIST_Y = 64;
/** Largeur de la liste : jusqu'au bord droit de l'écran (730 sur ordinateur). */
const listW = (): number => VIEW.width - LIST_X - 24;
const ROW_H = 44;
/** Aventure : lignes un peu plus serrées, sous les sous-onglets des régions. */
const ADV_ROW_H = 40;
/** Bas du cadre de la liste (la liste défile dedans quand elle est plus haute). */
const listBottom = (): number => VIEW.height - 14;
/** Zone visible de la liste (masque). */
const VIS_TOP = LIST_Y - 2;
const visH = (): number => listBottom() - 4 - VIS_TOP;

/** Succès : missions à paliers qui rapportent des pièces (onglets par catégorie). */
export class AchievementsScene extends Phaser.Scene {
  private category: AchievementCategory = 'combat';
  /** Aventure : région affichée (sous-onglets Kanto, Johto, Hoenn). */
  private region: RegionId | 'hardcore' = 'kanto';
  private list!: Phaser.GameObjects.Container;
  private tabs!: Phaser.GameObjects.Container;
  private footer!: Phaser.GameObjects.Container;
  private coins!: Phaser.GameObjects.Text;
  private fx!: CaptureFx;
  private scrollY = 0;
  private maxScroll = 0;
  private scrollBar!: Phaser.GameObjects.Graphics;
  private dragStart: { y: number; scroll: number } | null = null;
  /** Le doigt a fait défiler la liste : l'appui en cours ne compte pas comme un clic. */
  private dragged = false;

  constructor() {
    super('Achievements');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    menuBackdrop(this, 0x3a2a10, 0x100a04);
    this.fx = new CaptureFx(this);
    const total = ACHIEVEMENTS.reduce((n, f) => n + f.targets.length, 0);
    const done = ACHIEVEMENTS.reduce((n, f) => n + tierClaimed(f), 0);
    this.coins = screenHeader(this, 'SUCCÈS', 0xf0a020, `${done} / ${total} paliers récupérés`);
    this.coins.setText(`${save.data.coins}`);
    panel(this, LIST_X - 8, LIST_Y - 6, listW() + 16, listBottom() - LIST_Y + 6, 'light');
    this.tabs = this.add.container(0, 0);
    this.list = this.add.container(0, 0);
    const maskShape = this.make.graphics({}, false).fillRect(LIST_X - 4, VIS_TOP, listW() + 8, visH());
    this.list.setMask(maskShape.createGeometryMask());
    this.scrollBar = this.add.graphics();
    this.footer = this.add.container(0, 0);
    // défilement : molette, ou glisser le doigt sur la liste
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.scrollTo(this.scrollY + dy * 0.6));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.dragged = false;
      if (p.worldX > LIST_X - 8 && p.worldY > VIS_TOP && p.worldY < VIS_TOP + visH()) this.dragStart = { y: p.worldY, scroll: this.scrollY };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragStart || !p.isDown) return;
      if (Math.abs(p.worldY - this.dragStart.y) > 8) this.dragged = true;
      if (this.dragged) this.scrollTo(this.dragStart.scroll - (p.worldY - this.dragStart.y));
    });
    this.input.on('pointerup', () => (this.dragStart = null));
    // première catégorie avec quelque chose à récupérer
    this.category = CATEGORIES.find((c) => ACHIEVEMENTS.some((f) => f.category === c.id && pendingTiers(f) > 0))?.id ?? 'combat';
    this.region = ([...REGION_IDS, 'hardcore'] as const).find((r) => ACHIEVEMENTS.some((f) => f.region === r && pendingTiers(f) > 0)) ?? 'kanto';
    this.refresh();
  }

  private refresh(): void {
    this.drawTabs();
    this.drawList();
    this.drawFooter();
    this.coins.setText(`${save.data.coins}`);
  }

  private drawTabs(): void {
    this.tabs.removeAll(true);
    CATEGORIES.forEach((c, i) => {
      const y = 86 + i * 54;
      const on = c.id === this.category;
      const b = new Button(this, 104, y, c.label, () => {
        if (this.category === c.id) return;
        sfx.pick();
        this.category = c.id;
        this.scrollY = 0;
        this.list.removeAll(true);
        this.refresh();
      }, 168, 44, on ? 'gold' : 'dark');
      this.tabs.add(b);
      const n = ACHIEVEMENTS.filter((f) => f.category === c.id).reduce((k, f) => k + pendingTiers(f), 0);
      if (n > 0) {
        const g = this.add.graphics();
        g.fillStyle(UI.ink).fillCircle(178, y - 16, 11);
        g.fillStyle(0xe53935).fillCircle(178, y - 16, 9);
        this.tabs.add(g);
        this.tabs.add(label(this, 178, y - 17, `${n}`, 12, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
      }
    });
  }

  private scrollTo(y: number): void {
    this.scrollY = Phaser.Math.Clamp(y, 0, this.maxScroll);
    this.list.y = -this.scrollY;
    const g = this.scrollBar.clear();
    if (this.maxScroll <= 0) return;
    // barre de défilement à droite du cadre
    const x = LIST_X + listW() + 2;
    const h = visH();
    const th = Math.max(30, (h * h) / (h + this.maxScroll));
    g.fillStyle(0x000000, 0.18).fillRoundedRect(x, VIS_TOP, 4, h, 2);
    g.fillStyle(0x8a7a50).fillRoundedRect(x, VIS_TOP + (h - th) * (this.scrollY / this.maxScroll), 4, th, 2);
  }

  /** Clic sur un élément de la liste : pas pendant un défilement, ni sur une ligne cachée par le masque. */
  private listTap(fn: () => void): () => void {
    return () => {
      const y = this.input.activePointer.worldY;
      if (this.dragged || y < VIS_TOP || y > VIS_TOP + visH()) return;
      fn();
    };
  }

  private drawList(): void {
    const keep = this.list.length > 0 ? this.scrollY : 0;
    this.list.removeAll(true);
    let bottom: number;
    if (this.category !== 'aventure') {
      const fams = ACHIEVEMENTS.filter((f) => f.category === this.category);
      fams.forEach((f, i) => this.row(f, LIST_Y + 4 + i * ROW_H));
      bottom = LIST_Y + 4 + fams.length * ROW_H;
    } else bottom = this.drawAdventure();
    this.maxScroll = Math.max(0, bottom - (VIS_TOP + visH()) + 2);
    this.scrollTo(keep);
  }

  /** Aventure : renvoie le bas de la dernière ligne. */
  private drawAdventure(): number {
    // Aventure : sous-onglets des régions (puis le Hardcore), avec les 8 mondes et la Ligue de la région choisie
    ([...REGION_IDS, 'hardcore'] as const).forEach((r, i) => {
      const step = listW() / 6;
      const x = LIST_X + step / 2 + i * step;
      const on = r === this.region;
      const b = new Button(this, x, LIST_Y + 16, r === 'hardcore' ? HARDCORE.name : REGIONS[r].name, this.listTap(() => {
        if (this.region === r) return;
        sfx.pick();
        this.region = r;
        this.scrollY = 0;
        this.list.removeAll(true);
        this.refresh();
      }), 114, 30, on ? (r === 'hardcore' ? 'red' : 'gold') : 'dark');
      this.list.add(b);
      const n = ACHIEVEMENTS.filter((f) => f.region === r).reduce((k, f) => k + pendingTiers(f), 0);
      if (n > 0) {
        const g = this.add.graphics();
        g.fillStyle(UI.ink).fillCircle(x + 52, LIST_Y + 4, 10);
        g.fillStyle(0xe53935).fillCircle(x + 52, LIST_Y + 4, 8);
        this.list.add(g);
        this.list.add(label(this, x + 52, LIST_Y + 3, `${n}`, 11, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
      }
    });
    const line = this.add.graphics();
    line.fillStyle(0xc9c2a6).fillRect(LIST_X, LIST_Y + 36, listW(), 2);
    this.list.add(line);
    const fams = ACHIEVEMENTS.filter((f) => f.region === this.region);
    fams.forEach((f, i) => this.row(f, LIST_Y + 42 + i * ADV_ROW_H, ADV_ROW_H));
    return LIST_Y + 42 + fams.length * ADV_ROW_H;
  }

  private row(f: AchievementFamily, y: number, h = ROW_H): void {
    // lignes plus serrées (Aventure) : tout remonte un peu
    const dy = Math.round((h - ROW_H) / 2);
    y += dy;
    const c = this.list;
    const x = LIST_X;
    const claimed = tierClaimed(f);
    const reached = tierReached(f);
    const finished = claimed >= f.targets.length;
    const shown = Math.min(claimed + 1, f.targets.length);
    const target = f.targets[shown - 1];
    const progress = f.progress(save.data);
    const fmt = (n: number) => (f.format ? f.format(n) : fmtNum(n));

    const bg = this.add.graphics();
    bg.fillStyle(pendingTiers(f) > 0 ? 0xfff3c4 : 0xffffff, 0.7).fillRoundedRect(x, y - dy, listW(), h - 4, 6);
    bg.lineStyle(1, 0xc9c2a6).strokeRoundedRect(x, y - dy, listW(), h - 4, 6);
    c.add(bg);
    // pastille
    const ic = this.add.graphics();
    ic.fillStyle(UI.ink).fillCircle(x + 22, y + 20, 17);
    ic.fillStyle(f.color).fillCircle(x + 22, y + 20, 15);
    ic.fillStyle(0xffffff, 0.25).fillCircle(x + 18, y + 15, 6);
    c.add(ic);
    if (f.icon.creature && this.textures.exists(creatureKey(f.icon.creature))) {
      const im = this.add.image(x + 22, y + 21, creatureKey(f.icon.creature));
      fitToSize(im, 28);
      c.add(im);
    } else if (f.icon.tex && this.textures.exists(f.icon.tex.startsWith('hc_') ? hardcoreTexture(this, f.icon.tex.slice(3)) : f.icon.tex)) {
      const im = this.add.image(x + 22, y + 20, f.icon.tex);
      im.setScale(Math.min(26 / im.width, 26 / im.height));
      c.add(im);
    } else c.add(label(this, x + 22, y + 19, f.icon.text ?? '★', 13, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5));
    // titre, paliers, description
    const title = label(this, x + 48, y + 3, tierTitle(f, shown), 15, UI.textDark, { strokeThickness: 0 });
    c.add(title);
    for (let k = 0; k < f.targets.length; k++) {
      const pip = this.add.graphics();
      const px = x + 54 + title.width + k * 11;
      pip.fillStyle(UI.ink).fillRect(px - 1, y + 8, 9, 9);
      pip.fillStyle(k < claimed ? UI.gold : k < reached ? 0x69f08a : 0xd0ccbc).fillRect(px, y + 9, 7, 7);
      c.add(pip);
    }
    c.add(label(this, x + 48, y + 22, finished ? 'Tous les paliers sont terminés !' : tierDescription(f, shown, fmtNum), 12, '#5b6fa6', { strokeThickness: 0 }));
    // progression
    const bx = x + listW() - 330;
    const bw = 150;
    const bar = this.add.graphics();
    bar.fillStyle(UI.ink).fillRect(bx - 2, y + 12, bw + 4, 14);
    bar.fillStyle(0x3a4060).fillRect(bx, y + 14, bw, 10);
    drawBarFill(bar, bx, y + 14, bw, 10, finished ? 1 : Phaser.Math.Clamp(progress / target, 0, 1), finished ? UI.gold : 0x48b050);
    c.add(bar);
    const ptxt = finished ? 'Terminé' : `${fmt(Math.min(progress, target))} / ${fmt(target)}`;
    c.add(label(this, bx + bw / 2, y + 18, ptxt, 11, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5));
    // récompense et bouton
    if (!finished) {
      c.add(this.add.image(x + listW() - 146, y + 19, 'coin').setScale(2.2));
      c.add(label(this, x + listW() - 134, y + 19, `+${fmtNum(f.rewards[shown - 1])}`, 14, '#b07800', { strokeThickness: 0 }).setOrigin(0, 0.5));
    }
    if (pendingTiers(f) > 0) {
      const b = new Button(this, x + listW() - 50, y + 19, 'Récupérer', this.listTap(() => this.collect(f, x + listW() - 50, y + 19 - this.scrollY)), 92, 30, 'gold');
      c.add(b);
      this.tweens.add({ targets: b, scale: 1.05, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (finished) c.add(label(this, x + listW() - 50, y + 19, '✓', 20, '#2e9e44', { strokeThickness: 0 }).setOrigin(0.5));
  }

  private drawFooter(): void {
    this.footer.removeAll(true);
    const n = claimableCount();
    const sum = ACHIEVEMENTS.reduce((t, f) => {
      for (let k = tierClaimed(f); k < tierReached(f); k++) t += f.rewards[k] ?? 0;
      return t;
    }, 0);
    // sous les onglets, à gauche : la liste garde toute la hauteur de l'écran
    const cx = 104;
    const by = VIEW.height - 34;
    const msg = label(this, cx, n ? by - 30 : by, n ? `${n} palier${n > 1 ? 's' : ''} · +${fmtNum(sum)}` : 'Joue pour débloquer\nde nouveaux paliers !', 12, n ? '#ffcb05' : UI.textDim, { align: 'center' }).setOrigin(0.5);
    this.footer.add(msg);
    if (n > 0) {
      const b = new Button(this, cx, by, 'Tout récupérer', () => {
        const got = claimAll();
        this.reward(got, cx, by);
      }, 168, 36, 'gold');
      this.footer.add(b);
    }
  }

  private collect(f: AchievementFamily, x: number, y: number): void {
    this.reward(claim(f), x, y);
  }

  private reward(coins: number, x: number, y: number): void {
    if (coins <= 0) return;
    sfx.levelUp();
    this.fx.burst(x, y, 30, [0xffcb05, 0xfff3b0, 0xffffff], 260, 100);
    const t = label(this, x, y - 10, `+${fmtNum(coins)}`, 22, toCss(0xffcb05), { stroke: '#3a2600', strokeThickness: 5 }).setOrigin(0.5).setDepth(100);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
    this.refresh();
  }
}
