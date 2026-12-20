/**
 * Téléphones et tablettes : écran tactile comme commande principale (pas de souris fine).
 * Sert à adapter l'interface (joystick, textes d'aide, pas de rappels de touches du clavier).
 * Le joystick, lui, marche sur tout écran tactile, même un ordinateur portable.
 */
export const IS_TOUCH = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);

/**
 * Réglages de la page pour le tactile : pas de zoom ni de défilement au doigt, pas de sélection de texte,
 * et en portrait sur un téléphone, un message demande de tourner l'écran (le jeu est en paysage, 16:9).
 */
export function setupTouchPage(): void {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'viewport';
    document.head.appendChild(meta);
  }
  meta.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
  const style = document.createElement('style');
  style.textContent = `
    html, body { overscroll-behavior: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
    #jeu, #jeu canvas { touch-action: none; }
    #tourner { display: none; }
    @media (orientation: portrait) and (pointer: coarse) {
      #tourner { display: flex; position: fixed; inset: 0; z-index: 10; flex-direction: column; align-items: center; justify-content: center; gap: 18px;
        padding: 0 24px; background: #0d0f14; color: #ffcb05; font: 600 20px "Pixelify Sans", "Trebuchet MS", sans-serif; text-align: center; }
      #tourner span { font-size: 64px; animation: tourner 1.8s ease-in-out infinite; }
      #tourner small { color: #c9d3ea; font-size: 14px; font-weight: 400; }
    }
    @keyframes tourner { 0%, 20% { transform: rotate(0deg); } 60%, 100% { transform: rotate(-90deg); } }
  `;
  document.head.appendChild(style);
  const msg = document.createElement('div');
  msg.id = 'tourner';
  msg.innerHTML = '<span>📱</span>Tourne ton téléphone pour jouer<small>Le jeu se joue en mode paysage.</small>';
  document.body.appendChild(msg);
  // double-tap : pas de zoom (iOS ignore user-scalable)
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}
