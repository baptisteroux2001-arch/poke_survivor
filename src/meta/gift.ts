import { XMAS_GIFT } from '../config/gift.config';
import { grant, type Granted } from './missions';
import { save } from './save';

/** Le cadeau de Noël est-il à prendre (bonnes dates, pas encore ouvert par ce joueur) ? */
export function giftAvailable(now: Date = new Date()): boolean {
  return now >= XMAS_GIFT.from && now < XMAS_GIFT.until && !save.data.gifts?.includes(XMAS_GIFT.id);
}

/**
 * Ouvre le cadeau : une seule fois par joueur. Il ne fait avancer aucune mission : ses pièces ne comptent pas
 * dans les pièces gagnées, son booster dans les cartes ouvertes, ses niveaux gratuits dans les niveaux d'entraînement montés.
 */
export function claimGift(now: Date = new Date()): Granted[] {
  if (!giftAvailable(now)) return [];
  const D = save.data;
  const earned = D.stats.coinsEarned;
  D.gifts = [...(D.gifts ?? []), XMAS_GIFT.id];
  const count = (kind: 'booster' | 'training') => XMAS_GIFT.rewards.reduce((n, r) => n + (r.kind === kind ? r.n : 0), 0);
  D.giftLeft = { booster: count('booster'), training: count('training') };
  const got = grant(XMAS_GIFT.rewards);
  D.stats.coinsEarned = earned;
  save.write();
  return got;
}

/** Booster Secret ouvert ou niveau gratuit utilisé : vrai s'il vient du cadeau (utilisé en premier), donc à ne pas compter. */
export function useGiftPart(kind: 'booster' | 'training'): boolean {
  const left = save.data.giftLeft;
  if (!left?.[kind]) return false;
  left[kind] -= 1;
  return true;
}
