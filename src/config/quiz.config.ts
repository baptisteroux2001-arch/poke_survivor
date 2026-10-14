import type { PokemonId } from './pokemon.config';

/**
 * Quiz de personnalité du premier Pokémon (nouveau profil). Chaque réponse donne des points à un ou
 * plusieurs Pokémon communs ; le plus haut score devient le partenaire proposé (égalité : au hasard).
 */
/**
 * Pokémon proposés comme premier partenaire (quiz et choix libre) : les 13 Pokémon communs de départ.
 * Les autres Pokémon communs s'obtiennent au Centre de Capture.
 */
export const STARTERS: PokemonId[] = ['bulbizarre', 'salameche', 'carapuce', 'roucool', 'goupix', 'abra', 'machoc', 'tentacool', 'racaillou', 'fantominus', 'voltorbe', 'stari', 'magicarpe'];

export interface QuizAnswer {
  text: string;
  points: Partial<Record<PokemonId, number>>;
}

export interface QuizQuestion {
  question: string;
  answers: QuizAnswer[];
}

export const QUIZ: QuizQuestion[] = [
  {
    question: 'Un samedi libre devant toi. Tu…',
    answers: [
      { text: 'pars explorer un endroit inconnu', points: { roucool: 2, stari: 1 } },
      { text: 'fais du sport jusqu’à épuisement', points: { machoc: 2, salameche: 1 } },
      { text: 'restes au calme avec un bon livre', points: { abra: 2, bulbizarre: 1 } },
      { text: 'prépares une farce à tes amis', points: { fantominus: 2, carapuce: 1 } },
    ],
  },
  {
    question: 'Face à un défi très difficile…',
    answers: [
      { text: 'je fonce, on verra bien !', points: { salameche: 2, voltorbe: 1 } },
      { text: 'je prépare un plan malin', points: { abra: 2, goupix: 1 } },
      { text: 'je ne lâche rien, même si ça prend du temps', points: { magicarpe: 2, racaillou: 1 } },
      { text: 'je demande de l’aide à mes amis', points: { bulbizarre: 2, carapuce: 1 } },
    ],
  },
  {
    question: 'Ton endroit préféré ?',
    answers: [
      { text: 'Une plage, face à l’océan', points: { tentacool: 2, stari: 1 } },
      { text: 'Une forêt tranquille', points: { bulbizarre: 2, goupix: 1 } },
      { text: 'Le sommet d’une montagne', points: { racaillou: 2, machoc: 1 } },
      { text: 'La ville illuminée la nuit', points: { voltorbe: 2, fantominus: 1 } },
    ],
  },
  {
    question: 'Tes amis te décrivent plutôt comme…',
    answers: [
      { text: 'drôle et blagueur', points: { carapuce: 2, fantominus: 1 } },
      { text: 'mystérieux', points: { goupix: 2, tentacool: 1 } },
      { text: 'fiable, on peut compter sur toi', points: { racaillou: 2, bulbizarre: 1 } },
      { text: 'une boule d’énergie', points: { voltorbe: 2, roucool: 1 } },
    ],
  },
  {
    question: 'Ton moment préféré de la journée ?',
    answers: [
      { text: 'Le lever du soleil', points: { roucool: 2, machoc: 1 } },
      { text: 'Un après-midi au soleil', points: { salameche: 2, bulbizarre: 1 } },
      { text: 'Le coucher de soleil', points: { goupix: 2, magicarpe: 1 } },
      { text: 'Une nuit pleine d’étoiles', points: { stari: 2, fantominus: 1 } },
    ],
  },
  {
    question: 'Si tu avais un super-pouvoir…',
    answers: [
      { text: 'la téléportation', points: { abra: 2, roucool: 1 } },
      { text: 'contrôler l’eau', points: { carapuce: 2, tentacool: 1 } },
      { text: 'une force surhumaine', points: { machoc: 2, racaillou: 1 } },
      { text: 'devenir invisible', points: { fantominus: 2, goupix: 1 } },
    ],
  },
  {
    question: 'Ta devise ?',
    answers: [
      { text: '« On ne lâche rien ! »', points: { magicarpe: 2, salameche: 1 } },
      { text: '« Toujours plus vite ! »', points: { voltorbe: 2, roucool: 1 } },
      { text: '« Le calme est une force. »', points: { tentacool: 2, abra: 1 } },
      { text: '« Brille comme une étoile. »', points: { stari: 2, magicarpe: 1 } },
    ],
  },
];

/** Portrait affiché avec le résultat. */
export const QUIZ_RESULTS: Partial<Record<PokemonId, string>> = {
  bulbizarre: 'Calme et bienveillant, tu prends soin des autres. Bulbizarre grandira à tes côtés.',
  salameche: 'Courageux et passionné, tu ne recules devant rien. La flamme de Salamèche brûle comme la tienne !',
  carapuce: 'Cool, malin et un peu farceur : Carapuce et toi allez bien vous amuser.',
  roucool: 'Libre et curieux, tu rêves de grands espaces. Roucool t’emmènera loin.',
  goupix: 'Élégant et mystérieux, tu suis ton propre chemin, comme Goupix.',
  abra: 'Réfléchi et un brin rêveur : avec Abra, chaque problème a sa solution.',
  machoc: 'Énergique et travailleur, tu aimes te dépasser. Machoc est prêt à s’entraîner !',
  tentacool: 'Calme en surface mais redoutable : Tentacool te ressemble.',
  racaillou: 'Solide comme un roc, on peut compter sur toi. Racaillou aussi !',
  fantominus: 'Malicieux et noctambule, tu adores surprendre. Fantominus va t’adorer.',
  voltorbe: 'Plein d’énergie, tu ne tiens pas en place. Voltorbe non plus… attention aux étincelles !',
  stari: 'Rêveur, la tête dans les étoiles : Stari brillera à tes côtés.',
  magicarpe: 'On te sous-estime parfois, mais tu ne lâches jamais rien. Un jour, Magicarpe deviendra immense…',
};

/** Pokémon proposé selon les réponses (indices des réponses choisies). */
export function quizResult(choices: number[], candidates: PokemonId[], rng: () => number = Math.random): PokemonId {
  const score = new Map<PokemonId, number>(candidates.map((id) => [id, 0]));
  choices.forEach((a, q) => {
    for (const [id, pts] of Object.entries(QUIZ[q]?.answers[a]?.points ?? {}) as [PokemonId, number][]) if (score.has(id)) score.set(id, score.get(id)! + pts);
  });
  const best = Math.max(...score.values());
  const top = candidates.filter((id) => score.get(id) === best);
  return top[Math.floor(rng() * top.length)];
}
