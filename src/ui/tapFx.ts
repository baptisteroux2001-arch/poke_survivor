import Phaser from 'phaser';

/**
 * Retour visuel discret à chaque appui dans les menus : un petit anneau clair s'ouvre sous le doigt
 * (ou le clic) et s'efface en 0,35 s. Dessiné en HTML par-dessus le jeu (rien à charger côté Phaser,
 * aucun coût quand on ne touche pas l'écran). Pas pendant une partie en cours : le doigt y tient le joystick.
 */
export function setupTapFeedback(game: Phaser.Game): void {
  if (typeof document === 'undefined') return;
  const style = document.createElement('style');
  style.textContent = `
    .tap-fx { position: fixed; left: 0; top: 0; width: 38px; height: 38px; margin: -19px 0 0 -19px; border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.75); background: radial-gradient(circle, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0) 62%);
      box-shadow: 0 0 0 1px rgba(11, 14, 22, 0.3), 0 0 6px rgba(255, 213, 79, 0.35); pointer-events: none; z-index: 5; animation: tap-fx 0.36s ease-out forwards; }
    @keyframes tap-fx { from { transform: scale(0.35); opacity: 0.85; } to { transform: scale(1.15); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .tap-fx { animation-duration: 0.2s; } }
  `;
  document.head.appendChild(style);
  game.canvas.addEventListener('pointerdown', (e) => {
    // partie en cours (non mise en pause) : pas d'anneau sous le joystick
    if (game.scene.isActive('Game')) return;
    const fx = document.createElement('div');
    fx.className = 'tap-fx';
    fx.style.left = `${e.clientX}px`;
    fx.style.top = `${e.clientY}px`;
    fx.addEventListener('animationend', () => fx.remove());
    document.body.appendChild(fx);
    // filet de sécurité si l'animation ne se termine pas (onglet masqué…)
    setTimeout(() => fx.remove(), 800);
  });
}
