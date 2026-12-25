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
  /** Vague qui traverse l'écran (`count` vagues = autant de directions). */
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
  /** PV rendus à chaque coup porté (valeur fixe, en plus du drain en %). */
  healPerHit?: number;
  /** projectile : cible visée (`spread` : chaque projectile vise un ennemi proche différent). */
  target?: 'nearest' | 'facing' | 'random' | 'spread';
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
  /** aura, bounce : attire les ennemis (pixels / s). */
  pull?: number;
  /** Soigne le joueur à chaque déclenchement (fraction des PV max). */
  heal?: number;
  /** projectile : se divise en N à la fin de sa course. */
  split?: number;
  /** Coups toujours critiques. */
  alwaysCrit?: boolean;
  /** Texture des projectiles : orb, leaf, bubble, blade, star, bone, rock, wisp, seed, dart, gust, crescent ; strike : bolt ou meteor. */
  sprite?: string;
  /** Couleur des effets (sinon : couleur du type). Les ténèbres, trop sombres, s'affichent en violet nuit. */
  fxColor?: number;
  /** cone : nombre de griffures parallèles par coup (griffe), avec étincelles. */
  claws?: number;
  /** beam : étincelles métalliques le long du rayon. */
  sparkle?: boolean;
  /** aura pulsée : nombre d'ondes à chaque déclenchement (échos). */
  echoes?: number;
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
    base: { damage: 7, cooldown: 850, speed: 330, duration: 1400, statusChance: 0.25 },
    params: { target: 'nearest', spread: 14, sprite: 'orb' },
    status: 'brulure',
    levels: [
      { desc: '+1 projectile', add: { count: 1 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: 'Cadence +15 %', add: { cooldown: -130 } },
      { desc: '+1 projectile', add: { count: 1 } },
      { desc: 'Traverse +1 ennemi, brûlure +15 %', add: { pierce: 1, statusChance: 0.15 } },
      { desc: '+6 dégâts', add: { damage: 6 } },
      { desc: '+2 projectiles', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Eau
  bulles_d_o: {
    name: "Bulles d'O",
    description: "Bulles lancées sur l'ennemi le plus proche ; au bord de l'écran, elles repartent vers un ennemi. Ralentissent.",
    type: 'eau',
    behavior: 'bounce',
    base: { damage: 6, cooldown: 1500, speed: 230, duration: 4000, pierce: 4, bounces: 2, area: 1.1, statusChance: 0.6, knockback: 60 },
    params: { target: 'nearest', spread: 16, sprite: 'bubble' },
    status: 'ralentissement',
    levels: [
      { desc: '+1 bulle', add: { count: 1 } },
      { desc: '+1 rebond', add: { bounces: 1 } },
      { desc: '+3 dégâts', add: { damage: 3 } },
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
    base: { damage: 6, cooldown: 1300, speed: 380, duration: 1600, pierce: 99, knockback: 90 },
    params: { target: 'nearest', spread: 25, range: 230, sprite: 'leaf' },
    levels: [
      { desc: '+1 feuille', add: { count: 1 } },
      { desc: '+3 dégâts', add: { damage: 3 } },
      { desc: 'Portée +25 %', add: { speed: 95 } },
      { desc: '+1 feuille', add: { count: 1 } },
      { desc: 'Taille +25 %, +2 dégâts', add: { area: 0.25, damage: 2 } },
      { desc: 'Cadence +20 %', add: { cooldown: -260 } },
      { desc: '+2 feuilles', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Électrik
  eclair: {
    name: 'Éclair',
    description: 'La foudre frappe des ennemis au hasard. Peut paralyser.',
    type: 'electrik',
    behavior: 'strike',
    base: { damage: 11, cooldown: 1400, count: 1, statusChance: 0.3, knockback: 60 },
    params: { radius: 38, randomTargets: true, delay: 350, stagger: 120, sprite: 'bolt' },
    status: 'paralysie',
    levels: [
      { desc: '+1 éclair', add: { count: 1 } },
      { desc: 'Zone +20 %', add: { area: 0.2 } },
      { desc: '+5 dégâts', add: { damage: 5 } },
      { desc: '+1 éclair', add: { count: 1 } },
      { desc: 'Zone +20 %, paralysie +15 %', add: { area: 0.2, statusChance: 0.15 } },
      { desc: 'Cadence +20 %', add: { cooldown: -280 } },
      { desc: '+2 éclairs', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Psy
  choc_mental: {
    name: 'Choc Mental',
    description: 'Onde psychique pulsée autour du joueur.',
    type: 'psy',
    behavior: 'aura',
    base: { damage: 11, cooldown: 1600, knockback: 200 },
    params: { radius: 95, pulse: true },
    levels: [
      { desc: 'Zone +15 %', add: { area: 0.15 } },
      { desc: 'Cadence +15 %', add: { cooldown: -240 } },
      { desc: '+6 dégâts', add: { damage: 6 } },
      { desc: 'Zone +15 %', add: { area: 0.15 } },
      { desc: 'Cadence +15 %', add: { cooldown: -200 } },
      { desc: '+8 dégâts', add: { damage: 8 } },
      { desc: 'Zone +25 %, recul +50 %', add: { area: 0.25, knockback: 100 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Spectre
  ball_ombre: {
    name: "Ball'Ombre",
    description: 'Boule d\'ombre lente qui traverse les ennemis. Peut effrayer.',
    type: 'spectre',
    behavior: 'projectile',
    base: { damage: 11, cooldown: 1500, speed: 150, duration: 3000, pierce: 3, area: 1.4, statusChance: 0.35, knockback: 40 },
    params: { target: 'nearest', spread: 20, sprite: 'wisp' },
    status: 'peur',
    levels: [
      { desc: 'Traverse +2 ennemis', add: { pierce: 2 } },
      { desc: 'Taille +20 %', add: { area: 0.28 } },
      { desc: '+5 dégâts', add: { damage: 5 } },
      { desc: '+1 boule', add: { count: 1 } },
      { desc: 'Traverse +3 ennemis', add: { pierce: 3 } },
      { desc: 'Taille +20 %, +5 dégâts', add: { area: 0.28, damage: 5 } },
      { desc: 'Traverse +5 ennemis, cadence +20 %', add: { pierce: 5, cooldown: -300 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Glace
  laser_glace: {
    name: 'Laser Glace',
    description: 'Rayon de glace dans la direction du regard. Peut geler.',
    type: 'glace',
    behavior: 'beam',
    base: { damage: 6, cooldown: 2200, duration: 1200, statusChance: 0.25, knockback: 30 },
    params: { range: 300, tickMs: 250 },
    status: 'gel',
    levels: [
      { desc: 'Durée +25 %', add: { duration: 300 } },
      { desc: 'Largeur +30 %', add: { area: 0.3 } },
      { desc: '+3 dégâts', add: { damage: 3 } },
      { desc: 'Durée +25 %', add: { duration: 300 } },
      { desc: 'Largeur +30 %, gel +10 %', add: { area: 0.3, statusChance: 0.1 } },
      { desc: 'Recharge -25 %', add: { cooldown: -550 } },
      { desc: 'Durée +50 %, +4 dégâts', add: { duration: 600, damage: 4 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Roche
  piege_de_roc: {
    name: 'Piège de Roc',
    description: 'Rochers posés au sol, qui explosent au contact.',
    type: 'roche',
    behavior: 'mine',
    base: { damage: 13, cooldown: 1800, count: 2, duration: 9000, knockback: 220 },
    params: { radius: 50, scatter: 90, maxActive: 12, sprite: 'rock' },
    levels: [
      { desc: '+1 rocher', add: { count: 1 } },
      { desc: 'Explosion +20 %', add: { area: 0.2 } },
      { desc: '+6 dégâts', add: { damage: 6 } },
      { desc: '+1 rocher', add: { count: 1 } },
      { desc: 'Explosion +20 %', add: { area: 0.2 } },
      { desc: 'Cadence +20 %', add: { cooldown: -360 } },
      { desc: '+2 rochers, +7 dégâts', add: { count: 2, damage: 7 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Dragon
  draco_meteore: {
    name: 'Draco-Météore',
    description: 'Pluie de météores sur la zone de l\'ennemi le plus proche. Peut brûler.',
    type: 'dragon',
    behavior: 'strike',
    base: { damage: 13, cooldown: 2400, count: 3, statusChance: 0.3, knockback: 140 },
    params: { radius: 42, scatter: 80, stagger: 140, delay: 550, sprite: 'meteor' },
    status: 'brulure',
    levels: [
      { desc: '+1 météore', add: { count: 1 } },
      { desc: 'Zone +20 %', add: { area: 0.2 } },
      { desc: '+9 dégâts', add: { damage: 9 } },
      { desc: '+1 météore', add: { count: 1 } },
      { desc: 'Zone +20 %', add: { area: 0.2 } },
      { desc: 'Cadence +20 %', add: { cooldown: -480 } },
      { desc: '+3 météores', add: { count: 3 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Normal
  meteores: {
    name: 'Météores',
    description: 'Étoiles rapides à tête chercheuse : petits dégâts, beaucoup de projectiles.',
    type: 'normal',
    behavior: 'homing',
    base: { damage: 2, cooldown: 1100, count: 4, speed: 300, duration: 1800, knockback: 50 },
    params: { turnRate: 320, spread: 40, sprite: 'star' },
    levels: [
      { desc: '+2 étoiles', add: { count: 2 } },
      { desc: '+1 dégâts', add: { damage: 1 } },
      { desc: '+2 étoiles', add: { count: 2 } },
      { desc: 'Vitesse +20 %', add: { speed: 60 } },
      { desc: '+2 étoiles', add: { count: 2 } },
      { desc: '+2 dégâts', add: { damage: 2 } },
      { desc: '+2 étoiles, cadence +20 %', add: { count: 2, cooldown: -220 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Poison
  detritus: {
    name: 'Détritus',
    description: 'Flaques toxiques laissées derrière le joueur. Empoisonnent.',
    type: 'poison',
    behavior: 'trail',
    base: { damage: 4, cooldown: 220, duration: 2500, statusChance: 0.6, knockback: 0 },
    params: { radius: 20, tickMs: 500 },
    status: 'poison',
    levels: [
      { desc: 'Durée +25 %', add: { duration: 600 } },
      { desc: 'Flaques +20 %', add: { area: 0.2 } },
      { desc: '+2 dégâts', add: { damage: 2 } },
      { desc: 'Poison +20 %', add: { statusChance: 0.2 } },
      { desc: 'Flaques +20 %, durée +25 %', add: { area: 0.2, duration: 600 } },
      { desc: '+3 dégâts', add: { damage: 3 } },
      { desc: 'Double traînée', add: { count: 1 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Insecte
  double_dard: {
    name: 'Double-Dard',
    description: 'Rafales de dards rapides. Peuvent empoisonner.',
    type: 'insecte',
    behavior: 'projectile',
    base: { damage: 3, cooldown: 700, count: 2, speed: 480, duration: 900, statusChance: 0.2, knockback: 60 },
    params: { target: 'nearest', spread: 6, sprite: 'dart' },
    status: 'poison',
    levels: [
      { desc: '+1 dard', add: { count: 1 } },
      { desc: '+2 dégâts', add: { damage: 2 } },
      { desc: 'Cadence +15 %', add: { cooldown: -105 } },
      { desc: '+1 dard', add: { count: 1 } },
      { desc: 'Traverse +1 ennemi, poison +15 %', add: { pierce: 1, statusChance: 0.15 } },
      { desc: '+2 dégâts', add: { damage: 2 } },
      { desc: '+2 dards', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Combat
  poing_karate: {
    name: 'Poing Karaté',
    description: 'Coup très court devant le joueur : gros dégâts et fort recul.',
    type: 'combat',
    behavior: 'cone',
    base: { damage: 13, cooldown: 1200, knockback: 420 },
    params: { range: 62, angle: 90 },
    levels: [
      { desc: '+6 dégâts', add: { damage: 6 } },
      { desc: 'Portée +20 %', add: { area: 0.2 } },
      { desc: '+1 coup', add: { count: 1 } },
      { desc: 'Cadence +15 %', add: { cooldown: -180 } },
      { desc: '+7 dégâts', add: { damage: 7 } },
      { desc: 'Portée +20 %, recul +25 %', add: { area: 0.2, knockback: 100 } },
      { desc: '+1 coup, +7 dégâts', add: { count: 1, damage: 7 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Sol
  os_merang: {
    name: "Os'Mérang",
    description: 'Un os lourd qui part et revient en traversant tout.',
    type: 'sol',
    behavior: 'boomerang',
    base: { damage: 9, cooldown: 1700, speed: 330, duration: 1800, pierce: 99, area: 1.2, knockback: 220 },
    params: { target: 'nearest', spread: 30, sprite: 'bone' },
    levels: [
      { desc: '+5 dégâts', add: { damage: 5 } },
      { desc: 'Portée +20 %', add: { speed: 65 } },
      { desc: '+1 os', add: { count: 1 } },
      { desc: 'Taille +20 %', add: { area: 0.25 } },
      { desc: '+6 dégâts', add: { damage: 6 } },
      { desc: 'Cadence +20 %', add: { cooldown: -340 } },
      { desc: '+1 os, +6 dégâts', add: { count: 1, damage: 6 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Vol
  tornade: {
    name: 'Tornade',
    description: "Courants d'air larges qui tournent autour du joueur et repoussent.",
    type: 'vol',
    behavior: 'orbital',
    base: { damage: 7, cooldown: 2500, count: 2, speed: 140, duration: 3500, area: 1.3, knockback: 260, statusChance: 0.5 },
    params: { radius: 85, tickMs: 500, sprite: 'gust' },
    status: 'recul',
    levels: [
      { desc: '+1 courant', add: { count: 1 } },
      { desc: 'Zone +20 %', add: { area: 0.25 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: 'Durée +30 %', add: { duration: 1000 } },
      { desc: '+1 courant', add: { count: 1 } },
      { desc: 'Recul +30 %, +4 dégâts', add: { knockback: 80, damage: 4 } },
      { desc: '+2 courants', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Feu (suite)
  danse_flamme: {
    name: 'Danse Flamme',
    description: 'Lames de feu qui tournent autour du joueur. Peuvent brûler.',
    type: 'feu',
    behavior: 'orbital',
    base: { damage: 8, cooldown: 2500, count: 2, speed: 200, duration: 3000, statusChance: 0.3, knockback: 120 },
    params: { radius: 65, tickMs: 450, sprite: 'blade' },
    status: 'brulure',
    levels: [
      { desc: '+1 lame', add: { count: 1 } },
      { desc: 'Rayon +15 %', add: { area: 0.15 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: '+1 lame', add: { count: 1 } },
      { desc: 'Durée +30 %', add: { duration: 900 } },
      { desc: '+6 dégâts, rayon +15 %', add: { damage: 6, area: 0.15 } },
      { desc: '+1 lame, rotation +25 %', add: { count: 1, speed: 50 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Eau (suite)
  aqua_lame: {
    name: 'Aqua-Lame',
    description: "Lames d'eau larges et lentes qui tournent autour du joueur. Ralentissent.",
    type: 'eau',
    behavior: 'orbital',
    base: { damage: 9, cooldown: 2600, count: 2, speed: 120, duration: 3200, area: 1.4, statusChance: 0.5, knockback: 200 },
    params: { radius: 80, tickMs: 500, sprite: 'blade' },
    status: 'ralentissement',
    levels: [
      { desc: '+1 lame', add: { count: 1 } },
      { desc: 'Recul +30 %', add: { knockback: 60 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: '+1 lame', add: { count: 1 } },
      { desc: 'Taille +20 %', add: { area: 0.28 } },
      { desc: '+6 dégâts, recul +30 %', add: { damage: 6, knockback: 60 } },
      { desc: '+1 lame, durée +30 %', add: { count: 1, duration: 1000 } },
    ],
    learnable: true,
  },
  surf: {
    name: 'Surf',
    description: "Une vague balaie l'écran devant le joueur et repousse fort.",
    type: 'eau',
    behavior: 'wave',
    base: { damage: 11, cooldown: 3200, duration: 1500, speed: 420, knockback: 450 },
    params: { range: 200 },
    status: 'recul',
    levels: [
      { desc: 'Hauteur +20 %', add: { area: 0.2 } },
      { desc: 'Recharge -15 %', add: { cooldown: -480 } },
      { desc: '+6 dégâts', add: { damage: 6 } },
      { desc: 'Hauteur +20 %', add: { area: 0.2 } },
      { desc: 'Recharge -15 %', add: { cooldown: -400 } },
      { desc: '+7 dégâts, recul +20 %', add: { damage: 7, knockback: 90 } },
      { desc: 'Hauteur +30 %, recharge -15 %', add: { area: 0.3, cooldown: -340 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Plante (suite)
  fouet_lianes: {
    name: 'Fouet Lianes',
    description: 'Coups de liane courts, à gauche puis à droite.',
    type: 'plante',
    behavior: 'cone',
    base: { damage: 10, cooldown: 1100, count: 1, knockback: 160 },
    params: { range: 95, angle: 60, alternate: true },
    levels: [
      { desc: '+1 coup', add: { count: 1 } },
      { desc: 'Zone +20 %', add: { area: 0.2 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: 'Cadence +15 %', add: { cooldown: -165 } },
      { desc: '+1 coup', add: { count: 1 } },
      { desc: 'Zone +20 %, +4 dégâts', add: { area: 0.2, damage: 4 } },
      { desc: '+1 coup, +5 dégâts', add: { count: 1, damage: 5 } },
    ],
    learnable: true,
  },
  vampigraine: {
    name: 'Vampigraine',
    description: "Graines qui s'accrochent aux ennemis et drainent leurs PV.",
    type: 'plante',
    behavior: 'projectile',
    // chaque graine rend 0,15 PV à chaque fois qu'elle draine (2 fois par seconde) : petit soin, pas une forteresse
    base: { damage: 5, cooldown: 1500, count: 1, speed: 300, duration: 3500, knockback: 0 },
    params: { target: 'nearest', attach: true, tickMs: 500, spread: 18, sprite: 'seed', healPerHit: 0.15 },
    levels: [
      { desc: '+1 graine', add: { count: 1 } },
      { desc: 'Cadence +10 %', add: { cooldown: -150 } },
      { desc: '+2 dégâts', add: { damage: 2 } },
      { desc: '+1 graine', add: { count: 1 } },
      { desc: 'Durée +30 %', add: { duration: 1000 } },
      { desc: '+3 dégâts', add: { damage: 3 } },
      { desc: '+2 graines', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Électrik (suite)
  boule_elek: {
    name: 'Boule Élek',
    description: "Éclair qui rebondit d'ennemi en ennemi. Peut paralyser.",
    type: 'electrik',
    behavior: 'chain',
    base: { damage: 12, cooldown: 1300, count: 1, bounces: 2, statusChance: 0.25, knockback: 40 },
    params: { range: 140 },
    status: 'paralysie',
    levels: [
      { desc: '+1 rebond', add: { bounces: 1 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: '+1 rebond', add: { bounces: 1 } },
      { desc: 'Portée des sauts +20 %', add: { area: 0.2 } },
      { desc: '+6 dégâts, paralysie +10 %', add: { damage: 6, statusChance: 0.1 } },
      { desc: '+2 rebonds', add: { bounces: 2 } },
      { desc: '+7 dégâts, cadence +15 %', add: { damage: 7, cooldown: -200 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Psy (suite)
  rafale_psy: {
    name: 'Rafale Psy',
    description: 'Orbes psychiques à tête chercheuse.',
    type: 'psy',
    behavior: 'homing',
    base: { damage: 6, cooldown: 1400, count: 2, speed: 220, duration: 2600, knockback: 80 },
    params: { turnRate: 240, spread: 50, sprite: 'orb' },
    levels: [
      { desc: '+1 orbe', add: { count: 1 } },
      { desc: 'Vitesse +20 %', add: { speed: 45 } },
      { desc: '+3 dégâts', add: { damage: 3 } },
      { desc: '+1 orbe', add: { count: 1 } },
      { desc: 'Vitesse +20 %, traverse +1', add: { speed: 45, pierce: 1 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: '+2 orbes', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Spectre (suite)
  vent_mauvais: {
    name: 'Vent Mauvais',
    description: 'Feux follets qui errent autour du joueur. Peuvent effrayer.',
    type: 'spectre',
    behavior: 'orbital',
    base: { damage: 5, cooldown: 1000, count: 2, speed: 110, statusChance: 0.25, knockback: 80 },
    params: { radius: 95, erratic: true, continuous: true, tickMs: 500, sprite: 'wisp' },
    status: 'peur',
    levels: [
      { desc: '+1 esprit', add: { count: 1 } },
      { desc: '+2 dégâts', add: { damage: 2 } },
      { desc: '+1 esprit', add: { count: 1 } },
      { desc: 'Rayon +15 %, peur +10 %', add: { area: 0.15, statusChance: 0.1 } },
      { desc: '+1 esprit', add: { count: 1 } },
      { desc: '+3 dégâts', add: { damage: 3 } },
      { desc: '+2 esprits', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Acier
  griffe_acier: {
    name: 'Griffe Acier',
    description: "Griffures d'acier devant et derrière le joueur. Étincelles !",
    type: 'acier',
    behavior: 'cone',
    base: { damage: 10, cooldown: 1100, count: 2, knockback: 220 },
    params: { range: 70, angle: 95, alternate: true, claws: 3, fxColor: 0xd4def0 },
    levels: [
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: 'Portée +20 %', add: { area: 0.2 } },
      { desc: 'Cadence +15 %', add: { cooldown: -160 } },
      { desc: '+1 griffure', add: { count: 1 } },
      { desc: '+5 dégâts', add: { damage: 5 } },
      { desc: 'Portée +20 %, recul +25 %', add: { area: 0.2, knockback: 60 } },
      { desc: '+1 griffure, +6 dégâts', add: { count: 1, damage: 6 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Ténèbres
  tranche_nuit: {
    name: 'Tranche-Nuit',
    description: "Lames d'ombre qui traquent les ennemis. Peuvent effrayer.",
    type: 'tenebres',
    behavior: 'homing',
    base: { damage: 7, cooldown: 1300, count: 2, speed: 260, duration: 2200, area: 1.4, statusChance: 0.2, knockback: 90 },
    params: { turnRate: 300, spread: 40, sprite: 'crescent', fxColor: 0x9a62e0 },
    status: 'peur',
    levels: [
      { desc: '+1 lame', add: { count: 1 } },
      { desc: '+3 dégâts', add: { damage: 3 } },
      { desc: 'Vitesse +20 %, peur +10 %', add: { speed: 50, statusChance: 0.1 } },
      { desc: '+1 lame', add: { count: 1 } },
      { desc: 'Traverse +1 ennemi', add: { pierce: 1 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: '+2 lames', add: { count: 2 } },
    ],
    learnable: true,
  },

  // ---------------------------------------------------------------- Évolutions max
  // Une attaque au niveau max évolue au choix suivant en une version plus forte (niveau unique).
  // 1.2 : dégâts −10 % (−15 % pour Lance-Flammes, Dard-Nuée et Mach Punch, les plus fortes), l'écart avec le niveau 8 était trop grand.
  anneau_de_feu: {
    name: 'Anneau de Feu',
    description: 'Cercle de flammes permanent autour du joueur.',
    type: 'feu',
    behavior: 'aura',
    base: { damage: 11.5, area: 1.2, statusChance: 0.8, knockback: 160 },
    params: { radius: 90, tickMs: 300 },
    status: 'brulure',
    levels: [],
    learnable: false,
  },
  lance_flammes: {
    name: 'Lance-Flammes',
    description: 'Souffle de feu continu en cône devant le joueur.',
    type: 'feu',
    behavior: 'cone',
    base: { damage: 13.5, cooldown: 400, duration: 2400, area: 1.3, statusChance: 0.7, knockback: 90 },
    params: { range: 190, angle: 65, continuous: true, tickMs: 150 },
    status: 'brulure',
    levels: [],
    learnable: false,
  },
  hydrocanon: {
    name: 'Hydrocanon',
    description: "Énormes lames d'eau permanentes qui repoussent tout.",
    type: 'eau',
    behavior: 'orbital',
    base: { damage: 15, count: 4, speed: 150, area: 2, statusChance: 0.8, knockback: 280 },
    params: { radius: 115, continuous: true, tickMs: 350, sprite: 'blade' },
    status: 'ralentissement',
    levels: [],
    learnable: false,
  },
  siphon: {
    name: 'Siphon',
    description: 'Tourbillons qui rebondissent et aspirent les ennemis.',
    type: 'eau',
    behavior: 'bounce',
    base: { damage: 12.5, cooldown: 1100, count: 5, speed: 200, duration: 6000, pierce: 30, bounces: 6, area: 2.2, statusChance: 1, knockback: 0 },
    params: { target: 'nearest', spread: 22, pull: 140, sprite: 'gust' },
    status: 'ralentissement',
    levels: [],
    learnable: false,
  },
  raz_de_maree: {
    name: 'Raz-de-Marée',
    description: 'Quatre vagues géantes partent dans toutes les directions.',
    type: 'eau',
    behavior: 'wave',
    base: { damage: 27, cooldown: 1800, count: 4, duration: 1800, speed: 480, area: 1.6, statusChance: 1, knockback: 600 },
    params: { range: 260 },
    status: 'recul',
    levels: [],
    learnable: false,
  },
  tempete_florale: {
    name: 'Tempête Florale',
    description: 'Tornade de feuilles permanente autour du joueur.',
    type: 'plante',
    behavior: 'orbital',
    base: { damage: 12.5, count: 10, speed: 260, area: 1.4, knockback: 150 },
    params: { radius: 110, erratic: true, continuous: true, tickMs: 300, sprite: 'leaf' },
    levels: [],
    learnable: false,
  },
  megafouet: {
    name: 'Mégafouet',
    description: 'Rafale de coups de liane géants tout autour du joueur.',
    type: 'plante',
    behavior: 'cone',
    base: { damage: 27, cooldown: 900, count: 4, area: 1.6, knockback: 350 },
    params: { range: 120, angle: 100, alternate: true },
    levels: [],
    learnable: false,
  },
  mega_sangsue: {
    name: 'Méga-Sangsue',
    description: 'Zone qui draine les ennemis autour du joueur et les attire.',
    type: 'plante',
    behavior: 'aura',
    base: { damage: 12.5, area: 1.4, knockback: 0 },
    params: { radius: 100, tickMs: 400, pull: 40, healPerHit: 0.1 },
    levels: [],
    learnable: false,
  },
  fatal_foudre: {
    name: 'Fatal-Foudre',
    description: 'Foudre géante, toujours critique.',
    type: 'electrik',
    behavior: 'strike',
    base: { damage: 16, cooldown: 1000, count: 4, area: 1.8, statusChance: 0.6, knockback: 120 },
    params: { radius: 40, randomTargets: true, delay: 250, stagger: 80, alwaysCrit: true, sprite: 'bolt' },
    status: 'paralysie',
    levels: [],
    learnable: false,
  },
  tonnerre: {
    name: 'Tonnerre',
    description: 'Deux chaînes d\'éclairs en même temps.',
    type: 'electrik',
    behavior: 'chain',
    base: { damage: 21.5, cooldown: 800, count: 2, bounces: 7, area: 1.4, statusChance: 0.5, knockback: 60 },
    params: { range: 150 },
    status: 'paralysie',
    levels: [],
    learnable: false,
  },
  psyko: {
    name: 'Psyko',
    description: 'Onde psychique géante qui repousse tout.',
    type: 'psy',
    behavior: 'aura',
    base: { damage: 36, cooldown: 1300, area: 2.2, knockback: 320 },
    params: { radius: 110, pulse: true },
    levels: [],
    learnable: false,
  },
  frappe_psy: {
    name: 'Frappe Psy',
    description: 'Gros orbes psychiques rapides qui traversent les ennemis.',
    type: 'psy',
    behavior: 'homing',
    base: { damage: 16, cooldown: 900, count: 6, speed: 380, duration: 3000, pierce: 4, area: 1.6, knockback: 160 },
    params: { turnRate: 360, spread: 60, sprite: 'orb' },
    levels: [],
    learnable: false,
  },
  ombre_portee: {
    name: 'Ombre Portée',
    description: 'Ombre qui traverse tout et se divise en fin de course.',
    type: 'spectre',
    behavior: 'projectile',
    base: { damage: 29, cooldown: 1100, count: 2, speed: 200, duration: 2400, pierce: 999, area: 2.6, statusChance: 0.6, knockback: 80 },
    params: { target: 'nearest', spread: 25, split: 6, sprite: 'wisp' },
    status: 'peur',
    levels: [],
    learnable: false,
  },
  feu_follet: {
    name: 'Feu Follet',
    description: 'Nuée de feux follets qui brûlent tout ce qu\'ils touchent.',
    type: 'spectre',
    behavior: 'orbital',
    base: { damage: 11.5, count: 9, speed: 150, area: 1.4, statusChance: 0.8, knockback: 100 },
    params: { radius: 130, erratic: true, continuous: true, tickMs: 350, sprite: 'wisp' },
    status: 'brulure',
    levels: [],
    learnable: false,
  },
  blizzard: {
    name: 'Blizzard',
    description: "Tempête de glace sur tout l'écran. Gèle.",
    type: 'glace',
    behavior: 'strike',
    base: { damage: 16, cooldown: 900, count: 5, area: 1.4, statusChance: 0.5, knockback: 60 },
    params: { radius: 42, randomTargets: true, delay: 200, stagger: 50, sprite: 'bolt' },
    status: 'gel',
    levels: [],
    learnable: false,
  },
  seisme: {
    name: 'Séisme',
    description: "Onde de choc régulière sur tout l'écran.",
    type: 'roche',
    behavior: 'aura',
    base: { damage: 32.5, cooldown: 1600, area: 1, knockback: 300 },
    params: { radius: 420, pulse: true },
    levels: [],
    learnable: false,
  },
  colere: {
    name: 'Colère',
    description: 'Pluie de météores continue.',
    type: 'dragon',
    behavior: 'strike',
    base: { damage: 22.5, cooldown: 1000, count: 5, area: 1.5, statusChance: 0.5, knockback: 160 },
    params: { radius: 44, randomTargets: true, delay: 450, stagger: 90, sprite: 'meteor' },
    status: 'brulure',
    levels: [],
    learnable: false,
  },
  ultralaser: {
    name: 'Ultralaser',
    description: 'Rayon d\'énergie gigantesque dans la direction du regard.',
    type: 'normal',
    behavior: 'beam',
    base: { damage: 18, cooldown: 1500, duration: 2200, area: 3.2, knockback: 120 },
    params: { range: 480, tickMs: 200 },
    levels: [],
    learnable: false,
  },
  luminocanon: {
    name: 'Luminocanon',
    description: "Rayon d'acier éclatant qui transperce tout, dans une gerbe d'étincelles.",
    type: 'acier',
    behavior: 'beam',
    base: { damage: 20, cooldown: 1400, duration: 2000, area: 2.6, knockback: 160 },
    params: { range: 440, tickMs: 200, sparkle: true, fxColor: 0xe2eaff },
    levels: [],
    learnable: false,
  },
  vibrobscur: {
    name: 'Vibrobscur',
    description: "Ondes de ténèbres en écho autour du joueur. Effraient presque toujours.",
    type: 'tenebres',
    behavior: 'aura',
    base: { damage: 21.5, cooldown: 1400, area: 2, statusChance: 0.75, knockback: 240 },
    params: { radius: 110, pulse: true, echoes: 2, fxColor: 0x9a62e0 },
    status: 'peur',
    levels: [],
    learnable: false,
  },
  bombe_beurk: {
    name: 'Bombe Beurk',
    description: 'Flaques toxiques qui explosent au contact. Empoisonnent.',
    type: 'poison',
    behavior: 'mine',
    base: { damage: 24.5, cooldown: 700, count: 2, duration: 6000, area: 1.6, statusChance: 1, knockback: 200 },
    params: { radius: 55, scatter: 60, maxActive: 24, sprite: 'bubble' },
    status: 'poison',
    levels: [],
    learnable: false,
  },
  dard_nuee: {
    name: 'Dard-Nuée',
    description: 'Nuée de dards en éventail. Empoisonnent.',
    type: 'insecte',
    behavior: 'projectile',
    base: { damage: 8.5, cooldown: 450, count: 8, speed: 520, duration: 1000, pierce: 3, statusChance: 0.4, knockback: 60 },
    params: { target: 'nearest', spread: 9, sprite: 'dart' },
    status: 'poison',
    levels: [],
    learnable: false,
  },
  mach_punch: {
    name: 'Mach Punch',
    description: 'Enchaînement de coups tout autour du joueur.',
    type: 'combat',
    behavior: 'aura',
    base: { damage: 27, cooldown: 400, area: 1, knockback: 380 },
    params: { radius: 85, pulse: true },
    levels: [],
    learnable: false,
  },
  seisme_d_os: {
    name: "Séisme d'Os",
    description: 'Trois os géants qui traversent tout, aller et retour.',
    type: 'sol',
    behavior: 'boomerang',
    base: { damage: 29, cooldown: 1100, count: 3, speed: 420, duration: 2000, pierce: 999, area: 2.4, knockback: 300 },
    params: { target: 'nearest', spread: 40, sprite: 'bone' },
    levels: [],
    learnable: false,
  },
  ouragan: {
    name: 'Ouragan',
    description: "Tornades qui balaient l'écran et repoussent tout.",
    type: 'vol',
    behavior: 'wave',
    base: { damage: 29, cooldown: 1100, count: 2, duration: 2000, speed: 380, area: 1.8, statusChance: 1, knockback: 520 },
    params: { range: 300 },
    status: 'recul',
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

// ============================================================ OBJETS À ÉTOILES

/**
 * Les objets donnent des bonus de stats. Chacun peut être pris 6 fois :
 * fois 1 à 5 → 1 à 5 étoiles ; 6e fois → évolution max (bonus en plus des 5 étoiles).
 * 1.2 : bonus des évolutions max réduits d'environ 15 % (les étoiles ne changent pas).
 * Icônes : public/sprites/items/<icon>.png (dessinées par scripts/dessiner-objets.py).
 */
export interface ItemDef {
  name: string;
  /** Effet d'une étoile (texte de la carte). */
  desc: string;
  /** Bonus de chaque étoile… */
  perStar?: Partial<Modifiers>;
  /** …ou étoile par étoile (stars[0] = 1re étoile). */
  stars?: Partial<Modifiers>[];
  icon: string;
  color: number;
  /** Évolution max, obtenue à la 6e fois. */
  evolution: { name: string; desc: string; bonus: Partial<Modifiers>; icon: string };
}

/** Étoiles avant l'évolution max. */
export const ITEM_STARS = 5;

export const ITEMS = {
  bandeau_choix: {
    name: 'Bandeau Choix', desc: '+10 % dégâts', perStar: { damagePct: 0.1 }, icon: 'bandeau_choix', color: 0xe53935,
    evolution: { name: 'Orbe Vie', desc: '+35 % dégâts', bonus: { damagePct: 0.35 }, icon: 'orbe_vie' },
  },
  vive_griffe: {
    name: 'Vive Griffe', desc: "+5 % vitesse d'attaque", perStar: { cooldownPct: 0.05 }, icon: 'vive_griffe', color: 0xffca28,
    evolution: { name: 'Griffe Éclair', desc: "+12 % vitesse d'attaque, 4 % de chance qu'une attaque se déclenche deux fois", bonus: { cooldownPct: 0.12, doubleCastChance: 0.04 }, icon: 'griffe_eclair' },
  },
  lentilscope: {
    name: 'Lentilscope', desc: '+5 % chance de critique', perStar: { critChance: 0.05 }, icon: 'lentilscope', color: 0xff7043,
    evolution: { name: 'Œil Perçant', desc: '+17 % chance de critique', bonus: { critChance: 0.17 }, icon: 'oeil_percant' },
  },
  ceinture_pro: {
    name: 'Ceinture Pro', desc: '+12 % dégâts critiques', perStar: { critDamagePct: 0.12 }, icon: 'ceinture_pro', color: 0x8d6e63,
    evolution: { name: 'Ceinture Force', desc: '+35 % dégâts critiques', bonus: { critDamagePct: 0.35 }, icon: 'ceinture_force' },
  },
  grosse_racine: {
    name: 'Grosse Racine', desc: "+10 % zone d'effet", perStar: { areaPct: 0.1 }, icon: 'grosse_racine', color: 0x7cb342,
    evolution: { name: 'Racine Ancestrale', desc: "+35 % zone d'effet", bonus: { areaPct: 0.35 }, icon: 'racine_ancestrale' },
  },
  lunettes_choix: {
    name: 'Lunettes Choix', desc: '+10 % vitesse des projectiles, +4 % dégâts des projectiles', perStar: { projSpeedPct: 0.1, projDamagePct: 0.04 }, icon: 'lunettes_choix', color: 0x5c6bc0,
    evolution: { name: 'Lunettes Filtre', desc: '+35 % vitesse des projectiles, +17 % dégâts des projectiles', bonus: { projSpeedPct: 0.35, projDamagePct: 0.17 }, icon: 'lunettes_filtre' },
  },
  roche_lumiere: {
    name: 'Roche Lumière', desc: '+10 % durée des effets', perStar: { durationPct: 0.1 }, icon: 'roche_lumiere', color: 0xfff176,
    evolution: { name: 'Prisme Lumière', desc: '+35 % durée des effets', bonus: { durationPct: 0.35 }, icon: 'prisme_lumiere' },
  },
  de_pipe: {
    // +1 projectile aux étoiles 1 et 3, +10 % dégâts des projectiles aux autres ; +1 à l'évolution : +3 au total
    name: 'Dé Pipé', desc: 'Étoiles 1 et 3 : +1 projectile ; sinon +10 % dégâts des projectiles', icon: 'de_pipe', color: 0xeceff1,
    stars: [{ projectileBonus: 1 }, { projDamagePct: 0.1 }, { projectileBonus: 1 }, { projDamagePct: 0.1 }, { projDamagePct: 0.1 }],
    evolution: { name: 'Dé Truqué', desc: '+1 projectile, +5 % dégâts des projectiles', bonus: { projectileBonus: 1, projDamagePct: 0.05 }, icon: 'de_truque' },
  },
  balle_rebond: {
    name: 'Balle Rebond', desc: '+1 rebond', perStar: { bounceBonus: 1 }, icon: 'balle_rebond', color: 0x26c6da,
    evolution: { name: 'Super Balle', desc: '+2 rebonds', bonus: { bounceBonus: 2 }, icon: 'super_balle' },
  },
  griffe_rasoir: {
    name: 'Griffe Rasoir', desc: '+1 perforation', perStar: { pierceBonus: 1 }, icon: 'griffe_rasoir', color: 0x7e57c2,
    evolution: { name: 'Croc Rasoir', desc: "+2 perforations, ignore l'armure des ennemis", bonus: { pierceBonus: 2, ignoreArmor: 1 }, icon: 'croc_rasoir' },
  },
  mouchoir_choix: {
    name: 'Mouchoir Choix', desc: '+8 % vitesse de déplacement', perStar: { moveSpeedPct: 0.08 }, icon: 'mouchoir_choix', color: 0x4dd0e1,
    evolution: { name: 'Plume Vent', desc: '+25 % vitesse de déplacement', bonus: { moveSpeedPct: 0.25 }, icon: 'plume_vent' },
  },
  baie_sitrus: {
    name: 'Baie Sitrus', desc: '+15 % PV max', perStar: { maxHpPct: 0.15 }, icon: 'baie_sitrus', color: 0xffb300,
    evolution: { name: 'Baie Enigma', desc: '+50 % PV max', bonus: { maxHpPct: 0.5 }, icon: 'baie_enigma' },
  },
  restes: {
    name: 'Restes', desc: '+0,2 PV / seconde', perStar: { regen: 0.2 }, icon: 'restes', color: 0x66bb6a,
    evolution: { name: 'Lait Meumeu', desc: '+0,85 PV / seconde', bonus: { regen: 0.85 }, icon: 'lait_meumeu' },
  },
  evoluroc: {
    name: 'Évoluroc', desc: '+0,5 armure (dégâts reçus -0,5)', perStar: { armor: 0.5 }, icon: 'evoluroc', color: 0xab47bc,
    evolution: { name: 'Gilet Assaut', desc: '+1,7 armure', bonus: { armor: 1.7 }, icon: 'gilet_assaut' },
  },
  grelot_coque: {
    name: 'Grelot Coque', desc: '+1 % vol de vie', perStar: { lifesteal: 0.01 }, icon: 'grelot_coque', color: 0xf48fb1,
    evolution: { name: 'Coque Cristal', desc: '+3,5 % vol de vie', bonus: { lifesteal: 0.035 }, icon: 'coque_cristal' },
  },
  aimant: {
    name: 'Aimant', desc: '+25 % rayon de ramassage', perStar: { magnetPct: 0.25 }, icon: 'aimant', color: 0x90a4ae,
    evolution: { name: 'Aimant Polaire', desc: "+85 % rayon, 0,5 % de chance qu'une gemme aspire toute l'XP de l'écran", bonus: { magnetPct: 0.85, gemVacuumChance: 0.005 }, icon: 'aimant_polaire' },
  },
  oeuf_chance: {
    name: 'Œuf Chance', desc: '+10 % XP', perStar: { xpGainPct: 0.1 }, icon: 'oeuf_chance', color: 0xfff9c4,
    evolution: { name: 'Œuf Royal', desc: '+35 % XP', bonus: { xpGainPct: 0.35 }, icon: 'oeuf_royal' },
  },
  piece_rune: {
    name: 'Pièce Rune', desc: '+15 % pièces', perStar: { coinGainPct: 0.15 }, icon: 'piece_rune', color: 0xffd54f,
    evolution: { name: 'Pépite', desc: '+50 % pièces', bonus: { coinGainPct: 0.5 }, icon: 'pepite' },
  },
  trefle: {
    name: 'Trèfle', desc: 'Chance : meilleurs choix au level-up, plus de butin', perStar: { luck: 1 }, icon: 'trefle', color: 0x43a047,
    evolution: { name: 'Trèfle à Quatre Feuilles', desc: 'Chance fortement augmentée, 1 relance gratuite à chaque level-up', bonus: { luck: 4, freeRerolls: 1 }, icon: 'trefle_quatre' },
  },
  poudre_claire: {
    name: 'Poudre Claire', desc: '+4 % esquive', perStar: { dodge: 0.04 }, icon: 'poudre_claire', color: 0xe1f5fe,
    evolution: { name: 'Brume Mystique', desc: '+13 % esquive', bonus: { dodge: 0.13 }, icon: 'brume_mystique' },
  },
} as const satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;

export function getItem(id: ItemId): ItemDef {
  return ITEMS[id];
}

/** Bonus apporté par la n-ième fois que l'objet est pris (1-5 : étoile, 6 : évolution max). */
export function itemStepBonus(id: ItemId, step: number): Partial<Modifiers> {
  const it: ItemDef = ITEMS[id];
  if (step > ITEM_STARS) return it.evolution.bonus;
  return it.stars ? (it.stars[step - 1] ?? {}) : (it.perStar ?? {});
}

// ============================================================ ÉVOLUTIONS D'ATTAQUE

/** Une attaque au niveau max évolue au choix suivant (sans objet requis). */
export interface EvolutionDef {
  from: AttackId;
  to: AttackId;
}

export const EVOLUTIONS: EvolutionDef[] = [
  { from: 'danse_flamme', to: 'anneau_de_feu' },
  { from: 'flammeche', to: 'lance_flammes' },
  { from: 'aqua_lame', to: 'hydrocanon' },
  { from: 'bulles_d_o', to: 'siphon' },
  { from: 'surf', to: 'raz_de_maree' },
  { from: 'tranch_herbe', to: 'tempete_florale' },
  { from: 'fouet_lianes', to: 'megafouet' },
  { from: 'vampigraine', to: 'mega_sangsue' },
  { from: 'eclair', to: 'fatal_foudre' },
  { from: 'boule_elek', to: 'tonnerre' },
  { from: 'choc_mental', to: 'psyko' },
  { from: 'rafale_psy', to: 'frappe_psy' },
  { from: 'ball_ombre', to: 'ombre_portee' },
  { from: 'vent_mauvais', to: 'feu_follet' },
  { from: 'laser_glace', to: 'blizzard' },
  { from: 'piege_de_roc', to: 'seisme' },
  { from: 'draco_meteore', to: 'colere' },
  { from: 'meteores', to: 'ultralaser' },
  { from: 'detritus', to: 'bombe_beurk' },
  { from: 'double_dard', to: 'dard_nuee' },
  { from: 'poing_karate', to: 'mach_punch' },
  { from: 'os_merang', to: 'seisme_d_os' },
  { from: 'tornade', to: 'ouragan' },
  { from: 'griffe_acier', to: 'luminocanon' },
  { from: 'tranche_nuit', to: 'vibrobscur' },
];

export function evolutionOf(id: AttackId): AttackId | undefined {
  return EVOLUTIONS.find((e) => e.from === id)?.to;
}

// ============================================================ BONUS DE LEVEL-UP

/**
 * Bonus proposés au level-up : des pièces, une potion (soin) ou un bonus de stat passif pour le reste
 * de la partie (mêmes stats que les objets). Quand tout est au niveau max, le choix est toujours :
 * des bonus tirés au hasard (surtout des bonus de stat et des potions, parfois une Bourse : DRAW.endChoiceWeights).
 * Ils peuvent aussi sortir avant, rarement (plus souvent avec
 * de la Chance : voir DRAW.bonusWeight). Les meilleures potions sont plus rares (`weight`).
 * Les bonus de stat se prennent sans limite : chacun ne donne qu'un petit coup de pouce (+2 % dégâts…).
 */
export type BonusId =
  | 'pieces'
  | 'potion'
  | 'super_potion'
  | 'hyper_potion'
  | 'force'
  | 'carapace'
  | 'vitalite'
  | 'celerite'
  | 'agilite'
  | 'precision'
  | 'puissance'
  | 'regeneration'
  | 'chance'
  | 'savoir'
  | 'portee';

export interface BonusDef {
  name: string;
  /** Icône d'objet (public/sprites/items/<icon>.png). */
  icon: string;
  color: number;
  /** Pièces gagnées tout de suite. */
  coins?: number;
  /** Soin immédiat (fraction des PV max). */
  heal?: number;
  /** Bonus de stat passif, pour le reste de la partie (cumulable). */
  mods?: Partial<Modifiers>;
  /** Chance relative d'être tiré parmi les bonus (1 par défaut). */
  weight?: number;
}

export const BONUSES: Record<BonusId, BonusDef> = {
  pieces: { name: 'Bourse', icon: 'piece_rune', color: 0xffd54f, coins: 10 },
  potion: { name: 'Potion', icon: 'potion', color: 0xab47bc, heal: 0.3, weight: 1 },
  super_potion: { name: 'Super Potion', icon: 'super_potion', color: 0xffb300, heal: 0.6, weight: 0.5 },
  hyper_potion: { name: 'Hyper Potion', icon: 'hyper_potion', color: 0xec407a, heal: 1, weight: 0.2 },
  force: { name: 'Force', icon: 'bandeau_choix', color: 0xe53935, mods: { damagePct: 0.02 } },
  carapace: { name: 'Carapace', icon: 'evoluroc', color: 0xab47bc, mods: { defensePct: 0.02 } },
  vitalite: { name: 'Vitalité', icon: 'baie_sitrus', color: 0xffb300, mods: { maxHpPct: 0.03 } },
  celerite: { name: 'Célérité', icon: 'vive_griffe', color: 0xffca28, mods: { cooldownPct: 0.015 } },
  agilite: { name: 'Agilité', icon: 'mouchoir_choix', color: 0x4dd0e1, mods: { moveSpeedPct: 0.02 } },
  precision: { name: 'Précision', icon: 'lentilscope', color: 0xff7043, mods: { critChance: 0.01 } },
  puissance: { name: 'Puissance', icon: 'ceinture_pro', color: 0x8d6e63, mods: { critDamagePct: 0.04 } },
  regeneration: { name: 'Régénération', icon: 'restes', color: 0x66bb6a, mods: { regen: 0.1 } },
  chance: { name: 'Veine', icon: 'trefle', color: 0x43a047, mods: { luck: 1 } },
  savoir: { name: 'Savoir', icon: 'oeuf_chance', color: 0xfff9c4, mods: { xpGainPct: 0.03 } },
  portee: { name: 'Portée', icon: 'poudre_claire', color: 0x90caf9, mods: { areaPct: 0.02 } },
};

/**
 * Mode Survie : les bonus de stat passifs sont divisés par ce nombre. Ils se prennent sans limite et se multiplient entre
 * eux : à pleine valeur, ils triplaient la puissance entre la 10e et la 20e minute, quand la difficulté ne monte que de ×1,7
 * à ×1,9. Divisés par 3, ils aident encore, mais la difficulté finit par passer devant.
 */
export const SURVIVAL_BONUS_DIVISOR = 3;

/** Stats données par un bonus passif (réduites en Survie, arrondies : la carte affiche exactement ce qui est donné). */
export function bonusMods(id: BonusId, survival: boolean): Partial<Modifiers> | undefined {
  const mods = BONUSES[id].mods;
  if (!mods || !survival) return mods;
  const out: Partial<Modifiers> = {};
  for (const [k, v] of Object.entries(mods) as [keyof Modifiers, number][]) {
    // pourcentages : au dixième de % ; PV par seconde et Chance : au centième
    const unit = k === 'regen' || k === 'luck' ? 100 : 1000;
    out[k] = Math.round((v / SURVIVAL_BONUS_DIVISOR) * unit) / unit;
  }
  return out;
}

// ============================================================ TIRAGE AU LEVEL-UP

export const DRAW = {
  /** Nombre de choix proposés à chaque level-up. */
  choices: 3,
  /** Poids relatifs de chaque sorte de choix. */
  weights: { attackNew: 1, attackUp: 1.3, itemNew: 0.9, itemUp: 1 },
  /** Les évolutions max (attaques et objets) sortent plus souvent quand elles sont disponibles. */
  evolutionWeightMult: 2.5,
  /**
   * Objets sans limite : au-delà de `itemNewSoftCap` objets différents, chaque objet de plus
   * multiplie la chance de voir un nouvel objet par `itemNewFalloff` (les améliorations restent fréquentes).
   */
  itemNewSoftCap: 6,
  itemNewFalloff: 0.7,
  /** Chaque point de chance multiplie ce poids pour les « bons » choix (améliorations, évolutions). */
  luckMultPerPoint: 0.15,
  /**
   * Bonus de level-up quand il reste d'autres choix : poids de chaque bonus (très faible),
   * multiplié par (1 + Chance × bonusLuckMult).
   */
  bonusWeight: 0.03,
  bonusLuckMult: 0.5,
  /** Relances disponibles au début de la partie (la boutique pourra en ajouter). */
  startingRerolls: 0,
  /**
   * Quand tout est au max : chaque choix est tiré au hasard parmi ces sortes (chances relatives).
   * Jamais deux fois le même bonus dans un tirage ; au plus une Bourse.
   */
  endChoiceWeights: { stat: 50, potion: 35, coins: 15 },
};
