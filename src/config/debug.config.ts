/**
 * Outils de debug (panneau « ⚙ DEBUG » des Paramètres : tout débloquer, +10 000 pièces).
 * Actifs en développement et dans la version « debug » ; la version publiée (VITE_DEBUG=0) les retire,
 * et y ignore un « Tout débloquer » resté activé dans la sauvegarde.
 */
export const DEBUG_TOOLS = import.meta.env.VITE_DEBUG !== '0';
