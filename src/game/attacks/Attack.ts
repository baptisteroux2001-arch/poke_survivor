import { ATTACKS, type AttackDef, type AttackId, type AttackParams, type AttackStats } from '../../config/augments.config';
import { TYPES } from '../../config/types.config';
import type { GameScene } from '../../scenes/GameScene';
import type { Enemy } from '../Enemy';
import { computeAttackStats, effectiveStats } from './attackStats';
import { attackSound } from '../../audio/attackSfx';
import { isEvolvedAttack } from '../upgrades';

export interface HitOptions {
  /** Multiplicateur de dégâts de ce coup. */
  mult?: number;
  /** Multiplicateur de recul. */
  knockMult?: number;
  /** Pas de statut (ex. dégâts répétés d'un objet accroché). */
  noStatus?: boolean;
  /** Affiche un petit nombre (dégâts répétés). */
  small?: boolean;
}

/**
 * Base de toutes les attaques automatiques. Une sous-classe par comportement
 * (voir behaviors/) : elle implémente `trigger()` (déclenchement à chaque recharge)
 * et/ou `tick()` (mise à jour à chaque frame).
 */
export abstract class Attack {
  level = 1;
  protected base: AttackStats;
  /** Temps restant avant le prochain déclenchement (ms). */
  protected timer = 250;
  /** Dernier coup porté à chaque ennemi (uid → horloge en ms), pour les zones persistantes. */
  private lastHit = new Map<number, number>();

  constructor(
    protected readonly game: GameScene,
    readonly id: AttackId,
  ) {
    this.base = computeAttackStats(id, 1);
  }

  get def(): AttackDef {
    return ATTACKS[this.id];
  }

  get params(): AttackParams {
    return this.def.params;
  }

  /** Stats actuelles, bonus du joueur compris. */
  get stats(): AttackStats {
    return effectiveStats(this.base, this.game.player.stats);
  }

  levelUp(): void {
    this.level++;
    this.base = computeAttackStats(this.id, this.level);
  }

  update(deltaMs: number): void {
    this.tick(deltaMs / 1000);
    this.timer -= deltaMs;
    if (this.timer > 0) return;
    // Si l'attaque n'a rien pu faire (aucune cible), on réessaie bientôt.
    const done = this.trigger();
    if (done) this.sound();
    // Griffe Éclair : chance de se déclencher une seconde fois
    if (done && Math.random() < this.game.player.stats.doubleCastChance) this.trigger();
    this.timer = done ? this.nextDelay() : 150;
  }

  /** Son du déclenchement (les auras permanentes, sans onde, n'en font pas). */
  protected sound(): void {
    const d = this.def;
    if (d.behavior === 'aura' && !this.params.pulse) return;
    attackSound(this.id, d.type, d.behavior, isEvolvedAttack(this.id));
  }

  /** Délai avant le déclenchement suivant (ms). */
  protected nextDelay(): number {
    return this.stats.cooldown;
  }

  /** Couleur des effets de l'attaque (celle du type, sauf couleur propre). */
  get color(): number {
    return this.def.params.fxColor ?? TYPES[this.def.type].color;
  }

  /** Direction du regard du joueur (radians). */
  protected facing(): number {
    const p = this.game.player;
    return Math.atan2(p.facingY, p.facingX);
  }

  /** Direction de l'ennemi le plus proche à portée (radians), sinon celle du regard du joueur. */
  protected aim(range: number): number {
    const p = this.game.player;
    const t = this.game.nearestEnemy(p.x, p.y, range);
    return t ? Math.atan2(t.y - p.y, t.x - p.x) : this.facing();
  }

  /** Déclenchement à chaque fin de recharge. Renvoie false s'il n'a pas eu lieu. */
  protected trigger(): boolean {
    return true;
  }

  /** Mise à jour à chaque frame (dt en secondes). */
  protected tick(_dt: number): void {}

  /** Inflige un coup de cette attaque à un ennemi. `angle` = direction du recul (null : depuis le joueur). */
  hit(e: Enemy, angle: number | null, opts: HitOptions = {}): void {
    this.game.damageEnemy(e, this, angle, opts);
  }

  /** Pour les zones persistantes : true si l'ennemi peut être touché à nouveau (et note le coup). */
  protected ready(e: Enemy, intervalMs: number): boolean {
    const now = this.game.clock;
    const last = this.lastHit.get(e.uid);
    if (last !== undefined && now - last < intervalMs) return false;
    this.lastHit.set(e.uid, now);
    if (this.lastHit.size > 3000) {
      for (const [uid, t] of this.lastHit) if (now - t > 5000) this.lastHit.delete(uid);
    }
    return true;
  }

  /** Nettoie les objets affichés (quand l'attaque évolue ou que la partie s'arrête). */
  destroy(): void {}
}
