import type { BossKit, BossSignature, BossUltimate } from '../config/bossKits.config';
import Phaser from 'phaser';
import { STATUS, type StatusId } from '../config/augments.config';
import { getEnemy, type EnemyDef, type EnemyId } from '../config/enemies.config';
import { GAME } from '../config/game.config';
import { POKEMON } from '../config/pokemon.config';
import type { TypeId } from '../config/types.config';
import { creatureKey, facesLeft, sizeCreature } from '../gfx/textures';
import { outlineMargin } from '../gfx/outline';

let nextUid = 1;

interface Dot {
  until: number;
  dps: number;
}

export type EnemyRank = 'normal' | 'micro' | 'mini' | 'boss' | 'champion';

/**
 * Comportement d'un mini-boss / boss : il poursuit le joueur et lance ses attaques à tour de rôle.
 * - corps à corps : visée + charge (« aim », « dash ») ou élan sur place (« windup »), puis frappe ;
 * - zone n°1 : cercles au sol qui explosent (« cast ») ;
 * - zone n°2 (boss) : onde de projectiles (« nova »).
 */
export interface BossBrain {
  phase: 'chase' | 'aim' | 'dash' | 'windup' | 'cast' | 'nova' | 'line' | 'leap' | 'spin' | 'beam' | 'vortex' | 'ultimate' | 'signature';
  /** Temps restant dans la phase (ms). */
  t: number;
  nextMelee: number;
  nextZone: number;
  nextNova: number;
  nextLine: number;
  /** Attaque ultime (champions). */
  nextUltimate: number;
  ultimate?: BossUltimate;
  /** Attaque signature (boss de l'Aventure) et sa puissance ; phase 2 à mi-vie (boss de fin de monde). */
  nextSignature: number;
  signature?: BossSignature;
  sigLevel: number;
  enrage: boolean;
  enraged: boolean;
  /** Rayon / siphon en cours : version ultime (deux rayons, siphon géant). */
  ult: boolean;
  /** Rayon : direction au centre du balayage. Siphon : temps avant la prochaine brûlure du cœur. */
  ba: number;
  vt: number;
  /** Attaques de zone plus fournies (rang + difficulté). */
  zoneBonus: number;
  /** Charges restantes dans l'enchaînement en cours. */
  combo: number;
  dirX: number;
  dirY: number;
  /** Attaques propres au boss (boss des étapes de l'Aventure) ; sinon, celles de son rang. */
  kit?: BossKit;
  /** Bond : départ, arrivée, taille au sol. */
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  baseScale: number;
  /** Élan sur place : rayon de la frappe (assez petit pour qu'on ait le temps d'en sortir). */
  sr: number;
  /** Rayon : angle balayé (plus étroit quand le joueur est loin, pour qu'il ait le temps d'en sortir). */
  bs: number;
}

/** Ordre de priorité des teintes quand plusieurs statuts sont actifs. */
const TINT_ORDER: StatusId[] = ['gel', 'paralysie', 'brulure', 'poison', 'ralentissement', 'peur'];

export class Enemy extends Phaser.GameObjects.Sprite {
  /** Identifiant unique de cette apparition (les objets sont recyclés). */
  uid = 0;
  enemyId: EnemyId = 'roucool';
  def: EnemyDef = getEnemy('roucool');
  types: readonly TypeId[] = ['normal'];
  boss = false;
  rank: EnemyRank = 'normal';
  /** Pokémon sauvage shiny (1 sur 4096) et son scintillement. */
  shiny = false;
  shinyFx?: Phaser.Time.TimerEvent;
  brain: BossBrain | null = null;
  /** Titre affiché à l'arrivée (« BOSS FINAL ») ; sinon celui du rang. */
  title: string | undefined = undefined;
  /** XP de la gemme lâchée. */
  xp = 1;
  /** L'image regarde vers la gauche. */
  facesLeft = false;
  hp = 0;
  maxHp = 0;
  damage = 0;
  speed = 0;
  /** Boss : cadence d'attaque (1 = normale, 1.3 = attaques 30 % plus fréquentes). */
  tempo = 1;
  radius = 10;
  /** Épaisseur du contour à l'écran (pixels). */
  margin = 0;
  kbx = 0;
  kby = 0;
  /** Temps restant du flash blanc (s). */
  flash = 0;
  /** Phase de l'animation de marche. */
  wobble = 0;

  // Statuts (temps en ms sur l'horloge de la partie)
  burn: Dot | null = null;
  poison: Dot[] = [];
  slowUntil = 0;
  slowAmount = 0;
  freezeUntil = 0;
  paraUntil = 0;
  paraNextCheck = 0;
  paraStopUntil = 0;
  fearUntil = 0;
  dotTimer = 0;
  private tintKey: StatusId | 'none' | '' = '';

  /** `texture` : version contournée du sprite propre à la carte (voir gfx/outline.ts). */
  spawn(id: EnemyId, x: number, y: number, hpMult: number, damageMult: number, texture?: string, speedMult = 1): this {
    this.uid = nextUid++;
    this.enemyId = id;
    this.def = getEnemy(id);
    this.types = this.def.types ?? POKEMON[id].types;
    this.boss = false;
    this.shiny = false;
    this.shinyFx?.remove();
    this.shinyFx = undefined;
    this.rank = 'normal';
    this.brain = null;
    this.xp = this.def.xp;
    this.maxHp = Math.max(1, Math.round(this.def.hp * hpMult));
    this.hp = this.maxHp;
    this.damage = Math.max(1, Math.round(this.def.damage * damageMult));
    this.speed = this.def.speed * speedMult * Phaser.Math.FloatBetween(0.9, 1.1);
    this.tempo = 1;
    this.facesLeft = facesLeft(id);
    this.kbx = this.kby = 0;
    this.flash = 0;
    this.wobble = Math.random() * Math.PI * 2;
    this.burn = null;
    this.poison = [];
    this.slowUntil = this.freezeUntil = this.paraUntil = this.paraNextCheck = this.paraStopUntil = this.fearUntil = 0;
    this.dotTimer = 0;
    this.tintKey = '';
    const key = texture ?? creatureKey(id);
    this.setTexture(key);
    sizeCreature(this, id, { enemy: true, scale: this.def.size, placeholderSize: GAME.creatureSize });
    // le contour ne compte pas dans la zone de contact
    this.margin = (outlineMargin.get(key) ?? 0) * this.scaleX;
    this.radius = Math.max(8, (Math.min(this.displayWidth, this.displayHeight) - this.margin * 2) * 0.38);
    this.setPosition(x, y).setActive(true).setVisible(true).setAlpha(1).setAngle(0);
    this.refreshTint(0);
    return this;
  }

  /** Transforme l'ennemi qui vient d'apparaître en mini-boss ou boss. */
  makeBoss(rank: Exclude<EnemyRank, 'normal'>, hp: number, damage: number, sizeMult: number, speedMult: number, xp: number, now: number, r: { meleeEveryMs: number; zoneEveryMs: number; novaEveryMs: number; lineEveryMs?: number; ultimateEveryMs?: number }, tempo = 1): this {
    this.boss = true;
    this.rank = rank;
    this.maxHp = this.hp = Math.max(1, Math.round(hp));
    this.damage = Math.max(1, Math.round(damage));
    this.speed = this.def.speed * speedMult;
    this.tempo = tempo;
    this.xp = xp;
    this.setScale(this.scaleX * sizeMult);
    this.margin *= sizeMult;
    this.radius = Math.max(14, (Math.min(this.displayWidth, this.displayHeight) - this.margin * 2) * 0.36);
    this.brain = {
      phase: 'chase',
      t: 0,
      nextMelee: now + (r.meleeEveryMs * 0.5) / tempo,
      nextZone: r.zoneEveryMs > 0 ? now + (r.zoneEveryMs * 0.45) / tempo : Infinity,
      nextNova: r.novaEveryMs > 0 ? now + (r.novaEveryMs * 0.8) / tempo : Infinity,
      nextLine: r.lineEveryMs ? now + (r.lineEveryMs * 0.7) / tempo : Infinity,
      nextUltimate: r.ultimateEveryMs ? now + (r.ultimateEveryMs * 0.6) / tempo : Infinity,
      nextSignature: Infinity,
      sigLevel: 0,
      enrage: false,
      enraged: false,
      ult: false,
      ba: 0,
      vt: 0,
      zoneBonus: 0,
      combo: 0,
      dirX: 1,
      dirY: 0,
      sx: 0,
      sy: 0,
      tx: 0,
      ty: 0,
      baseScale: this.scaleX,
      sr: 0,
      bs: 0,
    };
    this.title = undefined;
    this.tintKey = '';
    this.refreshTint(now);
    return this;
  }

  kill(): void {
    this.setActive(false).setVisible(false);
  }

  /** Applique un statut. `hitDamage` sert de base aux dégâts sur la durée. */
  applyStatus(id: StatusId, hitDamage: number, now: number, durationMult: number): void {
    const s = STATUS[id];
    const until = now + s.duration * durationMult;
    switch (id) {
      case 'brulure':
        this.burn = { until, dps: Math.max(this.burn?.dps ?? 0, hitDamage * (s.dps ?? 0)) };
        break;
      case 'poison':
        this.poison.push({ until, dps: hitDamage * (s.dps ?? 0) });
        if (this.poison.length > (s.maxStacks ?? 1)) this.poison.shift();
        break;
      case 'ralentissement':
        this.slow(s.slow ?? 0, until, now);
        break;
      case 'gel':
        if (this.boss) {
          this.slow(s.bossSlow ?? 0.5, until, now);
        } else {
          this.freezeUntil = until;
        }
        break;
      case 'paralysie':
        this.paraUntil = until;
        break;
      case 'peur':
        if (!this.boss) this.fearUntil = until;
        break;
      case 'drain':
      case 'recul':
        break; // effets instantanés, gérés par le jeu
    }
  }

  private slow(amount: number, until: number, now: number): void {
    this.slowAmount = Math.max(this.slowUntil > now ? this.slowAmount : 0, amount);
    this.slowUntil = Math.max(this.slowUntil, until);
  }

  /** Multiplicateur de vitesse dû aux statuts (0 = immobile, négatif = fuit). */
  speedFactor(now: number): number {
    if (this.freezeUntil > now) return 0;
    if (this.paraUntil > now) {
      if (now >= this.paraNextCheck) {
        const s = STATUS.paralysie;
        this.paraNextCheck = now + (s.checkMs ?? 500);
        if (Math.random() < (s.stopChance ?? 0)) this.paraStopUntil = now + (s.stopMs ?? 300);
      }
      if (this.paraStopUntil > now) return 0;
    }
    let f = this.slowUntil > now ? 1 - this.slowAmount : 1;
    if (this.fearUntil > now) f = -0.8 * f;
    return f;
  }

  /** Dégâts sur la durée accumulés depuis le dernier appel (appliqués toutes les 0,5 s). */
  tickDots(dt: number, now: number): number {
    if (!this.burn && this.poison.length === 0) return 0;
    this.dotTimer += dt;
    if (this.dotTimer < 0.5) return 0;
    const step = this.dotTimer;
    this.dotTimer = 0;
    let dmg = 0;
    if (this.burn) {
      if (this.burn.until <= now) this.burn = null;
      else dmg += this.burn.dps * step;
    }
    if (this.poison.length) {
      this.poison = this.poison.filter((p) => p.until > now);
      for (const p of this.poison) dmg += p.dps * step;
    }
    return dmg;
  }

  /** Teinte selon le statut le plus important (ou la teinte « sauvage » par défaut). */
  refreshTint(now: number): void {
    if (this.flash > 0) return;
    let key: StatusId | 'none' = 'none';
    for (const id of TINT_ORDER) {
      if (this.hasStatus(id, now)) {
        key = id;
        break;
      }
    }
    if (key === this.tintKey) return;
    this.tintKey = key;
    // les boss gardent leurs vraies couleurs
    this.setTint(key === 'none' ? (this.boss ? 0xffffff : GAME.enemyTint) : STATUS[key].tint);
  }

  private hasStatus(id: StatusId, now: number): boolean {
    switch (id) {
      case 'gel':
        return this.freezeUntil > now;
      case 'paralysie':
        return this.paraUntil > now;
      case 'brulure':
        return !!this.burn && this.burn.until > now;
      case 'poison':
        return this.poison.some((p) => p.until > now);
      case 'ralentissement':
        return this.slowUntil > now;
      case 'peur':
        return this.fearUntil > now;
      default:
        return false;
    }
  }

  /** Flash blanc quand l'ennemi est touché. */
  hitFlash(): void {
    this.flash = 0.06;
    this.tintKey = '';
    this.setTintFill(0xffffff);
  }

  /** Fin du flash : retour à la teinte normale. */
  endFlash(now: number): void {
    this.clearTint();
    this.refreshTint(now);
  }
}
