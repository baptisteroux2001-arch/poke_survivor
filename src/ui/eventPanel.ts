import Phaser from 'phaser';
import { fmtNum } from '../config/achievements.config';
import { EVENT_SHOP, LONG_MISSIONS, XMAS_BOOSTER, XMAS_EVENT, type ShopItem } from '../config/event.config';
import { RARITY_ORDER } from '../config/gacha.config';
import { missionDef } from '../config/missions.config';
import { REWARD_BOOSTERS } from '../config/player.config';
import { RARITIES } from '../config/rarities.config';
import { ROSTER } from '../config/roster';
import { SHINY } from '../config/shiny.config';
import { boosterTextures, PACK_H, PACK_TEAR, PACK_W, rewardPackTexture, snowflakeTexture, xmasBowTexture } from '../gfx/gachaArt';
import { menuIconKey, type MenuIcon } from '../gfx/menuIcons';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { drawBarFill, UI } from '../gfx/uiKit';
import { buyEventItem, claimEventDaily, claimEventTier, eventDaysLeft, eventPending, eventPhase, markEventSeen, stockLeft, tiersReached, tierTargets, xmasEvent, type EventSave, type LongState } from '../meta/event';
import { rewardBoosters } from '../meta/player';
import { Button } from './Button';
import { badge, DARK, fit, openModal, SOFT } from './modal';
import { showGranted } from './rewards';
import { label } from './text';
import { VIEW } from './view';

type Box = Phaser.GameObjects.Container;

/** Image d'icône de hauteur `h`. */
function icon(scene: Phaser.Scene, x: number, y: number, key: string, h: number): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, key);
  return img.setScale(h / img.height);
}

/** Booster de Noël entier (emballage, Cadoizo, textes, nœud), centré sur son origine : 136 × 208. */
export function xmasPack(scene: Phaser.Scene): Box {
  const tex = boosterTextures(scene, 9);
  const top = -PACK_H;
  const mascot = scene.add.image(0, 8, creatureKey(XMAS_BOOSTER.mascot));
  fitToSize(mascot, 108);
  return scene.add.container(0, 0, [
    scene.add.image(0, top + PACK_TEAR * 2, tex.body).setOrigin(0.5, 0),
    scene.add.image(0, top, tex.top).setOrigin(0.5, 0),
    scene.add.circle(0, 6, 48, 0xfff3b0, 0.3),
    mascot,
    label(scene, 0, top + 39, 'POKÉMON', 21, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 6 }).setOrigin(0.5),
    fit(label(scene, 0, top + 63, 'BOOSTER DE NOËL', 12, '#ffffff', { stroke: '#7a0a18', strokeThickness: 4 }).setOrigin(0.5), PACK_W * 2 - 8),
    fit(label(scene, 0, PACK_H - 33, 'TOUTES LES RÉGIONS', 12, '#ffffff', { stroke: '#5a0812', strokeThickness: 3 }).setOrigin(0.5), PACK_W * 2 - 12),
    scene.add.image(0, top + 5, xmasBowTexture(scene)).setScale(0.9),
  ]);
}

/** Décor de Noël plein écran, derrière la fenêtre de l'événement seulement : nuit, neige qui tombe, sapins. */
export function xmasBackdrop(scene: Phaser.Scene): Box {
  const { width: W, height: H } = VIEW;
  const g = scene.add.graphics();
  g.fillGradientStyle(0x0a1440, 0x0a1440, 0x24507a, 0x24507a).fillRect(0, 0, W, H);
  g.fillStyle(0xdcebff).fillEllipse(W * 0.25, H + 20, W, 170);
  g.fillStyle(0xffffff).fillEllipse(W * 0.8, H + 30, W, 170);
  const tree = (x: number, k: number) => {
    const t = scene.add.graphics({ x, y: H - 20 }).setScale(k);
    t.fillStyle(0x5a3418).fillRect(-6, -14, 12, 18);
    for (const [w, y, h] of [[52, -12, 46], [42, -44, 42], [30, -74, 38]]) {
      t.fillStyle(0x0d4a30).fillTriangle(-w, y, w, y, 0, y - h - 14);
      t.fillStyle(0xffffff).fillTriangle(-w * 0.26, y - (h + 14) * 0.74, w * 0.26, y - (h + 14) * 0.74, 0, y - h - 14);
    }
    for (const [bx, by, c] of [[-24, -20, 0xe83440], [14, -30, 0xffd040], [-12, -56, 0x4aa8ff], [16, -66, 0xe83440], [0, -90, 0xffd040]]) t.fillStyle(c).fillCircle(bx, by, 4);
    return t;
  };
  // (les sapins : seulement si l'écran dépasse assez de la fenêtre)
  const snow = scene.add.particles(0, 0, snowflakeTexture(scene), {
    emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, -12, W, 2) as Phaser.Types.GameObjects.Particles.RandomZoneSource },
    lifespan: 14000,
    frequency: 130,
    speedY: { min: 32, max: 62 },
    speedX: { min: -8, max: 8 },
    scale: { min: 0.5, max: 1.6 },
    alpha: { min: 0.45, max: 0.95 },
    // la neige est déjà là à l'ouverture
    advance: 14000,
  });
  return scene.add.container(0, 0, [g, ...(W >= 1080 ? [tree(62, 1), tree(W - 62, 1.15)] : []), snow]);
}

// ---------------------------------------------------------------- annonce

/** Annonce à l'arrivée sur le jeu ; `onGo` : le joueur veut voir l'événement. */
export function openEventNews(scene: Phaser.Scene, onGo: () => void, onClose: () => void): void {
  const m = openModal(scene, 'ÉVÉNEMENT DE NOËL', 720, 400, onClose);
  const { body: c, x, y } = m;
  const g = scene.add.graphics();
  g.fillStyle(UI.ink).fillRoundedRect(x + 20, y + 48, 236, 332, 10);
  g.fillStyle(0x16305e).fillRoundedRect(x + 23, y + 51, 230, 326, 8);
  c.add(g);
  const flake = snowflakeTexture(scene);
  for (let k = 0; k < 26; k++) c.add(scene.add.image(x + 34 + ((k * 83) % 206), y + 62 + ((k * 57) % 304), flake).setScale(0.6 + (k % 3) * 0.3).setAlpha(0.6));
  c.add(scene.add.circle(x + 138, y + 216, 104, 0xffe27a, 0.18));
  const pack = xmasPack(scene).setPosition(x + 138, y + 218).setScale(1.3).setAngle(-4);
  c.add(pack);
  scene.tweens.add({ targets: pack, angle: 4, y: y + 210, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  c.add(label(scene, x + 484, y + 76, XMAS_EVENT.name.toUpperCase(), 27, '#ffd45a', { stroke: '#a01020', strokeThickness: 7 }).setOrigin(0.5));
  c.add(label(scene, x + 484, y + 108, "Pendant 2 semaines, jusqu'au 8 janvier !", 15, SOFT, DARK).setOrigin(0.5));
  const boosters = EVENT_SHOP.reduce((n, i) => n + (i.reward.kind === 'booster' ? i.stock : 0), 0);
  const lines: [MenuIcon, string][] = [
    ['daily', `Des missions chaque jour et ${LONG_MISSIONS.length} grandes missions`],
    ['gift', 'Gagne des cadeaux en les terminant'],
    ['booster', `Échange-les au shop : ${boosters} boosters à prendre`],
    ['star', `Exclusif : le Booster de Noël et ses ${REWARD_BOOSTERS.noel.cards} cartes`],
  ];
  lines.forEach(([ic, text], k) => {
    const ry = y + 136 + k * 44;
    g.fillStyle(k % 2 ? 0xffffff : 0xe9e3cc).fillRoundedRect(x + 272, ry, 426, 38, 6);
    c.add(icon(scene, x + 294, ry + 19, menuIconKey(ic), 27));
    c.add(fit(label(scene, x + 316, ry + 19, text, 13, UI.textDark, DARK).setOrigin(0, 0.5), 374));
  });
  c.add(new Button(scene, x + 392, y + 350, 'Plus tard', m.close, 170, 40, 'blue'));
  const go = new Button(scene, x + 588, y + 350, "J'y vais !", () => {
    m.close();
    onGo();
  }, 190, 40, 'gold');
  c.add(go);
  scene.tweens.add({ targets: go, scale: 1.05, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
}

// ---------------------------------------------------------------- fenêtre de l'événement

const W = 900;
const H = 500;
/** Zone des missions qui défile, sous les onglets (par rapport au haut de la fenêtre). */
const LIST_TOP = 90;
const LIST_H = 400;
const ROW_H = 38;

type Tab = 'missions' | 'shop' | 'booster';

/**
 * Fenêtre de l'événement : missions (liste qui défile), shop, et Boosters de Noël à ouvrir.
 * Événement terminé : il ne reste que l'onglet Booster, tant que le joueur en a à ouvrir.
 */
export function openEventPanel(scene: Phaser.Scene, onChange: () => void, onClose: () => void): void {
  markEventSeen();
  const first = xmasEvent();
  if (!first && !rewardBoosters().noel) return onClose();
  const input = scene.input;
  const m = openModal(scene, XMAS_EVENT.name.toUpperCase(), W, H, () => {
    input.off('wheel', onWheel).off('pointerdown', onDown).off('pointermove', onMove).off('pointerup', onUp);
    maskShape.destroy();
    onClose();
  }, xmasBackdrop(scene));
  const { body: c, x, y } = m;
  let tab: Tab = !first ? 'booster' : eventPhase() === 'open' ? 'missions' : 'shop';
  // grandes missions : à récupérer d'abord, finies en dernier (ordre gardé tant que la fenêtre est ouverte)
  const rank = (q: LongState) => (q.tiers < tiersReached(first!, q) ? 0 : q.tiers >= XMAS_EVENT.tierGifts.length ? 2 : 1);
  const order = [...(first?.long ?? [])].sort((a, b) => rank(a) - rank(b)).map((q) => q.id);

  // ------------------------------ liste qui défile (molette ou doigt)
  let scroll = 0;
  let maxScroll = 0;
  let list: Box | null = null;
  let bar: Phaser.GameObjects.Graphics | null = null;
  let drag: { y: number; scroll: number } | null = null;
  let dragged = false;
  const maskShape = scene.make.graphics({}, false).fillRect(x + 12, y + LIST_TOP, W - 24, LIST_H);
  const mask = maskShape.createGeometryMask();
  const inList = (py: number) => py > y + LIST_TOP && py < y + LIST_TOP + LIST_H;
  const scrollTo = (v: number) => {
    scroll = Phaser.Math.Clamp(v, 0, maxScroll);
    list?.setY(-scroll);
    if (!bar) return;
    bar.clear();
    if (maxScroll <= 0) return;
    const th = (LIST_H * LIST_H) / (LIST_H + maxScroll);
    bar.fillStyle(0x000000, 0.18).fillRoundedRect(x + W - 15, y + LIST_TOP, 5, LIST_H, 2);
    bar.fillStyle(0xb02a34).fillRoundedRect(x + W - 15, y + LIST_TOP + (LIST_H - th) * (scroll / maxScroll), 5, th, 2);
  };
  const onWheel = (_p: unknown, _o: unknown, _dx: number, dy: number) => list && scrollTo(scroll + dy * 0.6);
  const onDown = (p: Phaser.Input.Pointer) => {
    dragged = false;
    if (list && inList(p.worldY)) drag = { y: p.worldY, scroll };
  };
  const onMove = (p: Phaser.Input.Pointer) => {
    if (!drag || !p.isDown) return;
    if (Math.abs(p.worldY - drag.y) > 8) dragged = true;
    if (dragged) scrollTo(drag.scroll - (p.worldY - drag.y));
  };
  const onUp = () => (drag = null);
  input.on('wheel', onWheel).on('pointerdown', onDown).on('pointermove', onMove).on('pointerup', onUp);
  /** Bouton de la liste : pas pendant un défilement, ni caché par le bord. */
  const tap = (fn: () => void) => () => !dragged && inList(input.activePointer.worldY) && fn();

  const claimed = (n: number) => {
    if (!n) return;
    sfx.levelUp();
    draw();
    onChange();
    const t = label(scene, x + 704, y + 66, `+${n}`, 20, '#ffd45a', { stroke: '#7a1420', strokeThickness: 6 }).setOrigin(1, 0.5);
    c.add(t);
    scene.tweens.add({ targets: t, y: y + 50, alpha: { from: 1, to: 0 }, delay: 500, duration: 700, onComplete: () => t.destroy() });
  };

  // ------------------------------ dessin
  function draw(): void {
    const st = xmasEvent();
    if (!st && tab !== 'booster') return m.close();
    c.removeAll(true);
    list = bar = null;
    if (!st) {
      c.add(label(scene, x + W / 2, y + 66, "L'événement est terminé : ouvre tes derniers Boosters de Noël !", 14, '#c62828', DARK).setOrigin(0.5));
      return drawBooster(false);
    }
    const tabs: [Tab, string, number][] = [
      ['missions', 'Missions', eventPending(st)],
      ['shop', 'Shop', 0],
      ['booster', 'Booster', rewardBoosters().noel],
    ];
    tabs.forEach(([id, text, n], i) => {
      c.add(new Button(scene, x + 77 + i * 120, y + 66, text, () => go(id), 114, 34, tab === id ? 'gold' : 'blue'));
      if (n) c.add(badge(scene, x + 130 + i * 120, y + 51, n));
    });
    const left = eventDaysLeft();
    const time = left <= 1 ? 'Dernier jour !' : `Fin dans ${left} jours`;
    c.add(fit(label(scene, x + 545, y + 66, eventPhase() === 'open' ? time : `Missions terminées. Shop : ${time.toLowerCase()}`, 14, '#c62828', DARK).setOrigin(0.5), 316));
    const g = scene.add.graphics();
    g.fillStyle(UI.ink).fillRoundedRect(x + 716, y + 49, 164, 34, 8);
    g.fillStyle(0x7a1420).fillRoundedRect(x + 718, y + 51, 160, 30, 7);
    c.add(g);
    c.add(icon(scene, x + 740, y + 65, menuIconKey('gift'), 26));
    c.add(fit(label(scene, x + 868, y + 66, `${fmtNum(st.gifts)} cadeau${st.gifts > 1 ? 'x' : ''}`, 15).setOrigin(1, 0.5), 108));
    if (tab === 'shop') drawShop(st);
    else if (tab === 'booster') drawBooster(true);
    else drawMissions(st);
  }

  function go(id: Tab): void {
    if (tab === id) return;
    sfx.pick();
    tab = id;
    draw();
  }

  /** Onglet Booster : le Booster de Noël en grand, ce qu'il contient, et le bouton pour l'ouvrir. */
  function drawBooster(shopOpen: boolean): void {
    const n = rewardBoosters().noel;
    const g = scene.add.graphics();
    c.add(g);
    g.fillStyle(UI.ink).fillRoundedRect(x + 20, y + 92, 326, 390, 10);
    g.fillStyle(0x16305e).fillRoundedRect(x + 23, y + 95, 320, 384, 8);
    const flake = snowflakeTexture(scene);
    for (let k = 0; k < 34; k++) c.add(scene.add.image(x + 36 + ((k * 83) % 294), y + 108 + ((k * 57) % 358), flake).setScale(0.6 + (k % 3) * 0.3).setAlpha(0.6));
    c.add(scene.add.circle(x + 183, y + 287, 138, 0xffe27a, n ? 0.2 : 0.08));
    const pack = xmasPack(scene).setPosition(x + 183, y + 292).setScale(1.55).setAngle(-3);
    c.add(pack);
    scene.tweens.add({ targets: pack, angle: 3, y: y + 282, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const rx = x + 362;
    const rw = 518;
    const every = Math.round(1 / (SHINY.boosterRate * XMAS_BOOSTER.shinyMult));
    [
      `${REWARD_BOOSTERS.noel.cards} cartes, parmi les ${ROSTER.length} Pokémon des 5 régions`,
      `Au moins 1 carte ${RARITIES[XMAS_BOOSTER.min].label} ou mieux à chaque fois`,
      'Légendaires et Secrets 2 fois plus fréquents',
      `Shiny ${XMAS_BOOSTER.shinyMult} fois plus fréquents (1 carte sur ${every})`,
    ].forEach((t, i) => {
      const ry = y + 92 + i * 38;
      g.fillStyle(i % 2 ? 0xffffff : 0xe9e3cc).fillRoundedRect(rx, ry, rw, 33, 6);
      c.add(fit(label(scene, rx + 14, ry + 16, t, 14, UI.textDark, DARK).setOrigin(0, 0.5), rw - 28));
    });
    c.add(label(scene, rx, y + 250, 'Chances par carte', 13, SOFT, DARK));
    RARITY_ORDER.forEach((r, i) => {
      const bx = rx + (i % 3) * 174;
      const by = y + 274 + Math.floor(i / 3) * 38;
      g.fillStyle(UI.ink).fillRoundedRect(bx, by, 170, 33, 6);
      g.fillStyle(RARITIES[r].color).fillRoundedRect(bx + 3, by + 3, 6, 27, 2);
      c.add(fit(label(scene, bx + 16, by + 16, RARITIES[r].label, 13).setOrigin(0, 0.5), 98));
      c.add(label(scene, bx + 162, by + 16, `${XMAS_BOOSTER.rates[r]} %`, 14, '#ffd45a').setOrigin(1, 0.5));
    });
    const mid = rx + rw / 2;
    const text = n ? `${n} Booster${n > 1 ? 's' : ''} de Noël à ouvrir` : 'Aucun Booster de Noël à ouvrir';
    c.add(label(scene, mid, y + 384, text, 17, n ? '#b01020' : SOFT, DARK).setOrigin(0.5));
    if (n) {
      const open = new Button(scene, mid, y + 434, 'Ouvrir', openPack, 260, 54, 'gold');
      c.add(open);
      scene.tweens.add({ targets: open, scale: 1.04, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (shopOpen) c.add(new Button(scene, mid, y + 434, 'En prendre au shop', () => go('shop'), 260, 46, 'blue'));
  }

  /** L'ouverture se joue à la place de la fenêtre, qui dort pendant ce temps (rien à dessiner derrière) puis revient. */
  function openPack(): void {
    if (!rewardBoosters().noel || scene.scene.isActive('XmasOpening')) return;
    scene.scene.launch('XmasOpening', {
      done: () => {
        draw();
        onChange();
      },
    });
    scene.scene.sleep();
  }

  function drawMissions(st: EventSave): void {
    const box = scene.add.container(0, 0).setMask(mask);
    list = box;
    let ry = y + LIST_TOP;
    const head = (left: string, right: string) => {
      box.add(label(scene, x + 22, ry, left, 13, SOFT, DARK));
      box.add(label(scene, x + 876, ry, right, 12, SOFT, DARK).setOrigin(1, 0));
      ry += 21;
    };
    const row = (o: { icon: MenuIcon; title: string; sub?: string; got: number; target: number; gifts: number; tiers?: number; claimed: boolean; onClaim: () => void }) => {
      const done = o.got >= o.target;
      const cy = ry + ROW_H / 2;
      const g = scene.add.graphics();
      g.fillStyle(o.claimed ? 0xdcf2d6 : done ? 0xfff0b8 : 0xffffff).fillRoundedRect(x + 20, ry, 858, ROW_H, 6);
      g.lineStyle(1, 0xc9c2a6).strokeRoundedRect(x + 20, ry, 858, ROW_H, 6);
      box.add(g);
      box.add(icon(scene, x + 42, cy, menuIconKey(o.icon), 27));
      if (o.sub) {
        box.add(label(scene, x + 64, cy - 9, o.title, 13, '#b01020', DARK).setOrigin(0, 0.5));
        box.add(fit(label(scene, x + 64, cy + 9, o.sub, 11, UI.textDark, DARK).setOrigin(0, 0.5), 306));
      } else box.add(fit(label(scene, x + 64, cy, o.title, 13, UI.textDark, DARK).setOrigin(0, 0.5), 430));
      if (o.tiers !== undefined)
        for (let k = 0; k < XMAS_EVENT.tierGifts.length; k++) {
          g.fillStyle(UI.ink).fillCircle(x + 392 + k * 21, cy, 8);
          g.fillStyle(k < o.tiers ? 0xffc21a : k === o.tiers ? 0xe83440 : 0xc8cede).fillCircle(x + 392 + k * 21, cy, 6);
        }
      const bw = 150;
      g.fillStyle(UI.ink).fillRect(x + 508, cy - 9, bw + 4, 18);
      g.fillStyle(0x3a4060).fillRect(x + 510, cy - 7, bw, 14);
      drawBarFill(g, x + 510, cy - 7, bw, 14, Math.min(1, o.got / o.target), done ? UI.gold : 0x48b050);
      box.add(fit(label(scene, x + 585, cy - 1, `${fmtNum(Math.min(o.got, o.target))} / ${fmtNum(o.target)}`, 11, '#ffffff', { strokeThickness: 3 }).setOrigin(0.5), bw - 4));
      if (o.claimed) box.add(label(scene, x + 818, cy, '✓', 20, '#2e9e44', DARK).setOrigin(0.5));
      else if (done) {
        const b = new Button(scene, x + 818, cy, 'Récupérer', tap(o.onClaim), 106, 30, 'gold');
        box.add(b);
        scene.tweens.add({ targets: b, scale: 1.05, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      box.add(icon(scene, x + 692, cy, menuIconKey('gift'), 24).setAlpha(o.claimed ? 0.45 : 1));
      box.add(label(scene, x + 710, cy, `+${o.gifts}`, 15, '#8a5a00', DARK).setOrigin(0, 0.5).setAlpha(o.claimed ? 0.45 : 1));
      ry += ROW_H + 4;
    };
    const D = XMAS_EVENT.daily;
    head('MISSIONS DU JOUR', `Nouvelles à minuit  •  les ${D.count} récupérées : +${D.bonus} cadeaux`);
    st.daily.forEach((q, i) => {
      const d = missionDef(q.id);
      row({ icon: d?.icon ?? 'star', title: d?.text(q.target) ?? q.id, got: q.got, target: q.target, gifts: D.gifts, claimed: !!q.claimed, onClaim: () => claimed(claimEventDaily(i)) });
    });
    ry += 4;
    const T = XMAS_EVENT.tierGifts;
    head('GRANDES MISSIONS', `${T.length} paliers chacune : ${T.map((n) => `+${n}`).join(', ')}`);
    for (const id of order) {
      const q = st.long.find((l) => l.id === id)!;
      const d = LONG_MISSIONS.find((l) => l.id === id)!;
      const k = Math.min(q.tiers, T.length - 1);
      row({ icon: d.icon, title: d.title, sub: d.text, got: q.got, target: tierTargets(st, id)[k], gifts: T[k], tiers: q.tiers, claimed: q.tiers >= T.length, onClaim: () => claimed(claimEventTier(id)) });
    }
    c.add(box);
    bar = scene.add.graphics();
    c.add(bar);
    maxScroll = Math.max(0, ry - (y + LIST_TOP) - LIST_H);
    scrollTo(scroll);
  }

  function drawShop(st: EventSave): void {
    EVENT_SHOP.forEach((it, i) => shopCard(st, it, x + 20 + (i % 5) * 173, y + 92 + Math.floor(i / 5) * 190));
    c.add(fit(label(scene, x + W / 2, y + H - 17, `Booster de Noël : à ouvrir dans l'onglet Booster. Les autres : dans le Booster Shop.  •  À la fin, 1 cadeau restant = ${XMAS_EVENT.coinsPerGift} pièces.`, 12, SOFT, DARK).setOrigin(0.5), W - 40));
  }

  function shopCard(st: EventSave, it: ShopItem, cx: number, cy: number): void {
    const w = 167;
    const h = 184;
    const mid = cx + w / 2;
    const xmas = it.id === 'noel';
    const left = stockLeft(st, it);
    const g = scene.add.graphics();
    g.fillStyle(xmas ? 0xd82632 : 0xc9c2a6).fillRoundedRect(cx, cy, w, h, 9);
    g.fillStyle(xmas ? 0xffeedd : 0xffffff).fillRoundedRect(cx + 3, cy + 3, w - 6, h - 6, 7);
    g.fillStyle(xmas ? 0xffd9c0 : 0xe8eefb).fillCircle(mid, cy + 50, 41);
    c.add(g);
    const r = it.reward;
    const im = icon(scene, mid, cy + 50, r.kind === 'booster' ? rewardPackTexture(scene, r.id) : menuIconKey(r.kind), r.kind === 'booster' ? 76 : 52);
    c.add(im.setAlpha(left ? 1 : 0.4));
    c.add(fit(label(scene, mid, cy + 104, it.name, 14, xmas ? '#b01020' : UI.textDark, DARK).setOrigin(0.5), w - 14));
    c.add(label(scene, mid, cy + 125, `Reste ${left} / ${it.stock}`, 12, SOFT, DARK).setOrigin(0.5));
    if (xmas) c.add(new Button(scene, cx + w - 23, cy + 22, '?', () => go('booster'), 30, 28, 'red'));
    if (!left) {
      c.add(label(scene, mid, cy + 157, 'Épuisé', 15, '#2e9e44', DARK).setOrigin(0.5));
      return;
    }
    const buy = new Button(scene, mid, cy + 158, `      ${it.price}`, () => {
      const got = buyEventItem(it.id);
      if (!got.length) {
        scene.cameras.main.shake(120, 0.004);
        return;
      }
      draw();
      onChange();
      showGranted(scene, got);
    }, 104, 34, st.gifts >= it.price ? 'gold' : 'dark');
    c.add(buy);
    c.add(icon(scene, mid - 20, cy + 156, menuIconKey('gift'), 21));
  }

  draw();
}
