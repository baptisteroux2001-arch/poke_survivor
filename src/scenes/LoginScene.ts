import Phaser from 'phaser';
import { applyAudioSettings } from '../audio/mixer';
import { music } from '../audio/music';
import { titleBackdrop } from '../gfx/titleBackdrop';
import {
  checkNewName,
  createProfile,
  deleteProfile,
  hasLegacySave,
  listProfiles,
  login,
  NAME_MAX,
  PASSWORD_MIN,
  saveKeyFor,
  sessionProfile,
  setCurrentPlayer,
} from '../meta/profiles';
import { save } from '../meta/save';
import { label } from '../ui/text';
import { setupView, VIEW } from '../ui/view';
import { initNotified } from '../meta/achievements';

/** Styles du formulaire (HTML par-dessus le jeu : vrais champs de texte, clavier du téléphone, etc.). */
const CSS = `
.ps-login { position: fixed; inset: 0; display: flex; align-items: flex-start; justify-content: center; padding-top: min(25vh, 14vw); pointer-events: none; z-index: 10;
  font-family: 'Chiffres', 'LettreC', 'Pixelify Sans', 'Trebuchet MS', sans-serif; }
.ps-login * { box-sizing: border-box; }
.ps-panel { pointer-events: auto; width: min(44vw, 78vh); background: #f5f1e2; color: #1d2340;
  border: 4px solid #10121a; box-shadow: inset 0 0 0 3px #c9c2a6, 0 8px 0 rgba(0,0,0,.35); border-radius: 10px;
  padding: min(2.2vh, 1.25vw) min(2.8vh, 1.6vw); font-size: min(2.5vh, 1.4vw); }
.ps-panel h2 { margin: 0 0 .6em; font-size: 1.45em; text-align: center; color: #c62828; letter-spacing: .04em; }
.ps-panel p { margin: .2em 0 .8em; text-align: center; color: #5b6fa6; font-size: .9em; }
.ps-panel label { display: block; margin: .45em 0 .15em; font-weight: 700; }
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
`;

type View = { kind: 'home' } | { kind: 'login'; name: string } | { kind: 'create' };

/**
 * Connexion : chaque joueur a son profil local (pseudo + mot de passe, pas d'e-mail) et sa propre sauvegarde.
 * Un nouveau profil passe ensuite par le quiz du premier Pokémon.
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
    const logo = this.add.container(VIEW.width / 2, 70);
    logo.add(label(this, 0, -24, 'POKÉ', 30, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 7 }).setOrigin(0.5));
    logo.add(label(this, 0, 14, 'SURVIVOR', 54, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 11 }).setOrigin(0.5));
    this.tweens.add({ targets: logo, y: 76, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.removeForm());
    // les scènes précédentes laissent leurs touches « capturées » (Z, Q, S, D, R, 1-4, Échap, flèches…) :
    // le jeu bloquerait ces lettres pendant la saisie du pseudo ou du mot de passe
    this.input.keyboard!.clearCaptures();

    // déjà connecté sur cet appareil (rechargement, ou navigateur rouvert) : on reprend directement
    const current = data?.switchFrom || data?.logout ? null : sessionProfile();
    if (current) {
      this.enter(current, saveKeyFor(current), false);
      return;
    }
    this.show(listProfiles().length ? { kind: 'home' } : { kind: 'create' });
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
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    const root = document.createElement('div');
    root.className = 'ps-login';
    const panel = document.createElement('div');
    panel.className = 'ps-panel';
    root.appendChild(panel);
    // les touches tapées dans le formulaire ne vont pas au jeu (raccourcis, touches capturées)
    for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, (e) => e.stopPropagation());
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

    if (view.kind === 'home') {
      el('h2', { textContent: 'QUI JOUE ?' });
      el('p', { textContent: 'Chaque dresseur a sa propre partie sur cet appareil.' });
      const list = el('div', { className: 'ps-list' });
      for (const p of listProfiles()) {
        const b = el('button', { className: 'ps-player' }, list);
        b.append(p.name);
        const when = el('span', { textContent: new Date(p.lastPlayed).toLocaleDateString('fr-FR') }, b);
        void when;
        b.onclick = () => this.show({ kind: 'login', name: p.name });
      }
      el('button', { className: 'ps-btn blue', textContent: '＋ Nouveau dresseur' }).onclick = () => this.show({ kind: 'create' });
      backToGame();
      return;
    }

    if (view.kind === 'login') {
      el('h2', { textContent: `BONJOUR ${view.name.toUpperCase()} !` });
      el('label', { textContent: 'Mot de passe' });
      const pw = el('input', { type: 'password', autocomplete: 'current-password' });
      const err = error();
      const go = el('button', { className: 'ps-btn', textContent: '▶ JOUER' });
      const submit = async () => {
        busy(go, true);
        const key = await login(view.name, pw.value);
        busy(go, false);
        if (!key) {
          err.textContent = 'Mot de passe incorrect';
          pw.select();
          return;
        }
        this.enter(view.name, key, false);
      };
      go.onclick = submit;
      // Entrée = valider (addEventListener : un « onkeydown » qui renvoie false annulerait la frappe)
      pw.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') void submit();
      });
      el('button', { className: 'ps-btn ghost', textContent: '◀ Changer de dresseur' }).onclick = () => this.show({ kind: 'home' });
      backToGame();
      // suppression en deux temps (pas de window.confirm : les fenêtres de confirmation sont bloquées dans l'artefact)
      const del = el('button', { className: 'ps-btn ghost', textContent: 'Supprimer ce profil' });
      let armed = false;
      del.onclick = async () => {
        if (!(await login(view.name, pw.value))) {
          err.textContent = 'Entre le mot de passe pour supprimer le profil';
          armed = false;
          del.className = 'ps-btn ghost';
          del.textContent = 'Supprimer ce profil';
          pw.focus();
          return;
        }
        if (!armed) {
          armed = true;
          err.textContent = `Toute la partie de ${view.name} sera effacée. Clique encore pour confirmer.`;
          del.className = 'ps-btn red';
          del.textContent = `⚠ Oui, supprimer ${view.name}`;
          return;
        }
        deleteProfile(view.name);
        if (this.switchFrom && this.switchFrom.toLowerCase() === view.name.toLowerCase()) {
          // le compte en cours vient d'être supprimé : plus de retour possible
          this.switchFrom = null;
          save.unload();
          setCurrentPlayer(null);
        }
        this.show(listProfiles().length ? { kind: 'home' } : { kind: 'create' });
      };
      pw.focus();
      return;
    }

    // création
    const first = listProfiles().length === 0;
    el('h2', { textContent: first ? 'BIENVENUE, DRESSEUR !' : 'NOUVEAU DRESSEUR' });
    el('label', { textContent: 'Pseudo' });
    const name = el('input', { type: 'text', maxLength: NAME_MAX, autocomplete: 'username', spellcheck: false });
    el('label', { textContent: 'Mot de passe' });
    const pw = el('input', { type: 'password', autocomplete: 'new-password' });
    el('label', { textContent: 'Confirme le mot de passe' });
    const pw2 = el('input', { type: 'password', autocomplete: 'new-password' });
    const legacy = hasLegacySave();
    let take: HTMLInputElement | null = null;
    if (legacy) {
      const row = el('label', { className: 'ps-check' });
      take = el('input', { type: 'checkbox', checked: true }, row);
      row.append('Reprendre la partie déjà commencée sur cet appareil');
    }
    const err = error();
    const go = el('button', { className: 'ps-btn', textContent: 'CRÉER MON PROFIL' });
    const submit = async () => {
      const problem = checkNewName(name.value) ?? (pw.value.length < PASSWORD_MIN ? `Mot de passe : au moins ${PASSWORD_MIN} caractères` : pw.value !== pw2.value ? 'Les deux mots de passe sont différents' : null);
      if (problem) {
        err.textContent = problem;
        return;
      }
      busy(go, true);
      const keepOld = !!take?.checked;
      const key = await createProfile(name.value, pw.value, keepOld);
      this.enter(name.value.trim(), key, !keepOld);
    };
    go.onclick = submit;
    for (const i of [name, pw, pw2])
      i.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') void submit();
      });
    if (!first || this.switchFrom) el('button', { className: 'ps-btn ghost', textContent: '◀ Retour' }).onclick = () => this.show({ kind: 'home' });
    backToGame();
    name.focus();
  }

  /** Charge la partie du joueur ; un nouveau profil commence par le quiz du premier Pokémon. */
  private enter(name: string, key: string, isNew: boolean): void {
    this.removeForm();
    save.load(key);
    initNotified();
    if (isNew) {
      save.data.starterChosen = false;
      save.write();
    }
    applyAudioSettings(save.data.settings);
    setCurrentPlayer(name);
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(save.data.starterChosen === false ? 'Quiz' : 'Menu'));
  }
}
