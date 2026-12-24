import type { MenuIcon } from '../gfx/menuIcons';

/** Version du jeu (en bas à droite de l'écran d'accueil, et note de mise à jour). */
export const VERSION = '1.1';

/**
 * Note de la dernière mise à jour : montrée à la connexion (sauf si le joueur a coché « Ne plus revoir de nouveau »),
 * et à relire avec l'icône d'information. Changer `VERSION` la fait réapparaître pour tout le monde.
 */
export const NEWS: { title: string; items: { icon: MenuIcon; title: string; text: string }[] } = {
  title: `MISE À JOUR ${VERSION}`,
  items: [
    { icon: 'login', title: 'Récompenses 7 jours', text: 'Un cadeau par jour de connexion, de plus en plus gros. Un jour raté : la série repart au jour 1 !' },
    { icon: 'month', title: 'Missions 30 jours', text: 'Une nouvelle série chaque semaine, 4 semaines de suite. Au bout : un shiny au hasard !' },
    { icon: 'daily', title: 'Missions du jour', text: '4 petites missions chaque jour, et un booster quand elles sont toutes finies.' },
    { icon: 'training', title: "Niveaux d'entraînement gratuits", text: "Gagnés avec les missions et le 7e jour, à utiliser quand tu veux dans l'Entraînement." },
    { icon: 'achievements', title: 'Rang de récompenses', text: "Plus tu avances dans l'Aventure, plus elles sont belles. À suivre dans Succès, Divers." },
    { icon: 'star', title: 'Succès « Chasseur de shiny »', text: 'Paliers bien plus hauts, de 5 à 2 000 shiny vaincus, avec de nouvelles récompenses.' },
    { icon: 'info', title: 'Infos et tutoriel', text: "Cette note se relit avec l'icône d'information, et le tutoriel explique toutes ces nouveautés." },
  ],
};
