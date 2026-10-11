import Phaser from 'phaser';
import { save } from './save';

/**
 * Touches personnalisables (Paramètres → Touches). On stocke un code de touche par action ;
 * les flèches (déplacement / menus) et Échap (pause / retour) marchent toujours en plus.
 */
export type ActionId = 'up' | 'down' | 'left' | 'right' | 'pause' | 'choice1' | 'choice2' | 'choice3' | 'choice4' | 'reroll';

const K = Phaser.Input.Keyboard.KeyCodes;

export const ACTIONS: { id: ActionId; label: string; fallback?: number }[] = [
  { id: 'up', label: 'Haut', fallback: K.UP },
  { id: 'down', label: 'Bas', fallback: K.DOWN },
  { id: 'left', label: 'Gauche', fallback: K.LEFT },
  { id: 'right', label: 'Droite', fallback: K.RIGHT },
  { id: 'pause', label: 'Pause', fallback: K.ESC },
  { id: 'choice1', label: 'Choix 1', fallback: K.NUMPAD_ONE },
  { id: 'choice2', label: 'Choix 2', fallback: K.NUMPAD_TWO },
  { id: 'choice3', label: 'Choix 3', fallback: K.NUMPAD_THREE },
  { id: 'choice4', label: 'Choix 4', fallback: K.NUMPAD_FOUR },
  { id: 'reroll', label: 'Relancer les choix' },
];

export const DEFAULT_KEYS: Record<ActionId, number> = {
  up: K.Z,
  down: K.S,
  left: K.Q,
  right: K.D,
  pause: K.ESC,
  choice1: K.ONE,
  choice2: K.TWO,
  choice3: K.THREE,
  choice4: K.FOUR,
  reroll: K.R,
};

export function keyOf(id: ActionId): number {
  return save.data.settings.keys[id] ?? DEFAULT_KEYS[id];
}

/** Codes qui déclenchent l'action : la touche choisie + la touche de secours. */
export function codesOf(id: ActionId): number[] {
  const fb = ACTIONS.find((a) => a.id === id)?.fallback;
  const k = keyOf(id);
  return fb !== undefined && fb !== k ? [k, fb] : [k];
}

const NAMES: Record<string, string> = {
  ESC: 'Échap', SPACE: 'Espace', ENTER: 'Entrée', SHIFT: 'Maj', CTRL: 'Ctrl', ALT: 'Alt', TAB: 'Tab', BACKSPACE: 'Retour arr.',
  UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→', DELETE: 'Suppr', INSERT: 'Inser', HOME: 'Début', END: 'Fin', PAGE_UP: 'Page ↑', PAGE_DOWN: 'Page ↓',
  CAPS_LOCK: 'Verr. maj', COMMA: ',', PERIOD: '.', SEMICOLON: ';', COLON: ':', MINUS: '-', PLUS: '+', FORWARD_SLASH: '/', BACK_SLASH: '\\',
  QUOTES: "'", BACKTICK: '`', OPEN_BRACKET: '[', CLOSED_BRACKET: ']',
  ZERO: '0', ONE: '1', TWO: '2', THREE: '3', FOUR: '4', FIVE: '5', SIX: '6', SEVEN: '7', EIGHT: '8', NINE: '9',
};

let byCode: Map<number, string> | null = null;

/** Nom lisible d'une touche (« Z », « Espace », « Pavé 1 »…). */
export function keyName(code: number): string {
  if (!byCode) {
    byCode = new Map();
    for (const [name, c] of Object.entries(K)) if (!byCode.has(c)) byCode.set(c, name);
  }
  const n = byCode.get(code);
  if (!n) return `Touche ${code}`;
  if (NAMES[n]) return NAMES[n];
  if (n.startsWith('NUMPAD_')) {
    const d = NAMES[n.slice(7)];
    return d ? `Pavé ${d}` : `Pavé ${n.slice(7).toLowerCase()}`;
  }
  return n.length === 1 || /^F\d+$/.test(n) ? n : n.charAt(0) + n.slice(1).toLowerCase().replace(/_/g, ' ');
}

/** Associe une touche à une action ; si elle servait déjà ailleurs, les deux actions échangent leurs touches. */
export function rebind(id: ActionId, code: number): void {
  const keys = save.data.settings.keys;
  const old = keyOf(id);
  for (const a of ACTIONS) if (a.id !== id && keyOf(a.id) === code) keys[a.id] = old;
  keys[id] = code;
  save.write();
}

export function resetKeys(): void {
  save.data.settings.keys = {};
  save.write();
}

/** Appelle `fn` quand une des touches de l'action est enfoncée (dans cette scène). */
export function onAction(scene: Phaser.Scene, id: ActionId, fn: () => void): void {
  for (const c of codesOf(id)) scene.input.keyboard!.addKey(c).on('down', fn);
}
