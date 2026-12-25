import { ADVENTURE, REGIONS } from '../config/adventure.config';
import { adventureTiers } from '../config/achievements.config';
import { REGION_IDS } from '../config/maps.config';
import {
  DAILY_COUNT,
  LOGIN_DAYS,
  MISSIONS,
  MONTH,
  WEEK_COUNT,
  dailyBonus,
  dailyReward,
  loginReward,
  missionDef,
  missionTarget,
  monthPrize,
  rankFor,
  rewardText,
  shinyMinRarity,
  weekBonus,
  weekReward,
  type Metric,
  type MissionDef,
  type Reward,
} from '../config/missions.config';
import { POKEMON_LEVELS } from '../config/progression.config';
import { ROSTER, getRosterEntry } from '../config/roster';
import { SHINY_COLORS } from '../config/shiny.data';
import { TRAINING, TRAINING_PRESTIGE, type TrainingId } from '../config/training.config';
import { seededRng, type Rng } from '../utils/random';
import { eventProgress } from './event';
import { rollRarity } from './gacha';
import { addPlayerXp, rewardBoosters } from './player';
import { save } from './save';

/** Une mission reçue : elle garde son objectif, même si le rang du joueur change ensuite. */
export interface MissionState {
  id: string;
  target: number;
  got: number;
  claimed?: boolean;
  /** Pokémon déjà comptés (mission « jouer avec N Pokémon différents »). */
  seen?: string[];
}

export interface MissionSeries {
  list: MissionState[];
  /** Récompense de la série complète récupérée. */
  bonus?: boolean;
}

export interface MissionsSave {
  /** Dernier jour connu (numéro de jour, heure de l'appareil). */
  today: number;
  /** Connexions : dernier jour compté, jour de la série (1 à 7), jours récupérés. */
  login: { last: number; step: number; claimed: number[] };
  daily: MissionSeries & { day: number };
  month: { start: number; weeks: MissionSeries[]; prize?: boolean };
  /** Récompenses oubliées, versées à la remise à zéro : à annoncer sur l'écran d'accueil. */
  late?: string[];
}

/** Numéro du jour (heure de l'appareil) : change à minuit, sans se tromper aux changements d'heure. */
export function dayNumber(d: Date = new Date()): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

// ---------------------------------------------------------------- rang et récompenses

export function rewardRank(): number {
  return rankFor(adventureTiers(save.data));
}

export interface Granted {
  text: string;
  reward: Reward;
  /** Pokémon shiny reçu. */
  shiny?: string;
}

/**
 * Pokémon qui reçoit les Super Bonbons : celui choisi (au niveau 100, il les garde pour son prochain prestige) ; s'il a fini
 * ses prestiges, le plus avancé qui peut encore monter.
 */
export function candyTarget(): string | null {
  const can = (id: string | null) => !!id && save.reallyOwned(id) && !save.finished(id);
  if (can(save.data.selected)) return save.data.selected;
  const level = (id: string) => save.data.owned[id].level % POKEMON_LEVELS.maxLevel; // ceux au niveau 100 en dernier
  return Object.keys(save.data.owned).filter(can).sort((a, b) => level(b) - level(a))[0] ?? null;
}

/** Tire un Pokémon shiny que le joueur n'a pas encore en shiny (null : il les a tous). */
export function pickShiny(rank: number, rng: Rng = Math.random): string | null {
  const pool = ROSTER.filter((p) => SHINY_COLORS[p.id] && !save.hasShiny(p.id));
  if (!pool.length) return null;
  const min = shinyMinRarity(rank);
  const available = new Set(pool.map((p) => p.rarity));
  const order = ['commune', 'peu_commune', 'rare', 'epique', 'legendaire', 'secret'] as const;
  const enough = order.slice(order.indexOf(min)).some((r) => available.has(r));
  const rarity = rollRarity(available, rng, enough ? min : 'commune');
  const list = pool.filter((p) => p.rarity === rarity);
  return list[Math.floor(rng() * list.length)].id;
}

function grantOne(r: Reward): Granted {
  switch (r.kind) {
    case 'coins':
      save.addCoins(r.n);
      break;
    case 'booster':
      rewardBoosters()[r.id] += r.n;
      break;
    case 'xp':
      addPlayerXp(r.n);
      break;
    case 'candy': {
      const id = candyTarget();
      if (id) {
        save.data.owned[id].candies += r.n;
        return { reward: r, text: `${rewardText(r)} pour ${getRosterEntry(id)?.name ?? 'ton Pokémon'}` };
      }
      // tous les Pokémon ont fini leurs prestiges : des pièces, comme pour les doublons
      const n = r.n * POKEMON_LEVELS.coinsPerCandyAtMax;
      save.addCoins(n);
      return { reward: { kind: 'coins', n }, text: `${n} pièces (Pokémon tous au maximum)` };
    }
    case 'training':
      save.data.freeTraining = (save.data.freeTraining ?? 0) + r.n;
      break;
    case 'shiny': {
      const id = pickShiny(rewardRank());
      if (!id) {
        save.addCoins(20000);
        return { reward: { kind: 'coins', n: 20000 }, text: '20 000 pièces (tu as déjà tous les shiny)' };
      }
      save.grant(id, true);
      return { reward: r, text: `${getRosterEntry(id)?.name ?? id} shiny`, shiny: id };
    }
  }
  return { reward: r, text: rewardText(r) };
}

/** Verse des récompenses et enregistre la partie. */
export function grant(list: Reward[]): Granted[] {
  const out = list.map(grantOne);
  save.write();
  return out;
}

// ---------------------------------------------------------------- état du jour

const isDone = (m: MissionState): boolean => m.got >= m.target;
const allDone = (x: MissionSeries, count: number): boolean => x.list.length >= count && x.list.every(isDone);

function trainingLeft(): boolean {
  if ((save.data.trainingPrestige ?? 0) < TRAINING_PRESTIGE.max) return true;
  return (Object.keys(TRAINING) as TrainingId[]).some((id) => (save.data.training[id] ?? 0) < TRAINING[id].costs.length);
}

function available(m: MissionDef, target: number): boolean {
  const won = (key: string) => (save.data.adventure.cleared[key] ?? 0) > 0;
  switch (m.need) {
    case 'league':
      // la Ligue de Kanto est ouverte : les 8 badges
      return REGIONS.kanto.worlds.every((_, i) => won(`${i + 1}-${ADVENTURE.finalStage}`));
    case 'hardcore': {
      const last = REGIONS[REGION_IDS[REGION_IDS.length - 1]];
      return won(`${last.prefix}L-${last.league.length}`);
    }
    case 'training':
      return trainingLeft();
    case 'team':
      return Object.keys(save.data.owned).length >= target;
    default:
      return true;
  }
}

/** Tire `count` missions différentes. Même jour = mêmes missions pour tous les joueurs (selon ce qu'ils ont débloqué). */
export function drawMissions(count: number, week: number, seed: number, avoid: string[] = []): MissionState[] {
  const rng = seededRng(seed);
  const rank = rewardRank();
  const pool = MISSIONS.filter((m) => (week ? m.weekly : m.daily) !== undefined);
  // mélange avant de retirer les missions impossibles : l'ordre ne dépend que du jour
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const ok = pool.map((m) => ({ m, target: missionTarget(m, rank, week) })).filter((x) => available(x.m, x.target));
  // les missions à éviter (celles de la semaine d'avant) passent en dernier
  ok.sort((a, b) => Number(avoid.includes(a.m.id)) - Number(avoid.includes(b.m.id)));
  return ok.slice(0, count).map(({ m, target }) => ({ id: m.id, target, got: 0 }));
}

/** Remise à zéro : ce qui était gagné mais pas récupéré est versé (rien n'est perdu). */
function settle(rewards: Reward[][]): string[] {
  return rewards.flatMap((r) => grant(r).map((g) => g.text));
}

function unclaimed(series: MissionSeries, reward: (slot: number) => Reward[], bonus: Reward[], count: number): Reward[][] {
  const out = series.list.map((m, i) => (isDone(m) && !m.claimed ? reward(i) : null)).filter((r): r is Reward[] => !!r);
  if (allDone(series, count) && !series.bonus) out.push(bonus);
  return out;
}

/**
 * État des missions, mis à jour pour aujourd'hui : jour de connexion compté, missions du jour renouvelées,
 * nouvelle semaine ouverte, cycle de 30 jours recommencé.
 */
export function missions(now: number = dayNumber()): MissionsSave {
  const m = (save.data.missions ??= {
    today: now,
    login: { last: now - 2, step: 0, claimed: [] },
    daily: { day: now - 1, list: [] },
    month: { start: now, weeks: [] },
  });
  // horloge de l'appareil reculée : un peu (voyage), on attend que le jour revienne ; beaucoup (elle était fausse), on repart d'ici
  if (now < m.today) {
    if (m.today - now <= 2) return m;
    m.login.last = now;
    m.daily.day = now;
    m.month.start = Math.min(m.month.start, now);
  }
  const weeksOpen = Math.min(MONTH.weeks, Math.floor((now - m.month.start) / MONTH.weekDays) + 1);
  const newMonth = now >= m.month.start + MONTH.days;
  if (m.today === now && m.login.last === now && m.daily.day === now && !newMonth && m.month.weeks.length >= weeksOpen) return m;
  m.today = now;
  const rank = rewardRank();
  const late: string[] = [];

  const newDay = m.login.last !== now;
  if (newDay) {
    if (m.login.last === now - 1 && m.login.step < LOGIN_DAYS) m.login.step += 1;
    else {
      const lost = Array.from({ length: m.login.step }, (_, i) => i + 1).filter((d) => !m.login.claimed.includes(d));
      late.push(...settle(lost.map((d) => loginReward(d, rank))));
      m.login.step = 1;
      m.login.claimed = [];
    }
    m.login.last = now;
  }
  if (m.daily.day !== now) {
    late.push(...settle(unclaimed(m.daily, (i) => dailyReward(i, rank), dailyBonus(rank), DAILY_COUNT)));
    m.daily = { day: now, list: drawMissions(DAILY_COUNT, 0, now * 31 + 7) };
  }
  if (newMonth) {
    m.month.weeks.forEach((w, k) => late.push(...settle(unclaimed(w, (i) => weekReward(k + 1, i, rank), weekBonus(k + 1, rank), WEEK_COUNT))));
    if (monthDone(m) && !m.month.prize) late.push(...settle([monthPrize(rank)]));
    m.month = { start: now, weeks: [] };
  }
  const open = Math.min(MONTH.weeks, Math.floor((now - m.month.start) / MONTH.weekDays) + 1);
  while (m.month.weeks.length < open) {
    const k = m.month.weeks.length + 1;
    m.month.weeks.push({ list: drawMissions(WEEK_COUNT, k, m.month.start * 101 + k * 13, m.month.weeks[k - 2]?.list.map((x) => x.id)) });
  }
  if (late.length) m.late = [...(m.late ?? []), ...late];
  if (newDay) advance(m, { days: 1 });
  save.write();
  return m;
}

/** Récompenses oubliées versées depuis la dernière annonce. */
export function takeLate(): string[] {
  const m = missions();
  const l = m.late ?? [];
  if (l.length) {
    delete m.late;
    save.write();
  }
  return l;
}

// ---------------------------------------------------------------- progression

export type MissionEvent = Partial<Record<Metric, number>> & { hero?: string };

export function bump(m: MissionState, ev: MissionEvent): void {
  if (isDone(m)) return;
  if (m.id === 'heroes') {
    if (!ev.hero || m.seen?.includes(ev.hero)) return;
    m.seen = [...(m.seen ?? []), ev.hero];
    m.got = m.seen.length;
    return;
  }
  const n = ev[m.id as Metric] ?? 0;
  if (n <= 0) return;
  m.got = Math.min(m.target, missionDef(m.id)?.max ? Math.max(m.got, n) : m.got + n);
}

function advance(m: MissionsSave, ev: MissionEvent): void {
  const before = m.daily.list.filter(isDone).length;
  for (const x of m.daily.list) bump(x, ev);
  const finished = m.daily.list.filter(isDone).length - before;
  // toutes les semaines ouvertes avancent, celles d'avant comprises
  const all = finished > 0 ? { ...ev, dailies: finished } : ev;
  for (const w of m.month.weeks) for (const x of w.list) bump(x, all);
}

/** Fait avancer les missions (fin de partie, cartes ouvertes, entraînement…). */
export function missionEvent(ev: MissionEvent, now: number = dayNumber()): void {
  advance(missions(now), ev);
  save.write();
  eventProgress(ev, now);
}

// ---------------------------------------------------------------- à récupérer

export const missionDone = isDone;

export function monthDone(m: MissionsSave = missions()): boolean {
  return m.month.weeks.length >= MONTH.weeks && m.month.weeks.every((w) => allDone(w, WEEK_COUNT));
}
export const dailyBonusReady = (m: MissionsSave = missions()): boolean => allDone(m.daily, DAILY_COUNT) && !m.daily.bonus;
export const weekBonusReady = (w: MissionSeries): boolean => allDone(w, WEEK_COUNT) && !w.bonus;

const ready = (x: MissionSeries): number => x.list.filter((q) => isDone(q) && !q.claimed).length;
export const loginPending = (m: MissionsSave = missions()): number[] => Array.from({ length: m.login.step }, (_, i) => i + 1).filter((d) => !m.login.claimed.includes(d));
export const dailyPending = (m: MissionsSave = missions()): number => ready(m.daily) + (dailyBonusReady(m) ? 1 : 0);
export const weekPending = (w: MissionSeries): number => ready(w) + (weekBonusReady(w) ? 1 : 0);
export const monthPending = (m: MissionsSave = missions()): number => m.month.weeks.reduce((n, w) => n + weekPending(w), 0) + (monthDone(m) && !m.month.prize ? 1 : 0);

export function claimLogin(day: number): Granted[] {
  const m = missions();
  if (!loginPending(m).includes(day)) return [];
  m.login.claimed.push(day);
  return grant(loginReward(day, rewardRank()));
}

/** `slot` : numéro de la mission, ou « bonus » pour la série complète. */
export function claimDaily(slot: number | 'bonus'): Granted[] {
  const m = missions();
  if (slot === 'bonus') {
    if (!dailyBonusReady(m)) return [];
    m.daily.bonus = true;
    return grant(dailyBonus(rewardRank()));
  }
  const q = m.daily.list[slot];
  if (!q || !isDone(q) || q.claimed) return [];
  q.claimed = true;
  return grant(dailyReward(slot, rewardRank()));
}

export function claimWeek(week: number, slot: number | 'bonus'): Granted[] {
  const w = missions().month.weeks[week - 1];
  if (!w) return [];
  if (slot === 'bonus') {
    if (!weekBonusReady(w)) return [];
    w.bonus = true;
    return grant(weekBonus(week, rewardRank()));
  }
  const q = w.list[slot];
  if (!q || !isDone(q) || q.claimed) return [];
  q.claimed = true;
  return grant(weekReward(week, slot, rewardRank()));
}

export function claimMonth(): Granted[] {
  const m = missions();
  if (!monthDone(m) || m.month.prize) return [];
  m.month.prize = true;
  return grant(monthPrize(rewardRank()));
}

/** Jours avant l'ouverture de la semaine `week` (0 : ouverte) et avant la fin du cycle. */
export function weekOpensIn(week: number, m: MissionsSave = missions()): number {
  return Math.max(0, m.month.start + (week - 1) * MONTH.weekDays - m.today);
}
export function monthEndsIn(m: MissionsSave = missions()): number {
  return m.month.start + MONTH.days - m.today;
}
