import Phaser from 'phaser';
import { applyAudioSettings } from '../audio/mixer';
import { music } from '../audio/music';
import { titleBackdrop } from '../gfx/titleBackdrop';
import {
  askPersistentStorage,
  checkNewName,
  createProfile,
  deleteProfile,
  findProfile,
  hasLegacySave,
  importAccount,
  listProfiles,
  login,
  NAME_MAX,
  PASSWORD_MIN,
  saveKeyFor,
  sessionProfile,
  sessionRemembered,
  setCurrentPlayer,
} from '../meta/profiles';
import { save } from '../meta/save';
import { label } from '../ui/text';
import { SCREEN, setupView, VIEW } from '../ui/view';
import { PHONE } from '../ui/touch';
import { initNotified } from '../meta/achievements';

/**
 * Version téléphone (paysage, écran bas) : le formulaire passe à droite, en plus gros, et défile si besoin
 * (clavier ouvert) ; le logo passe à gauche.
 */
const CSS_PHONE = `
.ps-login { justify-content: flex-end; align-items: center; padding: 2vh 3vw; }
.ps-panel { width: min(52vw, 120vh); font-size: min(3.1vh, 1.8vw); max-height: 96vh; padding: 1.4vh 2vw; }
.ps-panel input[type=text], .ps-panel input[type=password] { font-size: 16px; }
.ps-list { max-height: 40vh; }
`;

/** Styles du formulaire (HTML par-dessus le jeu : vrais champs de texte, clavier du téléphone, etc.). */
const CSS = `
.ps-login { position: fixed; top: 0; right: 0; bottom: 0; left: 0; display: flex; align-items: flex-start; justify-content: center; padding-top: min(23vh, 13vw); pointer-events: none; z-index: 10;
  font-family: 'Chiffres', 'LettreC', 'Pixelify Sans', 'Trebuchet MS', sans-serif; }
.ps-login * { box-sizing: border-box; }
.ps-panel { pointer-events: auto; width: min(44vw, 78vh); background: #f5f1e2; color: #1d2340;
  border: 4px solid #10121a; box-shadow: inset 0 0 0 3px #c9c2a6, 0 8px 0 rgba(0,0,0,.35); border-radius: 10px;
  padding: min(1.8vh, 1vw) min(2.8vh, 1.6vw); font-size: min(2.25vh, 1.27vw);
  max-height: calc(100vh - min(23vh, 13vw) - 8px); overflow-y: auto; }
.ps-panel h2 { margin: 0 0 .35em; font-size: 1.35em; text-align: center; color: #c62828; letter-spacing: .04em; }
.ps-panel p { margin: .2em 0 .8em; text-align: center; color: #5b6fa6; font-size: .9em; }
.ps-panel label { display: block; margin: .35em 0 .1em; font-weight: 700; }
.ps-panel input[type=text], .ps-panel input[type=password] { width: 100%; font: inherit; font-size: 1.05em; padding: .35em .55em;
  border: 3px solid #10121a; border-radius: 6px; background: #fff; color: #1d2340; outline: none; }
.ps-panel input:focus { border-color: #3b6fd8; box-shadow: 0 0 0 2px #9fc0ff; }
.ps-check { display: flex !important; gap: .5em; align-items: center; font-weight: 400 !important; font-size: .9em; }
.ps-btn { display: block; width: 100%; margin-top: .8em; font: inherit; font-weight: 700; font-size: 1.1em; padding: .45em; cursor: pointer;
  color: #fff; background: #e53935; border: 3px solid #10121a; border-radius: 8px; box-shadow: inset 0 -4px 0 rgba(0,0,0,.25); text-shadow: 1px 1px 0 #10121a; }
.ps-btn:hover { filter: brightness(1.1); }
.ps-btn.blue { background: #3b6fd8; }
.ps-btn.red { background: #c62828; }
.ps-btn.ghost { background: transparent; color: #5b6fa6; border: none; box-shadow: none; text-shadow: none; font-weight: 400; font-size: .95em; margin-top: .4em; }
.ps-list { display: flex; flex-direction: column; gap: .45em; max-height: min(30vh, 17vw); overflow-y: auto; }
.ps-player { display: flex; justify-content: space-between; align-items: center; width: 100%; font: inherit; font-weight: 700; font-size: 1.05em;
  padding: .45em .7em; cursor: pointer; background: #fff; color: #1d2340; border: 3px solid #10121a; border-radius: 8px; }
.ps-player:hover { background: #fff3c4; }
.ps-player span { font-weight: 400; font-size: .8em; color: #7f8aa8; }
.ps-error { min-height: 1.3em; margin-top: .45em; color: #c62828; text-align: center; font-size: .9em; }
.ps-ok { color: #2e7d32; }
.ps-tabs { display: flex; gap: .4em; margin: 0 0 .5em; }
.ps-tab { flex: 1; font: inherit; font-weight: 700; font-size: 1em; padding: .4em; cursor: pointer; color: #5b6fa6; background: #e4dec6;
  border: 3px solid #10121a; border-radius: 8px; box-shadow: inset 0 -3px 0 rgba(0,0,0,.15); }
.ps-tab.on { color: #fff; background: #c62828; text-shadow: 1px 1px 0 #10121a; }
.ps-pw { position: relative; }
.ps-pw input { padding-right: 2.6em !important; }
.ps-eye { position: absolute; right: .35em; top: 50%; transform: translateY(-50%); font: inherit; font-size: .85em; padding: .1em .35em; cursor: pointer;
  background: #e4dec6; color: #1d2340; border: 2px solid #10121a; border-radius: 5px; }
.ps-chips { display: flex; flex-wrap: wrap; gap: .35em; margin: .1em 0 .3em; }
.ps-chip { font: inherit; font-size: .85em; font-weight: 700; padding: .2em .6em; cursor: pointer; background: #fff; color: #1d2340; border: 2px solid #10121a; border-radius: 999px; }
.ps-chip:hover, .ps-chip.on { background: #fff3c4; }
.ps-hint { font-size: .8em; color: #7f8aa8; margin: .25em 0 0; }
.ps-panel textarea { width: 100%; height: 5.5em; font: inherit; font-size: .75em; padding: .4em; border: 3px solid #10121a; border-radius: 6px; resize: none; word-break: break-all; }
.ps-row2 { display: flex; gap: .5em; } .ps-row2 .ps-btn { flex: 1; }
.ps-btn:focus-visible, .ps-tab:focus-visible, .ps-chip:focus-visible, .ps-eye:focus-visible { outline: 3px solid #3b6fd8; outline-offset: 2px; }
`;

type View = { kind: 'login'; name?: string } | { kind: 'create' } | { kind: 'import' };

/**
 * Connexion et inscription : chaque joueur a son compte (pseudo + mot de passe, pas d'e-mail) et sa propre
 * sauvegarde, gardés dans ce navigateur. « Rester connecté » garde la session même navigateur fermé.
 * Un code de sauvegarde permet de retrouver son compte ailleurs. Un nouveau compte passe par le quiz du premier Pokémon.
 */
export class LoginScene extends Phaser.Scene {
  private root: HTMLDivElement | null = null;
  /** « Changer de compte » : compte encore chargé, vers lequel on peut revenir sans mot de passe. */
  private switchFrom: string | null = null;

  constructor() {
    super('Login');
  }

  create(data?: { switchFrom?: string; logout?: boolean }): void {
    this.switchFrom = data?.switchFrom ?? null;
    setupView(this);
    music.play('menu');
    titleBackdrop(this);
    // téléphone : logo à gauche, formulaire à droite
    const logo = this.add.container(PHONE ? SCREEN.left + SCREEN.width * 0.25 : VIEW.width / 2, PHONE ? 210 : 70);
    logo.add(label(this, 0, -24, 'POKÉ', 30, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 7 }).setOrigin(0.5));
    logo.add(label(this, 0, 14, 'SURVIVOR', 54, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 11 }).setOrigin(0.5));
    this.tweens.add({ targets: logo, y: logo.y + 6, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.removeForm());
    // les scènes précédentes laissent leurs touches « capturées » (Z, Q, S, D, R, 1-4, Échap, flèches…) :
    // le jeu bloquerait ces lettres pendant la saisie du pseudo ou du mot de passe
    this.input.keyboard!.clearCaptures();

    // déjà connecté sur cet appareil (rechargement, ou navigateur rouvert) : on reprend directement
    const current = data?.switchFrom || data?.logout ? null : sessionProfile();
    if (current) {
      this.enter(current, saveKeyFor(current), false, sessionRemembered());
      return;
    }
    this.show(listProfiles().length ? { kind: 'login' } : { kind: 'create' });
  }

  private removeForm(): void {
    this.root?.remove();
    this.root = null;
  }

  /** Affiche une vue du formulaire. */
  private show(view: View): void {
    this.removeForm();
    if (!document.getElementById('ps-login-css')) {
      const st = document.createElement('style');
      st.id = 'ps-login-css';
      st.textContent = PHONE ? CSS + CSS_PHONE : CSS;
      document.head.appendChild(st);
    }
    const root = document.createElement('div');
    root.className = 'ps-login';
    const panel = document.createElement('div');
    panel.className = 'ps-panel';
    root.appendChild(panel);
    // les touches tapées dans le formulaire ne vont pas au jeu (raccourcis, touches capturées)
    for (const type of ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'wheel']) root.addEventListener(type, (e) => e.stopPropagation());
    document.body.appendChild(root);
    this.root = root;
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, parent: HTMLElement = panel): HTMLElementTagNameMap[K] => {
      const e = document.createElement(tag);
      Object.assign(e, props);
      parent.appendChild(e);
      return e;
    };
    const error = () => el('div', { className: 'ps-error' });
    // « Changer de compte » : on peut toujours revenir à la partie en cours, sans mot de passe
    const backToGame = () => {
      const back = this.switchFrom;
      if (!back) return;
      el('button', { className: 'ps-btn blue', textContent: `◀ Retour au jeu (${back})` }).onclick = () => {
        this.removeForm();
        this.scene.start('Menu');
      };
    };
    const busy = (b: HTMLButtonElement, on: boolean) => {
      b.disabled = on;
      b.style.opacity = on ? '0.6' : '1';
    };

    // onglets Connexion / Inscription
    const tabs = el('div', { className: 'ps-tabs' });
    const tab = (text: string, on: boolean, to: View) => {
      const b = el('button', { className: `ps-tab${on ? ' on' : ''}`, textContent: text, type: 'button' }, tabs);
      b.onclick = () => !on && this.show(to);
    };
    tab('CONNEXION', view.kind === 'login' || view.kind === 'import', { kind: 'login' });
    tab('INSCRIPTION', view.kind === 'create', { kind: 'create' });
    // champ mot de passe avec bouton « voir »
    const pwField = (labelText: string, auto: string) => {
      el('label', { textContent: labelText });
      const wrap = el('div', { className: 'ps-pw' });
      const input = el('input', { type: 'password', autocomplete: auto }, wrap);
      const eye = el('button', { className: 'ps-eye', type: 'button', textContent: 'voir', title: 'Afficher le mot de passe' }, wrap);
      eye.onclick = () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        eye.textContent = show ? 'cacher' : 'voir';
        input.focus();
      };
      return input;
    };
    const rememberBox = () => {
      const row = el('label', { className: 'ps-check' });
      const box = el('input', { type: 'checkbox', checked: true }, row);
      row.append('Rester connecté sur cet appareil');
      return box;
    };
    const onEnter = (inputs: HTMLInputElement[], f: () => void) => {
      // addEventListener : un « onkeydown » qui renvoie false annulerait la frappe
      for (const i of inputs) i.addEventListener('keydown', (e) => e.key === 'Enter' && f());
    };

    if (view.kind === 'login') {
      el('h2', { textContent: 'BON RETOUR, DRESSEUR !' });
      const profiles = listProfiles();
      if (profiles.length) {
        el('div', { className: 'ps-hint', textContent: 'Comptes sur cet appareil :' });
        const chips = el('div', { className: 'ps-chips' });
        for (const p of profiles.slice(0, 8)) {
          const c = el('button', { className: 'ps-chip', type: 'button', textContent: p.name, title: `Dernière partie : ${new Date(p.lastPlayed).toLocaleDateString('fr-FR')}` }, chips);
          c.onclick = () => {
            name.value = p.name;
            chips.querySelectorAll('.ps-chip').forEach((x) => x.classList.toggle('on', x === c));
            pw.focus();
          };
        }
      }
      el('label', { textContent: 'Pseudo' });
      const name = el('input', { type: 'text', maxLength: NAME_MAX, autocomplete: 'username', spellcheck: false, value: view.name ?? profiles[0]?.name ?? '' });
      const pw = pwField('Mot de passe', 'current-password');
      const remember = rememberBox();
      const err = error();
      const go = el('button', { className: 'ps-btn', textContent: '▶ SE CONNECTER', type: 'button' });
      const submit = async () => {
        if (!name.value.trim()) {
          err.textContent = 'Entre ton pseudo';
          name.focus();
          return;
        }
        const p = findProfile(name.value);
        if (!p) {
          err.textContent = 'Ce pseudo n\'existe pas sur cet appareil : crée un compte ou importe ton code de sauvegarde';
          return;
        }
        busy(go, true);
        const key = await login(p.name, pw.value);
        busy(go, false);
        if (!key) {
          err.textContent = 'Mot de passe incorrect';
          pw.select();
          return;
        }
        this.enter(p.name, key, false, remember.checked);
      };
      go.onclick = () => void submit();
      onEnter([name, pw], () => void submit());
      el('button', { className: 'ps-btn ghost', type: 'button', textContent: 'Retrouver mon compte avec un code de sauvegarde' }).onclick = () => this.show({ kind: 'import' });
      backToGame();
      // suppression en deux temps (pas de window.confirm : les fenêtres de confirmation sont bloquées dans l'artefact)
      if (profiles.length) {
        const del = el('button', { className: 'ps-btn ghost', type: 'button', textContent: 'Supprimer ce compte' });
        let armed = false;
        del.onclick = async () => {
          const p = findProfile(name.value);
          if (!p || !(await login(p.name, pw.value))) {
            err.textContent = 'Entre le pseudo et le mot de passe du compte à supprimer';
            armed = false;
            del.className = 'ps-btn ghost';
            del.textContent = 'Supprimer ce compte';
            return;
          }
          if (!armed) {
            armed = true;
            err.textContent = `Toute la partie de ${p.name} sera effacée. Clique encore pour confirmer.`;
            del.className = 'ps-btn red';
            del.textContent = `⚠ Oui, supprimer ${p.name}`;
            return;
          }
          deleteProfile(p.name);
          if (this.switchFrom && this.switchFrom.toLowerCase() === p.name.toLowerCase()) {
            // le compte en cours vient d'être supprimé : plus de retour possible
            this.switchFrom = null;
            save.unload();
            setCurrentPlayer(null);
          }
          this.show(listProfiles().length ? { kind: 'login' } : { kind: 'create' });
        };
      }
      (name.value ? pw : name).focus();
      return;
    }

    if (view.kind === 'import') {
      el('h2', { textContent: 'CODE DE SAUVEGARDE' });
      el('p', { textContent: 'Colle le code copié depuis ton profil (sur un autre navigateur, un autre appareil ou une ancienne version du jeu).' });
      const code = el('textarea', { spellcheck: false, placeholder: 'PSV1-…' });
      const pw = pwField('Mot de passe du compte', 'current-password');
      const remember = rememberBox();
      const err = error();
      const go = el('button', { className: 'ps-btn blue', textContent: 'IMPORTER MON COMPTE', type: 'button' });
      let overwrite = false;
      const submit = async () => {
        busy(go, true);
        const r = await importAccount(code.value, pw.value, overwrite);
        busy(go, false);
        if (!r.ok) {
          err.textContent = r.exists ? `${r.error}. Clique encore pour le remplacer par celui du code.` : r.error;
          overwrite = !!r.exists;
          if (overwrite) go.className = 'ps-btn red';
          return;
        }
        const key = await login(r.name, pw.value);
        if (key) this.enter(r.name, key, false, remember.checked);
      };
      go.onclick = () => void submit();
      code.addEventListener('input', () => {
        overwrite = false;
        go.className = 'ps-btn blue';
      });
      el('button', { className: 'ps-btn ghost', type: 'button', textContent: '◀ Retour à la connexion' }).onclick = () => this.show({ kind: 'login' });
      backToGame();
      code.focus();
      return;
    }

    // inscription
    const first = listProfiles().length === 0;
    el('h2', { textContent: first ? 'BIENVENUE, DRESSEUR !' : 'CRÉER UN COMPTE' });
    el('label', { textContent: 'Pseudo' });
    const name = el('input', { type: 'text', maxLength: NAME_MAX, autocomplete: 'username', spellcheck: false });
    const pw = pwField('Mot de passe', 'new-password');
    el('div', { className: 'ps-hint', textContent: `Au moins ${PASSWORD_MIN} caractères. Il sert à protéger ta partie sur un appareil partagé.` });
    const pw2 = pwField('Confirme le mot de passe', 'new-password');
    const legacy = hasLegacySave();
    let take: HTMLInputElement | null = null;
    if (legacy) {
      const row = el('label', { className: 'ps-check' });
      take = el('input', { type: 'checkbox', checked: true }, row);
      row.append('Reprendre la partie déjà commencée sur cet appareil');
    }
    const remember = rememberBox();
    const err = error();
    const go = el('button', { className: 'ps-btn', textContent: 'CRÉER MON COMPTE', type: 'button' });
    const submit = async () => {
      const problem = checkNewName(name.value) ?? (pw.value.length < PASSWORD_MIN ? `Mot de passe : au moins ${PASSWORD_MIN} caractères` : pw.value !== pw2.value ? 'Les deux mots de passe sont différents' : null);
      if (problem) {
        err.textContent = problem;
        return;
      }
      busy(go, true);
      const keepOld = !!take?.checked;
      const key = await createProfile(name.value, pw.value, keepOld);
      this.enter(name.value.trim(), key, !keepOld, remember.checked);
    };
    go.onclick = () => void submit();
    onEnter([name, pw, pw2], () => void submit());
    el('button', { className: 'ps-btn ghost', type: 'button', textContent: 'J\'ai déjà un compte ailleurs : importer mon code de sauvegarde' }).onclick = () => this.show({ kind: 'import' });
    backToGame();
    name.focus();
  }

  /** Charge la partie du joueur ; un nouveau profil commence par le quiz du premier Pokémon. */
  private enter(name: string, key: string, isNew: boolean, remember = sessionRemembered()): void {
    this.removeForm();
    askPersistentStorage();
    save.load(key);
    initNotified();
    if (isNew) {
      save.data.starterChosen = false;
      save.write();
    }
    applyAudioSettings(save.data.settings);
    setCurrentPlayer(name, remember);
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(save.data.starterChosen === false ? 'Quiz' : 'Menu'));
  }
}
