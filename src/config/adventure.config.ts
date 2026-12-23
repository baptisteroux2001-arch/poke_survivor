import type { EnemyId } from './enemies.config';
import type { ArenaId, MapId, RegionId } from './maps.config';
import type { RewardBoosterId } from './player.config';

/**
 * Mode Aventure : 8 mondes de 10 étapes (1-1 … 8-10), puis la Ligue (5 niveaux).
 * Chaque étape se joue en `rounds` manches de `roundSeconds` secondes :
 * - manche 10 : un micro-boss ;
 * - manche 20 : le boss de l'étape (micro-boss, mini-boss à l'étape 5, boss du monde à l'étape 10).
 *   L'étape est gagnée quand ce boss est vaincu.
 * La difficulté suit une seule courbe, sans jamais redescendre : monde après monde, puis la Ligue, puis la région
 * suivante, et enfin le Hardcore (voir `difficultyAt`). Tous les multiplicateurs en découlent. Elle monte aussi un peu
 * de manche en manche.
 */
export const ADVENTURE = {
  rounds: 20,
  /** Durée maximale d'une manche : une manche vidée (plus aucun Pokémon) passe à la suivante après `clearPauseMs`. */
  roundSeconds: 12,
  clearPauseMs: 1200,
  microRound: 10,
  /**
   * Pokémon sauvages par manche (nombre fixe, ils ne réapparaissent pas une fois vaincus) :
   * (waveBase + wavePerRound × (manche − 1)) × waveMult. Manche 20 : aucun, seulement le boss.
   */
  waveBase: 12,
  wavePerRound: 3,
  /**
   * Courbe de difficulté `g` : 1 point par étape à Kanto (10 par monde), puis la montée ralentit en douceur vers
   * `slope` point par étape (≈ 4,5 par monde), sans palier ni marche arrière. `ease` = points gagnés pendant ce ralentissement.
   * `regionLength` : longueur d'une région (80 étapes, Ligue de 84 à 100, puis la région suivante juste après).
   * Repères : fin de Kanto 100, Johto ≈ 169, Hoenn ≈ 218, Sinnoh ≈ 264, Unys ≈ 310, fin du Hardcore ≈ 539.
   */
  curve: { linear: 100, slope: 0.45, ease: 26, regionLength: 102 },
  /**
   * Bonus qui montent toujours mais de moins en moins vite, sans dépasser `max` : max × (1 − e^(−g / scale)).
   * - wave : nombre de Pokémon par manche (×1 au début, ≈ ×1,75 fin de Kanto, ×3 au début du Hardcore, ≈ ×3,9 à la fin) ;
   * - speed : vitesse des Pokémon sauvages et des boss (jamais plus de +35 %, pour que tout reste esquivable) ;
   * - bossAttack : cadence d'attaque des boss.
   */
  ramps: {
    wave: { max: 4.95, scale: 600 },
    speed: { max: 0.35, scale: 180 },
    bossAttack: { max: 0.9, scale: 300 },
  },
  /** Ils arrivent par petits groupes pendant cette part de la manche. */
  waveSpawnWindow: 0.6,
  waveGroup: { min: 2, max: 5 },
  /** Les espèces plus fortes de la carte arrivent au fil des manches (1 manche ≈ 0,45 « minute » de la carte). */
  minutesPerRound: 0.45,
  stagesPerWorld: 10,
  miniStage: 5,
  finalStage: 10,

  /** Pokémon sauvages : PV × (1 + hpPerStage × g), dégâts × (1 + damagePerStage × g). */
  hpPerStage: 0.035,
  damagePerStage: 0.025,
  /** Dans une étape, chaque manche ajoute ce pourcentage (manche 1 = rien). */
  hpPerRound: 0.025,
  damagePerRound: 0.012,
  /** PV et dégâts de base des boss de l'Aventure (× le multiplicateur de l'étape). */
  bosses: {
    micro: { hp: 700, damage: 14 },
    mini: { hp: 2500, damage: 22 },
    boss: { hp: 6000, damage: 38 },
    champion: { hp: 16000, damage: 55 },
  },

  /**
   * Pièces pour une étape gagnée (1re fois) : base + perWorld par monde de Kanto, puis perWorldLater par monde
   * (la région suivante continue où la précédente s'est arrêtée, Hardcore compris) + perStage × (étape − 1),
   * × miniMult à l'étape du mini-boss, × finalMult à celle du boss ; rejouer : × replayMult.
   */
  rewards: { base: 30, perWorld: 30, perWorldLater: 10, perStage: 10, miniMult: 2, finalMult: 3, replayMult: 0.4 },
};

export interface WorldDef {
  map: MapId;
  /** Badge gagné en finissant le monde. */
  badge: { name: string; color: number; shape: BadgeShape };
  /**
   * Boss de chaque étape (1 à 10) : [manche 10, manche 20]. La manche 20 des étapes 5 et 10 (null)
   * est le boss du milieu (`mini`) et le boss final du monde (`final`). Un Pokémon revient au plus deux fois.
   */
  bosses: [EnemyId, EnemyId | null][];
  /** Boss de l'étape 5 et boss final de l'étape 10. */
  mini: EnemyId;
  final: EnemyId;
}

export type BadgeShape =
  | 'prisme' | 'goutte' | 'ame' | 'eclair' | 'roc' | 'flamme' | 'marais' | 'terre'
  // Johto
  | 'essaim' | 'maree' | 'runes' | 'plaine' | 'brasier' | 'mineral' | 'brume' | 'glacier'
  // Hoenn
  | 'feuillage' | 'pluie' | 'dune' | 'dynamo' | 'chaleur' | 'meteore' | 'esprit' | 'plume'
  // Sinnoh
  | 'foret' | 'palustre' | 'charbon' | 'phare' | 'relique' | 'fange' | 'glacon' | 'pave'
  // Unys
  | 'trio' | 'jet' | 'sismique' | 'volt' | 'cloche' | 'basique' | 'stalactite' | 'legende';

/** Les 8 mondes de Kanto, dans l'ordre de l'aventure. Les Pokémon sauvages sont ceux de la carte (maps.config.ts). */
export const WORLDS: WorldDef[] = [
  {
    map: 'prairie',
    badge: { name: 'Badge Prisme', color: 0x66bb6a, shape: 'prisme' },
    bosses: [['machoc', 'roucoups'], ['racaillou', 'herbizarre'], ['tentacool', 'evoli'], ['voltorbe', 'leveinard'], ['fantominus', null], ['bulbizarre', 'metamorph'], ['herbizarre', 'racaillou'], ['leveinard', 'tentacool'], ['evoli', 'voltorbe'], ['fantominus', null]],
    mini: 'roucarnage',
    final: 'ronflex',
  },
  {
    map: 'ocean',
    badge: { name: 'Badge Cascade', color: 0x42a5f5, shape: 'goutte' },
    bosses: [['stari', 'carapuce'], ['tentacool', 'staross'], ['magicarpe', 'carabaffe'], ['aquali', 'tentacruel'], ['staross', null], ['carapuce', 'aquali'], ['tentacruel', 'stari'], ['carabaffe', 'leviator'], ['leviator', 'tentacool'], ['magicarpe', null]],
    mini: 'lokhlass',
    final: 'tortank',
  },
  {
    map: 'desert',
    badge: { name: 'Badge Âme', color: 0xf06aa8, shape: 'ame' },
    bosses: [['goupix', 'machoc'], ['abra', 'insecateur'], ['racaillou', 'kadabra'], ['caninos', 'machopeur'], ['insecateur', null], ['pyroli', 'gravalanch'], ['kadabra', 'caninos'], ['machopeur', 'pyroli'], ['goupix', 'gravalanch'], ['machoc', null]],
    mini: 'feunard',
    final: 'mackogneur',
  },
  {
    map: 'centrale',
    badge: { name: 'Badge Foudre', color: 0xffd54f, shape: 'eclair' },
    bosses: [['pikachu', 'voltorbe'], ['metamorph', 'electrode'], ['voltorbe', 'kadabra'], ['pikachu', 'voltali'], ['machopeur', null], ['electrode', 'magmar'], ['metamorph', 'voltali'], ['kadabra', 'raichu'], ['magmar', 'evoli'], ['machopeur', null]],
    mini: 'raichu',
    final: 'elektek',
  },
  {
    map: 'roche',
    badge: { name: 'Badge Roche', color: 0xa1887f, shape: 'roc' },
    bosses: [['racaillou', 'machoc'], ['fantominus', 'minidraco'], ['roucoups', 'gravalanch'], ['machoc', 'spectrum'], ['racaillou', null], ['minidraco', 'machopeur'], ['gravalanch', 'fantominus'], ['roucoups', 'spectrum'], ['machopeur', 'ptera'], ['mackogneur', null]],
    mini: 'ptera',
    final: 'grolem',
  },
  {
    map: 'volcan',
    badge: { name: 'Badge Volcan', color: 0xef5350, shape: 'flamme' },
    bosses: [['salameche', 'goupix'], ['caninos', 'voltorbe'], ['reptincel', 'pyroli'], ['electrode', 'magmar'], ['goupix', null], ['salameche', 'feunard'], ['caninos', 'gravalanch'], ['electrode', 'reptincel'], ['pyroli', 'magmar'], ['feunard', null]],
    mini: 'arcanin',
    final: 'dracaufeu',
  },
  {
    map: 'tour',
    badge: { name: 'Badge Marais', color: 0xf0c028, shape: 'marais' },
    bosses: [['fantominus', 'abra'], ['metamorph', 'spectrum'], ['kadabra', 'tentacruel'], ['staross', 'leveinard'], ['spectrum', null], ['abra', 'metamorph'], ['fantominus', 'kadabra'], ['tentacruel', 'staross'], ['leveinard', 'ectoplasma'], ['florizarre', null]],
    mini: 'ectoplasma',
    final: 'alakazam',
  },
  {
    map: 'antre',
    badge: { name: 'Badge Terre', color: 0x4aa84a, shape: 'terre' },
    bosses: [['minidraco', 'magicarpe'], ['carabaffe', 'draco'], ['ptera', 'lokhlass'], ['minidraco', 'roucarnage'], ['draco', null], ['magicarpe', 'dracaufeu'], ['carabaffe', 'ptera'], ['lokhlass', 'tortank'], ['roucarnage', 'dracaufeu'], ['tortank', null]],
    mini: 'leviator',
    final: 'dracolosse',
  },
];

/** Les 8 mondes de Johto (Pokémon de la 2e génération seulement). */
export const JOHTO_WORLDS: WorldDef[] = [
  {
    map: 'bois_chenes',
    badge: { name: 'Badge Essaim', color: 0xa8c838, shape: 'essaim' },
    bosses: [['coxy', 'mimigal'], ['hoothoot', 'fouinar'], ['yanma', 'macronium'], ['coxyclaque', 'migalos'], ['noarfang', null], ['coxy', 'hoothoot'], ['fouinar', 'yanma'], ['mimigal', 'macronium'], ['coxyclaque', 'migalos'], ['noarfang', null]],
    mini: 'foretress',
    final: 'meganium',
  },
  {
    map: 'iles_tourbillon',
    badge: { name: 'Badge Marée', color: 0x3a9ae8, shape: 'maree' },
    bosses: [['marill', 'loupio'], ['remoraid', 'qwilfish'], ['corayon', 'crocrodil'], ['demanta', 'lanturn'], ['octillery', null], ['azumarill', 'loupio'], ['marill', 'remoraid'], ['qwilfish', 'crocrodil'], ['corayon', 'lanturn'], ['demanta', null]],
    mini: 'tarpaud',
    final: 'aligatueur',
  },
  {
    map: 'ruines_alpha',
    badge: { name: 'Badge Runes', color: 0xd8a050, shape: 'runes' },
    bosses: [['zarbi', 'natu'], ['axoloto', 'phanpy'], ['simularbre', 'girafarig'], ['maraiste', 'qulbutoke'], ['xatu', null], ['zarbi', 'natu'], ['axoloto', 'phanpy'], ['simularbre', 'maraiste'], ['girafarig', 'xatu'], ['qulbutoke', null]],
    mini: 'donphan',
    final: 'mentali',
  },
  {
    map: 'ferme',
    badge: { name: 'Badge Plaine', color: 0xf0d050, shape: 'plaine' },
    bosses: [['wattouat', 'snubbull'], ['teddiursa', 'elekid'], ['cerfrousse', 'lainergie'], ['capumain', 'granbull'], ['ecremeuh', null], ['wattouat', 'elekid'], ['snubbull', 'teddiursa'], ['cerfrousse', 'capumain'], ['lainergie', 'granbull'], ['ecremeuh', null]],
    mini: 'ursaring',
    final: 'pharamp',
  },
  {
    map: 'tour_cendree',
    badge: { name: 'Badge Brasier', color: 0xf06a2a, shape: 'brasier' },
    bosses: [['limagma', 'magby'], ['malosse', 'cornebre'], ['feurisson', 'volcaropod'], ['hericendre', 'noctali'], ['airmure', null], ['magby', 'limagma'], ['malosse', 'feurisson'], ['cornebre', 'volcaropod'], ['noctali', 'airmure'], ['hericendre', null]],
    mini: 'demolosse',
    final: 'typhlosion',
  },
  {
    map: 'mont_argente',
    badge: { name: 'Badge Minéral', color: 0xa8b0c8, shape: 'mineral' },
    bosses: [['embrylex', 'debugant'], ['caratroc', 'insolourdo'], ['ymphect', 'donphan'], ['kapoera', 'scarhino'], ['airmure', null], ['embrylex', 'debugant'], ['caratroc', 'insolourdo'], ['ymphect', 'donphan'], ['kapoera', 'airmure'], ['scarhino', null]],
    mini: 'steelix',
    final: 'tyranocif',
  },
  {
    map: 'tour_carillon',
    badge: { name: 'Badge Brume', color: 0xb88ae0, shape: 'brume' },
    bosses: [['feuforeve', 'melo'], ['toudoudou', 'togepi'], ['queulorior', 'togetic'], ['cornebre', 'xatu'], ['mentali', null], ['melo', 'feuforeve'], ['toudoudou', 'queulorior'], ['togepi', 'cornebre'], ['xatu', 'togetic'], ['mentali', null]],
    mini: 'porygon2',
    final: 'noctali',
  },
  {
    map: 'grotte_glace',
    badge: { name: 'Badge Glacier', color: 0x8ae0f8, shape: 'glacier' },
    bosses: [['marcacrin', 'lippouti'], ['cadoizo', 'farfuret'], ['demanta', 'lanturn'], ['steelix', 'tarpaud'], ['airmure', null], ['lippouti', 'marcacrin'], ['cadoizo', 'demanta'], ['farfuret', 'lanturn'], ['tarpaud', 'steelix'], ['airmure', null]],
    mini: 'cochignon',
    final: 'hyporoi',
  },
];

/** Les 8 mondes de Hoenn (Pokémon de la 3e génération seulement). */
export const HOENN_WORLDS: WorldDef[] = [
  {
    map: 'foret_tropicale',
    badge: { name: 'Badge Feuillage', color: 0x4ad86a, shape: 'feuillage' },
    bosses: [['zigzaton', 'balignon'], ['grainipiot', 'muciole'], ['lumivole', 'lineon'], ['charmillon', 'papinox'], ['massko', null], ['pifeuil', 'zigzaton'], ['balignon', 'grainipiot'], ['lineon', 'muciole'], ['lumivole', 'papinox'], ['charmillon', null]],
    mini: 'chapignon',
    final: 'jungko',
  },
  {
    map: 'fonds_marins',
    badge: { name: 'Badge Pluie', color: 0x4a8af0, shape: 'pluie' },
    bosses: [['gobou', 'carvanha'], ['ecrapince', 'barloche'], ['wailmer', 'relicanth'], ['serpang', 'rosabyss'], ['colhomard', null], ['gobou', 'carvanha'], ['ecrapince', 'wailmer'], ['barloche', 'rosabyss'], ['relicanth', 'colhomard'], ['serpang', null]],
    mini: 'sharpedo',
    final: 'laggron',
  },
  {
    map: 'desert_tempete',
    badge: { name: 'Badge Dune', color: 0xe89850, shape: 'dune' },
    bosses: [['kraknoix', 'cacnea'], ['balbuto', 'ningale'], ['seviper', 'mangriff'], ['vibrava', 'cacturne'], ['ninjask', null], ['kraknoix', 'balbuto'], ['cacnea', 'ningale'], ['cacturne', 'mangriff'], ['seviper', 'ninjask'], ['vibrava', null]],
    mini: 'kaorine',
    final: 'libegon',
  },
  {
    map: 'lavandia',
    badge: { name: 'Badge Dynamo', color: 0xf8d838, shape: 'dynamo' },
    bosses: [['dynavolt', 'posipi'], ['negapi', 'galekid'], ['mysdibule', 'terhal'], ['galegon', 'elecsprint'], ['metang', null], ['dynavolt', 'posipi'], ['galekid', 'negapi'], ['galegon', 'mysdibule'], ['elecsprint', 'metang'], ['terhal', null]],
    mini: 'galeking',
    final: 'metalosse',
  },
  {
    map: 'mont_chimnee',
    badge: { name: 'Badge Chaleur', color: 0xe85a3a, shape: 'chaleur' },
    bosses: [['poussifeu', 'chamallot'], ['medhyena', 'makuhita'], ['galifeu', 'chartor'], ['grahyena', 'hariyama'], ['charmina', null], ['poussifeu', 'medhyena'], ['chamallot', 'makuhita'], ['galifeu', 'chartor'], ['grahyena', 'hariyama'], ['charmina', null]],
    mini: 'camerupt',
    final: 'brasegali',
  },
  {
    map: 'chute_meteore',
    badge: { name: 'Badge Météore', color: 0x9a8af8, shape: 'meteore' },
    bosses: [['stalgamin', 'seleroc'], ['solaroc', 'tarinor'], ['draby', 'lilia'], ['anorith', 'oniglali'], ['drackhaus', null], ['vacilys', 'stalgamin'], ['seleroc', 'solaroc'], ['draby', 'tarinor'], ['anorith', 'lilia'], ['oniglali', null]],
    mini: 'armaldo',
    final: 'drattak',
  },
  {
    map: 'mont_memoria',
    badge: { name: 'Badge Esprit', color: 0xc8a0e8, shape: 'esprit' },
    bosses: [['polichombr', 'skelenox'], ['tarsal', 'spoink'], ['tenefix', 'eoko'], ['kirlia', 'branette'], ['teraclope', null], ['groret', 'polichombr'], ['skelenox', 'spoink'], ['tarsal', 'eoko'], ['tenefix', 'kirlia'], ['branette', null]],
    mini: 'absol',
    final: 'gardevoir',
  },
  {
    map: 'pilier_celeste',
    badge: { name: 'Badge Plume', color: 0x88d0f8, shape: 'plume' },
    bosses: [['tylton', 'goelise'], ['nirondelle', 'bekipan'], ['heledelle', 'maskadra'], ['tropius', 'ninjask'], ['drackhaus', null], ['drattak', 'tylton'], ['goelise', 'heledelle'], ['nirondelle', 'bekipan'], ['tropius', 'maskadra'], ['ninjask', null]],
    mini: 'altaria',
    final: 'milobellus',
  },
];

/** Boss d'une étape : celui de la manche 10, celui de la manche 20 et son rang. */
export function stageBosses(world: number, stage: number, region: RegionId = 'kanto'): { guard: EnemyId; boss: EnemyId; rank: 'micro' | 'mini' | 'boss' } {
  const W = REGIONS[region].worlds[world - 1];
  const [guard, boss] = W.bosses[stage - 1] ?? W.bosses[0];
  if (stage === ADVENTURE.finalStage) return { guard, boss: W.final, rank: 'boss' };
  if (stage === ADVENTURE.miniStage) return { guard, boss: W.mini, rank: 'mini' };
  return { guard, boss: boss ?? guard, rank: 'micro' };
}

export interface LeagueLevel {
  /** Titre du combat. */
  title: string;
  /** Carte sur laquelle se joue le niveau. */
  map: ArenaId;
  /** Boss de la manche 10 (rang mini-boss) et champion de la manche 20. */
  guard: EnemyId;
  champion: EnemyId;
  reward: number;
  /** Trophée gagné en battant le champion (texture `trophy_<cup>`). */
  trophy: { name: string; color: number };
  /**
   * Décor de la salle (`room_<n>`) : 1 Glace, 2 Foudre, 3 Feu, 4 Psy, 5 Maître de Kanto,
   * 6 Sanctuaire de Celebi (Maître de Johto), 7 Sommet du Pilier Céleste (Rayquaza), 8 Salle cosmique (Maître de Hoenn),
   * 9 Abysses de Lugia, 10 Chambre des Golems (Regice, Registeel), 11 Île du Sud (Latios, Latias),
   * 12 Lacs Sacrés (Créhelf, Créfollet), 13 Île Nouvelle Lune (Cresselia, Darkrai), 14 Mont Abrupt (Regigigas, Heatran),
   * 15 Colonnes Lances (Palkia, Dialga), 16 Salle de l'Origine (Maître de Sinnoh : Giratina, Arceus),
   * 17 Plateau des Justiciers (Cobaltium, Keldeo), 18 Ciel des Tempêtes (Boréas, Démétéros), 19 Île de la Liberté (Meloetta, Victini),
   * 20 Château de N (Reshiram, Zekrom), 21 Gouffre Gelé (Maître d'Unys : Genesect, Kyurem).
   * Par défaut : le niveau.
   */
  room?: number;
  /** Forme du trophée (1 à 5 ; par défaut : la salle). */
  cup?: number;
  /** Musique du combat (par défaut : `league<cup>`, celles de la Ligue de Kanto). */
  music?: string;
}

/**
 * La Ligue : débloquée avec les 8 badges. 5 niveaux de 20 manches, chacun terminé par un champion
 * (beaucoup d'attaques de zone et de corps à corps). Les ennemis y sont plus forts que dans le monde 8.
 */
export const LEAGUE = {
  /** Place du 1er niveau dans la région, en étapes (le monde 8 s'arrête à 79), + stepPerLevel par niveau. */
  firstStage: 84,
  stepPerLevel: 4,
  levels: [
    { title: 'Conseil 4 — Glace', map: 'arene_glace', guard: 'lokhlass', champion: 'artikodin', reward: 600, trophy: { name: 'Coupe de Givre', color: 0x9fd8f0 } },
    { title: 'Conseil 4 — Foudre', map: 'arene_foudre', guard: 'elektek', champion: 'electhor', reward: 800, trophy: { name: 'Coupe Tonnerre', color: 0xffd84a } },
    { title: 'Conseil 4 — Feu', map: 'arene_feu', guard: 'arcanin', champion: 'sulfura', reward: 1000, trophy: { name: 'Coupe Brasier', color: 0xf08a3c } },
    { title: 'Conseil 4 — Psy', map: 'arene_psy', guard: 'alakazam', champion: 'mewtwo', reward: 1200, trophy: { name: 'Coupe Psychique', color: 0xb47cf0 } },
    { title: 'Maître de la Ligue', map: 'arene_maitre', guard: 'dracolosse', champion: 'mew', reward: 1800, trophy: { name: 'Coupe du Maître', color: 0xffcb05 } },
  ] as LeagueLevel[],
};

/** Ligues de Johto et de Hoenn : les légendaires et les Pokémon secrets de leur génération. */
export const JOHTO_LEAGUE: LeagueLevel[] = [
    { title: 'Conseil 4 — Foudre', map: 'johto_1', guard: 'pharamp', champion: 'raikou', reward: 600, trophy: { name: 'Coupe Orage', color: 0xffd84a }, room: 2, cup: 2, music: 'johto1' },
    { title: 'Conseil 4 — Feu', map: 'johto_2', guard: 'typhlosion', champion: 'entei', reward: 800, trophy: { name: 'Coupe Volcan', color: 0xf08a3c }, room: 3, cup: 3, music: 'johto2' },
    { title: 'Conseil 4 — Eau', map: 'johto_3', guard: 'aligatueur', champion: 'suicune', reward: 1000, trophy: { name: 'Coupe Aurore', color: 0x7ad8f0 }, room: 1, cup: 1, music: 'johto3' },
    { title: 'Conseil 4 — Abysses', map: 'johto_4', guard: 'hyporoi', champion: 'lugia', reward: 1200, trophy: { name: 'Coupe Abysses', color: 0x9ab0ff }, room: 9, cup: 4, music: 'johto4' },
    { title: 'Maître de la Ligue', map: 'johto_5', guard: 'ho_oh', champion: 'celebi', reward: 1800, trophy: { name: 'Coupe Arc-en-ciel', color: 0xffcb05 }, room: 6, cup: 5, music: 'johto5' },
];
export const HOENN_LEAGUE: LeagueLevel[] = [
    { title: 'Conseil 4 — Golems', map: 'hoenn_1', guard: 'regice', champion: 'registeel', reward: 600, trophy: { name: 'Coupe des Golems', color: 0xb8c4d8 }, room: 10, cup: 1, music: 'hoenn1' },
    { title: 'Conseil 4 — Éon', map: 'hoenn_2', guard: 'latios', champion: 'latias', reward: 800, trophy: { name: 'Coupe Éon', color: 0xf08ad0 }, room: 11, cup: 4, music: 'hoenn2' },
    { title: 'Conseil 4 — Terre', map: 'hoenn_3', guard: 'regirock', champion: 'groudon', reward: 1000, trophy: { name: 'Coupe Magma', color: 0xe8603c }, room: 3, cup: 3, music: 'hoenn3' },
    { title: 'Conseil 4 — Ciel', map: 'hoenn_4', guard: 'kyogre', champion: 'rayquaza', reward: 1200, trophy: { name: 'Coupe Céleste', color: 0x5ae890 }, room: 7, cup: 2, music: 'hoenn4' },
    { title: 'Maître de la Ligue', map: 'hoenn_5', guard: 'jirachi', champion: 'deoxys', reward: 1800, trophy: { name: 'Coupe Étoile', color: 0xffcb05 }, room: 8, cup: 5, music: 'hoenn5' },
];

/** Les 8 mondes de Sinnoh (Pokémon de la 4e génération seulement). */
export const SINNOH_WORLDS: WorldDef[] = [
  {
    map: 'pres_floraville',
    badge: { name: 'Badge Forêt', color: 0x6ad870, shape: 'foret' },
    bosses: [['keunotor', 'crikzik'], ['ceribou', 'apitrini'], ['etourvol', 'melokrik'], ['cheniselle', 'papilord'], ['boskara', null], ['castorno', 'keunotor'], ['crikzik', 'apitrini'], ['etourvol', 'ceribou'], ['melokrik', 'cheniselle'], ['boskara', null]],
    mini: 'apireine',
    final: 'torterra',
  },
  {
    map: 'lac_verite',
    badge: { name: 'Badge Palustre', color: 0x5ab0f0, shape: 'palustre' },
    bosses: [['mustebouee', 'sancoki'], ['ecayon', 'babimanta'], ['prinplouf', 'lumineon'], ['tritosor', 'musteflott'], ['manaphy', null], ['mustebouee', 'sancoki'], ['prinplouf', 'lumineon'], ['babimanta', 'ecayon'], ['tritosor', 'musteflott'], ['manaphy', null]],
    mini: 'phione',
    final: 'pingoleon',
  },
  {
    map: 'mine_charbourg',
    badge: { name: 'Badge Charbon', color: 0x8a6a4a, shape: 'charbon' },
    bosses: [['manzai', 'hippopotas'], ['kranidos', 'dinoclier'], ['chimpenfeu', 'tarinorme'], ['hippodocus', 'charkos'], ['maganon', null], ['manzai', 'kranidos'], ['dinoclier', 'hippopotas'], ['chimpenfeu', 'hippodocus'], ['tarinorme', 'maganon'], ['charkos', null]],
    mini: 'bastiodon',
    final: 'simiabraz',
  },
  {
    map: 'eoliennes',
    badge: { name: 'Badge Phare', color: 0xf8d838, shape: 'phare' },
    bosses: [['lixy', 'pachirisu'], ['baudrive', 'pijako'], ['luxio', 'motisma'], ['porygon_z', 'magnezone'], ['elekable', null], ['pachirisu', 'lixy'], ['baudrive', 'luxio'], ['pijako', 'porygon_z'], ['motisma', 'elekable'], ['magnezone', null]],
    mini: 'grodrive',
    final: 'luxray',
  },
  {
    map: 'vieux_chateau',
    badge: { name: 'Badge Relique', color: 0xb08ae0, shape: 'relique' },
    bosses: [['moufouette', 'korillon'], ['mime_jr', 'chaglam'], ['magireve', 'moufflair'], ['chaffreux', 'corboss'], ['baudrive', null], ['grodrive', 'moufouette'], ['magireve', 'mime_jr'], ['chaglam', 'korillon'], ['corboss', 'moufflair'], ['baudrive', null]],
    mini: 'spiritomb',
    final: 'noctunoir',
  },
  {
    map: 'grand_marais',
    badge: { name: 'Badge Fange', color: 0x8aa050, shape: 'fange' },
    bosses: [['cradopaud', 'rapion'], ['goinfrex', 'vortente'], ['coudlangue', 'yanmega'], ['scorvol', 'bouldeneu'], ['hippodocus', null], ['tritosor', 'rapion'], ['cradopaud', 'coudlangue'], ['vortente', 'yanmega'], ['goinfrex', 'hippodocus'], ['scorvol', null]],
    mini: 'coatox',
    final: 'drascore',
  },
  {
    map: 'frimapic',
    badge: { name: 'Badge Glaçon', color: 0x9ad8f8, shape: 'glacon' },
    bosses: [['blizzi', 'laporeille'], ['capidextre', 'momartik'], ['lockpin', 'givrali'], ['phyllali', 'dimoret'], ['goinfrex', null], ['coudlangue', 'blizzi'], ['laporeille', 'capidextre'], ['momartik', 'lockpin'], ['givrali', 'phyllali'], ['goinfrex', null]],
    mini: 'blizzaroi',
    final: 'mammochon',
  },
  {
    map: 'mont_couronne',
    badge: { name: 'Badge Pavé', color: 0xc8a070, shape: 'pave' },
    bosses: [['griknot', 'riolu'], ['archeodong', 'carmache'], ['gallame', 'togekiss'], ['etouraptor', 'roserade'], ['luxray', null], ['bastiodon', 'griknot'], ['archeodong', 'riolu'], ['carmache', 'etouraptor'], ['gallame', 'togekiss'], ['bastiodon', null]],
    mini: 'lucario',
    final: 'carchacrok',
  },
];

/** Ligue de Sinnoh : une salle par duo de légendaires. */
export const SINNOH_LEAGUE: LeagueLevel[] = [
    { title: 'Conseil 4 — Lacs', map: 'sinnoh_1', guard: 'crehelf', champion: 'crefollet', reward: 600, trophy: { name: 'Coupe des Lacs', color: 0x9ad8f8 }, room: 12, cup: 1, music: 'sinnoh1' },
    { title: 'Conseil 4 — Cauchemar', map: 'sinnoh_2', guard: 'cresselia', champion: 'darkrai', reward: 800, trophy: { name: 'Coupe Nouvelle Lune', color: 0x8a6ae8 }, room: 13, cup: 4, music: 'sinnoh2' },
    { title: 'Conseil 4 — Magma', map: 'sinnoh_3', guard: 'regigigas', champion: 'heatran', reward: 1000, trophy: { name: 'Coupe Magma', color: 0xe8603c }, room: 14, cup: 3, music: 'sinnoh3' },
    { title: 'Conseil 4 — Temps et Espace', map: 'sinnoh_4', guard: 'palkia', champion: 'dialga', reward: 1200, trophy: { name: 'Coupe Diamant-Perle', color: 0xa8b0ff }, room: 15, cup: 2, music: 'sinnoh4' },
    { title: 'Maître de la Ligue', map: 'sinnoh_5', guard: 'giratina', champion: 'arceus', reward: 1800, trophy: { name: 'Coupe de l\'Origine', color: 0xffcb05 }, room: 16, cup: 5, music: 'sinnoh5' },
];

/** Les 8 mondes d'Unys (Pokémon de la 5e génération seulement). */
export const UNYS_WORLDS: WorldDef[] = [
  {
    map: 'bois_empoigne',
    badge: { name: 'Badge Trio', color: 0x6ad060, shape: 'trio' },
    bosses: [['ratentif', 'ponchiot'], ['poichigeon', 'larveyette'], ['venipatte', 'lianaja'], ['colombeau', 'couverdure'], ['scobolide', null], ['miradar', 'ponchien'], ['ratentif', 'poichigeon'], ['venipatte', 'larveyette'], ['ponchiot', 'lianaja'], ['miradar', null]],
    mini: 'manternel',
    final: 'majaspic',
  },
  {
    map: 'pont_sagiciel',
    badge: { name: 'Badge Jet', color: 0x58b0f0, shape: 'jet' },
    bosses: [['couaneton', 'tritonde'], ['flotajou', 'viskuse'], ['bargantua', 'mamanbo'], ['mateloutre', 'batracne'], ['carapagos', null], ['moyade', 'tritonde'], ['couaneton', 'flotajou'], ['bargantua', 'mamanbo'], ['viskuse', 'mateloutre'], ['batracne', null]],
    mini: 'lakmecygne',
    final: 'clamiral',
  },
  {
    map: 'desert_delassant',
    badge: { name: 'Badge Sismique', color: 0xd0a050, shape: 'sismique' },
    bosses: [['mascaiman', 'rototaupe'], ['darumarond', 'crabicoque'], ['tutafeh', 'maracachi'], ['escroco', 'cryptero'], ['grotichon', null], ['crabaraque', 'tutankafer'], ['crabicoque', 'rototaupe'], ['mascaiman', 'darumarond'], ['tutafeh', 'maracachi'], ['cryptero', null]],
    mini: 'darumacho',
    final: 'roitiflam',
  },
  {
    map: 'meanville',
    badge: { name: 'Badge Volt', color: 0xf8d838, shape: 'volt' },
    bosses: [['zebibron', 'statitik'], ['anchwatt', 'tic'], ['chinchidou', 'emolga'], ['clic', 'lamperoie'], ['pashmilla', null], ['zeblitz', 'zebibron'], ['anchwatt', 'statitik'], ['tic', 'lamperoie'], ['chinchidou', 'emolga'], ['clic', null]],
    mini: 'mygavolt',
    final: 'ohmassacre',
  },
  {
    map: 'tour_celeste',
    badge: { name: 'Badge Céleste', color: 0xb890f0, shape: 'cloche' },
    bosses: [['funecire', 'munna'], ['chovsourir', 'scrutella'], ['nucleos', 'lewsor'], ['melancolux', 'mesmerella'], ['meios', null], ['rhinolove', 'mushana'], ['funecire', 'munna'], ['chovsourir', 'scrutella'], ['lewsor', 'melancolux'], ['nucleos', null]],
    mini: 'symbios',
    final: 'lugulabre',
  },
  {
    map: 'volucite',
    badge: { name: 'Badge Basique', color: 0xa0a8c0, shape: 'basique' },
    bosses: [['chacripan', 'miamiasme'], ['charpenti', 'baggiguane'], ['scalpion', 'kungfouine'], ['zorua', 'ouvrifier'], ['judokrak', null], ['karaclee', 'leopardus'], ['chacripan', 'miamiasme'], ['charpenti', 'baggiguane'], ['scalpion', 'kungfouine'], ['zorua', null]],
    mini: 'zoroark',
    final: 'betochef',
  },
  {
    map: 'mont_fore',
    badge: { name: 'Badge Stalactite', color: 0x9ad8f8, shape: 'stalactite' },
    bosses: [['sorbebe', 'polarhume'], ['nodulithe', 'vivaldaim'], ['grindur', 'sorboul'], ['geolithe', 'hexagel'], ['haydaim', null], ['noacier', 'sorbebe'], ['polarhume', 'grindur'], ['nodulithe', 'vivaldaim'], ['sorboul', 'geolithe'], ['hexagel', null]],
    mini: 'polagriffe',
    final: 'gigalithe',
  },
  {
    map: 'tour_dragospire',
    badge: { name: 'Badge Légende', color: 0x48c0a0, shape: 'legende' },
    bosses: [['coupenotte', 'gringolem'], ['furaiglon', 'vostourno'], ['solochi', 'incisache'], ['drakkarmin', 'diamat'], ['vaututrice', null], ['gueriaigle', 'golemastoc'], ['coupenotte', 'vostourno'], ['gringolem', 'furaiglon'], ['incisache', 'solochi'], ['diamat', null]],
    mini: 'trioxhydre',
    final: 'tranchodon',
  },
];

/** Ligue d'Unys : une salle par duo de légendaires. */
export const UNYS_LEAGUE: LeagueLevel[] = [
    { title: 'Conseil 4 — Justiciers', map: 'unys_1', guard: 'cobaltium', champion: 'keldeo', reward: 600, trophy: { name: 'Coupe des Justiciers', color: 0x7ad8c0 }, room: 17, cup: 1, music: 'unys1' },
    { title: 'Conseil 4 — Nuées', map: 'unys_2', guard: 'boreas', champion: 'demeteros', reward: 800, trophy: { name: 'Coupe des Nuées', color: 0x9ab0e8 }, room: 18, cup: 2, music: 'unys2' },
    { title: 'Conseil 4 — Victoire', map: 'unys_3', guard: 'meloetta', champion: 'victini', reward: 1000, trophy: { name: 'Coupe Victoire', color: 0xf8a040 }, room: 19, cup: 3, music: 'unys3' },
    { title: 'Conseil 4 — Vérité et Idéal', map: 'unys_4', guard: 'reshiram', champion: 'zekrom', reward: 1200, trophy: { name: 'Coupe Noir et Blanc', color: 0xe8ecf8 }, room: 20, cup: 4, music: 'unys4' },
    { title: 'Maître de la Ligue', map: 'unys_5', guard: 'genesect', champion: 'kyurem', reward: 1800, trophy: { name: 'Coupe du Gouffre', color: 0xffcb05 }, room: 21, cup: 5, music: 'unys5' },
];

export interface RegionDef {
  name: string;
  /** Génération des Pokémon de la région. */
  generation: 1 | 2 | 3 | 4 | 5;
  color: number;
  /** Couleurs de la mer sur la carte de la région : fond, vaguelettes claires, vaguelettes sombres. */
  sea: [number, number, number];
  worlds: WorldDef[];
  league: LeagueLevel[];
  /** Préfixe des clés de sauvegarde (« 1-3 » à Kanto, « J1-3 » à Johto, « H1-3 » à Hoenn, « S1-3 » à Sinnoh, « U1-3 » à Unys). */
  prefix: '' | 'J' | 'H' | 'S' | 'U';
  /** Multiplicateur des pièces de la Ligue (celles des étapes montent monde par monde, voir stageReward). */
  rewardMult: number;
}

/**
 * Les 5 régions de l'Aventure, dans l'ordre : chacune s'ouvre en devenant Maître de la Ligue de la précédente
 * (Johto après Kanto, Hoenn après Johto, Sinnoh après Hoenn, Unys après Sinnoh).
 */
export const REGIONS: Record<RegionId, RegionDef> = {
  kanto: { name: 'Kanto', generation: 1, color: 0xe53935, sea: [0x3f8fd8, 0x4c9ce2, 0x3584cc], worlds: WORLDS, league: LEAGUE.levels, prefix: '', rewardMult: 1 },
  johto: { name: 'Johto', generation: 2, color: 0x5b8fd8, sea: [0x2f7fb8, 0x3c8cc4, 0x2674aa], worlds: JOHTO_WORLDS, league: JOHTO_LEAGUE, prefix: 'J', rewardMult: 1.5 },
  hoenn: { name: 'Hoenn', generation: 3, color: 0x3fae6a, sea: [0x28a8c8, 0x38b8d4, 0x1e98b8], worlds: HOENN_WORLDS, league: HOENN_LEAGUE, prefix: 'H', rewardMult: 2 },
  sinnoh: { name: 'Sinnoh', generation: 4, color: 0x8a6ad8, sea: [0x3a64b0, 0x4a74c0, 0x2e58a4], worlds: SINNOH_WORLDS, league: SINNOH_LEAGUE, prefix: 'S', rewardMult: 2.5 },
  unys: { name: 'Unys', generation: 5, color: 0x4a5a78, sea: [0x2a6a98, 0x3a7aa8, 0x205e8a], worlds: UNYS_WORLDS, league: UNYS_LEAGUE, prefix: 'U', rewardMult: 3 },
};

/** Modes de l'Aventure : Normal, puis Hardcore (les 5 régions à refaire, ennemis plus forts dès le départ). */
export type AdventureMode = 'normal' | 'hardcore';

/**
 * Mode Hardcore : débloqué en devenant Maître de la Ligue d'Unys. Mêmes régions, mêmes mondes et mêmes boss,
 * avec leur propre progression (badges et trophées Hardcore) :
 * - la difficulté continue la même courbe : Kanto Hardcore commence juste après la Ligue d'Unys, et ainsi de suite ;
 * - les pièces des étapes et l'XP continuent aussi de monter ; celles de la Ligue sont × `rewardMult` ;
 * - chaque 1re victoire d'un boss de fin de monde, d'un Conseil 4 et du Maître donne un booster.
 */
export const HARDCORE = {
  name: 'Hardcore',
  color: 0xd8283a,
  rewardMult: { kanto: 3.5, johto: 4, hoenn: 4.5, sinnoh: 5, unys: 5.5 } as Record<RegionId, number>,
  boosters: { badge: 'epique', conseil: 'legendaire', master: 'secret' } as Record<'badge' | 'conseil' | 'master', RewardBoosterId>,
};

const rewardMult = (region: RegionId, hard: boolean): number => (hard ? HARDCORE.rewardMult[region] : REGIONS[region].rewardMult);

/** Tous les mondes des 5 régions (badges, cartes). */
export const ALL_WORLDS: WorldDef[] = [...WORLDS, ...JOHTO_WORLDS, ...HOENN_WORLDS, ...SINNOH_WORLDS, ...UNYS_WORLDS];

/** Rang de la région dans toute l'Aventure : Kanto 0 … Unys 4, puis Kanto Hardcore 5 … Unys Hardcore 9. */
export function regionRank(region: RegionId, hard = false): number {
  const ids = Object.keys(REGIONS) as RegionId[];
  return ids.indexOf(region) + (hard ? ids.length : 0);
}

/** Rang d'un monde dans toute l'Aventure : 0 (monde 1 de Kanto) … 79 (monde 8 d'Unys Hardcore). */
export function worldRank(world: number, region: RegionId = 'kanto', hard = false): number {
  return regionRank(region, hard) * WORLDS.length + world - 1;
}

/** Difficulté `g` après `p` étapes (Ligues comprises) : 1 par étape à Kanto, puis de plus en plus près de `slope` par étape. */
export function difficultyAt(p: number): number {
  const C = ADVENTURE.curve;
  const x = p - C.linear;
  if (x <= 0) return p;
  return C.linear + C.slope * x + C.ease * (1 - Math.exp((-(1 - C.slope) * x) / C.ease));
}

/** Difficulté d'un niveau de Ligue. */
export function leagueIndex(level: number, region: RegionId = 'kanto', hard = false): number {
  return difficultyAt(regionRank(region, hard) * ADVENTURE.curve.regionLength + LEAGUE.firstStage + (level - 1) * LEAGUE.stepPerLevel);
}

/** Difficulté d'une étape (monde 1-8, étape 1-10). */
export function stageIndex(world: number, stage: number, region: RegionId = 'kanto', hard = false): number {
  return difficultyAt(regionRank(region, hard) * ADVENTURE.curve.regionLength + (world - 1) * ADVENTURE.stagesPerWorld + (stage - 1));
}

/** Bonus qui monte toujours, de moins en moins vite, sans dépasser `max`. */
function ramp(g: number, r: { max: number; scale: number }): number {
  return r.max * (1 - Math.exp(-Math.max(0, g) / r.scale));
}

/** Multiplicateur du nombre de Pokémon sauvages par manche. */
export function waveMult(g: number): number {
  return 1 + ramp(g, ADVENTURE.ramps.wave);
}

/** Nombre de Pokémon sauvages d'une manche (0 à la dernière : seulement le boss). */
export function waveSize(round: number, g: number): number {
  if (round >= ADVENTURE.rounds) return 0;
  return Math.round((ADVENTURE.waveBase + ADVENTURE.wavePerRound * (round - 1)) * waveMult(g));
}

/** Multiplicateurs PV / dégâts / vitesse des ennemis pour un index global (et une manche), cadence des boss. */
export function adventureMult(g: number, round = 1): { hp: number; damage: number; speed: number; bossAttack: number } {
  const r = Math.max(0, round - 1);
  const A = ADVENTURE;
  return {
    hp: (1 + A.hpPerStage * g) * (1 + A.hpPerRound * r),
    damage: (1 + A.damagePerStage * g) * (1 + A.damagePerRound * r),
    speed: 1 + ramp(g, A.ramps.speed),
    bossAttack: 1 + ramp(g, A.ramps.bossAttack),
  };
}

/** Arrondit une récompense à un chiffre rond : à la dizaine sous 500, à 50 près au-dessus. */
export function roundReward(n: number): number {
  const step = n < 500 ? 10 : 50;
  return Math.max(step, Math.round(n / step) * step);
}

/** Booster gagné à la 1re victoire en Hardcore : boss de fin de monde, Conseil 4, Maître (rien ailleurs, ni en Normal). */
export function hardcoreBooster(stage: number, league: number, region: RegionId = 'kanto'): RewardBoosterId | null {
  if (league) return league === REGIONS[region].league.length ? HARDCORE.boosters.master : HARDCORE.boosters.conseil;
  return stage === ADVENTURE.finalStage ? HARDCORE.boosters.badge : null;
}

/** Pièces gagnées pour une étape (1re victoire ou partie rejouée), toujours un chiffre rond. */
export function stageReward(world: number, stage: number, firstClear: boolean, region: RegionId = 'kanto', hard = false): number {
  const R = ADVENTURE.rewards;
  const n = worldRank(world, region, hard);
  const kanto = Math.min(n, WORLDS.length - 1);
  let coins = R.base + R.perWorld * kanto + R.perWorldLater * (n - kanto) + R.perStage * (stage - 1);
  // étape normale : à la dizaine, pour que chaque monde paie plus que le précédent
  if (stage !== ADVENTURE.miniStage && stage !== ADVENTURE.finalStage) return Math.round((firstClear ? coins : coins * R.replayMult) / 10) * 10;
  coins *= stage === ADVENTURE.miniStage ? R.miniMult : R.finalMult;
  return roundReward(firstClear ? coins : coins * R.replayMult);
}

export function leagueReward(level: number, firstClear: boolean, region: RegionId = 'kanto', hard = false): number {
  const r = (REGIONS[region].league[level - 1]?.reward ?? 0) * rewardMult(region, hard);
  return roundReward(firstClear ? r : r * ADVENTURE.rewards.replayMult);
}
