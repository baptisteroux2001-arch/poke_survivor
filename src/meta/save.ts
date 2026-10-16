import type { RegionId } from '../config/maps.config';
import { STARTERS } from '../config/quiz.config';
import { DIFFICULTIES, type DifficultyId } from '../config/difficulty.config';
import { ROSTER } from '../config/roster';

/**
 * Sauvegarde dans le navigateur : une par compte (`poke-survivor-save:<pseudo>`, voir meta/profiles).
 * Ancienne sauvegarde unique (avant les comptes) : reprise, au choix, par le premier compte créé.
 */
export const LEGACY_KEY = 'poke-survivor-save';
const VERSION = 1;

/** Statistiques cumulées du joueur (succès). */
export interface PlayStats {
  kills: number;
  bossKills: number;
  runs: number;
  evolutions: number;
  /** Meilleur niveau atteint en une partie. */
  bestLevel: number;
  /** Pièces gagnées au total (parties, récompenses ; pas les succès ni le debug). */
  coinsEarned: number;
  /** Mode Survie : meilleur temps (secondes) par difficulté. */
  survie: Record<DifficultyId, number>;
}

export const freshStats = (): PlayStats => ({ kills: 0, bossKills: 0, runs: 0, evolutions: 0, bestLevel: 0, coinsEarned: 0, survie: { facile: 0, moyen: 0, difficile: 0, impossible: 0 } });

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
  /** Prestiges de l'entraînement passés (0 à 10) : bonus permanent sur tous les Pokémon. */
  trainingPrestige?: number;
  /** Niveau de joueur (voir meta/player). */
  player?: { level: number; prestige: number; xp: number; totalXp: number };
  /** Boosters gagnés avec les niveaux de joueur, pas encore ouverts. */
  rewardBoosters?: Partial<Record<'classique' | 'epique' | 'legendaire' | 'secret', number>>;
  /** Mode Aventure : nombre de victoires par étape (« 1-3 », … ; « L-2 » pour la Ligue). */
  adventure: {
    cleared: Record<string, number>;
    /** Îles (« W3 », « LIGUE ») et salles de la Ligue (« L2 ») déjà dévoilées : leur animation de déverrouillage a été jouée. */
    revealed?: string[];
  };
  /** false : nouveau compte qui n'a pas encore choisi son premier Pokémon (quiz). Absent = déjà fait. */
  starterChosen?: boolean;
  /** Debug « Tout débloquer » déjà activé une fois pour tester les régions. */
  debugRegions?: boolean;
  /** Debug « Tout débloquer » déjà activé une fois pour tester Sinnoh. */
  debugSinnoh?: boolean;
  /** Partie chargée par la V1 (voir `resetForV1`). */
  v1?: boolean;
  /** Visite guidée de l'écran titre : `false` = à montrer (nouveau compte), vrai = vue ou passée. */
  tutorialDone?: boolean;
  stats: PlayStats;
  /** Succès : palier récupéré par famille (0 = aucun) et palier déjà annoncé (notification). */
  achievements: { claimed: Record<string, number>; notified: Record<string, number> };
  gacha: {
    /** Tirages depuis le dernier Légendaire (ou Secret). */
    pity: number;
    /** Pitié du booster Génération 2 (celle de `pity` est pour la Génération 1). */
    pity2: number;
    /** Pitié du booster Génération 3. */
    pity3: number;
    /** Pitié du booster Génération 4. */
    pity4?: number;
    pity5?: number;
    /** Dernier booster choisi. */
    booster?: 1 | 2 | 3 | 4 | 5;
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
    /** Dernière région vue dans l'Aventure. */
    adventureRegion?: RegionId;
    /** Mode de l'Aventure choisi (Hardcore : une fois débloqué). */
    adventureMode?: 'normal' | 'hardcore';
    /** Région choisie pour le mode Survie (« melange » : les cartes de toutes les régions). */
    survivalRegion?: RegionId | 'melange';
  };
}

function freshSave(): SaveData {
  // Premier lancement : un Pokémon commun offert, au hasard.
  const communs = ROSTER.filter((p) => STARTERS.includes(p.id));
  const gift = communs[Math.floor(Math.random() * communs.length)] ?? ROSTER[0];
  return {
    version: VERSION,
    coins: 0,
    owned: gift ? { [gift.id]: { level: 1, fragments: 0 } } : {},
    selected: gift?.id ?? null,
    training: {},
    adventure: { cleared: {} },
    stats: freshStats(),
    achievements: { claimed: {}, notified: {} },
    gacha: { pity: 0, pity2: 0, pity3: 0, totalPulls: 0 },
    settings: { debugUnlockAll: false, musicVolume: 0.5, sfxVolume: 0.7, musicMuted: false, sfxMuted: false, keys: {}, difficulty: 'facile' },
  };
}

/**
 * Sortie de la V1 : les parties de test (tout débloqué en debug, pièces ajoutées) repartent de zéro.
 * Toute partie chargée par la V1 reçoit la marque `v1` : une partie de test sans cette marque est effacée
 * (même si un ancien onglet resté ouvert a réécrit l'ancienne partie). Le compte (pseudo, mot de passe) est gardé.
 */
const V1_RESET = ['batox'];

function resetForV1(key: string): void {
  if (!V1_RESET.some((n) => key === `${LEGACY_KEY}:${n}`)) return;
  const raw = localStorage.getItem(key);
  if (!raw) return;
  try {
    if ((JSON.parse(raw) as { v1?: boolean }).v1) return;
  } catch {
    // illisible : effacée
  }
  localStorage.removeItem(key);
}

/** Sauvegarde dans localStorage (le jeu fonctionne aussi si le stockage est indisponible). */
class SaveManager {
  data: SaveData = freshSave();
  /** Clé de stockage du compte connecté (null : personne n'est connecté, rien n'est écrit). */
  private key: string | null = null;

  constructor() {
    // jeu ouvert dans plusieurs onglets : quand un autre onglet enregistre la partie, on la relit
    // (sinon cet onglet réécrirait plus tard son ancienne version par-dessus)
    if (typeof window !== 'undefined')
      window.addEventListener('storage', (e) => {
        if (this.key && e.key === this.key && e.newValue) this.load(this.key, false);
      });
  }

  /** Charge la partie d'un compte ; partie neuve : le premier Pokémon sera choisi par le quiz. */
  load(key: string, persist = true): void {
    this.key = key;
    this.data = freshSave();
    try {
      resetForV1(key);
      const raw = localStorage.getItem(key);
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
          stats: { ...base.stats, ...(parsed.stats ?? {}), survie: { ...base.stats.survie, ...(parsed.stats?.survie ?? {}) } },
          achievements: { claimed: { ...(parsed.achievements?.claimed ?? {}) }, notified: { ...(parsed.achievements?.notified ?? {}) } },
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
    this.data.v1 = true;
    // Pokémon retirés de la config : on les ignore
    if (this.data.selected && !ROSTER.some((p) => p.id === this.data.selected)) this.data.selected = null;
    this.data.selected ??= Object.keys(this.data.owned).find((id) => ROSTER.some((p) => p.id === id)) ?? ROSTER[0]?.id ?? null;
    if (persist) this.write();
  }

  /** Déconnexion : on repart d'une partie neuve en mémoire, sans rien écrire. */
  unload(): void {
    this.key = null;
    this.data = freshSave();
  }

  write(): void {
    if (!this.key) return;
    try {
      localStorage.setItem(this.key, JSON.stringify(this.data));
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

  /** Pièces gagnées en jouant (comptées dans les statistiques). */
  addCoins(n: number): void {
    this.data.coins += n;
    if (n > 0) this.data.stats.coinsEarned += n;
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
