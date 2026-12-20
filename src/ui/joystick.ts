import Phaser from 'phaser';

/** Direction du joystick : vecteur de longueur 0 à 1 (1 = vitesse max). */
export interface StickVector {
  x: number;
  y: number;
}

const RADIUS = 48;
/** En dessous, on ne bouge pas (petit tremblement du doigt). */
const DEAD = 0.12;

/**
 * Joystick tactile flottant : on pose le doigt n'importe où (hors boutons), le joystick apparaît sous le doigt
 * et reste fixe ; on glisse pour déplacer le bouton (bloqué au bord du cercle) ; on lève le doigt, on s'arrête. Analogique : plus on glisse loin, plus on va vite.
 * À placer dans une scène fixe (le HUD), au-dessus du jeu.
 */
export function addJoystick(scene: Phaser.Scene, onMove: (v: StickVector | null) => void, enabled: () => boolean): void {
  const base = scene.add.graphics().setDepth(50).setVisible(false);
  base.fillStyle(0x0d1220, 0.35).fillCircle(0, 0, RADIUS);
  base.lineStyle(3, 0xffffff, 0.45).strokeCircle(0, 0, RADIUS);
  const knob = scene.add.graphics().setDepth(51).setVisible(false);
  knob.fillStyle(0xffffff, 0.55).fillCircle(0, 0, 22);
  knob.lineStyle(3, 0xffcb05, 0.8).strokeCircle(0, 0, 22);
  let stick: { id: number; x: number; y: number } | null = null;

  const end = () => {
    stick = null;
    base.setVisible(false);
    knob.setVisible(false);
    onMove(null);
  };
  const follow = (p: Phaser.Input.Pointer) => {
    if (!stick) return;
    // la base reste où on a posé le doigt ; seul le bouton bouge, sans sortir du cercle
    const dx = p.worldX - stick.x;
    const dy = p.worldY - stick.y;
    const len = Math.min(Math.hypot(dx, dy), RADIUS);
    const a = Math.atan2(dy, dx);
    knob.setPosition(stick.x + Math.cos(a) * len, stick.y + Math.sin(a) * len);
    const mag = (len / RADIUS - DEAD) / (0.75 - DEAD);
    onMove(mag <= 0 ? null : { x: Math.cos(a) * Math.min(1, mag), y: Math.sin(a) * Math.min(1, mag) });
  };

  scene.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
    if (!p.wasTouch || over.length > 0 || stick || !enabled()) return;
    stick = { id: p.id, x: p.worldX, y: p.worldY };
    base.setPosition(stick.x, stick.y).setVisible(true);
    knob.setVisible(true);
    follow(p);
  });
  scene.input.on('pointermove', (p: Phaser.Input.Pointer) => stick && p.id === stick.id && follow(p));
  const up = (p: Phaser.Input.Pointer) => stick && p.id === stick.id && end();
  scene.input.on('pointerup', up);
  scene.input.on('pointerupoutside', up);
  // doigt levé ailleurs (au-dessus d'un autre écran), jeu en pause ou fini : on lâche
  scene.events.on(Phaser.Scenes.Events.UPDATE, () => {
    if (!stick) return;
    const p = scene.input.manager.pointers.find((q) => q.id === stick!.id);
    if (!p || !p.isDown || !enabled()) end();
  });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => onMove(null));
}
