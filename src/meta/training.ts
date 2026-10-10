import { TRAINING, trainingCost, type TrainingDef, type TrainingId } from '../config/training.config';
import { addModifiers, emptyModifiers, type Modifiers } from '../game/stats';
import { save } from './save';

export function trainingRank(id: TrainingId): number {
  return save.data.training[id] ?? 0;
}

/** Achète le rang suivant. Renvoie false s'il est au max ou trop cher. */
export function buyTraining(id: TrainingId): boolean {
  const cost = trainingCost(id, trainingRank(id));
  if (cost === null || !save.spend(cost)) return false;
  save.data.training[id] = trainingRank(id) + 1;
  save.write();
  return true;
}

/** Bonus de l'Entraînement, appliqués au début de chaque partie. */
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
