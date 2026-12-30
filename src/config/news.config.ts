import type { MenuIcon } from '../gfx/menuIcons';

/** Version du jeu (en bas à droite de l'écran d'accueil, et note de mise à jour). */
export const VERSION = '1.5';

export interface UpdateNote {
  version: string;
  date: string;
  items: { icon: MenuIcon; title: string; text: string }[];
}

/**
 * Notes de mise à jour, la plus récente en premier. Celle de `VERSION` est montrée à la connexion (sauf si le joueur
 * a coché « Ne plus revoir de nouveau ») ; toutes se relisent avec l'icône d'information. Changer `VERSION` fait
 * réapparaître la fenêtre pour tout le monde. 7 lignes au plus par note.
 */
export const NEWS: UpdateNote[] = [
  {
    version: VERSION,
    date: '30 décembre 2026',
    items: [
      { icon: 'survival', title: 'Terrains de Johto, Hoenn, Sinnoh et Unys', text: 'Les 32 mondes ont un nouveau sol et de nouveaux décors, en Aventure comme en Survie.' },
      { icon: 'achievements', title: 'Ligues Pokémon', text: 'Une salle et une arène redessinées pour chaque combat de Ligue, avec le décor de son Légendaire.' },
      { icon: 'adventure', title: 'Mode Hardcore : 4 régions de plus', text: "Terrains, arènes et salles de Ligue des 4 régions passent aussi en version enfer." },
      { icon: 'star', title: 'Les 40 badges', text: 'Tous redessinés. Chaque région a son métal : or, argent, cuivre, acier bleu et acier noir.' },
      { icon: 'prestige', title: 'Badges Hardcore', text: 'De vrais badges à part : le même emblème, fissuré, sur une médaille de fer à pointes.' },
      { icon: 'achievements', title: 'Les 25 coupes de la Ligue', text: 'Une coupe différente pour chaque combat de Ligue, et sa version Hardcore.' },
      { icon: 'dex', title: 'Pokédex : nouveaux filtres', text: 'Affiche seulement tes shiny, ou tes Pokémon avec prestige (de 1 à 5).' },
    ],
  },
  {
    version: '1.4',
    date: '30 décembre 2026',
    items: [
      { icon: 'star', title: 'Nouveau design', text: "Tout le jeu est redessiné, en plus fin : écran d'accueil, menus, objets, attaques et effets." },
      { icon: 'adventure', title: 'Aventure : 5 régions, 40 mondes', text: 'Chaque île et chaque monde a sa propre forme et ses chemins. Chaque région a son bâtiment de Ligue.' },
      { icon: 'survival', title: 'Mode Hardcore', text: 'Les mêmes mondes en version enfer : lave, terre brûlée et cendres qui filent pendant les combats.' },
      { icon: 'attack', title: 'Attaques des boss', text: 'À chaque type son projectile. Un double contour les fait ressortir sur tous les sols.' },
      { icon: 'prestige', title: 'Logos de prestige', text: "Nouveaux emblèmes de joueur, médailles d'entraînement et logos de Pokémon, aussi dans le Pokédex." },
      { icon: 'training', title: 'Améliorations', text: "Cartes de l'Entraînement et choix de niveau plus lisibles, avec de vraies étoiles." },
    ],
  },
  {
    version: '1.3',
    date: '25 décembre 2026',
    items: [
      { icon: 'gift', title: 'Événement « Booster en folie »', text: "Du 25 décembre au 8 janvier : une icône de Noël apparaît sur l'écran d'accueil, sous « Du jour »." },
      { icon: 'daily', title: "Missions de l'événement", text: '3 missions par jour et 12 grandes missions à 5 paliers : elles donnent des cadeaux.' },
      { icon: 'booster', title: "Shop de l'événement", text: "Échange tes cadeaux : 38 boosters, des pièces, des Super Bonbons, un shiny… Ouvert jusqu'au 10 janvier." },
      { icon: 'star', title: 'Booster de Noël, exclusif', text: "10 cartes de toutes les régions, au moins une Épique, shiny 3 fois plus fréquents. À ouvrir dans l'événement." },
      { icon: 'attack', title: 'Ligue : attaques signatures', text: 'Chaque garde et chaque champion a la sienne. Les 5 Maîtres ont une phase 2 !' },
      { icon: 'survival', title: 'Équilibrage', text: "Bonus passifs en chiffres ronds. En partie, il faut plus d'XP après le niveau 20." },
      { icon: 'info', title: 'Anciennes notes de mise à jour', text: 'Relis-les ici quand tu veux : choisis une version avec les onglets du haut.' },
    ],
  },
  {
    version: '1.2',
    date: '25 décembre 2026',
    items: [
      { icon: 'gift', title: 'Cadeau de Noël', text: "Il t'attend sur l'écran d'accueil, à côté de ton Pokémon. Un seul par joueur, jusqu'au 10 janvier !" },
      { icon: 'prestige', title: 'Prestiges des Pokémon', text: 'Au niveau 100, passe un prestige (5 au total) : un emblème, et une attaque de base qui démarre plus haut.' },
      { icon: 'shiny', title: 'Apparences Obsidienne et Prismatique', text: 'Gagnées aux prestiges 3 et 5, pour tous les Pokémon.' },
      { icon: 'dex', title: 'Fenêtre de Pokémon', text: "Dans le Pokédex, touche l'image d'un Pokémon : son apparence et ses prestiges (voir le tutoriel)." },
      { icon: 'survival', title: 'Mode Survie', text: 'Les bonus passifs donnent 3 fois moins de stats : la difficulté reprend le dessus.' },
      { icon: 'attack', title: 'Évolutions max un peu moins fortes', text: 'Attaques : 10 à 15 % de dégâts en moins. Objets : environ 15 % de bonus en moins.' },
      { icon: 'info', title: "Feu d'Enfer retiré", text: 'La traînée de flammes et son évolution Feu Sacré, illisibles, ne sont plus dans le jeu.' },
    ],
  },
  {
    version: '1.1',
    date: '24 décembre 2026',
    items: [
      { icon: 'login', title: 'Récompenses 7 jours', text: 'Un cadeau par jour de connexion, de plus en plus gros. Un jour raté : la série repart au jour 1 !' },
      { icon: 'month', title: 'Missions 30 jours', text: 'Une nouvelle série chaque semaine, 4 semaines de suite. Au bout : un shiny au hasard !' },
      { icon: 'daily', title: 'Missions du jour', text: '4 petites missions chaque jour, et un booster quand elles sont toutes finies.' },
      { icon: 'training', title: "Niveaux d'entraînement gratuits", text: "Gagnés avec les missions et le 7e jour, à utiliser quand tu veux dans l'Entraînement." },
      { icon: 'achievements', title: 'Rang de récompenses', text: "Plus tu avances dans l'Aventure, plus elles sont belles. À suivre dans Succès, Divers." },
      { icon: 'star', title: 'Succès « Chasseur de shiny »', text: 'Paliers bien plus hauts, de 5 à 2 000 shiny vaincus, avec de nouvelles récompenses.' },
      { icon: 'info', title: 'Infos et tutoriel', text: "Cette note se relit avec l'icône d'information, et le tutoriel explique toutes ces nouveautés." },
    ],
  },
];
