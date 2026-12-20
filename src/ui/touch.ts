/**
 * Téléphones et tablettes : écran tactile comme commande principale (pas de souris fine).
 * Sert à adapter l'interface (joystick, textes d'aide, pas de rappels de touches du clavier).
 * Le joystick, lui, marche sur tout écran tactile, même un ordinateur portable.
 */
/** Version téléphone (page à part) : écran large, jeu un peu zoomé, commandes au doigt. */
export const PHONE = import.meta.env.VITE_PHONE === '1';

export const IS_TOUCH = PHONE || (typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false));

/** Version téléphone : le jeu est zoomé d'autant (personnages plus gros sur un petit écran). */
export const PHONE_ZOOM = PHONE ? 1.12 : 1;

/** Largeur d'écran de la version téléphone : 540 de haut, la largeur suit le format de l'écran (de 16:9 à 2,2:1 : au-delà, les ennemis apparaîtraient dans les coins de l'écran). */
export function phoneScreenWidth(): number {
  // la zone du jeu (sans l'encoche de l'iPhone en appli plein écran), sinon la fenêtre
  const box = document.getElementById('jeu');
  const w = box?.clientWidth || window.innerWidth;
  const h = box?.clientHeight || window.innerHeight;
  const aspect = w / Math.max(1, h);
  return Math.round(540 * Math.min(2.2, Math.max(16 / 9, aspect)));
}

/** Attend que l'écran soit en paysage (le jeu se lance à la bonne largeur). */
export function whenLandscape(): Promise<void> {
  if (!PHONE || window.innerWidth >= window.innerHeight) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (window.innerWidth < window.innerHeight) return;
      window.removeEventListener('resize', check);
      // la barre d'adresse se replie après la rotation : on laisse la taille se stabiliser
      setTimeout(resolve, 250);
    };
    window.addEventListener('resize', check);
  });
}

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
    /* page fixée à l'écran : dans Safari, elle ne glisse plus sous la barre d'adresse (rien à faire défiler) */
    html, body { position: fixed; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; overflow: hidden; }
    #jeu, #jeu canvas { touch-action: none; }
    #tourner { display: none; }
    @media (orientation: portrait) and (pointer: coarse) {
      #tourner { display: flex; position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 10; flex-direction: column; align-items: center; justify-content: center; gap: 18px;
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
  // iOS fait glisser toute la page au doigt malgré overflow: hidden : seules les listes qui défilent
  // (formulaire de connexion) gardent leur glissement
  document.addEventListener('touchmove', (e) => {
    if (!scrollableParent(e.target)) e.preventDefault();
  }, { passive: false });
  // double-tap : pas de zoom (iOS ignore user-scalable)
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

/** Élément (ou parent) qui défile vraiment au doigt : liste trop longue avec overflow auto/scroll, ou champ de texte. */
function scrollableParent(target: EventTarget | null): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== document.body; el = el.parentElement) {
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) return true;
    const oy = getComputedStyle(el).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) return true;
  }
  return false;
}
