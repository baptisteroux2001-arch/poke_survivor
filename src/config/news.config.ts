import type { MenuIcon } from '../gfx/menuIcons';

/** Version du jeu (en bas à droite de l'écran d'accueil, et note de mise à jour). */
export const VERSION = '1.2';

/**
 * Note de la dernière mise à jour : montrée à la connexion (sauf si le joueur a coché « Ne plus revoir de nouveau »),
 * et à relire avec l'icône d'information. Changer `VERSION` la fait réapparaître pour tout le monde.
 */
export const NEWS: { title: string; items: { icon: MenuIcon; title: string; text: string }[] } = {
  title: `MISE À JOUR ${VERSION}`,
  items: [
    { icon: 'gift', title: 'Cadeau de Noël', text: "Il t'attend sur l'écran d'accueil, à côté de ton Pokémon. Un seul par joueur, jusqu'au 10 janvier !" },
    { icon: 'prestige', title: 'Prestiges des Pokémon', text: 'Au niveau 100, passe un prestige (5 au total) : un emblème, et une attaque de base qui démarre plus haut.' },
    { icon: 'shiny', title: 'Apparences Obsidienne et Prismatique', text: 'Gagnées aux prestiges 3 et 5, pour tous les Pokémon.' },
    { icon: 'dex', title: 'Fenêtre de Pokémon', text: "Dans le Pokédex, touche l'image d'un Pokémon : son apparence et ses prestiges (voir le tutoriel)." },
    { icon: 'survival', title: 'Mode Survie', text: 'Les bonus passifs donnent 3 fois moins de stats : la difficulté reprend le dessus.' },
    { icon: 'attack', title: 'Évolutions max un peu moins fortes', text: 'Attaques : 10 à 15 % de dégâts en moins. Objets : environ 15 % de bonus en moins.' },
    { icon: 'info', title: "Feu d'Enfer retiré", text: 'La traînée de flammes et son évolution Feu Sacré, illisibles, ne sont plus dans le jeu.' },
  ],
};
