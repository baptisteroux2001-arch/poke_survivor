import Phaser from 'phaser';
import { music } from '../audio/music';
import { DIFFICULTIES, DIFFICULTY_IDS, STEP_SECONDS, type DifficultyId } from '../config/difficulty.config';
import { MAPS, MAP_IDS, REGION_IDS, REGION_MAPS, type RegionId } from '../config/maps.config';
import { REGIONS } from '../config/adventure.config';
import { menuBackdrop } from '../gfx/backdrops';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { neoPreview } from '../gfx/neo';
import { panel, UI } from '../gfx/uiKit';
import { save } from '../meta/save';
import { Button } from '../ui/Button';
import { screenHeader } from '../ui/screen';
import { keep, label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';
import { PHONE } from '../ui/touch';
import { onAction } from '../meta/keybinds';

/** Cartes de difficulté : plus larges sur un téléphone large (textes plus gros). */
const cardW = (): number => (PHONE ? Math.min(262, Math.floor((VIEW.width - 40) / 4) - 12) : 214);
const CARD_H = 222;
/** Ligne des boutons de région (sous les cartes de difficulté, sans les toucher même agrandies). */
const REGION_Y = 340;
/** Haut de l'aperçu des cartes. */
const MAPS_Y = 362;

/** Préparation du mode Survie : choix de la difficulté, aperçu des cartes possibles (tirées au hasard). */
type SurvivalRegion = RegionId | 'melange';

export class SetupScene extends Phaser.Scene {
  private choice: DifficultyId = 'facile';
  /** Région des cartes tirées au hasard (« melange » : les 3). */
  private region: SurvivalRegion = 'melange';
  private regionButtons: { r: SurvivalRegion; b: Button }[] = [];
  private mapsBox: Phaser.GameObjects.Container | null = null;
  private cards: { id: DifficultyId; box: Phaser.GameObjects.Container; cursor: Phaser.GameObjects.Graphics }[] = [];

  constructor() {
    super('Setup');
  }

  create(): void {
    setupView(this);
    music.play('menu');
    const { width, height } = VIEW;
    const CARD_W = cardW();
    // carte étroite (téléphone 16:9) : textes à leur taille d'ordinateur pour tenir
    const rowSize = CARD_W < 250 ? keep(12) : 12;
    this.choice = save.data.settings.difficulty;
    this.region = save.data.settings.survivalRegion ?? 'melange';
    this.mapsBox = null;
    menuBackdrop(this, 0x163a2a, 0x08140e);
    screenHeader(this, 'SURVIE', 0x2e9a4e, 'Survis le plus longtemps possible').setText(`${save.data.coins}`);

    // Difficultés
    label(this, width / 2, 60, 'DIFFICULTÉ', 15, '#ffcb05').setOrigin(0.5);
    const pct = (m: number) => (m === 1 ? 'normal' : `×${String(m).replace('.', ',')}`);
    this.cards = DIFFICULTY_IDS.map((id, i) => {
      const d = DIFFICULTIES[id];
      const x = width / 2 + (i - (DIFFICULTY_IDS.length - 1) / 2) * (CARD_W + 12);
      const box = this.add.container(x, 190);
      box.add(panel(this, -CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 'panel'));
      const band = this.add.graphics();
      band.fillStyle(d.color).fillRect(-CARD_W / 2 + 8, -CARD_H / 2 + 8, CARD_W - 16, 28);
      band.fillStyle(0xffffff, 0.3).fillRect(-CARD_W / 2 + 8, -CARD_H / 2 + 8, CARD_W - 16, 4);
      band.fillStyle(0x000000, 0.25).fillRect(-CARD_W / 2 + 8, -CARD_H / 2 + 33, CARD_W - 16, 3);
      box.add(band);
      box.add(label(this, 0, -CARD_H / 2 + 22, d.label.toUpperCase(), 18, '#ffffff', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0.5));
      const rows: [string, string][] = [
        ['PV des ennemis', pct(d.hpMult)],
        ['Dégâts des ennemis', pct(d.damageMult)],
        ['PV des boss', pct(d.bossHpMult)],
        ['Dégâts des boss', pct(d.bossDamageMult)],
        ['Pièces gagnées', pct(d.coinMult)],
        // multiplicateur atteint au premier palier (×1,1 puis ×1,2… en Facile)
        [STEP_SECONDS % 60 === 0 ? `Difficulté / ${STEP_SECONDS / 60} min` : `Difficulté / ${STEP_SECONDS} s`, `×${String(Math.round((1 + d.stepBonus) * 100) / 100).replace('.', ',')}`],
        ['PV boss / retour', `×${String(d.bossGrowth).replace('.', ',')}`],
        ['Dégâts boss / retour', `×${String(d.bossDamageGrowth).replace('.', ',')}`],
        ['Cadence boss', d.bossTempo === 1 ? 'normal' : `×${String(d.bossTempo).replace('.', ',')}${d.bossZoneBonus ? ' +zones' : ''}`],
        [`Vitesse ennemis / ${STEP_SECONDS} s`, `+${String(Math.round(d.speedPerStep * 1000) / 10).replace('.', ',')} %`],
      ];
      rows.forEach(([k, v], r) => {
        const y = -CARD_H / 2 + 50 + r * 17.5;
        box.add(label(this, -CARD_W / 2 + 14, y, k, rowSize, UI.textDim).setOrigin(0, 0.5));
        const good = r >= 5 ? false : r === 4 ? v !== 'normal' && Number(v.slice(1).replace(',', '.')) > 1 : v !== 'normal' && Number(v.slice(1).replace(',', '.')) < 1;
        box.add(label(this, CARD_W / 2 - 14, y, v, rowSize, r >= 5 ? '#ffcb05' : v === 'normal' ? UI.text : good ? '#69f08a' : '#ff8a80').setOrigin(1, 0.5));
      });
      const cursor = this.add.graphics();
      cursor.lineStyle(3, UI.ink).strokeRect(-CARD_W / 2 - 5, -CARD_H / 2 - 5, CARD_W + 10, CARD_H + 10);
      cursor.lineStyle(3, UI.gold).strokeRect(-CARD_W / 2 - 3, -CARD_H / 2 - 3, CARD_W + 6, CARD_H + 6);
      box.add(cursor);
      this.tweens.add({ targets: cursor, alpha: 0.35, duration: 420, yoyo: true, repeat: -1 });
      const hit = this.add.zone(0, 0, CARD_W, CARD_H).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.select(id));
      box.add(hit);
      return { id, box, cursor };
    });

    // Région, puis les cartes possibles (tirées au hasard)
    const my = REGION_Y;
    label(this, width / 2 - 330, my, 'CARTES', 15, '#ffcb05').setOrigin(0.5);
    const choices: SurvivalRegion[] = [...REGION_IDS, 'melange'];
    this.regionButtons = choices.map((r, i) => ({
      r,
      b: new Button(this, width / 2 - 228 + i * 114, my, r === 'melange' ? 'MÉLANGE' : REGIONS[r].name.toUpperCase(), () => this.pickRegion(r), 108, 30, 'blue'),
    }));
    this.pickRegion(this.region, false);

    new Button(this, width / 2, height - 36, '▶  JOUER', () => this.start(), 280, 48, 'red');
    const kb = this.input.keyboard!;
    onAction(this, 'left', () => this.step(-1));
    onAction(this, 'right', () => this.step(1));
    kb.on('keydown-ENTER', () => this.start());
    kb.on('keydown-SPACE', () => this.start());
    this.select(this.choice, false);
  }

  /** Région choisie : boutons et aperçu des cartes de la région (ou de toutes les cartes en mélange). */
  private pickRegion(r: SurvivalRegion, sound = true): void {
    this.region = r;
    this.regionButtons.forEach(({ r: id, b }) => b.setAlpha(id === r ? 1 : 0.55).setScale(id === r ? 1.06 : 1));
    this.mapsBox?.destroy();
    const box = this.add.container(0, 0);
    this.mapsBox = box;
    const { width } = VIEW;
    if (r === 'melange') {
      // mélange : trop de cartes pour toutes les montrer ; une fiche par région avec l'aperçu de ses cartes
      const y = MAPS_Y;
      box.add(panel(this, width / 2 - 380, y, 760, 104, 'panel'));
      box.add(label(this, width / 2, y + 17, `MÉLANGE : les ${MAP_IDS.length} cartes des ${REGION_IDS.length} régions, tirées au hasard`, 14, '#ffffff').setOrigin(0.5));
      const cw = 140;
      const tile = 15;
      REGION_IDS.forEach((id, i) => {
        const cx = width / 2 - 370 + i * (cw + 10);
        const cy = y + 32;
        const R = REGIONS[id];
        const maps = REGION_MAPS[id];
        const g = this.add.graphics();
        g.fillStyle(UI.ink).fillRoundedRect(cx - 2, cy - 2, cw + 4, 64, 8);
        g.fillStyle(0x141c30).fillRoundedRect(cx, cy, cw, 60, 7);
        g.fillStyle(R.color).fillRoundedRect(cx, cy, cw, 26, { tl: 7, tr: 7, bl: 0, br: 0 });
        g.fillStyle(0xffffff, 0.25).fillRect(cx + 4, cy + 2, cw - 8, 3);
        g.fillStyle(0x000000, 0.3).fillRect(cx, cy + 24, cw, 2);
        box.add(g);
        box.add(label(this, cx + 8, cy + 13, R.name.toUpperCase(), 14, '#ffffff', { stroke: '#10121a', strokeThickness: 4 }).setOrigin(0, 0.5));
        // nombre de cartes : pastille claire, chiffre foncé, bien lisible
        // (la pastille suit la largeur du texte : elle ne déborde plus, même avec le texte agrandi sur téléphone)
        const count = label(this, 0, cy + 13, `${maps.length} cartes`, keep(11), UI.textDark, { strokeThickness: 0 }).setOrigin(0.5);
        const pw = Math.ceil(count.width) + 14;
        const px = cx + cw - 4 - pw;
        const pill = this.add.graphics();
        pill.fillStyle(UI.ink).fillRoundedRect(px - 1, cy + 4, pw + 2, 18, 9);
        pill.fillStyle(0xfff6d8).fillRoundedRect(px, cy + 5, pw, 16, 8);
        count.setX(px + pw / 2);
        box.add(pill);
        box.add(count);
        // aperçu : le sol de chacune de ses cartes
        const tx = cx + (cw - (maps.length * tile + (maps.length - 1) * 2)) / 2;
        maps.forEach((m, k) => {
          const x = tx + k * (tile + 2);
          box.add(this.add.rectangle(x - 1, cy + 32, tile + 2, 24, UI.ink).setOrigin(0));
          box.add(this.add.tileSprite(x, cy + 33, tile, 22, neoPreview(this, m) ?? `ground_${m}`).setOrigin(0).setTileScale(0.5));
          box.add(this.add.rectangle(x, cy + 33, tile, 3, MAPS[m].color).setOrigin(0));
        });
      });
      if (sound) sfx.pick();
      return;
    }
    const ids = REGION_MAPS[r];
    const small = ids.length > 8;
    const cols = small ? 8 : 4;
    const pw = small ? 104 : 196;
    const ph = small ? 26 : 46;
    const gap = small ? 6 : 12;
    const y0 = MAPS_Y;
    ids.forEach((id, i) => {
      const m = MAPS[id];
      const x = width / 2 + ((i % cols) - (cols - 1) / 2) * (pw + gap);
      const y = y0 + ph / 2 + Math.floor(i / cols) * (ph + gap);
      box.add(panel(this, x - pw / 2 - 4, y - ph / 2 - 4, pw + 8, ph + 8, 'panel'));
      // aperçu à mi-échelle pour voir plusieurs éléments du décor
      const preview = neoPreview(this, id);
      box.add(this.add.tileSprite(x - pw / 2, y - ph / 2, pw, ph, preview ?? `ground_${id}`).setOrigin(0).setTileScale(0.5));
      if (!preview) box.add(this.add.tileSprite(x - pw / 2, y - ph / 2, pw, ph, `decor_${id}`).setOrigin(0).setTileScale(0.5).setTilePosition(60, 120));
      const bh = small ? 13 : 18;
      box.add(this.add.rectangle(x - pw / 2, y + ph / 2 - bh, pw, bh, 0x000000, 0.55).setOrigin(0));
      const t = label(this, x, y + ph / 2 - bh / 2, m.name.toUpperCase(), small ? 9 : 12, toCss(m.color)).setOrigin(0.5);
      if (t.width > pw - 6) t.setScale((pw - 6) / t.width);
      box.add(t);
    });
    if (sound) sfx.pick();
  }

  private step(d: number): void {
    const i = (DIFFICULTY_IDS.indexOf(this.choice) + d + DIFFICULTY_IDS.length) % DIFFICULTY_IDS.length;
    this.select(DIFFICULTY_IDS[i]);
  }

  private select(id: DifficultyId, sound = true): void {
    this.choice = id;
    for (const c of this.cards) {
      const on = c.id === id;
      c.cursor.setVisible(on);
      c.box.setScale(on ? 1.04 : 0.96).setAlpha(on ? 1 : 0.75);
    }
    if (sound) sfx.pick();
  }

  private start(): void {
    save.data.settings.difficulty = this.choice;
    save.data.settings.survivalRegion = this.region;
    save.write();
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { difficulty: this.choice, region: this.region }));
  }
}
