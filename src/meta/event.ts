import { EVENT_SHOP, LONG_MISSIONS, XMAS_EVENT, longTargets, type ShopItem } from '../config/event.config';
import type { RewardBoosterId } from '../config/player.config';
import { bump, dayNumber, drawMissions, grant, missionDone, missions, rewardRank, type Granted, type MissionEvent, type MissionState } from './missions';
import { save } from './save';

/** Grande mission : `got` avance jusqu'au dernier palier, `tiers` = paliers déjà récupérés (0 à 5). */
export interface LongState extends MissionState {
  tiers: number;
}

export interface EventSave {
  id: string;
  /** Rang de récompenses au début : les objectifs des grandes missions ne bougent plus ensuite. */
  rank: number;
  /** Cadeaux à dépenser. */
  gifts: number;
  /** Dernier jour compté. */
  day: number;
  daily: MissionState[];
  long: LongState[];
  /** Achats par article du shop. */
  bought: Record<string, number>;
  /** Boosters et niveaux gratuits achetés au shop, pas encore utilisés : ils ne comptent pas dans les missions du jour et des 30 jours. */
  left: Partial<Record<RewardBoosterId | 'training', number>>;
  /** Le joueur a déjà ouvert l'événement : plus d'annonce à la connexion. */
  seen?: boolean;
}

export type EventPhase = 'before' | 'open' | 'shop' | 'over';

const START = (): number => dayNumber(XMAS_EVENT.from);
const MISSIONS_END = (): number => dayNumber(XMAS_EVENT.missionsUntil);
const SHOP_END = (): number => dayNumber(XMAS_EVENT.shopUntil);

/** `open` : missions et shop ; `shop` : les missions sont finies, il reste à dépenser ses cadeaux. */
export function eventPhase(now: number = dayNumber()): EventPhase {
  return now < START() ? 'before' : now < MISSIONS_END() ? 'open' : now < SHOP_END() ? 'shop' : 'over';
}

/** Jours avant la fin des missions (ou du shop, quand les missions sont finies) : 1 = dernier jour. */
export function eventDaysLeft(now: number = dayNumber()): number {
  return (eventPhase(now) === 'open' ? MISSIONS_END() : SHOP_END()) - now;
}

/** Objectifs des 5 paliers de la grande mission `id`. */
export function tierTargets(st: EventSave, id: string): number[] {
  const m = LONG_MISSIONS.find((x) => x.id === id)!;
  return longTargets(m, st.rank);
}

/** Paliers atteints (récupérés ou non). */
export const tiersReached = (st: EventSave, q: LongState): number => tierTargets(st, q.id).filter((t) => q.got >= t).length;

const saved = (): EventSave | null => (save.data.event?.id === XMAS_EVENT.id ? save.data.event : null);

function fresh(now: number): EventSave {
  const rank = rewardRank();
  return {
    id: XMAS_EVENT.id,
    rank,
    gifts: 0,
    day: now - 1,
    daily: [],
    long: LONG_MISSIONS.map((m) => ({ id: m.id, target: longTargets(m, rank)[XMAS_EVENT.tierGifts.length - 1], got: 0, tiers: 0 })),
    bought: {},
    // boosters d'un événement précédent pas encore ouverts : toujours à part
    left: save.data.event?.left ?? {},
  };
}

/** Récupère d'office les missions du jour finies (remise à zéro : rien n'est perdu). Renvoie les cadeaux gagnés. */
function settleDaily(st: EventSave): number {
  return st.daily.reduce((n, _, i) => n + takeDaily(st, i), 0);
}

function settleLong(st: EventSave): number {
  let n = 0;
  for (const q of st.long) while (q.tiers < tiersReached(st, q)) n += XMAS_EVENT.tierGifts[q.tiers++];
  st.gifts += n;
  return n;
}

/**
 * État de l'événement, mis à jour pour aujourd'hui (null : pas encore commencé, terminé, ou jamais joué avant la fin des missions).
 * Nouveau jour : missions du jour renouvelées. Fin des missions : ce qui était gagné est versé. Fin du shop : les cadeaux
 * qui restent deviennent des pièces.
 */
export function xmasEvent(now: number = dayNumber()): EventSave | null {
  const phase = eventPhase(now);
  let st = saved();
  if (phase === 'before' || (!st && phase !== 'open')) return null;
  if (!st) st = save.data.event = fresh(now);
  let late = 0;
  if (phase === 'open') {
    // horloge reculée : on attend que le jour revienne ; de loin (elle était fausse), on repart d'aujourd'hui
    if (now < st.day && st.day - now > 2) st.day = now;
    if (now <= st.day) return st;
    late = settleDaily(st);
    st.day = now;
    // d'autres missions que celles « du jour »
    st.daily = drawMissions(XMAS_EVENT.daily.count, 0, now * 37 + 11, missions(now).daily.list.map((q) => q.id));
    advance(st, { days: 1 });
  } else {
    late = settleDaily(st) + settleLong(st);
    if (phase === 'over') {
      if (st.gifts > 0) {
        const n = st.gifts * XMAS_EVENT.coinsPerGift;
        tellLate(`${n} pièces (tes ${st.gifts} cadeaux restants)`, now);
        st.gifts = 0;
        save.addCoins(n);
        save.write();
      }
      return null;
    }
    if (!late) return st;
  }
  if (late) tellLate(`${late} cadeaux (${XMAS_EVENT.name})`, now);
  save.write();
  return st;
}

/** Annoncé sur l'écran d'accueil, avec les autres récompenses oubliées. */
function tellLate(text: string, now: number): void {
  const m = missions(now);
  m.late = [...(m.late ?? []), text];
}

function advance(st: EventSave, ev: MissionEvent): void {
  for (const q of [...st.daily, ...st.long]) bump(q, ev);
}

/** Fait avancer les missions de l'événement (appelé par `missionEvent`, ou seul pour ce qui vient du shop de l'événement). */
export function eventProgress(ev: MissionEvent, now: number = dayNumber()): void {
  const st = xmasEvent(now);
  if (!st || eventPhase(now) !== 'open') return;
  advance(st, ev);
  save.write();
}

// ---------------------------------------------------------------- à récupérer

function takeDaily(st: EventSave, i: number): number {
  const q = st.daily[i];
  if (!q || !missionDone(q) || q.claimed) return 0;
  q.claimed = true;
  const D = XMAS_EVENT.daily;
  const n = D.gifts + (st.daily.every((x) => x.claimed) ? D.bonus : 0);
  st.gifts += n;
  return n;
}

/** Récupère une mission du jour de l'événement ; la dernière donne aussi le bonus. Renvoie les cadeaux gagnés. */
export function claimEventDaily(i: number): number {
  const st = xmasEvent();
  const n = st ? takeDaily(st, i) : 0;
  save.write();
  return n;
}

/** Récupère le prochain palier atteint d'une grande mission. Renvoie les cadeaux gagnés. */
export function claimEventTier(id: string): number {
  const st = xmasEvent();
  const q = st?.long.find((x) => x.id === id);
  if (!st || !q || q.tiers >= tiersReached(st, q)) return 0;
  const n = XMAS_EVENT.tierGifts[q.tiers++];
  st.gifts += n;
  save.write();
  return n;
}

/** Missions avec une récompense à prendre (pastille du menu). */
export function eventPending(st: EventSave | null = xmasEvent()): number {
  if (!st) return 0;
  return st.daily.filter((q) => missionDone(q) && !q.claimed).length + st.long.filter((q) => q.tiers < tiersReached(st, q)).length;
}

// ---------------------------------------------------------------- shop

export const stockLeft = (st: EventSave, item: ShopItem): number => Math.max(0, item.stock - (st.bought[item.id] ?? 0));

/** Achète un article du shop (rien s'il est épuisé ou trop cher). */
export function buyEventItem(id: string): Granted[] {
  const st = xmasEvent();
  const item = EVENT_SHOP.find((x) => x.id === id);
  if (!st || !item || !stockLeft(st, item) || st.gifts < item.price) return [];
  st.gifts -= item.price;
  st.bought[id] = (st.bought[id] ?? 0) + 1;
  const r = item.reward;
  const part = r.kind === 'booster' ? r.id : r.kind === 'training' ? 'training' : null;
  if (part) st.left[part] = (st.left[part] ?? 0) + r.n;
  return grant([r]);
}

/**
 * Booster gagné ouvert, ou niveau gratuit utilisé : vrai s'il vient du shop de l'événement (utilisé en premier).
 * Il ne fait alors avancer que les missions de l'événement.
 */
export function useEventPart(kind: RewardBoosterId | 'training'): boolean {
  const left = save.data.event?.left;
  if (!left?.[kind]) return false;
  left[kind]! -= 1;
  return true;
}

/** L'annonce de l'événement est-elle à montrer ? */
export const eventAnnounceDue = (): boolean => eventPhase() === 'open' && !xmasEvent()?.seen;

export function markEventSeen(): void {
  const st = xmasEvent();
  if (!st || st.seen) return;
  st.seen = true;
  save.write();
}
