import type { RegionId } from '../config/maps.config';
import { STARTERS } from '../config/quiz.config';
import { DIFFICULTIES, type DifficultyId } from '../config/difficulty.config';
import { ROSTER, getRosterEntry } from '../config/roster';
import { POKEMON_LEVELS, gainPokemonXp, migrateOldLevel } from '../config/progression.config';
import { MAX_POKEMON_PRESTIGE, PRESTIGE_REWARDS, lookPrestige, type Look } from '../config/prestige.config';
import { SHINY_HUNTER } from '../config/shiny.config';
import { DEBUG_TOOLS } from '../config/debug.config';
import type { EventSave } from './event';
import type { MissionsSave } from './missions';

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
  /** Pokémon sauvages shiny vaincus. */
  shinyKills?: number;
}

export const freshStats = (): PlayStats => ({ kills: 0, bossKills: 0, runs: 0, evolutions: 0, bestLevel: 0, coinsEarned: 0, survie: { facile: 0, moyen: 0, difficile: 0, impossible: 0 } });

/** Un Pokémon obtenu : niveau (1 à 100), XP dans le niveau, Super Bonbons en réserve (gagnés avec ses doublons). */
export interface OwnedPokemon {
  level: number;
  xp: number;
  candies: number;
  /** Version shiny obtenue (carte de booster shiny). */
  shiny?: boolean;
  /** Joué et affiché en shiny (au choix du joueur, une fois obtenu). */
  shinyOn?: boolean;
  /** Prestiges passés (0 à 5, voir prestige.config) : niveaux d'attaque en plus et apparences. */
  prestige?: number;
  /** Apparence de prestige choisie (elle passe avant le shiny). */
  skin?: 'obsidienne' | 'prismatique';
}

const newOwned = (): OwnedPokemon => ({ level: 1, xp: 0, candies: 0 });

/**
 * Passage des niveaux 1-10 (payés avec des fragments) aux niveaux 1-100 (XP et Super Bonbons) :
 * niveau N → 1 + 11 × (N − 1) (le niveau 10 devient le 100), fragments → bonbons de même valeur en doublons.
 */
function migrateOwned(owned: Record<string, unknown>): Record<string, OwnedPokemon> {
  const out: Record<string, OwnedPokemon> = {};
  for (const [id, raw] of Object.entries(owned)) {
    const o = (raw ?? {}) as { level?: number; fragments?: number; xp?: number; candies?: number };
    const rarity = getRosterEntry(id)?.rarity ?? 'commune';
    out[id] = {
      level: migrateOldLevel(o.level ?? 1),
      xp: 0,
      candies: Math.round(((o.fragments ?? 0) / 5) * POKEMON_LEVELS.candiesPerDuplicate[rarity]),
    };
  }
  return out;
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
  player?: {
    level: number;
    prestige: number;
    xp: number;
    totalXp: number;
    /** Récompenses de niveau récupérées : toutes jusqu'à l'étape `claimedUpTo`, plus celles de `claimedExtra` (voir meta/player). */
    claimedUpTo?: number;
    claimedExtra?: number[];
  };
  /** Boosters gagnés avec les niveaux de joueur, pas encore ouverts. */
  rewardBoosters?: Partial<Record<'classique' | 'epique' | 'legendaire' | 'secret' | 'noel', number>>;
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
  /** Niveaux des Pokémon déjà passés de 10 à 100 (voir `migrateOwned`). */
  levels100?: boolean;
  /** Visite guidée de l'écran titre : `false` = à montrer (nouveau compte), vrai = vue ou passée. */
  tutorialDone?: boolean;
  /** Connexions, missions du jour et des 30 jours (voir meta/missions). */
  missions?: MissionsSave;
  /** Niveaux d'entraînement gratuits gagnés, pas encore utilisés. */
  freeTraining?: number;
  /** Note de mise à jour que le joueur ne veut plus revoir à la connexion (numéro de version). */
  newsHidden?: string;
  /** Cadeaux spéciaux déjà ouverts (Noël…). */
  gifts?: string[];
  /** Booster et niveaux gratuits d'un cadeau, pas encore utilisés : ils ne comptent pas dans les missions. */
  giftLeft?: { booster: number; training: number };
  /** Événement de Noël : cadeaux, missions, achats (voir meta/event). */
  event?: EventSave;
  /** Succès « Chasseur de shiny » déjà passé aux paliers de la version 1.1. */
  shinyTiers11?: boolean;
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
    owned: gift ? { [gift.id]: newOwned() } : {},
    levels100: true,
    shinyTiers11: true,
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
          // marque de la sauvegarde lue (pas celle d'une partie neuve) : une ancienne partie est encore à convertir
          levels100: parsed.levels100,
          shinyTiers11: parsed.shinyTiers11,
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
    // « Chasseur de shiny » : paliers relevés en 1.1. Les pièces déjà reçues sont gardées ; le compte de paliers repart du nouveau barème.
    if (!this.data.shinyTiers11) {
      const reached = SHINY_HUNTER.targets.filter((t) => (this.data.stats.shinyKills ?? 0) >= t).length;
      for (const list of [this.data.achievements.claimed, this.data.achievements.notified]) if (list.shiny_sauvages) list.shiny_sauvages = Math.min(list.shiny_sauvages, reached);
      this.data.shinyTiers11 = true;
    }
    if (!(this.data.settings.difficulty in DIFFICULTIES)) this.data.settings.difficulty = 'facile';
    this.data.v1 = true;
    if (!this.data.levels100) {
      this.data.owned = migrateOwned(this.data.owned);
      this.data.levels100 = true;
    }
    for (const [id, o] of Object.entries(this.data.owned)) {
      o.xp ??= 0;
      o.candies ??= 0;
      this.refundAtMax(id);
    }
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

  /** Debug « Tout débloquer » activé (toujours faux dans la version publiée, sans outils de debug). */
  get debugUnlockAll(): boolean {
    return DEBUG_TOOLS && this.data.settings.debugUnlockAll;
  }

  isOwned(id: string): boolean {
    return this.debugUnlockAll || id in this.data.owned;
  }

  owned(id: string): OwnedPokemon | null {
    return this.data.owned[id] ?? (this.debugUnlockAll ? newOwned() : null);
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

  /**
   * Ajoute un Pokémon tiré : nouveau, ou doublon converti en Super Bonbons (en pièces s'il est au niveau max et a fini ses prestiges).
   * Renvoie ce que le doublon a rapporté (rien si le Pokémon est nouveau).
   */
  grant(id: string, shiny = false): { candies: number; coins: number; newShiny: boolean } {
    const o = this.data.owned[id];
    if (!o) {
      // nouveau Pokémon tiré shiny : il arrive directement en shiny
      this.data.owned[id] = shiny ? { ...newOwned(), shiny: true, shinyOn: true } : newOwned();
      return { candies: 0, coins: 0, newShiny: shiny };
    }
    // première version shiny d'un Pokémon déjà obtenu : elle est choisie aussitôt (on peut revenir au normal dans le Pokédex)
    const newShiny = shiny && !o.shiny;
    if (newShiny) {
      o.shiny = true;
      o.shinyOn = true;
    }
    const candies = POKEMON_LEVELS.candiesPerDuplicate[getRosterEntry(id)?.rarity ?? 'commune'];
    if (this.finished(id)) {
      const coins = candies * POKEMON_LEVELS.coinsPerCandyAtMax;
      this.data.coins += coins;
      return { candies: 0, coins, newShiny };
    }
    o.candies += candies;
    return { candies, coins: 0, newShiny };
  }

  /** Version shiny obtenue. */
  hasShiny(id: string): boolean {
    return !!this.data.owned[id]?.shiny;
  }

  /** Apparence débloquée pour ce Pokémon. */
  hasLook(id: string, look: Look): boolean {
    if (look === 'normal') return true;
    if (look === 'shiny') return this.hasShiny(id);
    return this.prestige(id) >= lookPrestige(look);
  }

  /** Apparence choisie, partout dans le jeu : en partie, sur l'accueil, dans le Pokédex. */
  look(id: string): Look {
    const o = this.data.owned[id];
    if (o?.skin && this.hasLook(id, o.skin)) return o.skin;
    return o?.shiny && o.shinyOn ? 'shiny' : 'normal';
  }

  setLook(id: string, look: Look): void {
    const o = this.data.owned[id];
    if (!o || !this.hasLook(id, look)) return;
    o.skin = look === 'obsidienne' || look === 'prismatique' ? look : undefined;
    // une apparence de prestige ne change pas le choix normal / shiny, retrouvé si on la retire
    if (!o.skin && o.shiny) o.shinyOn = look === 'shiny';
    this.write();
  }

  /** Prestiges passés par ce Pokémon (0 à 5). */
  prestige(id: string): number {
    return Math.min(MAX_POKEMON_PRESTIGE, this.data.owned[id]?.prestige ?? 0);
  }

  /** Au niveau max, avec un prestige encore à passer. */
  canPrestige(id: string): boolean {
    const o = this.data.owned[id];
    return !!o && o.level >= POKEMON_LEVELS.maxLevel && this.prestige(id) < MAX_POKEMON_PRESTIGE;
  }

  /** Nombre de Pokémon qui peuvent passer un prestige. */
  prestigeReady(): number {
    return Object.keys(this.data.owned).filter((id) => this.canPrestige(id)).length;
  }

  /** Au niveau max et tous ses prestiges passés : l'XP et les Super Bonbons ne lui servent plus. */
  finished(id: string): boolean {
    const o = this.data.owned[id];
    return !!o && o.level >= POKEMON_LEVELS.maxLevel && this.prestige(id) >= MAX_POKEMON_PRESTIGE;
  }

  /** Passe un prestige : retour au niveau 1, récompense définitive (une apparence gagnée est choisie aussitôt). */
  prestigeUp(id: string): boolean {
    if (!this.canPrestige(id)) return false;
    const o = this.data.owned[id];
    o.prestige = this.prestige(id) + 1;
    o.level = 1;
    o.xp = 0;
    const r = PRESTIGE_REWARDS[o.prestige - 1];
    if (r.kind === 'look') this.setLook(id, r.look);
    this.write();
    return true;
  }

  /** Nombre de Pokémon dont on a la version shiny. */
  shinyCount(): number {
    return Object.values(this.data.owned).filter((o) => o.shiny).length;
  }

  /** XP gagnée par un Pokémon (fin de partie, Super Bonbons). Renvoie le niveau avant et après. */
  addPokemonXp(id: string, amount: number): { before: { level: number; xp: number }; after: { level: number; xp: number } } | null {
    const o = this.data.owned[id];
    if (!o) return null;
    const before = { level: o.level, xp: o.xp };
    const after = gainPokemonXp(o.level, o.xp, amount);
    o.level = after.level;
    o.xp = after.xp;
    this.refundAtMax(id);
    this.write();
    return { before, after };
  }

  /**
   * Donne les Super Bonbons d'un Pokémon (tous, ou `count`), sans dépasser le niveau max : ceux qui ne servent pas
   * restent en réserve. Renvoie le nombre de bonbons utilisés et les niveaux gagnés.
   */
  feedCandies(id: string, count?: number): { used: number; levels: number } {
    const o = this.data.owned[id];
    if (!o) return { used: 0, levels: 0 };
    const start = o.level;
    let used = 0;
    const max = Math.min(o.candies, count ?? o.candies);
    while (used < max && o.level < POKEMON_LEVELS.maxLevel) {
      const r = gainPokemonXp(o.level, o.xp, POKEMON_LEVELS.candyXp);
      o.level = r.level;
      o.xp = r.xp;
      used++;
    }
    o.candies -= used;
    this.refundAtMax(id);
    if (used) this.write();
    return { used, levels: o.level - start };
  }

  /** Pokémon au niveau max qui a fini ses prestiges : ses Super Bonbons deviennent des pièces. Avant, il les garde pour remonter. */
  private refundAtMax(id: string): void {
    const o = this.data.owned[id];
    if (!o.candies || !this.finished(id)) return;
    this.data.coins += o.candies * POKEMON_LEVELS.coinsPerCandyAtMax;
    o.candies = 0;
  }

  /** Vraiment obtenu (sans tenir compte de l'option debug). */
  reallyOwned(id: string): boolean {
    return id in this.data.owned;
  }
}

export const save = new SaveManager();
