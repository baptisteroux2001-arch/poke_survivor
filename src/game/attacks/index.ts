import { getAttack, type AttackId } from '../../config/augments.config';
import type { GameScene } from '../../scenes/GameScene';
import type { Attack } from './Attack';
import { AuraAttack } from './behaviors/AuraAttack';
import { BeamAttack } from './behaviors/BeamAttack';
import { ChainAttack } from './behaviors/ChainAttack';
import { ConeAttack } from './behaviors/ConeAttack';
import { FlameAttack } from './behaviors/FlameAttack';
import { MineAttack } from './behaviors/MineAttack';
import { OrbitalAttack } from './behaviors/OrbitalAttack';
import { ShotAttack } from './behaviors/ShotAttack';
import { StrikeAttack } from './behaviors/StrikeAttack';
import { TrailAttack } from './behaviors/TrailAttack';
import { WaveAttack } from './behaviors/WaveAttack';

/** Crée l'objet d'attaque correspondant au comportement défini en config. */
export function createAttack(game: GameScene, id: AttackId): Attack {
  switch (getAttack(id).behavior) {
    case 'projectile':
    case 'homing':
    case 'boomerang':
    case 'bounce':
      return new ShotAttack(game, id);
    case 'orbital':
      return new OrbitalAttack(game, id);
    case 'chain':
      return new ChainAttack(game, id);
    case 'strike':
      return new StrikeAttack(game, id);
    case 'aura':
      return new AuraAttack(game, id);
    case 'trail':
      return new TrailAttack(game, id);
    case 'cone':
      return new ConeAttack(game, id);
    case 'beam':
      return getAttack(id).params.flame ? new FlameAttack(game, id) : new BeamAttack(game, id);
    case 'wave':
      return new WaveAttack(game, id);
    case 'mine':
      return new MineAttack(game, id);
  }
}
