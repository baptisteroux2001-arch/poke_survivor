import type { PokemonId } from './pokemon.config';
import type { TypeId } from './types.config';

export interface EnemyDef {
  hp: number;
  /** Pixels / seconde. */
  speed: number;
  /** Dégâts au contact. */
  damage: number;
  /** XP de la gemme lâchée. */
  xp: number;
  /** Taille (multiplie GAME.sprites.enemyScale). */
  size: number;
  /** Recul subi quand on le touche (1 = normal, 0 = aucun). */
  knockback: number;
  /** Types (par défaut : ceux du Pokémon dans pokemon.config.ts). */
  types?: readonly TypeId[];
}

/**
 * Pokémon sauvages. La clé est l'id du Pokémon (son sprite et ses types viennent de
 * pokemon.config.ts). Qui apparaît sur quelle carte : maps.config.ts.
 */
export const ENEMIES = {
  // Prairie
  roucool: { hp: 10, speed: 80, damage: 5, xp: 1, size: 0.9, knockback: 1.2 },
  magicarpe: { hp: 8, speed: 52, damage: 4, xp: 1, size: 0.85, knockback: 1.3 },
  tentacool: { hp: 18, speed: 55, damage: 7, xp: 2, size: 0.9, knockback: 1 },
  fantominus: { hp: 20, speed: 68, damage: 8, xp: 2, size: 0.9, knockback: 0.8 },
  voltorbe: { hp: 14, speed: 95, damage: 9, xp: 2, size: 1, knockback: 1 },
  machoc: { hp: 30, speed: 45, damage: 10, xp: 3, size: 0.9, knockback: 0.6 },
  racaillou: { hp: 42, speed: 34, damage: 11, xp: 4, size: 1, knockback: 0.4 },
  roucoups: { hp: 26, speed: 92, damage: 9, xp: 3, size: 0.95, knockback: 1 },
  // Désert
  goupix: { hp: 16, speed: 78, damage: 8, xp: 2, size: 0.9, knockback: 1 },
  abra: { hp: 12, speed: 60, damage: 6, xp: 2, size: 0.85, knockback: 1.1 },
  insecateur: { hp: 32, speed: 88, damage: 11, xp: 3, size: 1, knockback: 0.7 },
  kadabra: { hp: 34, speed: 62, damage: 10, xp: 3, size: 1, knockback: 0.8 },
  machopeur: { hp: 58, speed: 50, damage: 14, xp: 5, size: 1.05, knockback: 0.5 },
  // Roche
  minidraco: { hp: 22, speed: 70, damage: 8, xp: 2, size: 0.9, knockback: 0.9 },
  gravalanch: { hp: 72, speed: 32, damage: 15, xp: 6, size: 1.05, knockback: 0.3 },
  spectrum: { hp: 34, speed: 74, damage: 12, xp: 4, size: 1, knockback: 0.7 },
  // Volcan
  salameche: { hp: 18, speed: 70, damage: 8, xp: 2, size: 0.85, knockback: 1 },
  caninos: { hp: 24, speed: 92, damage: 9, xp: 2, size: 0.9, knockback: 1 },
  reptincel: { hp: 40, speed: 74, damage: 13, xp: 4, size: 1, knockback: 0.7 },
  magmar: { hp: 54, speed: 60, damage: 15, xp: 5, size: 1.05, knockback: 0.5 },
  electrode: { hp: 30, speed: 110, damage: 13, xp: 4, size: 1, knockback: 0.8 },

  // Océan
  stari: { hp: 18, speed: 74, damage: 8, xp: 2, size: 0.9, knockback: 1 },
  carapuce: { hp: 20, speed: 62, damage: 8, xp: 2, size: 0.9, knockback: 1 },
  staross: { hp: 36, speed: 86, damage: 12, xp: 4, size: 1, knockback: 0.7 },
  carabaffe: { hp: 46, speed: 64, damage: 13, xp: 4, size: 1, knockback: 0.6 },

  // Centrale
  pikachu: { hp: 16, speed: 84, damage: 8, xp: 2, size: 0.85, knockback: 1 },
  raichu: { hp: 44, speed: 80, damage: 13, xp: 4, size: 1, knockback: 0.7 },
  voltali: { hp: 38, speed: 90, damage: 12, xp: 4, size: 1, knockback: 0.7 },
  elektek: { hp: 56, speed: 62, damage: 15, xp: 5, size: 1.05, knockback: 0.5 },
  // Tour Hantée
  metamorph: { hp: 30, speed: 58, damage: 10, xp: 3, size: 0.9, knockback: 0.9 },
  // Antre des Dragons
  draco: { hp: 48, speed: 70, damage: 14, xp: 5, size: 1, knockback: 0.6 },

  // Générations 1 et 2 : Pokémon sauvages répartis selon les types de chaque monde (maps.config.ts)
  rattata: { hp: 10, speed: 90, damage: 5, xp: 1, size: 0.8, knockback: 1.2 },
  chenipan: { hp: 9, speed: 50, damage: 4, xp: 1, size: 0.8, knockback: 1.3 },
  germignon: { hp: 16, speed: 58, damage: 6, xp: 2, size: 0.85, knockback: 1 },
  fouinette: { hp: 12, speed: 70, damage: 5, xp: 1, size: 0.85, knockback: 1.1 },
  coxy: { hp: 14, speed: 76, damage: 6, xp: 2, size: 0.85, knockback: 1.1 },
  mystherbe: { hp: 18, speed: 50, damage: 7, xp: 2, size: 0.85, knockback: 1 },
  granivol: { hp: 14, speed: 84, damage: 6, xp: 2, size: 0.8, knockback: 1.3 },
  hoothoot: { hp: 20, speed: 72, damage: 7, xp: 2, size: 0.9, knockback: 1 },
  fouinar: { hp: 34, speed: 88, damage: 10, xp: 3, size: 1, knockback: 0.8 },
  noarfang: { hp: 40, speed: 80, damage: 12, xp: 4, size: 1, knockback: 0.7 },
  marill: { hp: 18, speed: 60, damage: 6, xp: 2, size: 0.85, knockback: 1 },
  kaiminus: { hp: 18, speed: 66, damage: 8, xp: 2, size: 0.85, knockback: 1 },
  loupio: { hp: 22, speed: 70, damage: 8, xp: 2, size: 0.9, knockback: 1 },
  remoraid: { hp: 16, speed: 80, damage: 8, xp: 2, size: 0.85, knockback: 1.1 },
  qwilfish: { hp: 34, speed: 78, damage: 12, xp: 4, size: 0.95, knockback: 0.8 },
  crocrodil: { hp: 46, speed: 66, damage: 13, xp: 5, size: 1.05, knockback: 0.6 },
  sabelette: { hp: 18, speed: 56, damage: 7, xp: 2, size: 0.85, knockback: 0.9 },
  taupiqueur: { hp: 10, speed: 96, damage: 6, xp: 1, size: 0.75, knockback: 1.2 },
  abo: { hp: 16, speed: 66, damage: 7, xp: 2, size: 0.9, knockback: 1 },
  phanpy: { hp: 26, speed: 50, damage: 8, xp: 2, size: 0.9, knockback: 0.8 },
  mimigal: { hp: 16, speed: 54, damage: 7, xp: 2, size: 0.85, knockback: 1 },
  migalos: { hp: 36, speed: 58, damage: 11, xp: 4, size: 1, knockback: 0.7 },
  debugant: { hp: 26, speed: 64, damage: 9, xp: 3, size: 0.85, knockback: 0.8 },
  sablaireau: { hp: 52, speed: 60, damage: 14, xp: 5, size: 1.05, knockback: 0.5 },
  wattouat: { hp: 16, speed: 56, damage: 7, xp: 2, size: 0.85, knockback: 1 },
  pichu: { hp: 9, speed: 96, damage: 5, xp: 1, size: 0.75, knockback: 1.3 },
  magneti: { hp: 18, speed: 64, damage: 8, xp: 2, size: 0.8, knockback: 0.9 },
  elekid: { hp: 26, speed: 92, damage: 10, xp: 3, size: 0.9, knockback: 0.9 },
  lainergie: { hp: 34, speed: 60, damage: 11, xp: 3, size: 0.95, knockback: 0.8 },
  magneton: { hp: 48, speed: 62, damage: 13, xp: 5, size: 1.05, knockback: 0.5 },
  embrylex: { hp: 26, speed: 46, damage: 9, xp: 3, size: 0.85, knockback: 0.6 },
  onix: { hp: 60, speed: 54, damage: 13, xp: 5, size: 1.2, knockback: 0.3 },
  kabuto: { hp: 22, speed: 58, damage: 8, xp: 2, size: 0.85, knockback: 0.8 },
  amonita: { hp: 24, speed: 44, damage: 8, xp: 2, size: 0.85, knockback: 0.7 },
  simularbre: { hp: 44, speed: 40, damage: 12, xp: 4, size: 1, knockback: 0.4 },
  caratroc: { hp: 50, speed: 30, damage: 9, xp: 4, size: 0.9, knockback: 0.2 },
  ymphect: { hp: 64, speed: 52, damage: 14, xp: 6, size: 1, knockback: 0.3 },
  hericendre: { hp: 16, speed: 78, damage: 7, xp: 2, size: 0.85, knockback: 1 },
  limagma: { hp: 20, speed: 40, damage: 8, xp: 2, size: 0.9, knockback: 0.8 },
  ponyta: { hp: 24, speed: 100, damage: 9, xp: 3, size: 1, knockback: 0.9 },
  malosse: { hp: 24, speed: 88, damage: 9, xp: 3, size: 0.9, knockback: 0.9 },
  magby: { hp: 24, speed: 80, damage: 9, xp: 3, size: 0.85, knockback: 0.9 },
  feurisson: { hp: 40, speed: 82, damage: 12, xp: 4, size: 1, knockback: 0.7 },
  volcaropod: { hp: 56, speed: 36, damage: 13, xp: 5, size: 1, knockback: 0.3 },
  natu: { hp: 14, speed: 76, damage: 6, xp: 2, size: 0.8, knockback: 1.1 },
  cornebre: { hp: 24, speed: 90, damage: 9, xp: 3, size: 0.9, knockback: 0.9 },
  feuforeve: { hp: 28, speed: 74, damage: 10, xp: 3, size: 0.95, knockback: 0.8 },
  zarbi: { hp: 22, speed: 56, damage: 9, xp: 3, size: 0.8, knockback: 0.9 },
  soporifik: { hp: 26, speed: 52, damage: 9, xp: 3, size: 0.95, knockback: 0.8 },
  qulbutoke: { hp: 70, speed: 40, damage: 11, xp: 5, size: 1.05, knockback: 0.3 },
  girafarig: { hp: 44, speed: 76, damage: 13, xp: 5, size: 1.05, knockback: 0.6 },
  hypotrempe: { hp: 14, speed: 72, damage: 7, xp: 2, size: 0.8, knockback: 1.1 },
  hypocean: { hp: 34, speed: 78, damage: 11, xp: 4, size: 0.95, knockback: 0.8 },
  farfuret: { hp: 36, speed: 104, damage: 12, xp: 4, size: 0.95, knockback: 0.8 },
  hyporoi: { hp: 66, speed: 74, damage: 15, xp: 6, size: 1.1, knockback: 0.4 },
  // Génération 3 (Hoenn)
  zigzaton: { hp: 11, speed: 80, damage: 5, xp: 1, size: 0.8, knockback: 1.2 },
  chenipotte: { hp: 9, speed: 48, damage: 4, xp: 1, size: 0.8, knockback: 1.3 },
  nirondelle: { hp: 12, speed: 96, damage: 6, xp: 1, size: 0.8, knockback: 1.2 },
  lineon: { hp: 36, speed: 100, damage: 10, xp: 3, size: 1, knockback: 0.8 },
  gobou: { hp: 18, speed: 58, damage: 7, xp: 2, size: 0.85, knockback: 1 },
  goelise: { hp: 12, speed: 90, damage: 6, xp: 1, size: 0.85, knockback: 1.2 },
  nenupiot: { hp: 14, speed: 48, damage: 6, xp: 2, size: 0.8, knockback: 1.1 },
  obalie: { hp: 22, speed: 50, damage: 7, xp: 2, size: 0.9, knockback: 0.9 },
  carvanha: { hp: 22, speed: 92, damage: 10, xp: 3, size: 0.9, knockback: 1 },
  wailmer: { hp: 60, speed: 48, damage: 12, xp: 5, size: 1.2, knockback: 0.3 },
  kraknoix: { hp: 18, speed: 40, damage: 8, xp: 2, size: 0.85, knockback: 0.8 },
  makuhita: { hp: 24, speed: 50, damage: 8, xp: 2, size: 0.9, knockback: 0.7 },
  cacnea: { hp: 18, speed: 50, damage: 8, xp: 2, size: 0.85, knockback: 0.9 },
  balbuto: { hp: 18, speed: 60, damage: 7, xp: 2, size: 0.8, knockback: 0.9 },
  vibrava: { hp: 40, speed: 86, damage: 12, xp: 4, size: 1, knockback: 0.7 },
  dynavolt: { hp: 14, speed: 86, damage: 6, xp: 2, size: 0.85, knockback: 1.1 },
  posipi: { hp: 18, speed: 94, damage: 7, xp: 2, size: 0.8, knockback: 1.1 },
  negapi: { hp: 18, speed: 94, damage: 7, xp: 2, size: 0.8, knockback: 1.1 },
  galekid: { hp: 24, speed: 42, damage: 8, xp: 2, size: 0.85, knockback: 0.5 },
  elecsprint: { hp: 44, speed: 100, damage: 13, xp: 5, size: 1.05, knockback: 0.6 },
  tarinor: { hp: 40, speed: 34, damage: 9, xp: 3, size: 0.95, knockback: 0.3 },
  lilia: { hp: 24, speed: 40, damage: 8, xp: 3, size: 0.85, knockback: 0.6 },
  anorith: { hp: 24, speed: 70, damage: 10, xp: 3, size: 0.85, knockback: 0.8 },
  solaroc: { hp: 44, speed: 70, damage: 12, xp: 4, size: 1, knockback: 0.5 },
  poussifeu: { hp: 15, speed: 66, damage: 7, xp: 2, size: 0.85, knockback: 1 },
  chamallot: { hp: 20, speed: 44, damage: 7, xp: 2, size: 0.9, knockback: 0.8 },
  galifeu: { hp: 36, speed: 76, damage: 11, xp: 4, size: 1, knockback: 0.7 },
  chartor: { hp: 54, speed: 30, damage: 12, xp: 5, size: 1.05, knockback: 0.3 },
  polichombr: { hp: 14, speed: 66, damage: 7, xp: 2, size: 0.85, knockback: 1 },
  skelenox: { hp: 16, speed: 50, damage: 7, xp: 2, size: 0.85, knockback: 0.9 },
  tenefix: { hp: 28, speed: 66, damage: 10, xp: 3, size: 0.85, knockback: 0.8 },
  spoink: { hp: 16, speed: 80, damage: 6, xp: 2, size: 0.8, knockback: 1.2 },
  branette: { hp: 40, speed: 70, damage: 13, xp: 4, size: 1, knockback: 0.7 },
  draby: { hp: 22, speed: 60, damage: 9, xp: 3, size: 0.9, knockback: 0.8 },
  tylton: { hp: 14, speed: 72, damage: 6, xp: 2, size: 0.85, knockback: 1.1 },
  drackhaus: { hp: 50, speed: 40, damage: 12, xp: 5, size: 1, knockback: 0.3 },
  // Mini-boss et boss : PV et dégâts viennent de BOSSES (waves.config.ts), ici seulement vitesse, taille et recul.
  roucarnage: { hp: 1, speed: 72, damage: 1, xp: 0, size: 1, knockback: 1 },
  tentacruel: { hp: 1, speed: 60, damage: 1, xp: 0, size: 1, knockback: 1 },
  ronflex: { hp: 1, speed: 46, damage: 1, xp: 0, size: 1, knockback: 1 },
  florizarre: { hp: 1, speed: 50, damage: 1, xp: 0, size: 1, knockback: 1 },
  feunard: { hp: 1, speed: 76, damage: 1, xp: 0, size: 1, knockback: 1 },
  alakazam: { hp: 1, speed: 58, damage: 1, xp: 0, size: 1, knockback: 1 },
  dracolosse: { hp: 1, speed: 60, damage: 1, xp: 0, size: 1, knockback: 1 },
  ptera: { hp: 60, speed: 88, damage: 15, xp: 6, size: 1.05, knockback: 0.5 },
  mackogneur: { hp: 1, speed: 56, damage: 1, xp: 0, size: 1, knockback: 1 },
  grolem: { hp: 1, speed: 42, damage: 1, xp: 0, size: 1, knockback: 1 },
  ectoplasma: { hp: 1, speed: 62, damage: 1, xp: 0, size: 1, knockback: 1 },
  arcanin: { hp: 1, speed: 80, damage: 1, xp: 0, size: 1, knockback: 1 },
  dracaufeu: { hp: 1, speed: 62, damage: 1, xp: 0, size: 1, knockback: 1 },
  // Boss des étapes de l'Aventure seulement
  bulbizarre: { hp: 1, speed: 60, damage: 1, xp: 0, size: 1, knockback: 1 },
  herbizarre: { hp: 1, speed: 58, damage: 1, xp: 0, size: 1, knockback: 1 },
  leveinard: { hp: 1, speed: 54, damage: 1, xp: 0, size: 1, knockback: 1 },
  evoli: { hp: 1, speed: 78, damage: 1, xp: 0, size: 1, knockback: 1 },
  pyroli: { hp: 1, speed: 70, damage: 1, xp: 0, size: 1, knockback: 1 },
  sulfura: { hp: 1, speed: 64, damage: 1, xp: 0, size: 1, knockback: 1 },
  aquali: { hp: 1, speed: 70, damage: 1, xp: 0, size: 1, knockback: 1 },
  lokhlass: { hp: 1, speed: 54, damage: 1, xp: 0, size: 1, knockback: 1 },
  leviator: { hp: 1, speed: 66, damage: 1, xp: 0, size: 1, knockback: 1 },
  tortank: { hp: 1, speed: 48, damage: 1, xp: 0, size: 1, knockback: 1 },
  electhor: { hp: 1, speed: 72, damage: 1, xp: 0, size: 1, knockback: 1 },
  artikodin: { hp: 1, speed: 66, damage: 1, xp: 0, size: 1, knockback: 1 },
  mewtwo: { hp: 1, speed: 70, damage: 1, xp: 0, size: 1, knockback: 1 },
  mew: { hp: 1, speed: 78, damage: 1, xp: 0, size: 1, knockback: 1 },
} as const satisfies Partial<Record<PokemonId, EnemyDef>>;

export type EnemyId = keyof typeof ENEMIES;

export function getEnemy(id: EnemyId): EnemyDef {
  return ENEMIES[id];
}
