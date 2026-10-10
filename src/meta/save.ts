import { ROSTER } from '../config/roster';

const KEY = 'poke-survivor-save';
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
  settings: {
    /** Debug : affiche tous les Pokémon comme obtenus (n'écrit rien dans la collection). */
    debugUnlockAll: boolean;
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
    settings: { debugUnlockAll: false },
  };
}

/** Sauvegarde dans localStorage (le jeu fonctionne aussi si le stockage est indisponible). */
class SaveManager {
  data: SaveData = freshSave();

  load(): void {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SaveData>;
        const base = freshSave();
        this.data = {
          ...base,
          ...parsed,
          owned: parsed.owned && Object.keys(parsed.owned).length ? parsed.owned : base.owned,
          settings: { ...base.settings, ...(parsed.settings ?? {}) },
          version: VERSION,
        };
      }
    } catch {
      // stockage bloqué ou sauvegarde illisible : on garde une sauvegarde neuve
    }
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
}

export const save = new SaveManager();
