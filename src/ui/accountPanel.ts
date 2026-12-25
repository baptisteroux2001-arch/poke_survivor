import Phaser from 'phaser';
import { ROSTER, getRosterEntry } from '../config/roster';
import { REGION_IDS } from '../config/maps.config';
import { REGIONS } from '../config/adventure.config';
import { RARITIES } from '../config/rarities.config';
import { sfx } from '../gfx/sfx';
import { fitToSize } from '../gfx/textures';
import { animateLook, ownedKey } from '../gfx/looks';
import { panel, UI } from '../gfx/uiKit';
import { badges, isHardcoreUnlocked, trophies } from '../meta/adventure';
import { pendingRewardCount, player, playerMaxed } from '../meta/player';
import { PRESTIGE_TIERS } from '../gfx/emblems';
import { xpToNext } from '../config/player.config';
import { drawBarFill } from '../gfx/uiKit';
import { changePassword, exportAccount, getProfile, sessionRemembered, setSession } from '../meta/profiles';
import { save } from '../meta/save';
import { fmtNum } from '../config/achievements.config';
import { Button } from './Button';
import { label } from './text';
import { VIEW, fullScreenRect } from './view';

/** « 12 min 05 s » */
function fmtTime(sec: number): string {
  if (!sec) return '—';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m ? `${m} min ${String(s).padStart(2, '0')} s` : `${s} s`;
}

const CSS = `
.ps-acc { position: fixed; top: 0; right: 0; bottom: 0; left: 0; display: flex; align-items: center; justify-content: center; z-index: 20; background: rgba(8,10,20,.55);
  font-family: 'Chiffres', 'LettreC', 'Pixelify Sans', 'Trebuchet MS', sans-serif; }
.ps-acc * { box-sizing: border-box; }
.ps-acc-box { width: min(46vw, 82vh); max-height: 92vh; overflow-y: auto; background: #f5f1e2; color: #1d2340; border: 4px solid #10121a;
  box-shadow: inset 0 0 0 3px #c9c2a6, 0 8px 0 rgba(0,0,0,.35); border-radius: 10px; padding: min(2.2vh,1.25vw) min(2.8vh,1.6vw); font-size: min(2.3vh,1.3vw); }
.ps-acc h2 { margin: 0 0 .3em; font-size: 1.3em; color: #c62828; text-align: center; }
.ps-acc h3 { margin: .9em 0 .3em; font-size: 1em; color: #1d2340; border-top: 2px solid #c9c2a6; padding-top: .6em; }
.ps-acc p { margin: .2em 0 .5em; color: #5b6fa6; font-size: .9em; }
.ps-acc textarea { width: 100%; height: 5em; font: inherit; font-size: .72em; padding: .4em; border: 3px solid #10121a; border-radius: 6px; resize: none; word-break: break-all; background: #fff; }
.ps-acc input { width: 100%; font: inherit; padding: .3em .5em; margin: .15em 0; border: 3px solid #10121a; border-radius: 6px; background: #fff; color: #1d2340; }
.ps-acc button { font: inherit; font-weight: 700; padding: .4em .8em; cursor: pointer; color: #fff; background: #3b6fd8; border: 3px solid #10121a; border-radius: 8px;
  box-shadow: inset 0 -3px 0 rgba(0,0,0,.25); text-shadow: 1px 1px 0 #10121a; margin-top: .4em; }
.ps-acc button.close { background: #5b6170; float: right; margin: 0; }
.ps-acc button:focus-visible { outline: 3px solid #ffcb05; outline-offset: 2px; }
.ps-acc .msg { min-height: 1.2em; font-size: .85em; margin-top: .3em; color: #c62828; }
.ps-acc .msg.ok { color: #2e7d32; }
`;

/**
 * Panneau « Mon profil » du menu : le Pokémon et le pseudo, les statistiques du compte,
 * « Rester connecté », le code de sauvegarde, changer de compte et se déconnecter.
 */
export function openAccountPanel(scene: Phaser.Scene, name: string, actions: { switchAccount: () => void; logout: () => void; onClose?: () => void }): () => void {
  const { width, height } = VIEW;
  const W = 600;
  const H = 440;
  const x0 = (width - W) / 2;
  const y0 = (height - H) / 2 + 6;
  const box = scene.add.container(0, 0).setDepth(300);
  const shield = fullScreenRect(scene, 0x080a14, 0.6).setInteractive();
  box.add(shield);
  box.add(panel(scene, x0, y0, W, H, 'light').setInteractive());
  let html: HTMLDivElement | null = null;
  const close = () => {
    html?.remove();
    html = null;
    box.destroy();
    actions.onClose?.();
  };
  shield.on('pointerup', close);

  // en-tête
  box.add(label(scene, x0 + W / 2, y0 + 22, 'MON PROFIL', 20, '#c62828', { strokeThickness: 0 }).setOrigin(0.5));
  box.add(new Button(scene, x0 + W - 30, y0 + 22, '✕', close, 36, 30, 'dark'));

  // à gauche : le Pokémon choisi, le pseudo, la date d'inscription
  const cx = x0 + 120;
  const disc = scene.add.graphics();
  disc.fillStyle(0x10121a).fillCircle(cx, y0 + 110, 62);
  disc.fillStyle(0xffffff).fillCircle(cx, y0 + 110, 58);
  disc.fillStyle(0xe8eef8).fillEllipse(cx, y0 + 140, 90, 22);
  box.add(disc);
  const sel = getRosterEntry(save.data.selected ?? '');
  if (sel) {
    const img = scene.add.image(cx, y0 + 108, ownedKey(scene, sel.id));
    fitToSize(img, 92);
    animateLook(scene, img, sel.id, save.look(sel.id));
    box.add(img);
  }
  const pname = label(scene, cx, y0 + 192, name, 20, UI.textDark, { strokeThickness: 0 }).setOrigin(0.5);
  pname.setScale(Math.min(1, 200 / Math.max(1, pname.width)));
  box.add(pname);
  const prof = getProfile(name);
  if (prof) box.add(label(scene, cx, y0 + 216, `Dresseur depuis le ${new Date(prof.created).toLocaleDateString('fr-FR')}`, 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0.5));
  if (sel) box.add(label(scene, cx, y0 + 236, `${sel.name} · ${RARITIES[sel.rarity].label}`, 12, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0.5));

  // à droite : les statistiques, une par ligne (libellé à gauche, valeur à droite)
  const owned = ROSTER.filter((p) => save.reallyOwned(p.id)).length;
  const badgeCount = REGION_IDS.reduce((n, r) => n + badges(r, 'normal').length, 0);
  const badgeMax = REGION_IDS.reduce((n, r) => n + REGIONS[r].worlds.length, 0);
  const trophyCount = REGION_IDS.reduce((n, r) => n + trophies(r, 'normal').length, 0);
  const hardBadges = REGION_IDS.reduce((n, r) => n + badges(r, 'hardcore').length, 0);
  const trophyMax = REGION_IDS.reduce((n, r) => n + REGIONS[r].league.length, 0);
  const st = save.data.stats;
  const best = Math.max(st.survie.facile, st.survie.moyen, st.survie.difficile, st.survie.impossible ?? 0);
  const rows: [string, string][] = [
    ['Pièces', fmtNum(save.data.coins)],
    ['Pokémon obtenus', `${owned} / ${ROSTER.length}`],
    ['Badges', `${badgeCount} / ${badgeMax}`],
    ['Trophées de Ligue', `${trophyCount} / ${trophyMax}`],
    ...(isHardcoreUnlocked() ? [['Badges Hardcore', `${hardBadges} / ${badgeMax}`] as [string, string]] : []),
    ['Parties jouées', fmtNum(st.runs)],
    ['Pokémon vaincus', fmtNum(st.kills)],
    ['Meilleur temps en Survie', fmtTime(best)],
  ];
  const rx = x0 + 250;
  const rw = W - 250 - 24;
  // 8 lignes (Hardcore débloqué) : un peu plus serrées
  const step = rows.length > 7 ? 25 : 27;
  rows.forEach(([k, v], i) => {
    const y = y0 + 58 + i * step;
    const band = scene.add.rectangle(rx, y - 11, rw, step - 3, i % 2 ? 0xffffff : 0xe9e3cc, 0.9).setOrigin(0);
    box.add(band);
    box.add(label(scene, rx + 10, y + 1, k, 13, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0, 0.5));
    box.add(label(scene, rx + rw - 10, y + 1, v, 14, UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0.5));
  });

  // niveau de joueur : emblème du prestige, niveau, XP, vers l'écran des récompenses
  const lp = player();
  const lvY = y0 + 262;
  box.add(scene.add.rectangle(x0 + 24, lvY, W - 48, 64, 0xe9e3cc, 0.9).setOrigin(0).setStrokeStyle(2, 0xc9c2a6));
  box.add(scene.add.image(x0 + 58, lvY + 32, `emblem_${lp.prestige}`).setScale(0.8));
  const lpMax = playerMaxed(lp);
  box.add(label(scene, x0 + 92, lvY + 10, lpMax ? 'Niveau MAX' : `Niveau ${lp.level}`, 17, UI.textDark, { strokeThickness: 0 }));
  box.add(label(scene, x0 + 92, lvY + 32, lp.prestige ? `Prestige ${lp.prestige} · ${PRESTIGE_TIERS[lp.prestige].name}` : 'Sans prestige', 12, '#5b6fa6', { strokeThickness: 0 }));
  const xb = scene.add.graphics();
  const need = xpToNext(lp.level);
  xb.fillStyle(0x10121a).fillRect(x0 + 232, lvY + 15, 164, 14);
  xb.fillStyle(0x242b3f).fillRect(x0 + 234, lvY + 17, 160, 10);
  drawBarFill(xb, x0 + 234, lvY + 17, 160, 10, lpMax ? 1 : lp.xp / need, lpMax ? 0xffcb05 : 0x42a5f5);
  box.add(xb);
  box.add(label(scene, x0 + 314, lvY + 42, lpMax ? 'Tous les niveaux terminés' : `${lp.xp} / ${need} XP`, 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0.5));
  box.add(new Button(scene, x0 + W - 106, lvY + 32, 'Récompenses ▶', () => { close(); scene.scene.start('Levels'); }, 128, 34, 'gold'));
  // récompenses de niveau à récupérer : pastille rouge sur le bouton
  const pending = pendingRewardCount();
  if (pending > 0) {
    const dot = scene.add.graphics();
    dot.fillStyle(UI.ink).fillCircle(x0 + W - 44, lvY + 16, 11);
    dot.fillStyle(0xe53935).fillCircle(x0 + W - 44, lvY + 16, 9);
    box.add(dot);
    box.add(label(scene, x0 + W - 44, lvY + 15, pending > 99 ? '99+' : `${pending}`, pending > 99 ? 8 : 10, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5));
    scene.tweens.add({ targets: dot, alpha: 0.6, duration: 500, yoyo: true, repeat: -1 });
  }

  // « Rester connecté »
  const remY = y0 + 350;
  let remember = sessionRemembered();
  const remBtn = new Button(scene, x0 + W / 2, remY, '', () => {
    remember = !remember;
    setSession(name, remember);
    sfx.pick();
    paintRemember();
  }, 360, 32, remember ? 'gold' : 'dark');
  const remHint = label(scene, x0 + W / 2, remY + 24, '', 11, '#5b6fa6', { strokeThickness: 0 }).setOrigin(0.5);
  const paintRemember = () => {
    remBtn.setLabel(remember ? '✔ Rester connecté sur cet appareil : OUI' : '✖ Rester connecté sur cet appareil : NON');
    remHint.setText(remember ? 'Tu restes connecté même après avoir fermé le navigateur.' : 'Tu seras déconnecté en fermant l\'onglet.');
  };
  paintRemember();
  box.add([remBtn, remHint]);

  // actions
  const by = y0 + H - 32;
  box.add(new Button(scene, x0 + 110, by, 'Sauvegarde & mot de passe', () => openSaveSheet(name), 196, 36, 'blue'));
  box.add(new Button(scene, x0 + 316, by, 'Changer de compte', () => { close(); actions.switchAccount(); }, 196, 36, 'blue'));
  box.add(new Button(scene, x0 + 504, by, 'Se déconnecter', () => { close(); actions.logout(); }, 168, 36, 'red'));

  /** Fenêtre HTML : code de sauvegarde (copier) et changement de mot de passe (vrais champs de texte). */
  function openSaveSheet(n: string): void {
    if (html) return;
    if (!document.getElementById('ps-acc-css')) {
      const s = document.createElement('style');
      s.id = 'ps-acc-css';
      s.textContent = CSS;
      document.head.appendChild(s);
    }
    const root = document.createElement('div');
    root.className = 'ps-acc';
    // touches et clics restent dans la fenêtre (sinon le jeu derrière les reçoit et ferme le profil)
    for (const t of ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'wheel']) root.addEventListener(t, (e) => e.stopPropagation());
    const b = document.createElement('div');
    b.className = 'ps-acc-box';
    root.appendChild(b);
    const add = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, parent: HTMLElement = b): HTMLElementTagNameMap[K] => {
      const e = document.createElement(tag);
      Object.assign(e, props);
      parent.appendChild(e);
      return e;
    };
    add('button', { className: 'close', type: 'button', textContent: '✕ Fermer' }).onclick = () => {
      root.remove();
      html = null;
    };
    add('h2', { textContent: 'SAUVEGARDE DU COMPTE' });
    add('h3', { textContent: 'Code de sauvegarde' });
    add('p', { textContent: 'Ton compte et ta partie sont gardés dans ce navigateur. Copie ce code et garde-le (notes, message à toi-même) : sur un autre navigateur, un autre appareil ou une nouvelle version du jeu, « Connexion » → « Retrouver mon compte avec un code de sauvegarde ». Ton mot de passe sera demandé.' });
    const code = add('textarea', { readOnly: true, value: exportAccount(n) ?? '' });
    const msg1 = add('div', { className: 'msg' });
    add('button', { type: 'button', textContent: 'Copier le code' }).onclick = () => {
      code.select();
      navigator.clipboard?.writeText(code.value).then(
        () => { msg1.className = 'msg ok'; msg1.textContent = 'Code copié !'; },
        () => { msg1.className = 'msg'; msg1.textContent = 'Copie bloquée par le navigateur : le code est sélectionné, fais Ctrl+C.'; },
      ) ?? (msg1.textContent = 'Le code est sélectionné : fais Ctrl+C.');
    };
    add('h3', { textContent: 'Changer le mot de passe' });
    const oldPw = add('input', { type: 'password', placeholder: 'Mot de passe actuel', autocomplete: 'current-password' });
    const newPw = add('input', { type: 'password', placeholder: 'Nouveau mot de passe', autocomplete: 'new-password' });
    const newPw2 = add('input', { type: 'password', placeholder: 'Confirme le nouveau mot de passe', autocomplete: 'new-password' });
    const msg2 = add('div', { className: 'msg' });
    add('button', { type: 'button', textContent: 'Changer le mot de passe' }).onclick = async () => {
      if (newPw.value !== newPw2.value) {
        msg2.className = 'msg';
        msg2.textContent = 'Les deux nouveaux mots de passe sont différents';
        return;
      }
      const e = await changePassword(n, oldPw.value, newPw.value);
      msg2.className = e ? 'msg' : 'msg ok';
      msg2.textContent = e ?? 'Mot de passe changé. Pense à recopier ton code de sauvegarde.';
      if (!e) {
        oldPw.value = newPw.value = newPw2.value = '';
        code.value = exportAccount(n) ?? '';
      }
    };
    document.body.appendChild(root);
    html = root;
  }

  return close;
}
