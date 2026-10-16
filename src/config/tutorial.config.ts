import { WORLDS, ADVENTURE } from './adventure.config';
import { DIFFICULTIES, STEP_SECONDS } from './difficulty.config';
import { ECONOMY } from './economy.config';
import { GACHA, RARITY_ORDER } from './gacha.config';
import { MAPS } from './maps.config';
import { BOSSES } from './waves.config';
import { RARITIES } from './rarities.config';

/**
 * Visite guidée de l'écran titre, montrée une fois après le quiz d'un nouveau compte
 * (et à revoir dans les Paramètres).
 * Chaque étape met en lumière une zone du menu (`target`) et l'explique dans une bulle.
 */
export type TutorialTarget = 'hero' | 'coins' | 'account' | `entry:${string}`;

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
}

export function tutorialSteps(partner: string, keys: TutorialKeys): TutorialStep[] {
  const fmt = (n: number) => n.toLocaleString('fr-FR');
  return [
    {
      title: 'Bienvenue, dresseur !',
      text: `Je suis ${partner}, ton partenaire ! Je vais te faire visiter le jeu en quelques étapes.\nTu peux passer ce tutoriel à tout moment, et le revoir dans les Paramètres.`,
      box: 'center',
    },
    {
      title: 'Comment on joue ?',
      text: `En partie, déplace-moi avec ${keys.move} ou les flèches : j'attaque tout seul ! Les Pokémon sauvages vaincus laissent des gemmes d'XP. À chaque niveau, choisis une nouvelle attaque ou un objet (touches ${keys.choices}, ${keys.reroll} pour relancer les choix). Certaines attaques peuvent même évoluer ! ${keys.pause} met le jeu en pause.`,
      target: 'hero',
      box: 'right',
    },
    {
      title: 'Aventure',
      text: `${WORLDS.length} mondes à explorer, chacun avec ${ADVENTURE.stagesPerWorld} étapes. Chaque étape a ses boss, et à l'étape ${ADVENTURE.finalStage}, le boss final du monde t'attend dans son arène : bats-le pour gagner son badge et découvrir le monde suivant. Avec les ${WORLDS.length} badges, la Ligue Pokémon t'attend : les 4 membres du Conseil, puis le Maître ! Deviens Maître de la Ligue de Kanto pour ouvrir Johto, puis Hoenn, Sinnoh et Unys, chacune avec ses 8 mondes et ses Pokémon. Après Unys : le mode Hardcore, les 5 régions à refaire face à des ennemis bien plus forts !`,
      target: 'entry:Adventure',
      box: 'left',
      chips: WORLDS.map((w) => ({ text: MAPS[w.map].name, color: MAPS[w.map].color })),
    },
    {
      title: 'Survie',
      text: `Pas de fin : tiens le plus longtemps possible, sur la carte de ton choix. Toutes les ${STEP_SECONDS} secondes, les Pokémon sauvages deviennent plus forts, et un boss arrive toutes les ${String(BOSSES.mini.everyMinutes).replace('.5', ' min 30').replace(/^(\d+)$/, '$1 minutes')}. Plus la difficulté est haute, plus tu gagnes de pièces !`,
      target: 'entry:Setup',
      box: 'left',
      chips: Object.values(DIFFICULTIES).map((d) => ({ text: `${d.label} · pièces ×${String(d.coinMult).replace('.', ',')}`, color: d.color })),
    },
    {
      title: 'Les pièces',
      text: "Ton trésor ! Tu en ramasses pendant les parties, et tu en gagnes en finissant des étapes de l'Aventure et en réussissant des succès. Elles servent à ouvrir des boosters et à t'entraîner.",
      target: 'coins',
      box: 'left',
    },
    {
      title: 'Booster Shop',
      text: `Le Booster Shop : choisis un booster, Génération 1 (Kanto), 2 (Johto), 3 (Hoenn), 4 (Sinnoh) ou 5 (Unys), et ouvre-le avec tes pièces pour obtenir de nouveaux Pokémon ! ${ECONOMY.pullPrice.x1} pièces la carte, ou ${fmt(ECONOMY.pullPrice.x10)} pour 10 cartes (avec au moins un ${RARITIES[GACHA.tenPullMinRarity].label}). Dans chaque booster, un Légendaire est garanti au bout de ${GACHA.pityLegendary} cartes. Si tu retombes sur un Pokémon que tu as déjà, il te donne des Super Bonbons pour le faire monter de niveau.`,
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
      title: 'Entraînement',
      text: "Des améliorations permanentes, achetées avec tes pièces : attaque, défense, PV, vitesse, critiques, chance… Elles comptent pour tous tes Pokémon, dans l'Aventure comme en Survie. Tout au max ? Passe un prestige (onglet Prestige) : les améliorations repartent à zéro, mais tu gardes un bonus permanent, jusqu'au prestige 10.",
      target: 'entry:Training',
      box: 'left',
    },
    {
      title: 'Succès',
      text: 'Des missions à paliers : vaincre des Pokémon, battre des boss, finir des mondes, survivre en Survie… Chaque palier atteint rapporte des pièces. Une pastille rouge apparaît quand il y a une récompense à récupérer. Chaque partie te donne aussi de l\'XP de joueur (ton niveau est à côté de ton pseudo) : des pièces à chaque niveau et un booster tous les 5 niveaux.',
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
      title: 'Ton compte',
      text: 'Ta progression est sauvegardée sur ton compte, sur cet ordinateur. Clique ici pour changer de compte ou te déconnecter.',
      target: 'account',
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
