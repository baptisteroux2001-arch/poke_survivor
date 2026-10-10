import Phaser from 'phaser';
import { drawBarFill, hpColor, UI } from '../gfx/uiKit';
import { music } from '../audio/music';
import { BONUSES, DRAW, STATUS, itemStepBonus, type AttackId } from '../config/augments.config';
import { sfx } from '../gfx/sfx';
import { ECONOMY } from '../config/economy.config';
import { GAME } from '../config/game.config';
import { getRosterEntry } from '../config/roster';
import { save } from '../meta/save';
import { trainingModifiers } from '../meta/training';
import { SPAWN } from '../config/waves.config';
import { TYPES } from '../config/types.config';
import { Effects } from '../gfx/effects';
import type { Attack, HitOptions } from '../game/attacks/Attack';
import { createAttack } from '../game/attacks';
import { Bullet, type BulletSpec } from '../game/Bullet';
import { computeHit } from '../game/damage';
import { Enemy } from '../game/Enemy';
import { Pickup } from '../game/Pickup';
import { Player, type MoveKeys } from '../game/Player';
import { SpatialGrid } from '../game/SpatialGrid';
import { SpawnSystem } from '../game/SpawnSystem';
import { addModifiers, damageTaken, xpToNext } from '../game/stats';
import { pickChoices, type Loadout, type UpgradeOption } from '../game/upgrades';

export interface RunResult {
  creatureId: string;
  timeMs: number;
  level: number;
  kills: number;
  coins: number;
}

export class GameScene extends Phaser.Scene {
  player!: Player;
  enemies!: Phaser.GameObjects.Group;
  effects!: Effects;
  /** Dessins éphémères sous les créatures (zones au sol) et au-dessus (rayons, éclairs, souffles). */
  fxBelow!: Phaser.GameObjects.Graphics;
  fxAbove!: Phaser.GameObjects.Graphics;
  attacks: Attack[] = [];
  loadout: Loadout = { attacks: {}, items: {} };
  elapsedMs = 0;
  kills = 0;
  level = 1;
  xp = 0;
  xpNeeded = 0;
  coins = 0;
  rerolls = 0;
  /** Relances gratuites restantes pour le level-up en cours (Trèfle à Quatre Feuilles). */
  freeRerolls = 0;

  private bullets!: Phaser.GameObjects.Group;
  private pickups!: Phaser.GameObjects.Group;
  private lastGem: Pickup | null = null;
  private grid = new SpatialGrid<Enemy>(48);
  private spawner!: SpawnSystem;
  private keys!: MoveKeys;
  private ground!: Phaser.GameObjects.TileSprite;
  private hpBar!: Phaser.GameObjects.Graphics;
  private pendingLevelUps = 0;
  private levelUpOpen = false;
  private dead = false;
  /** Vol de vie encore disponible pendant la seconde en cours. */
  private lifestealBudget = 0;
  private lifestealTimer = 0;
  private healShown = 0;
  private healTimer = 0;
  private coinsBanked = false;

  constructor() {
    super('Game');
  }

  /** Horloge de la partie (ms), arrêtée pendant les pauses. */
  get clock(): number {
    return this.elapsedMs;
  }

  create(): void {
    music.play('battle');
    // La scène est réutilisée d'une partie à l'autre : tout l'état est remis à zéro ici.
    this.attacks = [];
    this.loadout = { attacks: {}, items: {} };
    this.elapsedMs = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNeeded = xpToNext(1);
    this.coins = 0;
    this.rerolls = DRAW.startingRerolls;
    this.pendingLevelUps = 0;
    this.levelUpOpen = false;
    this.dead = false;
    this.lastGem = null;
    this.lifestealBudget = 0;
    this.lifestealTimer = 0;
    this.healShown = 0;
    this.healTimer = 0;
    this.coinsBanked = false;

    const { width, height } = this.scale;
    this.ground = this.add.tileSprite(0, 0, width, height, 'ground').setOrigin(0).setScrollFactor(0).setDepth(-1e7);
    this.fxBelow = this.add.graphics().setDepth(-1e6);
    this.fxAbove = this.add.graphics().setDepth(1e7 - 10).setBlendMode(Phaser.BlendModes.ADD);

    this.enemies = this.add.group({ classType: Enemy, maxSize: SPAWN.maxEnemies });
    this.bullets = this.add.group({ classType: Bullet, maxSize: 600 });
    this.pickups = this.add.group({ classType: Pickup, maxSize: GAME.gems.max });

    const chosen = getRosterEntry(save.data.selected ?? '')?.id ?? GAME.starterId;
    const training = trainingModifiers();
    this.rerolls += training.rerolls;
    this.player = new Player(this, 0, 0, chosen, save.owned(chosen)?.level ?? 1, training.mods);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setRoundPixels(true);
    this.hpBar = this.add.graphics().setDepth(1e7 - 5);
    this.effects = new Effects(this);
    this.spawner = new SpawnSystem(this);

    this.addAttack(this.player.def.signature);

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
      for (const a of this.attacks) a.destroy();
      this.scene.stop('Hud');
    });

    this.scene.launch('Hud');
  }

  // ---------------------------------------------------------------- boucle

  update(_time: number, delta: number): void {
    if (this.dead) return;
    const dt = Math.min(delta, 50) / 1000;
    this.elapsedMs += delta;
    this.fxBelow.clear();
    this.fxAbove.clear();

    const p = this.player;
    p.move(dt, this.keys);
    if (p.stats.regen > 0) p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.regen * dt);
    this.ground.setTilePosition(this.cameras.main.scrollX, this.cameras.main.scrollY);
    this.lifestealTimer -= dt;
    if (this.lifestealTimer <= 0) {
      this.lifestealTimer = 1;
      this.lifestealBudget = p.stats.maxHp * GAME.formulas.lifestealCapPerSecond;
    }

    this.spawner.update(delta);
    this.grid.clear();
    for (const e of this.enemies.getChildren() as Enemy[]) if (e.active) this.grid.insert(e);

    this.updateEnemies(dt);
    this.checkContact();
    for (const a of this.attacks) a.update(delta);
    for (const b of this.bullets.getChildren() as Bullet[]) if (b.active) b.step(this, dt);
    this.updatePickups(dt);
    this.effects.update(dt);
    this.showHeals(dt);
    this.drawPlayerHp();

    if (this.pendingLevelUps > 0 && !this.levelUpOpen && !this.dead) this.openLevelUp();
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const now = this.clock;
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
      const sf = e.speedFactor(now);
      let vx = (dx / d) * e.speed * sf;
      let vy = (dy / d) * e.speed * sf;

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

      if (sf !== 0) e.wobble += dt * (6 + e.speed * 0.05) * Math.abs(sf);
      e.setAngle(Math.sin(e.wobble) * 6);
      const goingLeft = dx * Math.sign(sf || 1) < 0;
      e.setFlipX(e.facesLeft ? !goingLeft : goingLeft);
      e.setDepth(e.y);

      if (e.flash > 0) {
        e.flash -= dt;
        if (e.flash <= 0) e.endFlash(now);
      } else {
        e.refreshTint(now);
      }

      const dot = e.tickDots(dt, now);
      if (dot > 0) {
        e.hp -= dot;
        this.effects.number(e.x, e.y - e.radius, Math.max(1, Math.round(dot)), 'dot');
        if (e.hp <= 0) this.killEnemy(e);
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
    p.invuln = GAME.player.invulnMs / 1000;
    if (Math.random() < p.stats.dodge) {
      this.effects.number(p.x, p.y - 22, 'Esquive', 'faible');
      return;
    }
    const dmg = damageTaken(raw, p.stats.defense, p.stats.armor);
    p.hp -= dmg;
    p.hurtFlash();
    this.effects.number(p.x, p.y - 20, dmg, 'player');
    this.effects.shake(0.006, 120);
    this.events.emit('player-hurt');
    if (p.hp <= 0) this.die();
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const magnet2 = p.stats.magnetRadius ** 2;
    const pick2 = GAME.player.pickupRadius ** 2;
    for (const g of this.pickups.getChildren() as Pickup[]) {
      if (!g.active) continue;
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < pick2) {
        if (g.kind === 'coin') this.coins += g.value * p.stats.coinMult;
        else {
          this.gainXp(g.value);
          if (Math.random() < p.stats.gemVacuumChance) this.vacuumGems();
        }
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

  /** Aimant Polaire : toutes les gemmes de l'écran foncent vers le joueur. */
  private vacuumGems(): void {
    const v = this.cameras.main.worldView;
    for (const g of this.pickups.getChildren() as Pickup[]) {
      if (g.active && g.kind === 'xp' && v.contains(g.x, g.y)) g.attracted = true;
    }
    this.effects.ring(this.player.x, this.player.y, 0x4fc3f7, 120, false);
  }

  private drawPlayerHp(): void {
    const p = this.player;
    const w = 36;
    const x = Math.round(p.x - w / 2);
    const y = Math.round(p.y + GAME.creatureSize * 0.62);
    const ratio = Phaser.Math.Clamp(p.hp / p.stats.maxHp, 0, 1);
    const g = this.hpBar.clear();
    // cadre pixel : contour noir, rainure sombre, remplissage façon combat Pokémon
    g.fillStyle(UI.ink).fillRect(x - 2, y - 2, w + 4, 8);
    g.fillStyle(0x5c6a8c).fillRect(x - 1, y - 1, w + 2, 6);
    g.fillStyle(0x242b3f).fillRect(x, y, w, 4);
    drawBarFill(g, x, y, w, 4, ratio, hpColor(ratio));
  }

  // ---------------------------------------------------------------- outils pour les attaques

  forEachEnemyNear(x: number, y: number, radius: number, fn: (e: Enemy) => boolean | void): void {
    this.grid.forEachNear(x, y, radius, fn);
  }

  nearestEnemy(x: number, y: number, maxDist: number, exclude?: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bestD2 = maxDist * maxDist;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active || exclude?.has(e.uid)) continue;
      const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  randomEnemyNear(x: number, y: number, maxDist: number): Enemy | null {
    let chosen: Enemy | null = null;
    let seen = 0;
    const max2 = maxDist * maxDist;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active || (e.x - x) ** 2 + (e.y - y) ** 2 > max2) continue;
      seen++;
      if (Math.random() * seen < 1) chosen = e;
    }
    return chosen;
  }

  spawnBullet(owner: Attack, spec: BulletSpec): void {
    (this.bullets.get() as Bullet | null)?.fire(owner, spec);
  }

  /** Inflige un coup d'une attaque : dégâts, recul, statut, drain, vol de vie. */
  damageEnemy(e: Enemy, attack: Attack, angle: number | null, opts: HitOptions = {}): void {
    if (!e.active) return;
    const p = this.player;
    const s = attack.stats;
    const def = attack.def;
    const hit = computeHit(s.damage * (opts.mult ?? 1), p.stats, def.type, p.def.types, e.types, { alwaysCrit: attack.params.alwaysCrit });
    e.hp -= hit.amount;
    e.hitFlash();

    const a = angle ?? Math.atan2(e.y - p.y, e.x - p.x);
    let force = s.knockback * (opts.knockMult ?? 1) * e.def.knockback * (e.boss ? 0.15 : 1);
    const statusRoll = !opts.noStatus && def.status !== undefined && Math.random() < s.statusChance;
    if (statusRoll && def.status === 'recul') force += STATUS.recul.force ?? 0;
    e.kbx += Math.cos(a) * force;
    e.kby += Math.sin(a) * force;

    let heal = hit.amount * s.drain;
    if (statusRoll && def.status === 'drain') heal += hit.amount * (STATUS.drain.heal ?? 0);
    else if (statusRoll && def.status) e.applyStatus(def.status, hit.amount, this.clock, p.stats.durationMult);
    if (p.stats.lifesteal > 0) {
      const ls = Math.min(this.lifestealBudget, hit.amount * p.stats.lifesteal);
      this.lifestealBudget -= ls;
      heal += ls;
    }
    if (heal > 0) this.healPlayer(heal, false);

    this.effects.number(e.x, e.y - e.radius, hit.amount, opts.small ? 'dot' : hit.crit ? 'crit' : hit.effectiveness);
    if (e.hp <= 0) this.killEnemy(e);
  }

  /** Soigne le joueur. Les petits soins répétés sont regroupés en un seul nombre affiché. */
  healPlayer(amount: number, showNow = true): void {
    const p = this.player;
    const real = Math.min(amount, p.stats.maxHp - p.hp);
    if (real <= 0) return;
    p.hp += real;
    if (showNow && real >= 1) this.effects.number(p.x, p.y - 26, `+${Math.round(real)}`, 'heal');
    else this.healShown += real;
  }

  private showHeals(dt: number): void {
    this.healTimer -= dt;
    if (this.healTimer > 0) return;
    this.healTimer = 0.7;
    if (this.healShown >= 1) {
      const p = this.player;
      this.effects.number(p.x + 12, p.y - 26, `+${Math.round(this.healShown)}`, 'heal');
    }
    this.healShown = 0;
  }

  private killEnemy(e: Enemy): void {
    if (!e.active) return;
    this.kills++;
    this.effects.burst(e.x, e.y, TYPES[e.types[0]].color, 10);
    this.dropGem(e.x, e.y, e.def.xp);
    const coinChance = ECONOMY.coinDropChance + this.player.stats.luck * ECONOMY.coinDropChancePerLuck;
    if (Math.random() < coinChance) (this.pickups.get() as Pickup | null)?.drop('coin', e.x + 6, e.y, ECONOMY.coinValue);
    e.kill();
  }

  private dropGem(x: number, y: number, value: number): void {
    const g = this.pickups.get() as Pickup | null;
    if (g) {
      g.drop('xp', x, y, value);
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
    this.effects.burst(p.x, p.y, TYPES[p.def.types[0]].color, 40);
    this.effects.shake(0.015, 400);
    this.tweens.add({ targets: p, alpha: 0, angle: 90, duration: 700 });
    this.time.delayedCall(900, () => this.scene.start('GameOver', this.result()));
  }

  private result(): RunResult {
    if (!this.coinsBanked) {
      this.coinsBanked = true;
      save.addCoins(Math.floor(this.coins));
    }
    return { creatureId: this.player.creatureId, timeMs: this.elapsedMs, level: this.level, kills: this.kills, coins: Math.floor(this.coins) };
  }

  // ---------------------------------------------------------------- progression

  private gainXp(value: number): void {
    this.xp += value * this.player.stats.xpMult;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.gainLevel();
    }
  }

  private gainLevel(): void {
    this.level++;
    this.xpNeeded = xpToNext(this.level);
    this.pendingLevelUps++;
  }

  private addAttack(id: AttackId): void {
    this.attacks.push(createAttack(this, id));
    this.loadout.attacks[id] = 1;
  }

  /** Tire les choix du prochain level-up. */
  drawChoices(): UpgradeOption[] {
    const p = this.player;
    return pickChoices(this.loadout, DRAW.choices, { luck: p.stats.luck });
  }

  private openLevelUp(): void {
    this.pendingLevelUps--;
    this.levelUpOpen = true;
    this.freeRerolls = this.player.stats.freeRerolls;
    sfx.levelUp();
    this.scene.pause();
    this.scene.launch('LevelUp', { level: this.level - this.pendingLevelUps, choices: this.drawChoices() });
  }

  /** Utilise une relance : renvoie de nouveaux choix (ou null s'il n'en reste pas). */
  reroll(): UpgradeOption[] | null {
    if (this.freeRerolls > 0) this.freeRerolls--;
    else if (this.rerolls > 0) this.rerolls--;
    else return null;
    return this.drawChoices();
  }

  /** Appelé par l'écran de level-up. */
  chooseUpgrade(o: UpgradeOption): void {
    const p = this.player;
    switch (o.kind) {
      case 'attack-new':
        this.addAttack(o.id);
        break;
      case 'attack-up':
        this.attacks.find((a) => a.id === o.id)?.levelUp();
        this.loadout.attacks[o.id] = o.toLevel;
        break;
      case 'attack-evolve': {
        const i = this.attacks.findIndex((a) => a.id === o.id);
        if (i >= 0) {
          this.attacks[i].destroy();
          this.attacks.splice(i, 1);
        }
        delete this.loadout.attacks[o.id];
        this.addAttack(o.to);
        this.celebrateEvolution();
        break;
      }
      case 'item-new':
      case 'item-up':
      case 'item-evolve': {
        const n = (this.loadout.items[o.id] ?? 0) + 1;
        this.loadout.items[o.id] = n;
        addModifiers(p.mods, itemStepBonus(o.id, n));
        p.refreshStats();
        if (o.kind === 'item-evolve') {
          this.celebrateEvolution();
          this.events.emit('item-evolved', o.id);
        }
        break;
      }
      case 'bonus': {
        const b = BONUSES[o.id];
        if (b.heal) this.healPlayer(p.stats.maxHp * b.heal);
        if (b.coins) this.coins += b.coins;
        if (b.rerolls) this.rerolls += b.rerolls;
        for (let i = 0; i < (b.levels ?? 0); i++) this.gainLevel();
        break;
      }
    }
    this.events.emit('loadout-changed');
    this.levelUpOpen = false;
    this.scene.resume();
    this.levelUpBlast();
    if (o.kind !== 'attack-evolve' && o.kind !== 'item-evolve') sfx.pick();
  }

  /** Évolution max : flash doré, onde, son spécial. */
  private celebrateEvolution(): void {
    const p = this.player;
    this.cameras.main.flash(350, 255, 230, 140);
    this.effects.ring(p.x, p.y, 0xffd54f, 260);
    this.effects.number(p.x, p.y - 40, 'ÉVOLUTION MAX !', 'crit');
    sfx.evolve();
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
    this.scene.start('GameOver', this.result());
  }
}
