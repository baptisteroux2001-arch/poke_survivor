import Phaser from 'phaser';
import type { TutorialStep, TutorialTarget } from '../config/tutorial.config';
import { sfx } from '../gfx/sfx';
import { creatureKey, fitToSize } from '../gfx/textures';
import { panel, SLICE, UI } from '../gfx/uiKit';
import { Button } from './Button';
import { label } from './text';
import { VIEW } from './view';

const BOX_W = 540;
const DEPTH = 500;

/**
 * Visite guidée par-dessus une scène : tout est assombri sauf la zone de l'étape, entourée d'un cadre doré,
 * et une bulle (avec le Pokémon du joueur) l'explique. Boutons Retour / Suivant / Passer,
 * et au clavier : Entrée, Espace ou → pour avancer, ← pour revenir, Échap pour passer.
 * `onClose(finished)` : `finished` vaut vrai si le joueur est allé jusqu'au bout.
 */
export function menuTutorial(
  scene: Phaser.Scene,
  steps: TutorialStep[],
  targets: Partial<Record<TutorialTarget, Phaser.Geom.Rectangle>>,
  partner: string | undefined,
  onClose: (finished: boolean) => void,
): void {
  const { width, height } = VIEW;
  const root = scene.add.container(0, 0).setDepth(DEPTH);
  // bloque les clics sur le menu en dessous
  const shield = scene.add.zone(0, 0, width, height).setOrigin(0).setInteractive();
  const dim = scene.add.graphics();
  const frame = scene.add.graphics();
  const pointer = label(scene, 0, 0, '▶', 26, '#ffcb05', { stroke: '#3a2600', strokeThickness: 5 }).setOrigin(0.5);
  const box = scene.add.container(0, 0);
  root.add([shield, dim, frame, pointer, box]);
  scene.tweens.add({ targets: frame, alpha: 0.45, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 250 });

  let index = 0;
  let pointerTween: Phaser.Tweens.Tween | null = null;
  let closed = false;

  const close = (finished: boolean) => {
    if (closed) return;
    closed = true;
    scene.input.keyboard!.off('keydown', onKey);
    sfx.pick();
    scene.tweens.add({ targets: root, alpha: 0, duration: 200, onComplete: () => root.destroy() });
    onClose(finished);
  };
  const go = (i: number) => {
    if (i < 0) return;
    if (i >= steps.length) return close(true);
    if (i !== index) sfx.pick();
    index = i;
    draw();
  };
  const onKey = (e: KeyboardEvent) => {
    if (closed) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') go(index + 1);
    else if (e.key === 'ArrowLeft') go(index - 1);
    else if (e.key === 'Escape') close(false);
  };
  scene.input.keyboard!.on('keydown', onKey);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.keyboard?.off('keydown', onKey));

  function draw(): void {
    const step = steps[index];
    const hole = step.target ? targets[step.target] : undefined;

    // --- voile sombre percé autour de la zone
    dim.clear();
    dim.fillStyle(0x05070d, 0.68);
    if (hole) {
      const r = hole;
      dim.fillRect(0, 0, width, r.top);
      dim.fillRect(0, r.bottom, width, height - r.bottom);
      dim.fillRect(0, r.top, r.left, r.height);
      dim.fillRect(r.right, r.top, width - r.right, r.height);
    } else dim.fillRect(0, 0, width, height);
    frame.clear();
    pointerTween?.remove();
    pointer.setVisible(!!hole);
    if (hole) {
      frame.lineStyle(5, UI.ink).strokeRoundedRect(hole.x - 3, hole.y - 3, hole.width + 6, hole.height + 6, 8);
      frame.lineStyle(3, UI.gold).strokeRoundedRect(hole.x - 2, hole.y - 2, hole.width + 4, hole.height + 4, 8);
      // flèche du côté de la bulle, qui pointe vers la zone
      const fromLeft = step.box !== 'right';
      const px = fromLeft ? hole.left - 24 : hole.right + 24;
      pointer.setText(fromLeft ? '▶' : '◀').setPosition(px, hole.centerY);
      pointerTween = scene.tweens.add({ targets: pointer, x: px + (fromLeft ? -8 : 8), duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // --- bulle
    box.removeAll(true);
    const bg = panel(scene, 0, 0, BOX_W, 100, 'light');
    box.add(bg);
    // le partenaire qui parle
    const av = scene.add.graphics();
    av.fillStyle(UI.ink).fillCircle(44, 46, 32);
    av.fillStyle(0x5aa860).fillCircle(44, 46, 30);
    av.fillStyle(0x7cc77c).fillEllipse(44, 60, 46, 14);
    box.add(av);
    if (partner && scene.textures.exists(creatureKey(partner))) {
      const im = scene.add.image(44, 66, creatureKey(partner)).setOrigin(0.5, 1);
      fitToSize(im, 50);
      box.add(im);
      scene.tweens.add({ targets: im, y: 63, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const tx = 92;
    const tw = BOX_W - tx - 20;
    box.add(label(scene, tx, 16, step.title.toUpperCase(), 19, '#e53935', { strokeThickness: 0 }));
    const body = label(scene, tx, 44, step.text, 14, '#2c3560', { strokeThickness: 0, wordWrap: { width: tw }, lineSpacing: 3 });
    box.add(body);
    let y = 44 + body.height + 10;
    // étiquettes (mondes, raretés…)
    if (step.chips?.length) {
      let cx = tx;
      for (const c of step.chips) {
        const t = label(scene, 0, 0, c.text, 11, '#ffffff', { strokeThickness: 2 }).setOrigin(0.5);
        const w = t.width + 16;
        if (cx + w > tx + tw) {
          cx = tx;
          y += 24;
        }
        const s = SLICE.chip;
        box.add(scene.add.nineslice(cx + w / 2, y + 9, 'ui_chip', undefined, w, 18, s, s, s, s).setTint(c.color));
        box.add(t.setPosition(cx + w / 2, y + 8));
        cx += w + 6;
      }
      y += 30;
    }
    // pied : progression et boutons
    const fy = Math.max(y + 12, 110);
    steps.forEach((_, k) => {
      const d = scene.add.graphics();
      const dx = 24 + k * 13;
      d.fillStyle(UI.ink).fillCircle(dx, fy + 18, 5);
      d.fillStyle(k < index ? UI.gold : k === index ? 0xe53935 : 0xd0ccbc).fillCircle(dx, fy + 18, 4);
      box.add(d);
    });
    const last = index === steps.length - 1;
    box.add(new Button(scene, BOX_W - 76, fy + 18, last ? "C'est parti !" : 'Suivant ▶', () => go(index + 1), 128, 34, last ? 'gold' : 'red'));
    if (index > 0) box.add(new Button(scene, BOX_W - 172, fy + 18, '◀', () => go(index - 1), 48, 34, 'blue'));
    if (!last) box.add(new Button(scene, BOX_W - (index > 0 ? 260 : 204), fy + 18, 'Passer', () => close(false), 104, 34, 'dark'));
    const h = fy + 42;
    bg.setSize(BOX_W, h);

    // position : à l'opposé de la zone éclairée
    const bx = step.box === 'left' ? 24 : step.box === 'right' ? width - BOX_W - 24 : (width - BOX_W) / 2;
    const by = step.box === 'center' ? (height - h) / 2 : height - h - 22;
    box.setPosition(bx, by + 10).setAlpha(0);
    scene.tweens.add({ targets: box, y: by, alpha: 1, duration: 220, ease: 'Cubic.easeOut' });
  }

  draw();
}
