import type { FxKey } from '../gfx/fx';
import type { BossKit } from './bossKits.config';
import type { EnemyId } from './enemies.config';

/**
 * Boss de la Ligue : gardes (manche 10), membres du Conseil 4 et Maîtres (manche 20). Chacun a son attaque de contact, son
 * attaque de zone, son décor d'impact et son attaque signature, qui lui sert d'attaque ultime.
 *
 * Une signature est une suite de gestes (`Beat`) lancés à des moments précis (`at`, en ms après la charge). Elle dépend de la
 * puissance : 1 garde, 2 Conseil 4, 3 Maître, 4 Maître en phase 2. Le jeu (game/BossMoves.ts) raccourcit de lui-même les
 * rayons et les distances si le Pokémon du joueur est lent : tout doit rester esquivable.
 */
export type LeaguePower = 1 | 2 | 3 | 4;

/** Dessin des impacts au sol (public/sprites/fx/). */
export type ImpactLook = Extract<FxKey, 'fx_blaze' | 'fx_geyser' | 'fx_spike' | 'fx_crystal' | 'fx_shade' | 'fx_star' | 'fx_foliage' | 'fx_gale' | 'fx_thunder'>;

/** Projectiles (gfx/attackFx.ts). */
export type ShotShape = 'orb' | 'bubble' | 'leaf' | 'blade' | 'star' | 'crescent' | 'rock' | 'wisp' | 'dart' | 'gust';

export type Beat = { at: number } & (
  /** Impacts l'un après l'autre là où va le joueur ; `fall` : un météore tombe du ciel ; `big` : le dernier est énorme. */
  | { do: 'strike'; n: number; every: number; r: number; delay?: number; fall?: boolean; big?: boolean }
  /** Impacts au hasard autour du joueur. */
  | { do: 'rain'; n: number; every: number; r: number; spread: number; fall?: boolean; rainbow?: boolean }
  /** Bras d'impacts qui partent du boss en étoile (ou en éventail vers le joueur), puis tournent un peu (`twist`). */
  | { do: 'burst'; arms: number; len: number; twist?: number; fan?: number }
  /** Anneaux d'impacts qui se referment sur le joueur, avec une sortie. */
  | { do: 'cage'; rings: number[] }
  /**
   * Rayons annoncés par une bande rouge. aim : vers le joueur, l'un après l'autre ; fan : éventail, puis éventail décalé ;
   * star : tout autour du boss, puis décalés ; cross : croix sur le joueur ; rift : depuis des failles autour du joueur ;
   * slash : entailles qui traversent le joueur ; vee : V qui encadre le joueur, puis coup au milieu.
   */
  | { do: 'lanes'; kind: 'aim' | 'fan' | 'star' | 'cross' | 'rift' | 'slash' | 'vee'; n: number; every: number; w: number; delay?: number }
  /** Spirale de projectiles (`both` : un bras sur deux tourne à l'envers). */
  | { do: 'spiral'; arms: number; shots: number; every: number; speed: number; both?: boolean }
  /** Ondes de projectiles en cercle ; `curve` : ils tournent en s'éloignant. */
  | { do: 'nova'; n: number; waves: number; every: number; speed: number; curve?: number }
  /** Projectiles qui s'arrêtent en l'air, puis repartent un à un vers le joueur. */
  | { do: 'freeze'; n: number; speed: number }
  /** Cercles de projectiles qui se referment sur le joueur, avec une sortie. */
  | { do: 'converge'; n: number; waves: number; every: number }
  /** Ondes de choc avec une brèche. */
  | { do: 'waves'; n: number }
  /** Trombes qui poursuivent le joueur. */
  | { do: 'tornado'; n: number }
  /** Orbes à tête chercheuse. */
  | { do: 'orbs'; n: number }
  /** Raz-de-marée qui traverse l'écran, avec un passage. */
  | { do: 'tide'; n: number; every: number }
  /** Flaques qui restent au sol quelques secondes. */
  | { do: 'pools'; n: number; r: number }
  /** Trous noirs qui aspirent le joueur (toujours moins vite qu'il ne court). */
  | { do: 'holes'; n: number }
  /** Le boss s'envole (ou disparaît : `ghost`), suit le joueur et s'écrase ; `nova` : projectiles à chaque chute. */
  | { do: 'dive'; n: number; ghost?: boolean; nova?: number }
);

export interface LeagueBossDef {
  /** Nom de l'attaque signature. */
  name: string;
  look: ImpactLook;
  shape: ShotShape;
  color: number;
  /** Couleur secondaire (aura de la phase 2, liserés). */
  accent: number;
  kit: BossKit;
  beats: (p: LeaguePower) => Beat[];
}

const def = (name: string, look: ImpactLook, shape: ShotShape, color: number, accent: number, contact: BossKit['contact'], zone: BossKit['zone'], beats: LeagueBossDef['beats']): LeagueBossDef => ({ name, look, shape, color, accent, kit: { contact, zone }, beats });

/** Seulement à partir d'une puissance. */
const from = (p: LeaguePower, min: LeaguePower, ...beats: Beat[]): Beat[] => (p >= min ? beats : []);

export const LEAGUE_BOSSES: Partial<Record<EnemyId, LeagueBossDef>> = {
  // ---------------------------------------------------------------- Kanto
  lokhlass: def('Laser Glace', 'fx_crystal', 'dart', 0x7ad8f0, 0xffffff, 'spin', 'ring', () => [{ at: 0, do: 'lanes', kind: 'aim', n: 2, every: 900, w: 46 }]),
  artikodin: def('Blizzard', 'fx_crystal', 'dart', 0x8ae4ff, 0xffffff, 'leap', 'rain', () => [
    { at: 0, do: 'spiral', arms: 3, shots: 18, every: 125, speed: 150 },
    { at: 500, do: 'rain', n: 9, every: 210, r: 34, spread: 175 },
  ]),
  elektek: def('Poing Éclair', 'fx_thunder', 'star', 0xf8d030, 0xffffff, 'charge', 'cross', () => [{ at: 0, do: 'strike', n: 4, every: 430, r: 44 }]),
  electhor: def('Fatal-Foudre', 'fx_thunder', 'star', 0xffd83a, 0xffffff, 'leap', 'nova', () => [
    { at: 0, do: 'cage', rings: [215, 130] },
    { at: 1500, do: 'burst', arms: 6, len: 7 },
    { at: 2300, do: 'strike', n: 2, every: 450, r: 50 },
  ]),
  arcanin: def('Boutefeu', 'fx_blaze', 'wisp', 0xff8a30, 0xffe066, 'charge', 'circles', () => [
    { at: 0, do: 'lanes', kind: 'aim', n: 1, every: 900, w: 56 },
    { at: 800, do: 'strike', n: 2, every: 450, r: 46 },
  ]),
  sulfura: def('Danse du Feu', 'fx_blaze', 'wisp', 0xff7a22, 0xffd54a, 'leap', 'nova', () => [
    { at: 0, do: 'pools', n: 3, r: 44 },
    { at: 500, do: 'spiral', arms: 4, shots: 18, every: 130, speed: 145, both: true },
  ]),
  alakazam: def('Psyko', 'fx_star', 'orb', 0xf070c0, 0xffe066, 'charge', 'cross', () => [{ at: 0, do: 'converge', n: 16, waves: 1, every: 0 }]),
  mewtwo: def('Frappe Psy', 'fx_star', 'orb', 0xb06cf4, 0xf0d8ff, 'charge', 'nova', () => [
    { at: 0, do: 'converge', n: 18, waves: 2, every: 1250 },
    { at: 2500, do: 'freeze', n: 14, speed: 235 },
  ]),
  dracolosse: def('Draco-Météore', 'fx_blaze', 'orb', 0xff9a3a, 0x8a60ff, 'charge', 'line', () => [{ at: 0, do: 'strike', n: 5, every: 380, r: 50, fall: true }]),
  mew: def('Supernova Originelle', 'fx_star', 'star', 0xff8ad0, 0x8ae8ff, 'leap', 'rain', (p) => [
    { at: 0, do: 'nova', n: 16, waves: 3, every: 420, speed: 135, curve: 0.5 },
    { at: 1500, do: 'waves', n: p === 4 ? 3 : 2 },
    ...from(p, 4, { at: 700, do: 'orbs', n: 4 }),
    { at: p === 4 ? 4500 : 3500, do: 'strike', n: 1, every: 0, r: 60, big: true },
  ]),

  // ---------------------------------------------------------------- Johto
  pharamp: def('Élecanon', 'fx_thunder', 'star', 0xffe04a, 0xff6a5a, 'charge', 'nova', () => [
    { at: 0, do: 'lanes', kind: 'aim', n: 1, every: 0, w: 72, delay: 1150 },
    { at: 1000, do: 'strike', n: 2, every: 420, r: 42 },
  ]),
  raikou: def('Éclair Fou', 'fx_thunder', 'star', 0xffdc3c, 0x9ad0ff, 'charge', 'cross', () => [
    { at: 0, do: 'lanes', kind: 'star', n: 5, every: 950, w: 38 },
    { at: 1900, do: 'strike', n: 4, every: 360, r: 44 },
  ]),
  typhlosion: def('Déflagration', 'fx_blaze', 'wisp', 0xff7430, 0xffe066, 'charge', 'circles', () => [{ at: 0, do: 'burst', arms: 5, len: 7 }]),
  entei: def('Éruption', 'fx_blaze', 'rock', 0xff6420, 0xffc040, 'leap', 'nova', () => [
    { at: 0, do: 'rain', n: 14, every: 150, r: 37, spread: 200, fall: true },
    { at: 1500, do: 'pools', n: 3, r: 46 },
  ]),
  aligatueur: def('Cascade', 'fx_geyser', 'bubble', 0x4a9af4, 0xffffff, 'leap', 'ring', () => [{ at: 0, do: 'tide', n: 1, every: 0 }]),
  suicune: def('Onde Boréale', 'fx_crystal', 'orb', 0x48cfe0, 0xc8a0ff, 'spin', 'ring', () => [
    { at: 0, do: 'lanes', kind: 'fan', n: 5, every: 1000, w: 38 },
    { at: 1900, do: 'nova', n: 18, waves: 2, every: 450, speed: 150, curve: -0.45 },
  ]),
  hyporoi: def('Tourbillon', 'fx_geyser', 'bubble', 0x5aa8f8, 0xffffff, 'spin', 'vortex', () => [{ at: 0, do: 'tornado', n: 2 }]),
  lugia: def('Aéroblast', 'fx_gale', 'gust', 0xb4ccff, 0xffffff, 'leap', 'line', () => [
    { at: 0, do: 'lanes', kind: 'aim', n: 3, every: 780, w: 58 },
    { at: 900, do: 'tornado', n: 2 },
  ]),
  ho_oh: def('Feu Sacré', 'fx_blaze', 'wisp', 0xffa02c, 0x6ae07a, 'leap', 'nova', () => [
    { at: 0, do: 'strike', n: 3, every: 430, r: 48, fall: true },
    { at: 900, do: 'pools', n: 2, r: 42 },
  ]),
  celebi: def('Tempête Verte', 'fx_foliage', 'leaf', 0x86e060, 0xffb0e0, 'leap', 'cage', (p) => [
    { at: 0, do: 'spiral', arms: p === 4 ? 5 : 4, shots: 20, every: 120, speed: 140, both: true },
    ...from(p, 4, { at: 600, do: 'tornado', n: 2 }),
    { at: 2500, do: 'freeze', n: p === 4 ? 20 : 15, speed: 230 },
  ]),

  // ---------------------------------------------------------------- Hoenn
  regice: def('Glaciation', 'fx_crystal', 'dart', 0x9aeaff, 0xffffff, 'leap', 'nova', () => [{ at: 0, do: 'cage', rings: [220, 140] }]),
  registeel: def('Luminocanon', 'fx_star', 'orb', 0xc8d4f0, 0xffffff, 'charge', 'beam', () => [
    { at: 0, do: 'lanes', kind: 'cross', n: 2, every: 850, w: 42 },
    { at: 1700, do: 'lanes', kind: 'aim', n: 2, every: 700, w: 60 },
  ]),
  latios: def('Lumi-Éclat', 'fx_star', 'star', 0x5a94ff, 0xffffff, 'charge', 'line', () => [{ at: 0, do: 'dive', n: 2 }]),
  latias: def("Ball'Brume", 'fx_star', 'orb', 0xff5a80, 0xffffff, 'spin', 'ring', () => [
    { at: 0, do: 'orbs', n: 5 },
    { at: 900, do: 'nova', n: 16, waves: 3, every: 520, speed: 130, curve: 0.6 },
  ]),
  regirock: def('Lame de Roc', 'fx_spike', 'rock', 0xc8a058, 0xffe0a0, 'leap', 'cage', () => [{ at: 0, do: 'burst', arms: 3, len: 8, fan: 0.42 }]),
  groudon: def('Lame Pangéenne', 'fx_spike', 'rock', 0xe8602c, 0xffc040, 'leap', 'cage', () => [
    { at: 0, do: 'burst', arms: 6, len: 8 },
    { at: 900, do: 'burst', arms: 6, len: 8, twist: 0.52 },
    { at: 1900, do: 'pools', n: 3, r: 46 },
  ]),
  kyogre: def('Onde Originelle', 'fx_geyser', 'bubble', 0x3f86f4, 0xff5a5a, 'spin', 'ring', () => [
    { at: 0, do: 'tide', n: 1, every: 0 },
    { at: 900, do: 'strike', n: 2, every: 500, r: 44 },
  ]),
  rayquaza: def('Draco-Ascension', 'fx_gale', 'crescent', 0x52e08c, 0xffe066, 'charge', 'beam', () => [{ at: 0, do: 'dive', n: 3, nova: 12 }]),
  jirachi: def('Carnareket', 'fx_star', 'star', 0xffe27a, 0x8ad8ff, 'leap', 'cross', () => [
    { at: 0, do: 'rain', n: 7, every: 190, r: 34, spread: 170, fall: true },
    { at: 1300, do: 'strike', n: 1, every: 0, r: 56, big: true },
  ]),
  deoxys: def('Psycho Boost', 'fx_star', 'orb', 0xff6a48, 0x40e0d0, 'charge', 'nova', (p) => [
    { at: 0, do: 'spiral', arms: 4, shots: 22, every: 115, speed: 150, both: true },
    { at: 2500, do: 'lanes', kind: 'rift', n: p === 4 ? 5 : 3, every: 480, w: 40 },
    ...from(p, 4, { at: 700, do: 'converge', n: 16, waves: 1, every: 0 }),
  ]),

  // ---------------------------------------------------------------- Sinnoh
  crehelf: def('Extrasenseur', 'fx_star', 'orb', 0xf8d860, 0xff8a9a, 'leap', 'circles', () => [{ at: 0, do: 'lanes', kind: 'cross', n: 2, every: 900, w: 40 }]),
  crefollet: def('Choc Psy', 'fx_star', 'orb', 0xff86cc, 0xffffff, 'leap', 'cross', () => [
    { at: 0, do: 'orbs', n: 4 },
    { at: 900, do: 'converge', n: 17, waves: 2, every: 1250 },
  ]),
  cresselia: def('Danse-Lune', 'fx_star', 'crescent', 0xf4b0ec, 0xffe066, 'spin', 'rain', () => [{ at: 0, do: 'nova', n: 12, waves: 3, every: 480, speed: 125, curve: 0.7 }]),
  darkrai: def('Trou Noir', 'fx_shade', 'wisp', 0x8456d8, 0xff3a5a, 'leap', 'vortex', () => [
    { at: 0, do: 'holes', n: 2 },
    { at: 900, do: 'strike', n: 4, every: 480, r: 42 },
  ]),
  regigigas: def('Presse', 'fx_spike', 'rock', 0xd8ccaa, 0xff5a5a, 'leap', 'circles', () => [{ at: 0, do: 'waves', n: 2 }]),
  heatran: def('Vortex Magma', 'fx_blaze', 'rock', 0xff5a1c, 0xffc040, 'charge', 'nova', () => [
    { at: 0, do: 'cage', rings: [230, 150, 70] },
    { at: 1900, do: 'pools', n: 3, r: 46 },
    { at: 2600, do: 'nova', n: 16, waves: 1, every: 0, speed: 150 },
  ]),
  palkia: def('Spatio-Rift', 'fx_star', 'orb', 0xff86e0, 0xffffff, 'charge', 'line', () => [{ at: 0, do: 'lanes', kind: 'rift', n: 3, every: 560, w: 40 }]),
  dialga: def('Hurle-Temps', 'fx_star', 'orb', 0x58c4ff, 0xffffff, 'charge', 'beam', () => [
    { at: 0, do: 'freeze', n: 18, speed: 240 },
    { at: 2500, do: 'lanes', kind: 'aim', n: 2, every: 850, w: 74, delay: 1100 },
  ]),
  giratina: def('Revenant', 'fx_shade', 'wisp', 0x8a68c8, 0xff4a5a, 'leap', 'vortex', () => [{ at: 0, do: 'dive', n: 2, ghost: true }]),
  arceus: def('Jugement', 'fx_star', 'star', 0xffe9a8, 0x6ae0a0, 'charge', 'cross', (p) => [
    { at: 0, do: 'rain', n: p === 4 ? 20 : 15, every: 150, r: 38, spread: 210, fall: true, rainbow: true },
    { at: 2300, do: 'lanes', kind: 'star', n: 6, every: 950, w: 38 },
    ...from(p, 4, { at: 4300, do: 'waves', n: 2 }),
  ]),

  // ---------------------------------------------------------------- Unys
  cobaltium: def('Lame Sainte', 'fx_star', 'blade', 0x7ab8e8, 0xffd84a, 'charge', 'line', () => [{ at: 0, do: 'lanes', kind: 'slash', n: 3, every: 520, w: 36 }]),
  keldeo: def('Lame Ointe', 'fx_geyser', 'blade', 0x5cc4ff, 0xff6a5a, 'leap', 'ring', () => [
    { at: 0, do: 'lanes', kind: 'slash', n: 5, every: 460, w: 36 },
    { at: 2500, do: 'tide', n: 1, every: 0 },
  ]),
  boreas: def('Typhon Hivernal', 'fx_gale', 'gust', 0xa4dcff, 0xffffff, 'spin', 'line', () => [{ at: 0, do: 'tornado', n: 2 }]),
  demeteros: def('Typhon Pyrosable', 'fx_gale', 'rock', 0xe8a45c, 0xffe0a0, 'leap', 'cage', () => [
    { at: 0, do: 'tornado', n: 3 },
    { at: 1200, do: 'waves', n: 2 },
  ]),
  meloetta: def('Chant Antique', 'fx_star', 'star', 0x2fc48a, 0xff9a6a, 'spin', 'nova', () => [
    { at: 0, do: 'waves', n: 1 },
    { at: 900, do: 'nova', n: 14, waves: 1, every: 0, speed: 135, curve: -0.5 },
  ]),
  victini: def('Coup Victoire', 'fx_blaze', 'wisp', 0xff8a2c, 0xffe066, 'charge', 'cross', () => [
    { at: 0, do: 'lanes', kind: 'vee', n: 2, every: 1700, w: 46 },
    { at: 3000, do: 'strike', n: 2, every: 450, r: 52 },
  ]),
  reshiram: def('Flamme Bleue', 'fx_blaze', 'wisp', 0x3aaeff, 0xffffff, 'charge', 'nova', () => [
    { at: 0, do: 'strike', n: 3, every: 450, r: 50, fall: true },
    { at: 1000, do: 'pools', n: 2, r: 44 },
  ]),
  zekrom: def('Charge Foudre', 'fx_thunder', 'star', 0x54d4ff, 0xffffff, 'charge', 'beam', () => [
    { at: 0, do: 'dive', n: 2 },
    { at: 3700, do: 'burst', arms: 7, len: 7 },
  ]),
  genesect: def('Techno-Buster', 'fx_star', 'orb', 0xc46cf4, 0xff5a7a, 'charge', 'beam', () => [{ at: 0, do: 'lanes', kind: 'fan', n: 3, every: 950, w: 42 }]),
  kyurem: def('Ère Glaciaire', 'fx_crystal', 'dart', 0x92e6ff, 0xffe066, 'leap', 'beam', (p) => [
    { at: 0, do: 'burst', arms: 8, len: 7 },
    { at: 900, do: 'burst', arms: 8, len: 7, twist: 0.39 },
    { at: 1900, do: 'spiral', arms: p === 4 ? 4 : 3, shots: 18, every: 125, speed: 150 },
    ...from(p, 4, { at: 4100, do: 'freeze', n: 18, speed: 240 }),
  ]),
};

export function leagueBoss(id: EnemyId): LeagueBossDef | undefined {
  return LEAGUE_BOSSES[id];
}

/** Phase 2 des Maîtres (à mi-vie) : cadence d'attaque en plus. Les boss de fin de monde gardent la leur. */
export const MASTER_PHASE2 = { tempo: 1.15, worldTempo: 1.25 };
