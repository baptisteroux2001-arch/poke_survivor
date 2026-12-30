import Phaser from 'phaser';
import { toCss } from './color';
import { mix } from './attackFx';
import { PHONE } from '../ui/touch';

/**
 * Dessins « pixel HD » (public/sprites/neo/, sources dans scripts/dessins/).
 * - les petits (icônes, logos, îles, arènes, accueil…) sont chargés au démarrage ;
 * - les grands (cartes des mondes, mers, sols de combat) seulement quand un écran en a besoin, puis oubliés quand ils
 *   ne servent plus : tous ensemble, ils rempliraient la mémoire graphique d'un téléphone.
 */

/** Affiche un dessin `f` fois plus fin à la même taille qu'avant : les tailles annoncées par la texture sont divisées par `f`. */
export function hd(scene: Phaser.Scene, key: string, f = 2): void {
  if (!scene.textures.exists(key)) return;
  const t = scene.textures.get(key) as Phaser.Textures.Texture & { neo?: boolean };
  if (t.neo) return;
  t.neo = true;
  const proto = Phaser.Textures.Frame.prototype as unknown as { updateUVs: () => unknown };
  for (const fr of Object.values(t.frames) as any[]) {
    fr.updateUVs = function () {
      const [w, h] = [this.cutWidth, this.cutHeight];
      this.cutWidth = w * f; this.cutHeight = h * f;
      proto.updateUVs.call(this);
      this.cutWidth = w; this.cutHeight = h;
      return this;
    };
    for (const k of ['width', 'height', 'halfWidth', 'halfHeight', 'centerX', 'centerY', 'cutWidth', 'cutHeight']) fr[k] /= f;
    fr.data.sourceSize.w /= f; fr.data.sourceSize.h /= f;
    fr.data.cut.w /= f; fr.data.cut.h /= f;
    if (fr.data.spriteSourceSize) { fr.data.spriteSourceSize.w /= f; fr.data.spriteSourceSize.h /= f; }
    fr.updateUVs();
  }
}
const KANTO = ['prairie', 'ocean', 'desert', 'centrale', 'roche', 'volcan', 'tour', 'antre'];
const AUTRES = ['bois_chenes', 'iles_tourbillon', 'ruines_alpha', 'ferme', 'tour_cendree', 'mont_argente', 'tour_carillon', 'grotte_glace', 'foret_tropicale', 'fonds_marins', 'desert_tempete', 'lavandia', 'mont_chimnee', 'chute_meteore', 'mont_memoria', 'pilier_celeste', 'pres_floraville', 'lac_verite', 'mine_charbourg', 'eoliennes', 'vieux_chateau', 'grand_marais', 'frimapic', 'mont_couronne', 'bois_empoigne', 'pont_sagiciel', 'desert_delassant', 'meanville', 'tour_celeste', 'volucite', 'mont_fore', 'tour_dragospire'];
const ARENES = ['glace', 'foudre', 'feu', 'psy', 'maitre'];
/** Logos de prestige : même taille de texture qu'avant, pixels deux fois plus fins. */
const LOGOS = [...Array(11).keys()].flatMap((p) => [`emblem_${p}`, `medal_${p}`]).concat([1, 2, 3, 4, 5].map((p) => `pokeprestige_${p}`));
const MENU = ['adventure', 'survival', 'dex', 'booster', 'training', 'achievements', 'settings', 'info', 'login', 'month', 'daily', 'coins', 'candy', 'star', 'shiny', 'gift', 'prestige', 'attack', 'xp', 'relance'];
const GEMS = ['gem_0', 'gem_1', 'gem_2', 'gem_3', 'coin'];

/** Adresse d'un dessin (intégré à la page dans la version ordinateur, fichier sinon). */
const src = (k: string): string => {
  const path = `sprites/neo/${k}.png`;
  return window.__SPRITES__?.[path] ?? path;
};

/** Petits dessins, chargés au démarrage. */
export function preloadNeo(scene: Phaser.Scene): void {
  const L = (k: string) => scene.load.image(`neo_${k}`, src(k));
  for (const h of ['', 'h']) {
    for (const m of [...KANTO, ...AUTRES]) for (const k of ['isl', 'gym']) L(`${h}${k}_${m}`);
    for (const r of ['kanto', 'johto', 'hoenn', 'sinnoh', 'unys']) L(`${h}isl_ligue_${r}`);
  }
  for (const r of ['kanto', 'johto', 'hoenn', 'sinnoh', 'unys']) L(`tour_toit_${r}`);
  for (const m of KANTO) L(`apercu_${m}`);
  for (const n of [1, 2, 3, 4, 5]) L(`room_${n}`);
  for (const n of ['mur', 'dalle', 'pied', 'ciel']) L(`tour_${n}`);
  for (const r of [8, 10, 11]) for (const s of ['cleared', 'open', 'locked', 'special']) L(`borne_${r}_${s}`);
  for (const n of ['ciel', 'loin', 'pre', 'herbe', 'socle', 'nuage1', 'nuage2', 'nuage3', 'nuage4']) L(`accueil_${n}`);
  for (const n of MENU) L(`menu_${n}`);
  for (const n of [...GEMS, ...LOGOS]) L(n);
}

// ------------------------------------------------------------------ grands dessins, à la demande

interface Big {
  bytes: number;
  /** Nombre d'objets affichés qui s'en servent. */
  users: number;
  used: number;
}
const bigs = new Map<string, Big>();
const pending = new Map<string, Promise<boolean>>();
let clock = 0;
/** Au-delà, les grands dessins qui ne sont plus à l'écran sont oubliés, du plus ancien au plus récent. */
const BUDGET = 48e6;

function trim(tm: Phaser.Textures.TextureManager, keep: string): void {
  let total = 0;
  for (const b of bigs.values()) total += b.bytes;
  for (const [k, b] of [...bigs].sort((x, y) => x[1].used - y[1].used)) {
    if (total <= BUDGET) return;
    if (b.users > 0 || k === keep) continue;
    tm.remove(`neo_${k}`);
    bigs.delete(k);
    total -= b.bytes;
  }
}

/** Charge un grand dessin (texture `neo_<k>`). Répond « faux » s'il est introuvable : l'ancien dessin reste alors en place. */
export function neoLoad(scene: Phaser.Scene, k: string): Promise<boolean> {
  const tm = scene.textures;
  const known = bigs.get(k);
  if (known) {
    known.used = ++clock;
    return Promise.resolve(true);
  }
  let p = pending.get(k);
  if (p) return p;
  p = new Promise<boolean>((done) => {
    const attempt = (left: number) => {
      const img = new Image();
      img.setAttribute('fetchpriority', 'high'); // le joueur attend cette image : avant tout le reste
      img.onload = () => {
        if (!tm.exists(`neo_${k}`)) tm.addImage(`neo_${k}`, img);
        bigs.set(k, { bytes: img.width * img.height * 4, users: 0, used: ++clock });
        trim(tm, k);
        done(true);
      };
      // juste après une mise à jour, un fichier peut mettre quelques secondes à être en ligne : on réessaie
      img.onerror = () => (left > 0 ? window.setTimeout(() => attempt(left - 1), 1200) : done(false));
      img.src = src(k);
    };
    attempt(3);
  }).finally(() => pending.delete(k));
  pending.set(k, p);
  return p;
}

/** Pose un grand dessin sur un objet dès qu'il est chargé, et le garde en mémoire tant que l'objet existe. */
function hold(scene: Phaser.Scene, obj: Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite, k: string): Promise<boolean> {
  return neoLoad(scene, k).then((ok) => {
    const big = bigs.get(k);
    if (!ok || !big || !obj.scene) return false;
    big.users++;
    obj.once(Phaser.GameObjects.Events.DESTROY, () => void big.users--);
    obj.setTexture(`neo_${k}`);
    return true;
  });
}

/** Image d'un grand dessin (coin haut gauche en x, y) : vide le temps de le charger, souvent un instant. */
export function neoImage(scene: Phaser.Scene, x: number, y: number, k: string): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, '__DEFAULT').setOrigin(0);
  void hold(scene, img, k);
  return img;
}

/** Noms du sol et du décor d'une carte de combat ; null : elle garde son ancien dessin. */
function groundKeys(look: string, hard: boolean): { ground: string; decor?: string } | null {
  const h = hard ? 'h' : '';
  if (KANTO.includes(look)) return { ground: `${h}ground_${look}`, decor: `${h}decor_${look}` };
  if (ARENES.some((a) => look === `arene_${a}`)) return { ground: `ground_${look}` };
  return null;
}

/** Aperçu du terrain (sol et décor réunis, petit dessin) pour l'écran Survie ; null : la carte garde son ancien dessin. */
export function neoPreview(scene: Phaser.Scene, map: string): string | null {
  const key = `neo_apercu_${map}`;
  return scene.textures.exists(key) ? key : null;
}

/** Charge d'avance le terrain d'une carte (le joueur s'apprête à y aller). */
export function neoGroundReady(scene: Phaser.Scene, look: string, hard: boolean): void {
  const g = groundKeys(look, hard);
  if (g) for (const k of [g.ground, g.decor]) if (k) void neoLoad(scene, k);
}

/** Terrain de combat : pose le nouveau sol et le nouveau décor (cachés le temps du chargement, jamais l'ancien puis le nouveau). */
export function neoGround(scene: Phaser.Scene, look: string, hard: boolean, ground: Phaser.GameObjects.TileSprite, decor: Phaser.GameObjects.TileSprite): void {
  const g = groundKeys(look, hard);
  if (!g) return;
  const put = (o: Phaser.GameObjects.TileSprite, k?: string) => {
    if (!k) return;
    o.setVisible(false);
    void hold(scene, o, k).then(() => o.scene && o.setVisible(true));
  };
  put(ground, g.ground);
  put(decor, g.decor);
}

/** Hardcore : cendres (deux plans ; seulement le plus proche sur téléphone, pour la fluidité) et bords assombris. Renvoie les couches à faire défiler. */
export function neoAsh(scene: Phaser.Scene, width: number, height: number): Phaser.GameObjects.TileSprite[] {
  const ash = (PHONE ? ['cendre_pres'] : ['cendre_loin', 'cendre_pres']).map((k, i) => {
    const t = scene.add.tileSprite(0, 0, width, height, '__DEFAULT').setOrigin(0).setScrollFactor(0).setDepth(-1e6 - 3 + i);
    void hold(scene, t, k);
    return t;
  });
  scene.add.image(0, 0, 'neo_vignette').setOrigin(0).setDisplaySize(width, height).setScrollFactor(0).setDepth(-1e6 - 1);
  return ash;
}

// ------------------------------------------------------------------ mise en place

function swap(scene: Phaser.Scene, key: string, from: string): void {
  if (!scene.textures.exists(from)) return;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addImage(key, scene.textures.get(from).getSourceImage() as HTMLImageElement);
  scene.textures.remove(from);
}

/** Après la création des dessins d'origine : pose les nouveaux à leur place, sous le même nom. */
export function installNeo(scene: Phaser.Scene, icons: string[], fx: { key: string; res: number }[]): void {
  for (const g of GEMS) {
    swap(scene, g, `neo_${g}`);
    hd(scene, g);
  }
  // icônes du menu : même place qu'avant (42 px de texture), dessinées sur 28 px
  for (const n of MENU) {
    if (n === 'relance') continue;
    swap(scene, `menu_icon_${n}`, `neo_menu_${n}`);
    hd(scene, `menu_icon_${n}`, 28 / 42);
  }
  hd(scene, 'neo_menu_relance');
  for (const n of LOGOS) swap(scene, n, `neo_${n}`);
  for (const k of icons) hd(scene, k);
  for (const { key, res } of fx) hd(scene, key, res);
  const v = scene.textures.createCanvas('neo_vignette', 240, 135);
  if (v) {
    const c = v.getContext();
    const g = c.createRadialGradient(120, 67, 50, 120, 67, 140);
    g.addColorStop(0, 'rgba(12,2,8,0)');
    g.addColorStop(1, 'rgba(12,2,8,0.72)');
    c.fillStyle = g;
    c.fillRect(0, 0, 240, 135);
    v.refresh();
  }
  stars(scene);
}

/** Case d'objet : bord biseauté, fond creusé (blanche : teintée à l'affichage). */
export function neoSlot(scene: Phaser.Scene): void {
  if (scene.textures.exists('ui_slot')) return;
  const t = scene.textures.createCanvas('ui_slot', 24, 24)!;
  const c = t.getContext();
  const box = (i: number, col: number, r: number) => { c.fillStyle = toCss(col); const w = 24 - i * 2; for (let y = 0; y < w; y++) { const d = Math.min(y, w - 1 - y); const k = Math.max(0, r - d); c.fillRect(i + k, i + y, w - 2 * k, 1); } };
  box(0, 0x161616, 4); box(1, 0xffffff, 3); box(3, 0x101010, 2); box(4, 0x2c2c2c, 1);
  c.fillStyle = '#b4b4b4'; c.fillRect(4, 21, 16, 2); c.fillRect(21, 4, 2, 16); c.fillStyle = '#1c1c1c'; c.fillRect(4, 4, 16, 3); c.fillStyle = '#383838'; c.fillRect(5, 17, 14, 3);
  t.refresh();
}
function stars(scene: Phaser.Scene): void {
  const rows = ['......xx......', '.....xhhx.....', '.....xhox.....', '....xhhoox....', 'xxxxxhooooxxxx', 'xhhhhoooooooox', '.xhooooooooox.', '..xhooooooox..', '...xoooooox...', '...xoooooox...', '..xhooooooox..', '..xoooxxooox..', '..xoxx..xxox..', '..xx......xx..'];
  for (const [k, x, o, h] of [['neo_star', '#6a3c04', '#ffc526', '#fff2a8'], ['neo_star_off', '#0c1020', '#2c3650', '#3a4664']]) {
    const t = scene.textures.createCanvas(k, 14, 14)!; const c = t.getContext();
    rows.forEach((r, y) => [...r].forEach((ch, i) => { if (ch !== '.') { c.fillStyle = ch === 'x' ? x : ch === 'h' ? h : o; c.fillRect(i, y, 1, 1); } }));
    t.refresh();
  }
}
/** Carte d'amélioration : cadre biseauté à la couleur du type, bandeau de rayons derrière l'icône. */
export function neoCard(scene: Phaser.Scene, w: number, h: number, accent: number, head: number, iconY: number, evo: boolean): string {
  const key = `neo_card_${w}_${h}_${accent.toString(16)}_${evo ? 1 : 0}`;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, w, h)!; const c = t.getContext();
  const step = (i: number, col: string | ((y: number) => string), r: number) => { for (let y = i; y < h - i; y += 2) { const d = Math.min(y - i, h - i - 2 - y); const k = Math.max(0, r - d); c.fillStyle = typeof col === 'string' ? col : col(y); c.fillRect(i + k, y, w - 2 * i - 2 * k, 2); } };
  const edge = evo ? 0xffc93a : accent;
  step(0, toCss(mix(edge, 0x080410, 0.82)), 8);
  step(2, (y) => toCss(y < h / 2 ? mix(edge, 0xffffff, 0.35) : mix(edge, 0x000000, 0.12)), 6);
  step(4, toCss(edge), 6);
  step(6, toCss(mix(edge, 0x080410, 0.66)), 4);
  step(8, (y) => (y < h - 60 ? '#1b2338' : '#161d30'), 4);
  // bandeau
  const dark = mix(accent, 0x0c0a20, 0.62); const mid = mix(accent, 0x0c0a20, 0.46);
  for (let y = 8; y < head; y += 2) for (let x = 8 + Math.max(0, 12 - y); x < w - 8 - Math.max(0, 12 - y); x += 2) {
    const a = Math.atan2(y + 1 - iconY, x + 1 - w / 2) + Math.PI; const on = Math.floor((a / (Math.PI * 2)) * 24 + 0.5) % 2 === 0;
    c.fillStyle = toCss(on ? mid : dark); c.fillRect(x, y, 2, 2);
  }
  c.fillStyle = toCss(mix(edge, 0x080410, 0.66)); c.fillRect(8, head, w - 16, 4); c.fillStyle = toCss(edge); c.fillRect(8, head, w - 16, 2);
  for (const sx of [0, 1]) for (const sy of [0, 1]) { const x = sx ? w - 18 : 10; const y = sy ? h - 18 : 10; c.fillStyle = toCss(mix(edge, 0xffffff, 0.3)); c.fillRect(x + 2, y, 4, 8); c.fillRect(x, y + 2, 8, 4); }
  t.refresh();
  return key;
}

/** Carte de l'entraînement : cadre à la couleur de l'amélioration, médaillon à rayons derrière l'objet. */
export function neoTrainCard(scene: Phaser.Scene, w: number, h: number, accent: number, maxed: boolean): string {
  const key = `neo_train_${accent.toString(16)}_${maxed ? 1 : 0}`;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, w, h)!; const c = t.getContext(); const edge = maxed ? 0xffc93a : accent; const dk = mix(edge, 0x080410, 0.82);
  const step = (x0: number, y0: number, W: number, H: number, col: (y: number) => string, r: number) => { for (let y = 0; y < H; y += 2) { const k = Math.max(0, r - Math.min(y, H - 2 - y)); c.fillStyle = col(y); c.fillRect(x0 + k, y0 + y, W - 2 * k, 2); } };
  step(0, 0, w, h, () => toCss(dk), 8); step(2, 2, w - 4, h - 4, (y) => toCss(y < h / 2 ? mix(edge, 0xffffff, 0.3) : mix(edge, 0x000000, 0.18)), 6);
  step(4, 4, w - 8, h - 8, () => toCss(mix(edge, 0x080410, 0.66)), 4); step(6, 6, w - 12, h - 12, (y) => (y < 62 ? (maxed ? '#33290f' : '#222b44') : maxed ? '#241d0e' : '#192036'), 4);
  // médaillon : rayons à la couleur de l'amélioration
  const [mx, my, m] = [10, 10, 56]; step(mx, my, m, m, () => toCss(dk), 6); step(mx + 2, my + 2, m - 4, m - 4, (y) => toCss(y < m / 2 ? mix(edge, 0xffffff, 0.25) : edge), 4); step(mx + 4, my + 4, m - 8, m - 8, () => toCss(dk), 4);
  const [a0, a1] = [mix(accent, 0x0c0a20, 0.68), mix(accent, 0x0c0a20, 0.5)];
  for (let y = 0; y < m - 12; y += 2) for (let x = 0; x < m - 12; x += 2) { const a = Math.atan2(y + 1 - (m - 12) / 2, x + 1 - (m - 12) / 2) + Math.PI; c.fillStyle = toCss(Math.floor((a / (Math.PI * 2)) * 16 + 0.5) % 2 ? a0 : a1); c.fillRect(mx + 6 + x, my + 6 + y, 2, 2); }
  t.refresh(); return key;
}
/** Rangs : cases biseautées sur toute la largeur. */
export function neoPips(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, n: number, on: number, color: number): void {
  const gap = 2;
  for (let k = 0; k < n; k++) {
    const px = x + Math.round((k * (w + gap)) / n); const pw = x + Math.round(((k + 1) * (w + gap)) / n) - gap - px; const lit = k < on;
    g.fillStyle(0x0a0e1a).fillRect(px + 1, y, pw - 2, 12).fillRect(px, y + 1, pw, 10);
    g.fillStyle(lit ? color : 0x2c3654).fillRect(px + 1, y + 1, pw - 2, 10);
    g.fillStyle(lit ? mix(color, 0xffffff, 0.5) : 0x3a4668).fillRect(px + 1, y + 1, pw - 2, 2);
    g.fillStyle(lit ? mix(color, 0x100820, 0.35) : 0x222a44).fillRect(px + 1, y + 8, pw - 2, 3);
  }
}
