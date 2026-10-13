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
