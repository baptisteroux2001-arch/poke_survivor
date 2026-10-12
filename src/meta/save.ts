import { DIFFICULTIES, type DifficultyId } from '../config/difficulty.config';
import { ROSTER } from '../config/roster';

/** Sauvegarde de la partie, dans le navigateur du joueur (chaque appareil a donc sa propre partie). */
const KEY = 'poke-survivor-save';

/**
 * Les profils (pseudo + mot de passe) ont été retirés : si une partie a été rangée dans un profil,
 * on la remet comme partie principale (celle qui a le plus progressé), puis on efface les profils.
 */
function restoreFromProfiles(): void {
  try {
    const profileKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(`${KEY}:`)) profileKeys.push(k);
    }
    if (localStorage.getItem(KEY) === null && profileKeys.length) {
      const score = (k: string): number => {
        try {
          const d = JSON.parse(localStorage.getItem(k) ?? '{}') as Partial<SaveData>;
          return Object.keys(d.adventure?.cleared ?? {}).length * 1000 + Object.keys(d.owned ?? {}).length * 100 + (d.gacha?.totalPulls ?? 0) + (d.coins ?? 0) / 1000;
        } catch {
          return -1;
        }
      };
      const best = profileKeys.sort((a, b) => score(b) - score(a))[0];
      localStorage.setItem(KEY, localStorage.getItem(best)!);
    }
    for (const k of profileKeys) localStorage.removeItem(k);
    localStorage.removeItem('poke-survivor-profiles');
    sessionStorage.removeItem('poke-survivor-session');
  } catch {
    // stockage indisponible
  }
}
const VERSION = 1;

export interface OwnedPokemon {
  level: number;
  fragments: number;
}

export interface SaveData {
  version: number;
  coins: number;
  owned: Record<string, OwnedPokemon>;
  /** Pokémon choisi pour la prochaine partie. */
  selected: string | null;
  /** Rangs achetés dans l'Entraînement. */
  training: Record<string, number>;
  /** Mode Aventure : nombre de victoires par étape (« 1-3 », … ; « L-2 » pour la Ligue). */
  adventure: {
    cleared: Record<string, number>;
    /** Îles (« W3 », « LIGUE ») et salles de la Ligue (« L2 ») déjà dévoilées : leur animation de déverrouillage a été jouée. */
    revealed?: string[];
  };
  /** false : nouvelle partie qui n'a pas encore choisi son premier Pokémon (quiz). Absent = déjà fait. */
  starterChosen?: boolean;
  gacha: {
    /** Tirages depuis le dernier Légendaire (ou Secret). */
    pity: number;
    totalPulls: number;
  };
  settings: {
    /** Debug : affiche tous les Pokémon comme obtenus (n'écrit rien dans la collection). */
    debugUnlockAll: boolean;
    /** Volumes de 0 à 1. */
    musicVolume: number;
    sfxVolume: number;
    /** Boutons « muet » (le volume choisi est gardé pour la remise du son). */
    musicMuted: boolean;
    sfxMuted: boolean;
    /** Touches personnalisées (code de touche par action, voir meta/keybinds). */
    keys: Partial<Record<string, number>>;
    /** Dernière difficulté choisie pour le mode Survie. */
    difficulty: DifficultyId;
  };
}

function freshSave(): SaveData {
  // Premier lancement : un Pokémon commun offert, au hasard.
  const communs = ROSTER.filter((p) => p.rarity === 'commune');
  const gift = communs[Math.floor(Math.random() * communs.length)] ?? ROSTER[0];
  return {
    version: VERSION,
    coins: 0,
    owned: gift ? { [gift.id]: { level: 1, fragments: 0 } } : {},
    selected: gift?.id ?? null,
    training: {},
    adventure: { cleared: {} },
    gacha: { pity: 0, totalPulls: 0 },
    settings: { debugUnlockAll: false, musicVolume: 0.5, sfxVolume: 0.7, musicMuted: false, sfxMuted: false, keys: {}, difficulty: 'facile' },
  };
}

/** Sauvegarde dans localStorage (le jeu fonctionne aussi si le stockage est indisponible). */
class SaveManager {
  data: SaveData = freshSave();
  /** Charge la partie de ce navigateur ; nouvelle partie : le premier Pokémon sera choisi par le quiz. */
  load(): void {
    restoreFromProfiles();
    this.data = freshSave();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) this.data.starterChosen = false;
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SaveData>;
        const base = freshSave();
        this.data = {
          ...base,
          ...parsed,
          owned: parsed.owned && Object.keys(parsed.owned).length ? parsed.owned : base.owned,
          settings: { ...base.settings, ...(parsed.settings ?? {}) },
          gacha: { ...base.gacha, ...(parsed.gacha ?? {}) },
          training: { ...(parsed.training ?? {}) },
          adventure: { cleared: { ...(parsed.adventure?.cleared ?? {}) }, revealed: parsed.adventure?.revealed ? [...parsed.adventure.revealed] : undefined },
          version: VERSION,
        };
      }
    } catch {
      // stockage bloqué ou sauvegarde illisible : on garde une sauvegarde neuve
    }
    // Entraînement « Aimant » retiré : on rembourse les pièces dépensées (anciens prix 25, 35, 49, 69, 96)
    const oldMagnet = this.data.training.aimant ?? 0;
    if (oldMagnet > 0) {
      this.data.coins += [25, 35, 49, 69, 96].slice(0, oldMagnet).reduce((a, b) => a + b, 0);
      delete this.data.training.aimant;
    }
    if (!(this.data.settings.difficulty in DIFFICULTIES)) this.data.settings.difficulty = 'facile';
    // Pokémon retirés de la config : on les ignore
    if (this.data.selected && !ROSTER.some((p) => p.id === this.data.selected)) this.data.selected = null;
    this.data.selected ??= Object.keys(this.data.owned).find((id) => ROSTER.some((p) => p.id === id)) ?? ROSTER[0]?.id ?? null;
    this.write();
  }

  write(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // ignoré : pas de stockage disponible
    }
  }

  isOwned(id: string): boolean {
    return this.data.settings.debugUnlockAll || id in this.data.owned;
  }

  owned(id: string): OwnedPokemon | null {
    return this.data.owned[id] ?? (this.data.settings.debugUnlockAll ? { level: 1, fragments: 0 } : null);
  }

  addCoins(n: number): void {
    this.data.coins += n;
    this.write();
  }

  /** Dépense des pièces. Renvoie false s'il n'y en a pas assez. */
  spend(n: number): boolean {
    if (this.data.coins < n) return false;
    this.data.coins -= n;
    this.write();
    return true;
  }

  /** Ajoute un Pokémon tiré : nouveau, ou doublon converti en fragments. Renvoie les fragments gagnés (0 si nouveau). */
  grant(id: string, duplicateFragments: number): number {
    const o = this.data.owned[id];
    if (o) {
      o.fragments += duplicateFragments;
      return duplicateFragments;
    }
    this.data.owned[id] = { level: 1, fragments: 0 };
    return 0;
  }

  /**
   * Monte un Pokémon d'un niveau en payant ses fragments (et des pièces si configuré).
   * Renvoie false si ce n'est pas possible.
   */
  levelUp(id: string, cost: { fragments: number; coins: number } | null): boolean {
    const o = this.data.owned[id];
    if (!o || !cost || o.fragments < cost.fragments || this.data.coins < cost.coins) return false;
    o.fragments -= cost.fragments;
    this.data.coins -= cost.coins;
    o.level += 1;
    this.write();
    return true;
  }

  /** Vraiment obtenu (sans tenir compte de l'option debug). */
  reallyOwned(id: string): boolean {
    return id in this.data.owned;
  }
}

export const save = new SaveManager();
