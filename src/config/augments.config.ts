/**
 * Augmentations proposées au level-up : attaques, passifs, évolutions, statuts,
 * bonus ponctuels et règles de tirage. Tout l'équilibrage se fait ici.
 *
 * Une attaque = un comportement générique (`behavior`) + des stats + des paramètres.
 * Les comportements disponibles sont décrits sur le type `Behavior` ci-dessous.
 */
import type { Modifiers } from '../game/stats';
import type { TypeId } from './types.config';

// ============================================================ STATUTS

export type StatusId = 'brulure' | 'ralentissement' | 'gel' | 'paralysie' | 'poison' | 'drain' | 'peur' | 'recul';

export interface StatusDef {
  label: string;
  /** Teinte appliquée à l'ennemi touché. */
  tint: number;
  /** Durée en ms (allongée par Roche Lumière). */
  duration: number;
  /** Dégâts par seconde, en fraction des dégâts du coup qui a appliqué le statut. */
  dps?: number;
  /** Ralentissement (0.3 = -30 % de vitesse). */
  slow?: number;
  /** Nombre maximal de cumuls (poison). */
  maxStacks?: number;
  /** Paralysie : chance, à chaque vérification, de rester bloqué. */
  stopChance?: number;
  /** Paralysie : temps entre deux vérifications et durée du blocage (ms). */
  checkMs?: number;
  stopMs?: number;
  /** Gel sur un boss : ralentissement à la place de l'immobilisation. */
  bossSlow?: number;
  /** Drain : fraction des dégâts rendue en PV au joueur. */
  heal?: number;
  /** Recul : force supplémentaire (pixels / seconde). */
  force?: number;
}

export const STATUS: Record<StatusId, StatusDef> = {
  brulure: { label: 'Brûlure', tint: 0xffa36b, duration: 3000, dps: 0.3 },
  ralentissement: { label: 'Ralentissement', tint: 0x8fb8ff, duration: 2000, slow: 0.3 },
  gel: { label: 'Gel', tint: 0xb8f4ff, duration: 1000, bossSlow: 0.5 },
  paralysie: { label: 'Paralysie', tint: 0xfff07a, duration: 3000, stopChance: 0.35, checkMs: 500, stopMs: 350 },
  poison: { label: 'Poison', tint: 0xd08cff, duration: 4000, dps: 0.15, maxStacks: 5 },
  drain: { label: 'Drain', tint: 0x9cff9c, duration: 0, heal: 0.08 },
  peur: { label: 'Peur', tint: 0xa58cd8, duration: 1200 },
  recul: { label: 'Recul', tint: 0xffffff, duration: 0, force: 260 },
};

// ============================================================ ATTAQUES

export type Behavior =
  /** Objets qui tournent autour du joueur. */
  | 'orbital'
  /** Tir vers l'ennemi le plus proche, le regard ou au hasard. */
  | 'projectile'
  /** Projectile à tête chercheuse. */
  | 'homing'
  /** Part puis revient vers le joueur. */
  | 'boomerang'
  /** Rebondit sur les bords de l'écran (et sur les ennemis si `enemyBounce`). */
  | 'bounce'
  /** Saute d'ennemi en ennemi. */
  | 'chain'
  /** Frappe du ciel sur une cible ou une zone, après un court avertissement. */
  | 'strike'
  /** Zone autour du joueur, permanente ou pulsée. */
  | 'aura'
  /** Zones laissées au sol derrière le joueur. */
  | 'trail'
  /** Souffle en cône devant le joueur. */
  | 'cone'
  /** Rayon dans la direction du regard. */
  | 'beam'
  /** Vague qui traverse l'écran. */
  | 'wave'
  /** Pièges posés au sol qui explosent au contact. */
  | 'mine';

/** Stats communes à toutes les attaques (les montées de niveau s'y ajoutent). */
export interface AttackStats {
  /** Dégâts d'un coup (× Attaque du Pokémon, STAB, types, critique). */
  damage: number;
  /** Temps entre deux déclenchements (ms). */
  cooldown: number;
  /** Taille / zone (1 = normale). */
  area: number;
  /** Vitesse des projectiles (pixels / s) ou de rotation des orbitaux (degrés / s). */
  speed: number;
  /** Durée de vie des projectiles, zones, rayons… (ms). */
  duration: number;
  /** Nombre de projectiles / objets / frappes par déclenchement. */
  count: number;
  /** Ennemis traversés avant de disparaître. */
  pierce: number;
  /** Rebonds (bords de l'écran, ennemi suivant, sauts d'une chaîne). */
  bounces: number;
  /** Recul infligé (pixels / s). */
  knockback: number;
  /** Chance d'appliquer le statut de l'attaque (0 à 1). */
  statusChance: number;
  /** Fraction des dégâts rendue en PV (en plus du statut Drain). */
  drain: number;
}

export const DEFAULT_STATS: AttackStats = {
  damage: 10,
  cooldown: 1000,
  area: 1,
  speed: 300,
  duration: 1000,
  count: 1,
  pierce: 1,
  bounces: 0,
  knockback: 120,
  statusChance: 0,
  drain: 0,
};

/** Réglages propres à un comportement (non modifiés par les niveaux). */
export interface AttackParams {
  /** projectile : cible visée. */
  target?: 'nearest' | 'facing' | 'random';
  /** projectile : écart entre les projectiles d'une salve (degrés). */
  spread?: number;
  /** orbital : distance au joueur ; aura, trail, strike, mine : rayon de base de la zone (× area). */
  radius?: number;
  /** orbital : trajectoires désordonnées (feux follets). */
  erratic?: boolean;
  /** homing : virage maximal (degrés / s). */
  turnRate?: number;
  /** cone, beam : portée ; chain : distance max d'un saut ; boomerang : distance aller. */
  range?: number;
  /** cone : ouverture (degrés). */
  angle?: number;
  /** cone : alterne gauche / droite à chaque coup. */
  alternate?: boolean;
  /** cone, beam : reste actif pendant `duration` au lieu d'un coup unique. */
  continuous?: boolean;
  /** Zones persistantes : temps entre deux coups sur un même ennemi (ms). */
  tickMs?: number;
  /** aura : onde pulsée (true) ou zone permanente (false). */
  pulse?: boolean;
  /** strike : délai d'avertissement avant l'impact (ms). */
  delay?: number;
  /** strike, mine : dispersion autour de la cible ou du joueur (pixels). */
  scatter?: number;
  /** strike : délai entre les frappes d'une même salve (ms). */
  stagger?: number;
  /** strike : vise des ennemis au hasard (true) ou une zone autour de l'ennemi le plus proche (false). */
  randomTargets?: boolean;
  /** mine : nombre maximal de pièges posés en même temps. */
  maxActive?: number;
  /** projectile : s'accroche à l'ennemi touché et le blesse pendant `duration`. */
  attach?: boolean;
  /** bounce : rebondit aussi sur les ennemis. */
  enemyBounce?: boolean;
  /** Attire les ennemis vers la zone (pixels / s). */
  pull?: number;
  /** Soigne le joueur à chaque déclenchement (fraction des PV max). */
  heal?: number;
  /** projectile : se divise en N à la fin de sa course. */
  split?: number;
  /** Coups toujours critiques. */
  alwaysCrit?: boolean;
  /** Texture des projectiles : orb, leaf, bubble, blade, star, bone, rock, wisp, seed. */
  sprite?: string;
}

export interface AttackLevel {
  /** Texte affiché sur la carte (ce qui change à ce niveau). */
  desc: string;
  /** Valeurs ajoutées aux stats (cooldown négatif = plus rapide). */
  add: Partial<AttackStats>;
}

export interface AttackDef {
  name: string;
  /** Description courte (carte « nouvelle attaque »). */
  description: string;
  type: TypeId;
  behavior: Behavior;
  base: Partial<AttackStats>;
  params: AttackParams;
  /** levels[0] = passage au niveau 2… Niveau max = levels.length + 1 (8 pour une attaque normale). */
  levels: AttackLevel[];
  status?: StatusId;
  /** false pour les évolutions : jamais proposées directement. */
  learnable: boolean;
}

export const ATTACKS = {
  // ---------------------------------------------------------------- Feu
  flammeche: {
    name: 'Flammèche',
    description: "Boules de feu vers l'ennemi le plus proche. Peut brûler.",
    type: 'feu',
    behavior: 'projectile',
    base: { damage: 10, cooldown: 850, speed: 330, duration: 1400, statusChance: 0.25 },
    params: { target: 'nearest', spread: 14, sprite: 'orb' },
    status: 'brulure',
    levels: [
      { desc: '+1 projectile', add: { count: 1 } },
      { desc: '+5 dégâts', add: { damage: 5 } },
      { desc: 'Cadence +15 %', add: { cooldown: -130 } },
      { desc: '+1 projectile', add: { count: 1 } },
      { desc: 'Traverse +1 ennemi, brûlure +15 %', add: { pierce: 1, statusChance: 0.15 } },
      { desc: '+8 dégâts', add: { damage: 8 } },
      { desc: '+2 projectiles', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Eau
  bulles_d_o: {
    name: "Bulles d'O",
    description: "Bulles qui rebondissent sur les bords de l'écran. Ralentissent.",
    type: 'eau',
    behavior: 'bounce',
    base: { damage: 8, cooldown: 1500, speed: 230, duration: 4000, pierce: 4, bounces: 2, area: 1.1, statusChance: 0.6, knockback: 60 },
    params: { target: 'random', sprite: 'bubble' },
    status: 'ralentissement',
    levels: [
      { desc: '+1 bulle', add: { count: 1 } },
      { desc: '+1 rebond', add: { bounces: 1 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: '+1 bulle', add: { count: 1 } },
      { desc: '+1 rebond, taille +20 %', add: { bounces: 1, area: 0.2 } },
      { desc: 'Cadence +20 %', add: { cooldown: -300 } },
      { desc: '+2 bulles', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Plante
  tranch_herbe: {
    name: "Tranch'Herbe",
    description: 'Feuilles tranchantes qui partent puis reviennent.',
    type: 'plante',
    behavior: 'boomerang',
    base: { damage: 9, cooldown: 1300, speed: 380, duration: 1600, pierce: 99, knockback: 90 },
    params: { target: 'nearest', spread: 25, range: 230, sprite: 'leaf' },
    levels: [
      { desc: '+1 feuille', add: { count: 1 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: 'Portée +25 %', add: { speed: 95 } },
      { desc: '+1 feuille', add: { count: 1 } },
      { desc: 'Taille +25 %, +3 dégâts', add: { area: 0.25, damage: 3 } },
      { desc: 'Cadence +20 %', add: { cooldown: -260 } },
      { desc: '+2 feuilles', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Évolutions
  lance_flammes: {
    name: 'Lance-Flammes',
    description: 'Souffle de feu continu en cône devant le joueur.',
    type: 'feu',
    behavior: 'cone',
    base: { damage: 9, cooldown: 1400, duration: 1300, area: 1, statusChance: 0.5, knockback: 70 },
    params: { range: 170, angle: 55, continuous: true, tickMs: 160 },
    status: 'brulure',
    levels: [],
    learnable: false,
  },
} as const satisfies Record<string, AttackDef>;

export type AttackId = keyof typeof ATTACKS;

export function getAttack(id: AttackId): AttackDef {
  return ATTACKS[id];
}

export function attackMaxLevel(id: AttackId): number {
  return ATTACKS[id].levels.length + 1;
}

// ============================================================ PASSIFS

export interface PassiveDef {
  name: string;
  /** Texte affiché sur la carte. */
  desc: string;
  maxLevel: number;
  /** Bonus ajoutés à chaque niveau… */
  perLevel?: Partial<Modifiers>;
  /** …ou bonus niveau par niveau (levels[0] = niveau 1). */
  levels?: Partial<Modifiers>[];
  /** Symbole et couleur de l'icône. */
  icon: string;
  color: number;
}

export const PASSIVES = {
  bandeau_choix: { name: 'Bandeau Choix', desc: '+10 % dégâts', maxLevel: 5, perLevel: { damagePct: 0.1 }, icon: '✊', color: 0xe53935 },
  vive_griffe: { name: 'Vive Griffe', desc: '+8 % vitesse d\'attaque', maxLevel: 5, perLevel: { cooldownPct: 0.08 }, icon: '◷', color: 0xffca28 },
  lentilscope: { name: 'Lentilscope', desc: '+5 % chance de critique', maxLevel: 5, perLevel: { critChance: 0.05 }, icon: '◎', color: 0xff7043 },
  ceinture_pro: { name: 'Ceinture Pro', desc: '+20 % dégâts critiques', maxLevel: 5, perLevel: { critDamagePct: 0.2 }, icon: '▬', color: 0x8d6e63 },
  grosse_racine: { name: 'Grosse Racine', desc: '+10 % zone d\'effet', maxLevel: 5, perLevel: { areaPct: 0.1 }, icon: '❦', color: 0x7cb342 },
  lunettes_choix: { name: 'Lunettes Choix', desc: '+10 % vitesse des projectiles', maxLevel: 5, perLevel: { projSpeedPct: 0.1 }, icon: '◉', color: 0x5c6bc0 },
  roche_lumiere: { name: 'Roche Lumière', desc: '+10 % durée des effets', maxLevel: 5, perLevel: { durationPct: 0.1 }, icon: '◆', color: 0xfff176 },
  de_pipe: {
    name: 'Dé Pipé',
    desc: '+1 projectile (niveaux 1, 3 et 5)',
    maxLevel: 5,
    levels: [{ projectileBonus: 1 }, {}, { projectileBonus: 1 }, {}, { projectileBonus: 1 }],
    icon: '⚄',
    color: 0xeceff1,
  },
  balle_rebond: { name: 'Balle Rebond', desc: '+1 rebond', maxLevel: 5, perLevel: { bounceBonus: 1 }, icon: '●', color: 0x26c6da },
  griffe_rasoir: { name: 'Griffe Rasoir', desc: '+1 perforation', maxLevel: 5, perLevel: { pierceBonus: 1 }, icon: '⟋', color: 0xb0bec5 },
  mouchoir_choix: { name: 'Mouchoir Choix', desc: '+8 % vitesse de déplacement', maxLevel: 5, perLevel: { moveSpeedPct: 0.08 }, icon: '»', color: 0x4dd0e1 },
  baie_sitrus: { name: 'Baie Sitrus', desc: '+15 % PV max', maxLevel: 5, perLevel: { maxHpPct: 0.15 }, icon: '♥', color: 0xffb300 },
  restes: { name: 'Restes', desc: '+0,3 PV / seconde', maxLevel: 5, perLevel: { regen: 0.3 }, icon: '+', color: 0x66bb6a },
  evoluroc: { name: 'Évoluroc', desc: '+1 armure (dégâts reçus -1)', maxLevel: 5, perLevel: { armor: 1 }, icon: '⬢', color: 0xab47bc },
  grelot_coque: { name: 'Grelot Coque', desc: '+2 % vol de vie', maxLevel: 5, perLevel: { lifesteal: 0.02 }, icon: '♪', color: 0xf48fb1 },
  aimant: { name: 'Aimant', desc: '+25 % rayon de ramassage', maxLevel: 5, perLevel: { magnetPct: 0.25 }, icon: 'U', color: 0x90a4ae },
  oeuf_chance: { name: 'Œuf Chance', desc: '+10 % XP', maxLevel: 5, perLevel: { xpGainPct: 0.1 }, icon: '◖', color: 0xfff9c4 },
  piece_rune: { name: 'Pièce Rune', desc: '+15 % pièces', maxLevel: 5, perLevel: { coinGainPct: 0.15 }, icon: '¤', color: 0xffd54f },
  trefle: { name: 'Trèfle', desc: 'Meilleurs choix au level-up, plus de butin', maxLevel: 5, perLevel: { luck: 1 }, icon: '♣', color: 0x43a047 },
  poudre_claire: { name: 'Poudre Claire', desc: '+4 % esquive', maxLevel: 5, perLevel: { dodge: 0.04 }, icon: '✧', color: 0xe1f5fe },
} as const satisfies Record<string, PassiveDef>;

export type PassiveId = keyof typeof PASSIVES;

export function getPassive(id: PassiveId): PassiveDef {
  return PASSIVES[id];
}

/** Bonus apportés par le passif au niveau `level` (le niveau lui-même, pas le cumul). */
export function passiveLevelBonus(id: PassiveId, level: number): Partial<Modifiers> {
  const p: PassiveDef = PASSIVES[id];
  return p.levels ? (p.levels[level - 1] ?? {}) : (p.perLevel ?? {});
}

// ============================================================ ÉVOLUTIONS

export interface EvolutionDef {
  /** Attaque à faire évoluer (au niveau max). */
  from: AttackId;
  /** Passif à posséder (n'importe quel niveau). */
  passive: PassiveId;
  /** Attaque qui remplace l'originale. */
  to: AttackId;
}

export const EVOLUTIONS: EvolutionDef[] = [{ from: 'flammeche', passive: 'vive_griffe', to: 'lance_flammes' }];

// ============================================================ BONUS PONCTUELS

export type BonusId = 'potion' | 'super_bonbon' | 'bourse' | 'relance';

export interface BonusDef {
  name: string;
  desc: string;
  icon: string;
  color: number;
  /** Poids de tirage quand il reste d'autres choix (0 = seulement quand tout est au max). */
  weight: number;
  heal?: number;
  levels?: number;
  coins?: number;
  rerolls?: number;
}

export const BONUSES: Record<BonusId, BonusDef> = {
  potion: { name: 'Potion', desc: 'Soigne 30 % des PV', icon: '✚', color: 0xba68c8, weight: 0.12, heal: 0.3 },
  super_bonbon: { name: 'Super Bonbon', desc: '+1 niveau immédiat', icon: '◆', color: 0x7e57c2, weight: 0.05, levels: 1 },
  bourse: { name: 'Bourse', desc: '+25 pièces', icon: '¤', color: 0xffd54f, weight: 0.08, coins: 25 },
  relance: { name: 'Relance', desc: '+1 relance des choix (cumulable)', icon: '↻', color: 0x4fc3f7, weight: 0.06, rerolls: 1 },
};

// ============================================================ TIRAGE AU LEVEL-UP

export const DRAW = {
  /** Nombre de choix (un bonus de boutique pourra en ajouter un 4e). */
  choices: 3,
  /** Poids relatifs de chaque sorte de choix. */
  weights: { attackNew: 1, attackUp: 1.3, passiveNew: 0.9, passiveUp: 1 },
  /** Les attaques du type du Pokémon joué apparaissent plus souvent. */
  sameTypeMult: 2,
  /** Un choix qui rend une évolution possible apparaît plus souvent. */
  evolutionHintMult: 1.6,
  /** Chaque niveau de Trèfle multiplie ce poids pour les « bons » choix (évolutions, améliorations). */
  luckMultPerPoint: 0.15,
  /** Une évolution disponible occupe toujours un des choix. */
  evolutionAlwaysOffered: true,
  /** Relances disponibles au début de la partie (la boutique pourra en ajouter). */
  startingRerolls: 0,
};
