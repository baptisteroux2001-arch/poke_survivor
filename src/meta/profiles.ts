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
 * Joueur connecté sur cet appareil : on reste connecté (même après avoir fermé le navigateur)
 * jusqu'à « Se déconnecter ». Les anciennes versions gardaient la connexion seulement dans l'onglet.
 */
export function sessionProfile(): string | null {
  try {
    const n = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
    return n && findProfile(n) ? n : null;
  } catch {
    return null;
  }
}

export function setSession(name: string | null): void {
  try {
    if (name) localStorage.setItem(SESSION_KEY, name);
    else localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignoré
  }
}

/** Pseudo du profil connecté (affichage). */
let current: string | null = null;
export const currentPlayer = (): string | null => current;
export function setCurrentPlayer(name: string | null): void {
  current = name;
  setSession(name);
}
