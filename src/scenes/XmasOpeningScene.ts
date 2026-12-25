import { xmasBackdrop } from '../ui/eventPanel';
import { CaptureFx } from '../gfx/captureFx';
import { generateGachaArt } from '../gfx/gachaArt';
import { fullScreenRect, setupView, VIEW } from '../ui/view';
import { GachaScene } from './GachaScene';

/**
 * Ouverture d'un Booster de Noël, à la place de la fenêtre de l'événement (menu endormi) : même spectacle que dans le
 * Booster Shop, dans le décor enneigé. Rend la main au menu quand le joueur a vu ses cartes.
 */
export class XmasOpeningScene extends GachaScene {
  private done: () => void = () => {};

  constructor() {
    super('XmasOpening');
  }

  init(data: { done: () => void }): void {
    this.done = data.done;
  }

  create(): void {
    setupView(this);
    this.packX = VIEW.width / 2;
    this.packY = 250;
    this.busy = false;
    this.overlay = null;
    this.idle = null;
    this.fading = [];
    this.packFx = new CaptureFx(this);
    this.cardFx = new CaptureFx(this);
    generateGachaArt(this);
    xmasBackdrop(this);
    this.buildAltar();
    this.dim = fullScreenRect(this, 0x000000, 1).setDepth(20).setAlpha(0);
    this.buildGlow();
    this.buildSkip();
    this.cameras.main.fadeIn(220, 10, 20, 64);
    this.openReward('noel');
  }

  /** Pas de pièces, de pitié ni de panneaux ici. */
  protected refresh(): void {}

  protected closeResults(): void {
    if (!this.overlay || this.busy) return;
    this.busy = true;
    this.cardFx.clear();
    this.packFx.clear();
    this.scene.stop();
    this.scene.wake('Menu');
    this.done();
  }
}
