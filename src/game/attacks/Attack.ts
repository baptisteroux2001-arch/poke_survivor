import { ATTACKS, type AttackDef, type AttackId, type AttackStats } from '../../config/attacks.config';
import type { GameScene } from '../../scenes/GameScene';
import { computeAttackStats } from './attackStats';

/** Base de toutes les attaques automatiques. */
export abstract class Attack {
  level = 1;
  protected stats: AttackStats;
  /** Temps restant avant la prochaine salve (ms). */
  protected timer = 300;

  constructor(
    protected readonly game: GameScene,
    readonly id: AttackId,
  ) {
    this.stats = computeAttackStats(id, 1);
  }

  get def(): AttackDef {
    return ATTACKS[this.id];
  }

  levelUp(): void {
    this.level++;
    this.stats = computeAttackStats(this.id, this.level);
  }

  /** Temps de recharge réel, avec les bonus du joueur. */
  protected cooldown(): number {
    return this.stats.cooldown * this.game.player.stats.cooldownMult;
  }

  update(deltaMs: number): void {
    this.timer -= deltaMs;
    if (this.timer > 0) return;
    // Si l'attaque n'a rien pu faire (aucune cible), on réessaie bientôt.
    this.timer = this.trigger() ? this.cooldown() : 120;
  }

  /** Déclenche l'attaque. Renvoie false si elle n'a pas pu être lancée. */
  protected abstract trigger(): boolean;
}
