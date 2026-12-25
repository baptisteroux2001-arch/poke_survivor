import { WORLDS, ADVENTURE, HARDCORE } from './adventure.config';
import { PLAYER, REWARD_BOOSTERS, REWARD_BOOSTER_IDS } from './player.config';
import { DIFFICULTIES, STEP_SECONDS } from './difficulty.config';
import { ECONOMY } from './economy.config';
import { GACHA, RARITY_ORDER } from './gacha.config';
import { MAPS } from './maps.config';
import { BOSSES } from './waves.config';
import { RARITIES } from './rarities.config';
import { LOOKS, LOOK_IDS, MAX_POKEMON_PRESTIGE, PRESTIGE_REWARDS, lookPrestige } from './prestige.config';
import { POKEMON_LEVELS } from './progression.config';
import { LONG_MISSIONS, XMAS_EVENT } from './event.config';
import { DAILY_COUNT, LOGIN_DAYS, MONTH, WEEK_COUNT } from './missions.config';

/**
 * Visite guidée de l'écran titre, montrée une fois après le quiz d'un nouveau compte
 * (et à revoir dans les Paramètres).
 * Chaque étape met en lumière une zone du menu (`target`) et l'explique dans une bulle.
 */
export type TutorialTarget = 'hero' | 'coins' | 'account' | `icon:${'news' | 'login' | 'month' | 'daily' | 'event'}` | `entry:${string}`;

export interface TutorialStep {
  title: string;
  text: string;
  /** Zone mise en lumière (aucune : toute la scène est assombrie). */
  target?: TutorialTarget;
  /** Côté de la bulle (à l'opposé de la zone éclairée). */
  box: 'left' | 'right' | 'center';
  /** Petites étiquettes colorées sous le texte (mondes, raretés…). */
  chips?: { text: string; color: number }[];
}

/** Touches actuelles du joueur, pour que le texte suive ses réglages. */
export interface TutorialKeys {
  move: string;
  choices: string;
  reroll: string;
  pause: string;
  /** Téléphone ou tablette : commandes au doigt. */
  touch?: boolean;
}

export function tutorialSteps(partner: string, keys: TutorialKeys): TutorialStep[] {
  const fmt = (n: number) => n.toLocaleString('fr-FR');
  // « 1, 2 et 4 »
  const attackPrestiges = PRESTIGE_REWARDS.flatMap((r, i) => (r.kind === 'attack' ? [i + 1] : [])).join(', ').replace(/, (\d+)$/, ' et $1');
  return [
    {
      title: 'Bienvenue, dresseur !',
      text: `Je suis ${partner}, ton partenaire ! Je vais te faire visiter le jeu en quelques étapes.\nTu peux passer ce tutoriel à tout moment, et le revoir dans les Paramètres.`,
      box: 'center',
    },
    {
      title: 'Comment on joue ?',
      text: keys.touch
        ? `En partie, pose ton doigt n'importe où sur l'écran et glisse pour me déplacer : j'attaque tout seul ! Les Pokémon sauvages vaincus laissent des gemmes d'XP. À chaque niveau, touche une carte pour choisir une nouvelle attaque ou un objet (bouton « Relancer » pour d'autres choix si tu as des relances). Certaines attaques peuvent même évoluer ! Le bouton ❚❚ en haut met le jeu en pause.`
        : `En partie, déplace-moi avec ${keys.move} ou les flèches : j'attaque tout seul ! Les Pokémon sauvages vaincus laissent des gemmes d'XP. À chaque niveau, choisis une nouvelle attaque ou un objet (touches ${keys.choices} ; bouton « Relancer » ou ${keys.reroll} pour relancer les choix si tu as des relances). Certaines attaques peuvent même évoluer ! ${keys.pause} (ou le bouton ❚❚ en haut) met le jeu en pause.`,
      target: 'hero',
      box: 'right',
    },
    {
      title: 'Aventure',
      text: `${WORLDS.length} mondes à explorer, chacun avec ${ADVENTURE.stagesPerWorld} étapes. Chaque étape a ses boss, et à l'étape ${ADVENTURE.finalStage}, le boss final du monde t'attend dans son arène : bats-le pour gagner son badge et découvrir le monde suivant. Avec les ${WORLDS.length} badges, la Ligue Pokémon t'attend : les 4 membres du Conseil, puis le Maître ! Deviens Maître de la Ligue de Kanto pour ouvrir Johto, puis Hoenn, Sinnoh et Unys, chacune avec ses 8 mondes et ses Pokémon. Après Unys, le mode ${HARDCORE.name} s'ouvre (bouton en haut à droite de la carte) : les 5 régions à refaire face à des ennemis bien plus forts, avec des boosters à gagner !`,
      target: 'entry:Adventure',
      box: 'left',
      chips: WORLDS.map((w) => ({ text: MAPS[w.map].name, color: MAPS[w.map].color })),
    },
    {
      title: 'Survie',
      text: `Pas de fin : tiens le plus longtemps possible ! Choisis une région (ou le mélange) : la carte est tirée au hasard parmi les siennes. Toutes les ${STEP_SECONDS} secondes, les Pokémon sauvages deviennent plus forts, et un boss arrive toutes les ${String(BOSSES.mini.everyMinutes).replace('.5', ' min 30').replace(/^(\d+)$/, '$1 minutes')}. Plus la difficulté est haute, plus tu gagnes de pièces et d'XP !`,
      target: 'entry:Setup',
      box: 'left',
      chips: Object.values(DIFFICULTIES).map((d) => ({ text: `${d.label} · pièces ×${String(d.coinMult).replace('.', ',')}`, color: d.color })),
    },
    {
      title: 'Les pièces',
      text: "Ton trésor ! Tu en ramasses pendant les parties, et tu en gagnes en finissant des étapes de l'Aventure, en réussissant des succès et en montant de niveau de joueur. Elles servent à ouvrir des boosters et à t'entraîner.",
      target: 'coins',
      box: 'left',
    },
    {
      title: 'Booster Shop',
      text: `Le Booster Shop : choisis un booster, Génération 1 (Kanto), 2 (Johto), 3 (Hoenn), 4 (Sinnoh) ou 5 (Unys), et ouvre-le avec tes pièces pour obtenir de nouveaux Pokémon ! ${ECONOMY.pullPrice.x1} pièces la carte, ou ${fmt(ECONOMY.pullPrice.x10)} pour 10 cartes (avec au moins un ${RARITIES[GACHA.tenPullMinRarity].label}). Dans chaque booster, un Légendaire est garanti au bout de ${GACHA.pityLegendary} cartes. Si tu retombes sur un Pokémon que tu as déjà, il te donne des Super Bonbons pour le faire monter de niveau. Les boosters gagnés (${REWARD_BOOSTER_IDS.map((id) => REWARD_BOOSTERS[id].name.replace('Booster ', '')).join(', ')}) s'ouvrent ici aussi : leur rareté est garantie, et jamais dépassée.`,
      target: 'entry:Gacha',
      box: 'left',
      chips: RARITY_ORDER.map((r) => ({ text: RARITIES[r].label, color: RARITIES[r].color })),
    },
    {
      title: 'Pokédex',
      text: "Tous les Pokémon du jeu, et ceux que tu possèdes. C'est ici que tu choisis avec qui tu pars en partie : chacun a ses types et son attaque signature. Chaque Pokémon gagne de l'XP quand tu joues avec lui, jusqu'au niveau 100 ; donne-lui ses Super Bonbons (gagnés avec ses doublons) pour qu'il monte plus vite.",
      target: 'entry:Collection',
      box: 'left',
    },
    {
      title: 'Prestiges des Pokémon',
      text: `Au niveau ${POKEMON_LEVELS.maxLevel}, un Pokémon peut passer un prestige : il repart au niveau 1, mais gagne une récompense pour toujours ! Il y en a ${MAX_POKEMON_PRESTIGE} par Pokémon : son attaque de base démarre à un niveau plus haut (prestiges ${attackPrestiges}), il porte un emblème de plus en plus beau, et il débloque les apparences ${LOOKS.obsidienne.name} (prestige ${lookPrestige('obsidienne')}) et ${LOOKS.prismatique.name} (prestige ${lookPrestige('prismatique')}). Dans le Pokédex, le bouton « Apparence / Prestige » de sa fiche ouvre sa fenêtre : tu y choisis son apparence (normale, shiny, obsidienne, prismatique) et tu y passes ses prestiges. Une pastille rouge te prévient quand un prestige est possible.`,
      target: 'entry:Collection',
      box: 'left',
      chips: LOOK_IDS.map((id) => ({ text: LOOKS[id].name, color: LOOKS[id].color })),
    },
    {
      title: 'Entraînement',
      text: "Des améliorations permanentes, achetées avec tes pièces : attaque, défense, PV, vitesse, critiques, chance… Elles comptent pour tous tes Pokémon, dans l'Aventure comme en Survie. Tout au max ? Passe un prestige (onglet Prestige) : les améliorations repartent à zéro, mais tu gardes un bonus permanent qui grandit à chaque prestige. Au prestige 10, il vaut un entraînement complet en plus !",
      target: 'entry:Training',
      box: 'left',
    },
    {
      title: 'Succès',
      text: `Des missions à paliers : vaincre des Pokémon, battre des boss, finir des mondes (aussi en ${HARDCORE.name}), survivre en Survie, monter tes Pokémon de niveau… Chaque palier atteint rapporte des pièces. Une pastille rouge apparaît quand il y a une récompense à récupérer.`,
      target: 'entry:Achievements',
      box: 'left',
    },
    {
      title: 'Paramètres',
      text: 'Règle le volume de la musique et des sons, et change les touches du clavier. Tu peux aussi y revoir ce tutoriel.',
      target: 'entry:Settings',
      box: 'left',
    },
    {
      title: 'Ton profil',
      text: `Ton profil ! Chaque partie te donne de l'XP de joueur : ${PLAYER.levels} niveaux et ${PLAYER.prestiges} prestiges, avec des pièces à chaque niveau et un booster tous les 5 niveaux, à récupérer toi-même avec le bouton Récompenses (une pastille rouge te prévient). Clique ici pour voir tes statistiques, copier ton code de sauvegarde (pour retrouver ta partie sur un autre appareil), changer de compte ou te déconnecter.`,
      target: 'account',
      box: 'right',
    },
    {
      title: `Récompenses ${LOGIN_DAYS} jours`,
      text: `Un cadeau t'attend chaque jour où tu te connectes : pièces, Super Bonbons, XP, booster… et le ${LOGIN_DAYS}e jour, un booster plus rare et un niveau d'entraînement gratuit ! Attention : si tu rates un jour, la série repart au jour 1. Après le ${LOGIN_DAYS}e jour, une nouvelle série commence.`,
      target: 'icon:login',
      box: 'right',
    },
    {
      title: `Missions ${MONTH.days} jours`,
      text: `Chaque semaine, ${WEEK_COUNT} nouvelles missions s'ouvrent, pendant ${MONTH.weeks} semaines. Les missions des semaines passées restent faisables jusqu'à la fin des ${MONTH.days} jours ; ensuite, tout repart à zéro avec de nouvelles missions. Finis une semaine entière pour un bonus, et les ${MONTH.weeks} semaines pour gagner un Pokémon shiny au hasard ! Plus tu avances dans l'Aventure, plus les récompenses sont belles.`,
      target: 'icon:month',
      box: 'right',
    },
    {
      title: 'Missions du jour',
      text: `${DAILY_COUNT} petites missions par jour : vaincre des Pokémon, gagner des étapes, ouvrir des cartes… Chacune a sa récompense, et un booster t'attend quand elles sont toutes finies. Elles changent à minuit. Une pastille rouge te prévient quand il y a quelque chose à récupérer. Et tout en haut, l'icône d'information te montre les nouveautés du jeu.`,
      target: 'icon:daily',
      box: 'right',
    },
    {
      // montrée seulement pendant l'événement (l'icône n'existe pas en dehors)
      title: `Événement « ${XMAS_EVENT.name} »`,
      text: `L'événement de Noël, pendant 2 semaines ! ${XMAS_EVENT.daily.count} missions par jour et ${LONG_MISSIONS.length} grandes missions à ${XMAS_EVENT.tierGifts.length} paliers te donnent des cadeaux. Échange-les dans son shop contre des boosters, des pièces et bien d'autres récompenses. Le Booster de Noël n'existe que là : ses cartes viennent de toutes les régions à la fois. Il s'ouvre ici, dans l'onglet Booster ; les autres boosters s'ouvrent dans le Booster Shop.`,
      target: 'icon:event',
      box: 'right',
    },
    {
      title: 'À toi de jouer !',
      text: `Mon conseil : commence par l'Aventure, monde 1 — ${MAPS[WORLDS[0].map].name}. Gagne des pièces, ouvre des boosters pour trouver de nouveaux Pokémon et entraîne-toi pour aller toujours plus loin. Bonne chance, dresseur !`,
      target: 'entry:Adventure',
      box: 'left',
    },
  ];
}
