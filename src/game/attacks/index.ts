import { ATTACKS, type AttackId } from '../../config/attacks.config';
import type { GameScene } from '../../scenes/GameScene';
import type { Attack } from './Attack';
import { ProjectileAttack } from './ProjectileAttack';

/** Crée l'objet d'attaque correspondant au comportement défini en config. */
export function createAttack(game: GameScene, id: AttackId): Attack {
  switch (ATTACKS[id].behavior) {
    case 'projectile':
      return new ProjectileAttack(game, id);
  }
}
