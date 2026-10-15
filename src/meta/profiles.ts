import { LEGACY_KEY } from './save';

/**
 * Profils de joueurs, en local sur cet appareil : un pseudo et un mot de passe (pas d'e-mail).
 * Chaque profil a sa propre sauvegarde dans le navigateur (`poke-survivor-save:<pseudo>`).
 * Le mot de passe n'est stocké qu'en empreinte (SHA-256 salée) : il sert à ne pas mélanger les parties
 * sur un ordinateur partagé, ce n'est pas une vraie sécurité (tout reste dans le navigateur).
 */
export interface Profile {
  name: string;
  salt: string;
  hash: string;
  created: number;
  lastPlayed: number;
}

const PROFILES_KEY = 'poke-survivor-profiles';
const SESSION_KEY = 'poke-survivor-session';

export const NAME_MIN = 2;
export const NAME_MAX = 14;
export const PASSWORD_MIN = 3;

const norm = (name: string): string => name.trim().toLowerCase();

export function saveKeyFor(name: string): string {
  return `${LEGACY_KEY}:${norm(name)}`;
}

export function listProfiles(): Profile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    const list = raw ? (JSON.parse(raw) as Profile[]) : [];
    return Array.isArray(list) ? list.sort((a, b) => b.lastPlayed - a.lastPlayed) : [];
  } catch {
    return [];
  }
}

function writeProfiles(list: Profile[]): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(list));
  } catch {
    // stockage indisponible
  }
}

export function findProfile(name: string): Profile | undefined {
  return listProfiles().find((p) => norm(p.name) === norm(name));
}

/** Une partie a déjà été jouée sur cet appareil avant les profils (le 1er profil peut la reprendre). */
export function hasLegacySave(): boolean {
  try {
    return localStorage.getItem(LEGACY_KEY) !== null && listProfiles().length === 0;
  } catch {
    return false;
  }
}

async function digest(text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const buf = await subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // contexte non sécurisé : empreinte simple (FNV-1a répétée)
  let h = 2166136261;
  for (let r = 0; r < 64; r++) for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i) ^ r, 16777619);
  return (h >>> 0).toString(16);
}

/** Vérifie le pseudo choisi pour un nouveau profil (renvoie le message d'erreur, ou null). */
export function checkNewName(name: string): string | null {
  const n = name.trim();
  if (n.length < NAME_MIN || n.length > NAME_MAX) return `Pseudo de ${NAME_MIN} à ${NAME_MAX} caractères`;
  if (!/^[\p{L}\p{N} _.-]+$/u.test(n)) return 'Lettres, chiffres, espace, - _ . seulement';
  if (findProfile(n)) return 'Ce pseudo existe déjà';
  return null;
}

/**
 * Crée un profil. `takeLegacy` : la partie déjà commencée sur l'appareil devient celle de ce profil.
 * Renvoie la clé de sauvegarde.
 */
export async function createProfile(name: string, password: string, takeLegacy: boolean): Promise<string> {
  const salt = Math.random().toString(36).slice(2, 12);
  const now = Date.now();
  writeProfiles([...listProfiles(), { name: name.trim(), salt, hash: await digest(`${salt}:${password}`), created: now, lastPlayed: now }]);
  const key = saveKeyFor(name);
  if (takeLegacy) {
    try {
      const old = localStorage.getItem(LEGACY_KEY);
      if (old !== null) {
        localStorage.setItem(key, old);
        localStorage.removeItem(LEGACY_KEY);
      }
    } catch {
      // ignoré
    }
  }
  return key;
}

/** Vérifie le mot de passe ; renvoie la clé de sauvegarde si c'est bon. */
export async function login(name: string, password: string): Promise<string | null> {
  const list = listProfiles();
  const p = list.find((q) => norm(q.name) === norm(name));
  if (!p) return null;
  if ((await digest(`${p.salt}:${password}`)) !== p.hash) {
    // ancien bug : les touches du jeu (Z Q S D R 1-4) étaient bloquées pendant la saisie, certains mots de passe
    // ont été enregistrés sans ces caractères. On les accepte, puis on enregistre le vrai mot de passe.
    const truncated = password.replace(/[zqsdr1-4]/gi, '');
    if (truncated === password || (await digest(`${p.salt}:${truncated}`)) !== p.hash) return null;
    p.hash = await digest(`${p.salt}:${password}`);
  }
  p.lastPlayed = Date.now();
  writeProfiles(list);
  return saveKeyFor(p.name);
}

export function deleteProfile(name: string): void {
  writeProfiles(listProfiles().filter((p) => norm(p.name) !== norm(name)));
  try {
    localStorage.removeItem(saveKeyFor(name));
  } catch {
    // ignoré
  }
}

/**
 * Joueur connecté sur cet appareil. « Rester connecté » coché : la session est gardée dans le navigateur
 * (même fermé) jusqu'à « Se déconnecter » ; décoché : elle s'arrête quand on ferme l'onglet.
 */
export function sessionProfile(): string | null {
  try {
    const n = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
    return n && findProfile(n) ? n : null;
  } catch {
    return null;
  }
}

/** La session est-elle gardée après la fermeture du navigateur ? */
export function sessionRemembered(): boolean {
  try {
    return localStorage.getItem(SESSION_KEY) !== null;
  } catch {
    return false;
  }
}

export function setSession(name: string | null, remember = true): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (name) (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, name);
  } catch {
    // ignoré
  }
}

/**
 * Demande au navigateur de ne pas effacer les données du jeu quand il manque de place
 * (sans effet si le navigateur refuse ; aucune fenêtre ne s'affiche).
 */
export function askPersistentStorage(): void {
  try {
    void navigator.storage?.persist?.().catch(() => undefined);
  } catch {
    // ignoré
  }
}

/** Pseudo du profil connecté (affichage). */
let current: string | null = null;
export const currentPlayer = (): string | null => current;
export function setCurrentPlayer(name: string | null, remember = sessionRemembered()): void {
  current = name;
  setSession(name, remember);
}

export function getProfile(name: string): Profile | undefined {
  return findProfile(name);
}

/** Change le mot de passe (il faut l'ancien). Renvoie un message d'erreur, ou null si c'est fait. */
export async function changePassword(name: string, oldPassword: string, newPassword: string): Promise<string | null> {
  if (newPassword.length < PASSWORD_MIN) return `Nouveau mot de passe : au moins ${PASSWORD_MIN} caractères`;
  if (!(await login(name, oldPassword))) return 'Mot de passe actuel incorrect';
  const list = listProfiles();
  const p = list.find((q) => norm(q.name) === norm(name));
  if (!p) return 'Compte introuvable';
  p.salt = Math.random().toString(36).slice(2, 12);
  p.hash = await digest(`${p.salt}:${newPassword}`);
  writeProfiles(list);
  return null;
}

// ---------------------------------------------------------------- code de sauvegarde

/**
 * Code de sauvegarde : tout le compte (pseudo, empreinte du mot de passe, partie) dans un texte à copier.
 * Il permet de retrouver son compte dans un autre navigateur, sur un autre appareil ou dans une nouvelle
 * version du fichier du jeu. Le mot de passe reste nécessaire pour l'importer.
 */
const CODE_PREFIX = 'PSV1-';

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function exportAccount(name: string): string | null {
  const p = findProfile(name);
  if (!p) return null;
  let saveText: string | null = null;
  try {
    saveText = localStorage.getItem(saveKeyFor(name));
  } catch {
    // ignoré
  }
  return CODE_PREFIX + toBase64(JSON.stringify({ profile: p, save: saveText ? JSON.parse(saveText) : null }));
}

export type ImportResult = { ok: true; name: string } | { ok: false; error: string; exists?: boolean };

/**
 * Importe un compte depuis son code. `overwrite` : remplace le compte du même pseudo déjà présent ici.
 * Le mot de passe du compte est demandé (le code seul ne suffit pas).
 */
export async function importAccount(code: string, password: string, overwrite = false): Promise<ImportResult> {
  let data: { profile?: Profile; save?: unknown };
  try {
    const clean = code.replace(/\s+/g, '');
    if (!clean.startsWith(CODE_PREFIX)) throw new Error('préfixe');
    data = JSON.parse(fromBase64(clean.slice(CODE_PREFIX.length)));
  } catch {
    return { ok: false, error: 'Ce code de sauvegarde est invalide (vérifie qu\'il est copié en entier)' };
  }
  const p = data.profile;
  if (!p || typeof p.name !== 'string' || typeof p.salt !== 'string' || typeof p.hash !== 'string') return { ok: false, error: 'Ce code de sauvegarde est invalide' };
  if ((await digest(`${p.salt}:${password}`)) !== p.hash) return { ok: false, error: 'Mot de passe incorrect pour ce compte' };
  if (findProfile(p.name) && !overwrite) return { ok: false, error: `Le compte « ${p.name} » existe déjà ici`, exists: true };
  const now = Date.now();
  writeProfiles([...listProfiles().filter((q) => norm(q.name) !== norm(p.name)), { name: p.name, salt: p.salt, hash: p.hash, created: p.created ?? now, lastPlayed: now }]);
  try {
    if (data.save) localStorage.setItem(saveKeyFor(p.name), JSON.stringify(data.save));
  } catch {
    return { ok: false, error: 'Le navigateur refuse d\'enregistrer la partie (stockage plein ou bloqué)' };
  }
  return { ok: true, name: p.name };
}
