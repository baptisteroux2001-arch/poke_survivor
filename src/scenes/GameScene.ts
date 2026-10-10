import Phaser from 'phaser';
import type { AttackId } from '../config/attacks.config';
import { GAME } from '../config/game.config';
import { getPassive } from '../config/passives.config';
import { SPAWN } from '../config/waves.config';
import { TYPES, type TypeId } from '../config/types.config';
import { Effects } from '../gfx/effects';
import type { Attack } from '../game/attacks/Attack';
import { createAttack } from '../game/attacks';
import { computeHit } from '../game/damage';
import { Enemy } from '../game/Enemy';
import { Player, type MoveKeys } from '../game/Player';
import { Projectile } from '../game/Projectile';
import { SpatialGrid } from '../game/SpatialGrid';
import { SpawnSystem } from '../game/SpawnSystem';
import { addModifiers, damageTaken, xpToNext } from '../game/stats';
import { pickChoices, type Loadout, type UpgradeOption } from '../game/upgrades';
import { XpGem } from '../game/XpGem';

export interface RunResult {
  creatureId: string;
  timeMs: number;
  level: number;
  kills: number;
}

export class GameScene extends Phaser.Scene {
  player!: Player;
  enemies!: Phaser.GameObjects.Group;
  effects!: Effects;
  attacks: Attack[] = [];
  loadout: Loadout = { attacks: {}, passives: {} };
  elapsedMs = 0;
  kills = 0;
  level = 1;
  xp = 0;
  xpNeeded = 0;

  private projectiles!: Phaser.GameObjects.Group;
  private gems!: Phaser.GameObjects.Group;
  private lastGem: XpGem | null = null;
  private grid = new SpatialGrid<Enemy>(48);
  private spawner!: SpawnSystem;
  private keys!: MoveKeys;
  private ground!: Phaser.GameObjects.TileSprite;
  private hpBar!: Phaser.GameObjects.Graphics;
  private pendingLevelUps = 0;
  private levelUpOpen = false;
  private dead = false;

  constructor() {
    super('Game');
  }

  create(): void {
    // La scène est réutilisée d'une partie à l'autre : tout l'état est remis à zéro ici.
    this.attacks = [];
    this.loadout = { attacks: {}, passives: {} };
    this.elapsedMs = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNeeded = xpToNext(1);
    this.pendingLevelUps = 0;
    this.levelUpOpen = false;
    this.dead = false;
    this.lastGem = null;

    const { width, height } = this.scale;
    this.ground = this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0).setScrollFactor(0).setDepth(-1e7);

    this.enemies = this.add.group({ classType: Enemy, maxSize: SPAWN.maxEnemies });
    this.projectiles = this.add.group({ classType: Projectile, maxSize: 400 });
    this.gems = this.add.group({ classType: XpGem, maxSize: GAME.gems.max });

    this.player = new Player(this, 0, 0, GAME.starterId);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setRoundPixels(true);
    this.hpBar = this.add.graphics().setDepth(1e7 - 5);
    this.effects = new Effects(this);
    this.spawner = new SpawnSystem(this);

    this.addAttack(this.player.def.starterAttack);

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      up: [kb.addKey(K.Z), kb.addKey(K.UP)],
      down: [kb.addKey(K.S), kb.addKey(K.DOWN)],
      left: [kb.addKey(K.Q), kb.addKey(K.LEFT)],
      right: [kb.addKey(K.D), kb.addKey(K.RIGHT)],
    };
    kb.on('keydown-ESC', () => this.openPause());
    this.game.events.on(Phaser.Core.Events.BLUR, this.openPause, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.openPause, this);
      this.scene.stop('Hud');
    });

    this.scene.launch('Hud');
  }

  // ---------------------------------------------------------------- boucle

  update(_time: number, delta: number): void {
    if (this.dead) return;
    const dt = Math.min(delta, 50) / 1000;
    this.elapsedMs += delta;

    const p = this.player;
    p.move(dt, this.keys);
    if (p.stats.regen > 0) p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.regen * dt);
    this.ground.setTilePosition(this.cameras.main.scrollX, this.cameras.main.scrollY);

    this.spawner.update(delta);
    this.grid.clear();
    for (const e of this.enemies.getChildren() as Enemy[]) if (e.active) this.grid.insert(e);

    this.updateEnemies(dt);
    this.checkContact();
    for (const a of this.attacks) a.update(delta);
    this.updateProjectiles(dt);
    this.updateGems(dt);
    this.effects.update(dt);
    this.drawPlayerHp();

    if (this.pendingLevelUps > 0 && !this.levelUpOpen && !this.dead) this.openLevelUp();
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const despawn2 = SPAWN.despawnDistance * SPAWN.despawnDistance;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > despawn2) {
        this.spawner.relocate(e);
        continue;
      }
      const d = Math.sqrt(d2) || 1;
      let vx = (dx / d) * e.speed;
      let vy = (dy / d) * e.speed;

      // Séparation : les ennemis se repoussent pour ne pas former une seule boule.
      let n = 0;
      this.grid.forEachNear(e.x, e.y, e.radius * 2, (o) => {
        if (o === e) return;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const min = (e.radius + o.radius) * 0.85;
        const od2 = ox * ox + oy * oy;
        if (od2 < min * min && od2 > 0.0001) {
          const od = Math.sqrt(od2);
          const push = ((min - od) / min) * 90;
          vx += (ox / od) * push;
          vy += (oy / od) * push;
        }
        return ++n >= 8;
      });

      e.x += (vx + e.kbx) * dt;
      e.y += (vy + e.kby) * dt;
      const decay = Math.pow(0.0005, dt);
      e.kbx *= decay;
      e.kby *= decay;

      e.wobble += dt * (6 + e.speed * 0.05);
      e.setAngle(Math.sin(e.wobble) * 6);
      e.setFlipX(dx < 0);
      e.setDepth(e.y);
      if (e.flash > 0) {
        e.flash -= dt;
        if (e.flash <= 0) e.clearTint();
      }
    }
  }

  private checkContact(): void {
    const p = this.player;
    if (p.invuln > 0) return;
    let worst = 0;
    this.grid.forEachNear(p.x, p.y, p.radius + 30, (e) => {
      const r = p.radius + e.radius;
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < r * r) worst = Math.max(worst, e.damage);
    });
    if (worst > 0) this.hurtPlayer(worst);
  }

  private hurtPlayer(raw: number): void {
    const p = this.player;
    const dmg = damageTaken(raw, p.stats.defense);
    p.hp -= dmg;
    p.invuln = GAME.player.invulnMs / 1000;
    this.effects.number(p.x, p.y - 20, dmg, 'player');
    this.effects.shake(0.006, 120);
    this.cameras.main.flash(80, 255, 40, 40, false);
    if (p.hp <= 0) this.die();
  }

  private updateProjectiles(dt: number): void {
    for (const pr of this.projectiles.getChildren() as Projectile[]) {
      if (!pr.active) continue;
      pr.life -= dt;
      if (pr.life <= 0) {
        pr.kill();
        continue;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.setDepth(pr.y + 20);
      this.grid.forEachNear(pr.x, pr.y, pr.radius + 24, (e) => {
        if (pr.hits.has(e.uid)) return;
        const r = pr.radius + e.radius;
        if ((e.x - pr.x) ** 2 + (e.y - pr.y) ** 2 > r * r) return;
        pr.hits.add(e.uid);
        this.damageEnemy(e, pr.damage, pr.attackType, Math.atan2(pr.vy, pr.vx));
        pr.pierce--;
        if (pr.pierce <= 0) {
          this.effects.spark(pr.x, pr.y, TYPES[pr.attackType].color, 3);
          pr.kill();
          return true;
        }
      });
    }
  }

  private updateGems(dt: number): void {
    const p = this.player;
    const magnet2 = p.stats.magnetRadius ** 2;
    const pick2 = GAME.player.pickupRadius ** 2;
    for (const g of this.gems.getChildren() as XpGem[]) {
      if (!g.active) continue;
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < pick2) {
        this.gainXp(g.value);
        if (this.lastGem === g) this.lastGem = null;
        g.kill();
        continue;
      }
      if (!g.attracted && d2 < magnet2) {
        g.attracted = true;
        g.speed = -120; // petit recul avant d'être aspirée
      }
      if (g.attracted) {
        g.speed += 1400 * dt;
        const d = Math.sqrt(d2);
        const step = Math.min(d, g.speed * dt);
        g.x += (dx / d) * step;
        g.y += (dy / d) * step;
      }
    }
  }

  private drawPlayerHp(): void {
    const p = this.player;
    const w = 34;
    const x = p.x - w / 2;
    const y = p.y + GAME.creatureSize * 0.62;
    const ratio = Phaser.Math.Clamp(p.hp / p.stats.maxHp, 0, 1);
    this.hpBar.clear();
    this.hpBar.fillStyle(0x10121a, 0.85).fillRect(x - 1, y - 1, w + 2, 6);
    this.hpBar.fillStyle(ratio > 0.5 ? 0x5ee36b : ratio > 0.25 ? 0xffc93c : 0xff4f4f).fillRect(x, y, w * ratio, 4);
  }

  // ---------------------------------------------------------------- combat

  nearestEnemy(x: number, y: number, maxDist: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD2 = maxDist * maxDist;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;
      const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  spawnProjectile(x: number, y: number, angle: number, speed: number, damage: number, type: TypeId, pierce: number, area: number, lifeMs: number): void {
    const pr = this.projectiles.get() as Projectile | null;
    pr?.fire(x, y, angle, speed, damage, type, pierce, area, lifeMs);
  }

  damageEnemy(e: Enemy, baseDamage: number, type: TypeId, angle: number): void {
    const hit = computeHit(baseDamage, this.player.stats, type, e.def.type);
    e.hp -= hit.amount;
    e.flash = 0.07;
    e.setTintFill(0xffffff);
    const kb = 130 * e.def.knockback;
    e.kbx += Math.cos(angle) * kb;
    e.kby += Math.sin(angle) * kb;
    this.effects.number(e.x, e.y - e.radius, hit.amount, hit.crit ? 'crit' : hit.effectiveness);
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    this.kills++;
    this.effects.burst(e.x, e.y, TYPES[e.def.type].color, 10);
    this.dropGem(e.x, e.y, e.def.xp);
    e.kill();
  }

  private dropGem(x: number, y: number, value: number): void {
    const g = this.gems.get() as XpGem | null;
    if (g) {
      g.drop(x, y, value);
      this.lastGem = g;
    } else if (this.lastGem?.active) {
      this.lastGem.addValue(value); // trop de gemmes : on fusionne
    } else {
      this.gainXp(value);
    }
  }

  private die(): void {
    this.dead = true;
    const p = this.player;
    p.setTintFill(0xffffff);
    this.effects.burst(p.x, p.y, TYPES[p.def.type].color, 40);
    this.effects.shake(0.015, 400);
    this.tweens.add({ targets: p, alpha: 0, angle: 90, duration: 700 });
    this.time.delayedCall(900, () => {
      const result: RunResult = { creatureId: p.creatureId, timeMs: this.elapsedMs, level: this.level, kills: this.kills };
      this.scene.start('GameOver', result);
    });
  }

  // ---------------------------------------------------------------- progression

  private gainXp(value: number): void {
    this.xp += value * this.player.stats.xpMult;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level++;
      this.xpNeeded = xpToNext(this.level);
      this.pendingLevelUps++;
    }
  }

  private addAttack(id: AttackId): void {
    this.attacks.push(createAttack(this, id));
    this.loadout.attacks[id] = 1;
  }

  private openLevelUp(): void {
    this.pendingLevelUps--;
    this.levelUpOpen = true;
    const choices = pickChoices(this.loadout, GAME.choicesPerLevel);
    this.scene.pause();
    this.scene.launch('LevelUp', { level: this.level - this.pendingLevelUps, choices });
  }

  /** Appelé par l'écran de level-up. */
  chooseUpgrade(o: UpgradeOption): void {
    const p = this.player;
    switch (o.kind) {
      case 'attack-new':
        this.addAttack(o.id);
        break;
      case 'attack-up': {
        this.attacks.find((a) => a.id === o.id)?.levelUp();
        this.loadout.attacks[o.id] = o.toLevel;
        break;
      }
      case 'passive-new':
      case 'passive-up': {
        const lvl = (this.loadout.passives[o.id] ?? 0) + 1;
        this.loadout.passives[o.id] = lvl;
        addModifiers(p.mods, getPassive(o.id).perLevel);
        p.refreshStats();
        break;
      }
      case 'heal': {
        const heal = Math.round(p.stats.maxHp * GAME.fallbackHealPct);
        p.hp = Math.min(p.stats.maxHp, p.hp + heal);
        this.effects.number(p.x, p.y - 24, `+${heal}`, 'heal');
        break;
      }
    }
    this.events.emit('loadout-changed');
    this.levelUpOpen = false;
    this.scene.resume();
    this.levelUpBlast();
  }

  /** Feedback du level-up : onde de choc qui repousse les ennemis proches. */
  private levelUpBlast(): void {
    const p = this.player;
    p.invuln = Math.max(p.invuln, 0.8);
    this.effects.ring(p.x, p.y, 0xfff176, GAME.levelUpKnockbackRadius);
    this.grid.forEachNear(p.x, p.y, GAME.levelUpKnockbackRadius, (e) => {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > GAME.levelUpKnockbackRadius) return;
      const force = GAME.levelUpKnockback * (1 - d / GAME.levelUpKnockbackRadius) * e.def.knockback;
      e.kbx += (dx / d) * force;
      e.kby += (dy / d) * force;
    });
  }

  private openPause(): void {
    if (this.dead || this.levelUpOpen || !this.scene.isActive()) return;
    this.scene.pause();
    this.scene.launch('Pause');
  }

  /** Arrête la partie (depuis le menu pause). */
  abandon(): void {
    this.scene.stop('Pause');
    const result: RunResult = { creatureId: this.player.creatureId, timeMs: this.elapsedMs, level: this.level, kills: this.kills };
    this.scene.start('GameOver', result);
  }
}
