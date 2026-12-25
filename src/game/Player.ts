import Phaser from 'phaser';
import { getPokemon, type PokemonDef, type PokemonId, type PokemonStats } from '../config/pokemon.config';
import { statsAtLevel } from '../config/progression.config';
import { GAME } from '../config/game.config';
import { facesLeft, sizeCreature } from '../gfx/textures';
import { lookKey } from '../gfx/looks';
import type { Look } from '../config/prestige.config';
import { computePlayerStats, emptyModifiers, type Modifiers, type PlayerStats } from './stats';
import type { StickVector } from '../ui/joystick';

export interface MoveKeys {
  up: Phaser.Input.Keyboard.Key[];
  down: Phaser.Input.Keyboard.Key[];
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
}

export class Player extends Phaser.GameObjects.Sprite {
  readonly creatureId: PokemonId;
  readonly def: PokemonDef;
  mods: Modifiers = emptyModifiers();
  stats: PlayerStats;
  hp: number;
  radius = GAME.creatureSize * 0.3;
  /** Direction du dernier déplacement (vers la droite au départ). */
  facingX = 1;
  facingY = 0;
  moving = false;
  invuln = 0;
  private walk = 0;
  private flash = 0;
  /** L'image regarde vers la gauche : on la retourne quand le Pokémon va à droite. */
  private facesLeft = false;
  private baseScale = 1;
  readonly shadow: Phaser.GameObjects.Image;

  /** Stats du Pokémon à son niveau (avant les bonus de la partie). */
  readonly baseStats: PokemonStats;

  constructor(scene: Phaser.Scene, x: number, y: number, creatureId: PokemonId, level = 1, mods?: Modifiers, look: Look = 'normal') {
    super(scene, x, y, lookKey(scene, creatureId, look));
    this.creatureId = creatureId;
    this.def = getPokemon(creatureId);
    if (mods) this.mods = mods;
    this.baseStats = statsAtLevel(this.def.stats, level);
    this.stats = computePlayerStats(this.baseStats, this.mods);
    this.hp = this.stats.maxHp;
    sizeCreature(this, creatureId, { scale: this.def.scale, placeholderSize: GAME.creatureSize });
    this.facesLeft = facesLeft(creatureId, this.def.facing);
    this.baseScale = this.scaleX;
    this.shadow = scene.add.image(x, y, 'shadow').setScale(2.4);
    scene.add.existing(this);
  }

  /** Recalcule les stats après un changement de bonus (garde les PV perdus). */
  refreshStats(): void {
    const oldMax = this.stats.maxHp;
    this.stats = computePlayerStats(this.baseStats, this.mods);
    if (this.stats.maxHp > oldMax) this.hp += this.stats.maxHp - oldMax;
    this.hp = Math.min(this.hp, this.stats.maxHp);
  }

  /** Flash blanc quand le joueur prend un coup. */
  hurtFlash(): void {
    this.flash = 0.09;
    this.setTintFill(0xffffff);
  }

  move(dt: number, keys: MoveKeys, stick: StickVector | null = null): void {
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0) this.clearTint();
    }
    const down = (list: Phaser.Input.Keyboard.Key[]) => list.some((k) => k.isDown);
    let dx = (down(keys.right) ? 1 : 0) - (down(keys.left) ? 1 : 0);
    let dy = (down(keys.down) ? 1 : 0) - (down(keys.up) ? 1 : 0);
    // joystick tactile (quand le clavier ne fait rien) : même direction, vitesse selon la force
    let force = 1;
    if (dx === 0 && dy === 0 && stick) {
      force = Math.hypot(stick.x, stick.y);
      dx = stick.x;
      dy = stick.y;
    }
    this.moving = dx !== 0 || dy !== 0;
    if (this.moving) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      this.facingX = dx;
      this.facingY = dy;
      this.x += dx * this.stats.moveSpeed * force * dt;
      this.y += dy * this.stats.moveSpeed * force * dt;
      if (dx !== 0) this.setFlipX(this.facesLeft ? dx > 0 : dx < 0);
      this.walk += dt * 14;
    } else {
      this.walk = 0;
    }
    // Animation procédurale (les sprites sont fixes) : balancement, petit rebond,
    // et squash & stretch (le sprite s'écrase en touchant le sol, s'étire en l'air).
    const bounce = Math.abs(Math.sin(this.walk));
    this.setAngle(Math.sin(this.walk) * 6);
    this.setScale(this.baseScale * (1 + (1 - bounce) * 0.07), this.baseScale * (1 - (1 - bounce) * 0.07 + bounce * 0.05));
    this.setDisplayOrigin(this.frame.width / 2, this.frame.height / 2 + (bounce * 4) / this.baseScale);
    this.shadow.setPosition(this.x, this.y + this.displayHeight * 0.42).setDepth(this.y - 1);
    this.setDepth(this.y);

    if (this.invuln > 0) {
      this.invuln -= dt;
      this.setAlpha(Math.floor(this.invuln * 20) % 2 === 0 ? 0.45 : 1);
    } else {
      this.setAlpha(1);
    }
  }
}
