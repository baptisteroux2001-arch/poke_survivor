import type { Reward } from './missions.config';

/** Cadeau de Noël : un par joueur, posé à côté de son Pokémon sur l'écran d'accueil pendant les fêtes. */
export const XMAS_GIFT = {
  /** Marque dans la sauvegarde : le cadeau d'une autre année aura un autre nom. */
  id: 'noel-2026',
  /** Du 24 décembre au 10 janvier compris (heure de l'appareil ; mois de 0 à 11). */
  from: new Date(2026, 11, 24),
  until: new Date(2027, 0, 11),
  rewards: [
    { kind: 'coins', n: 5000 },
    { kind: 'booster', id: 'secret', n: 1 },
    { kind: 'training', n: 3 },
    { kind: 'xp', n: 1000 },
    { kind: 'candy', n: 10 },
  ] as Reward[],
};
