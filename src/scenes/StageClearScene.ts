import Phaser from 'phaser';
import { music } from '../audio/music';
import { ADVENTURE, HARDCORE, REGIONS, type AdventureMode } from '../config/adventure.config';
import { REWARD_BOOSTERS } from '../config/player.config';
import { REGION_IDS, type RegionId } from '../config/maps.config';
import { getMap } from '../config/maps.config';
import { getRosterEntry } from '../config/roster';
import { menuBackdrop } from '../gfx/backdrops';
import { CaptureFx } from '../gfx/captureFx';
import { toCss } from '../gfx/color';
import { sfx } from '../gfx/sfx';
import { fitToSize } from '../gfx/textures';
import { save } from '../meta/save';
import { animateLook, ownedKey } from '../gfx/looks';
import { panel, UI } from '../gfx/uiKit';
import { isLeagueLevelUnlocked, isStageUnlocked, leagueReveal, pendingReveal, roomReveal, setAdventureMode, worldReveal } from '../meta/adventure';
import { miniBooster } from './LevelsScene';
import { hardcoreTexture } from '../gfx/hardcoreArt';
import { Button } from '../ui/Button';
import { label } from '../ui/text';
import type { GameStart, RunResult } from './GameScene';
import { setupView, VIEW } from '../ui/view';
import { achievementToast } from '../ui/achievementToast';
import { xpSummary } from '../ui/xpSummary';

/** Victoire d'une étape d'Aventure : récompenses, badge gagné, étape suivante. */
export class StageClearScene extends Phaser.Scene {
  constructor() {
    super('StageClear');
  }

  create(result: RunResult): void {
    setupView(this);
    // nouveaux paliers de succès atteints pendant la partie
    achievementToast(this, 1600);
    music.play('menu');
    const { width, height } = VIEW;
    const adv = result.adventure!;
    const R = REGIONS[adv.region];
    const LEVELS = R.league;
    const WORLDS = R.worlds;
    const mode: AdventureMode = adv.hard ? 'hardcore' : 'normal';
    menuBackdrop(this, adv.hard ? 0x3a1018 : 0x3a3410, adv.hard ? 0x0c0406 : 0x0c0a06);
    const fx = new CaptureFx(this);
    fx.confetti([0xffcb05, 0xffffff, 0x48d058, 0x42a5f5, 0xe53935], 2500, 1.2, 5);

    const title = adv.league ? (adv.league === LEVELS.length ? 'MAÎTRE DE LA LIGUE !' : 'VICTOIRE !') : adv.stage === ADVENTURE.finalStage ? 'MONDE TERMINÉ !' : 'VICTOIRE !';
    const t = label(this, width / 2, 54, title, 50, '#ffcb05', { stroke: '#2a4fa0', strokeThickness: 10 }).setOrigin(0.5).setScale(0);
    t.setData('s', Math.min(1, (width - 60) / t.width));
    this.tweens.add({ targets: t, scale: t.getData('s'), duration: 420, ease: 'Back.easeOut' });
    label(this, width / 2, 96, `${R.name}${adv.hard ? ` ${HARDCORE.name}` : ''} · ${adv.title}  •  ${getMap(result.mapId).name}`, 15, adv.hard ? '#ffb0b8' : '#fff3b0').setOrigin(0.5);

    // le Pokémon du joueur qui saute de joie sur sa plateforme
    const plat = this.add.graphics();
    plat.fillStyle(0x1e4a28).fillEllipse(220, 262, 170, 36);
    plat.fillStyle(0x3a7d45).fillEllipse(220, 258, 160, 28);
    const img = this.add.image(220, 254, ownedKey(this, result.creatureId)).setOrigin(0.5, 1);
    fitToSize(img, 96);
    animateLook(this, img, result.creatureId, save.look(result.creatureId));
    this.tweens.add({ targets: img, y: 236, duration: 300, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
    label(this, 220, 278, getRosterEntry(result.creatureId)?.name ?? '', 15, '#ffffff').setOrigin(0.5);
    xpSummary(this, 40, 300, 340, result.playerXp, result.pokemonXp);

    // rayons derrière le badge gagné (sous le panneau)
    if (adv.badge) fx.rays(width / 2, 410, [WORLDS[adv.world - 1].badge.color, 0xffffff], { count: 14, radius: 150, alpha: 0.35, spin: 9000, depth: 0 });

    // récompenses
    const px = 400;
    const py = 130;
    panel(this, px, py, 500, 200, 'light');
    const rows: [string, string, string?][] = [
      ['Pièces ramassées', `${result.coins}`],
      [adv.firstClear ? 'Récompense (1re victoire)' : 'Récompense (rejouée)', `+${adv.reward}`, '#b07800'],
      ['Niveau atteint', `${result.level}`],
      ['Ennemis vaincus', `${result.kills}`],
    ];
    rows.forEach(([k, v, col], i) => {
      label(this, px + 22, py + 22 + i * 36, k, 17, UI.textDark, { strokeThickness: 0 });
      label(this, px + 478, py + 22 + i * 36, v, 17, col ?? UI.textDark, { strokeThickness: 0 }).setOrigin(1, 0);
    });
    this.add.image(px + 478 - 70, py + 22 + 36 + 10, 'coin').setScale(2.2);
    label(this, px + 250, py + 176, `Total : +${result.coins + adv.reward} pièces`, 15, '#2e9e44', { strokeThickness: 0 }).setOrigin(0.5);
    sfx.levelUp();

    // badge gagné : grande révélation
    if (adv.badge) {
      const b = WORLDS[adv.world - 1].badge;
      const cy = 410;
      // Hardcore : badge version « lave »
      const badge = this.add.image(width / 2, cy, adv.hard ? hardcoreTexture(this, `badge_${b.shape}`) : `badge_${b.shape}`).setScale(0).setDepth(2);
      this.tweens.add({ targets: badge, scale: 3, angle: 360, duration: 700, delay: 500, ease: 'Back.easeOut' });
      const bt = label(this, width / 2, cy + 52, `${b.name.toUpperCase()} OBTENU !`, 22, toCss(b.color), { stroke: '#10121a', strokeThickness: 6 }).setOrigin(0.5).setAlpha(0).setDepth(2);
      this.tweens.add({ targets: bt, alpha: 1, delay: 1100, duration: 300 });
      this.time.delayedCall(500, () => {
        sfx.fanfare(true);
        fx.burst(width / 2, cy, 60, [b.color, 0xffffff, 0xffcb05], 360, 3);
      });
    } else if (adv.league && adv.firstClear) {
      // trophée de la Ligue : il monte sur son socle, rayons à sa couleur
      const L = LEVELS[adv.league - 1];
      const T = L.trophy;
      const cy = 440;
      fx.rays(width / 2, cy - 50, [T.color, 0xffffff], { count: 14, radius: 150, alpha: 0.35, spin: 9000, depth: 0 });
      const tk = adv.hard ? hardcoreTexture(this, `trophy_${L.cup ?? L.room ?? adv.league}`) : `trophy_${L.cup ?? L.room ?? adv.league}`;
      const trophy = this.add.image(width / 2, cy + 40, tk).setOrigin(0.5, 1).setScale(1.4).setAlpha(0).setDepth(2);
      this.tweens.add({ targets: trophy, y: cy, alpha: 1, duration: 800, delay: 400, ease: 'Back.easeOut' });
      const tt = label(this, width / 2, cy + 6, `${T.name.toUpperCase()} OBTENUE !`, 20, toCss(T.color), { stroke: '#10121a', strokeThickness: 6 }).setOrigin(0.5, 0).setAlpha(0).setDepth(2);
      this.tweens.add({ targets: tt, alpha: 1, delay: 1100, duration: 300 });
      this.time.delayedCall(700, () => {
        sfx.fanfare(true);
        fx.burst(width / 2, cy - 50, 60, [T.color, 0xffffff, 0xffcb05], 360, 3);
      });
    }

    // Hardcore : booster gagné (1re victoire d'un boss de fin de monde, d'un Conseil 4 ou du Maître)
    if (adv.booster) {
      const B = REWARD_BOOSTERS[adv.booster];
      const bx = width / 2 + 190;
      const by = adv.league ? 400 : 410;
      const pack = miniBooster(this, bx, by, adv.booster, 64).setDepth(2).setAlpha(0);
      this.tweens.add({ targets: pack, alpha: 1, y: by - 6, duration: 500, delay: 1300, ease: 'Back.easeOut' });
      this.tweens.add({ targets: pack, angle: { from: -4, to: 4 }, duration: 900, delay: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const bt = label(this, bx, by + 42, `+1 ${B.name.toUpperCase()}`, 14, toCss(B.color), { stroke: '#10121a', strokeThickness: 5 }).setOrigin(0.5).setAlpha(0).setDepth(2);
      const bs = label(this, bx, by + 60, 'à ouvrir dans le Booster Shop', 11, '#e8d8f0', { strokeThickness: 3 }).setOrigin(0.5).setAlpha(0).setDepth(2);
      this.tweens.add({ targets: [bt, bs], alpha: 1, delay: 1500, duration: 300 });
      this.time.delayedCall(1300, () => fx.burst(bx, by, 30, [B.color, 0xffffff], 200, 2));
    }

    // étape suivante (si une île ou un étage de la tour vient de se débloquer : d'abord la carte, pour l'animation)
    const region = adv.region;
    const next = this.nextStage(adv.world, adv.stage, adv.league, region, mode);
    const map = () => this.scene.start('Adventure', { world: adv.league ? 9 : adv.world, region });
    // Maître de la Ligue : la région suivante s'ouvre ; après Unys, c'est le mode Hardcore
    const nextRegion: RegionId | undefined = REGION_IDS[REGION_IDS.indexOf(region) + 1];
    const toHardcore = mode === 'normal' && adv.league === LEVELS.length && !nextRegion;
    const unlockKey = adv.league
      ? adv.league < LEVELS.length ? roomReveal(adv.league + 1, region, mode) : nextRegion ? worldReveal(1, nextRegion, mode) : toHardcore ? worldReveal(1, 'kanto', 'hardcore') : null
      : adv.stage === ADVENTURE.finalStage ? (adv.world < WORLDS.length ? worldReveal(adv.world + 1, region, mode) : leagueReveal(region, mode)) : null;
    if (unlockKey && pendingReveal(unlockKey)) {
      const toRegion = adv.league === LEVELS.length && nextRegion;
      const discover = () => {
        if (toHardcore) setAdventureMode('hardcore');
        this.scene.start('Adventure', toHardcore ? { world: 0, region: 'kanto' } : toRegion ? { world: 0, region: nextRegion } : { world: adv.league ? 9 : 0, region });
      };
      const text = toHardcore ? `▶ Débloquer le mode ${HARDCORE.name} !` : toRegion ? `▶ Découvrir ${REGIONS[nextRegion].name} !` : adv.league ? '▶ Monter à l’étage suivant' : '▶ Découvrir la suite';
      new Button(this, width / 2, height - 46, text, discover, 330, 46, 'red');
      this.input.keyboard!.once('keydown-ENTER', discover);
    } else if (next) {
      new Button(this, width / 2 - 135, height - 46, '▶ Étape suivante', () => this.scene.start('Game', next), 250, 46, 'red');
      new Button(this, width / 2 + 135, height - 46, 'Carte', map, 240, 46, 'blue');
      this.input.keyboard!.once('keydown-ENTER', () => this.scene.start('Game', next));
    } else {
      new Button(this, width / 2, height - 46, 'Carte', map, 260, 46, 'blue');
      this.input.keyboard!.once('keydown-ENTER', map);
    }
  }

  private nextStage(world: number, stage: number, league: number, region: RegionId, mode: AdventureMode): GameStart | null {
    const R = REGIONS[region];
    const hard = mode === 'hardcore';
    if (league) return league < R.league.length && isLeagueLevelUnlocked(league + 1, region, mode) ? { mode: 'adventure', league: league + 1, region, hard } : null;
    if (stage < ADVENTURE.stagesPerWorld) return isStageUnlocked(world, stage + 1, region, mode) ? { mode: 'adventure', world, stage: stage + 1, region, hard } : null;
    if (world < R.worlds.length) return isStageUnlocked(world + 1, 1, region, mode) ? { mode: 'adventure', world: world + 1, stage: 1, region, hard } : null;
    return isLeagueLevelUnlocked(1, region, mode) ? { mode: 'adventure', league: 1, region, hard } : null;
  }
}
