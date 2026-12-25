import { prestigeRerolls, TRAINING, TRAINING_PRESTIGE, trainingCostAt, type TrainingDef, type TrainingId } from '../config/training.config';
import { addModifiers, emptyModifiers, type Modifiers } from '../game/stats';
import { eventProgress, useEventPart } from './event';
import { useGiftPart } from './gift';
import { missionEvent } from './missions';
import { save } from './save';

export function trainingRank(id: TrainingId): number {
  return save.data.training[id] ?? 0;
}

/** Prestige de l'entraînement atteint (0 à TRAINING_PRESTIGE.max). */
export function trainingPrestige(): number {
  return Math.min(TRAINING_PRESTIGE.max, save.data.trainingPrestige ?? 0);
}

/** Prix du prochain rang, au prestige actuel (null au rang max). */
export function nextTrainingCost(id: TrainingId): number | null {
  return trainingCostAt(id, trainingRank(id), trainingPrestige());
}

/** Achète le rang suivant. Renvoie false s'il est au max ou trop cher. */
export function buyTraining(id: TrainingId): boolean {
  const cost = nextTrainingCost(id);
  if (cost === null || !save.spend(cost)) return false;
  save.data.training[id] = trainingRank(id) + 1;
  missionEvent({ training: 1 });
  return true;
}

/** Niveaux gratuits gagnés (missions, 7e jour de connexion), pas encore utilisés. */
export function freeTraining(): number {
  return save.data.freeTraining ?? 0;
}

/** Monte une amélioration avec un niveau gratuit. Renvoie false si elle est au max ou s'il n'y en a plus. */
export function applyFreeTraining(id: TrainingId): boolean {
  if (freeTraining() <= 0 || nextTrainingCost(id) === null) return false;
  save.data.freeTraining = freeTraining() - 1;
  save.data.training[id] = trainingRank(id) + 1;
  // ceux du cadeau de Noël ne font avancer aucune mission, ceux du shop de Noël seulement celles de l'événement
  if (useGiftPart('training')) save.write();
  else if (useEventPart('training')) {
    save.write();
    eventProgress({ training: 1 });
  } else missionEvent({ training: 1 });
  return true;
}

/** Améliorations au rang max (sur 12). */
export function maxedTrainings(ranks: Record<string, number> = save.data.training): number {
  return (Object.keys(TRAINING) as TrainingId[]).filter((id) => (ranks[id] ?? 0) >= TRAINING[id].costs.length).length;
}

/** Prestige possible : tout est au max et le dernier prestige n'est pas atteint. */
export function canPrestigeTraining(): boolean {
  return trainingPrestige() < TRAINING_PRESTIGE.max && maxedTrainings() === Object.keys(TRAINING).length;
}

/** Passe le prestige : les améliorations repartent à zéro, le bonus permanent grandit. */
export function prestigeTraining(): boolean {
  if (!canPrestigeTraining()) return false;
  save.data.trainingPrestige = trainingPrestige() + 1;
  save.data.training = {};
  save.write();
  return true;
}

/** Bonus permanent des prestiges de l'entraînement (au prestige `p`). */
export function prestigeModifiers(p: number = trainingPrestige()): { mods: Modifiers; rerolls: number } {
  const mods = emptyModifiers();
  for (const id of Object.keys(TRAINING) as TrainingId[]) addModifiers(mods, TRAINING_PRESTIGE.perPrestige[id], p);
  return { mods, rerolls: prestigeRerolls(p) };
}

/** Bonus des améliorations achetées (sans les prestiges). */
export function trainingModifiers(ranks: Record<string, number> = save.data.training): { mods: Modifiers; rerolls: number } {
  const mods = emptyModifiers();
  let rerolls = 0;
  for (const id of Object.keys(TRAINING) as TrainingId[]) {
    const t: TrainingDef = TRAINING[id];
    const r = Math.min(ranks[id] ?? 0, t.costs.length);
    addModifiers(mods, t.perRank, r);
    rerolls += (t.rerollsPerRank ?? 0) * r;
  }
  return { mods, rerolls };
}

/** Tout ce que l'entraînement apporte en partie : améliorations achetées + bonus permanent des prestiges. */
export function allTrainingModifiers(): { mods: Modifiers; rerolls: number } {
  const t = trainingModifiers();
  const p = prestigeModifiers();
  addModifiers(t.mods, p.mods, 1);
  // la vitesse d'attaque de l'entraînement se multiplie avec celle de la partie (voir computePlayerStats)
  t.mods.metaCooldownPct += t.mods.cooldownPct;
  t.mods.cooldownPct = 0;
  return { mods: t.mods, rerolls: t.rerolls + p.rerolls };
}
