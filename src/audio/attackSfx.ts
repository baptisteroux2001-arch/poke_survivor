import type { Behavior } from '../config/augments.config';
import type { TypeId } from '../config/types.config';
import { audioContext, sfxOutput } from './mixer';

/**
 * Sons des attaques, générés (Web Audio) : un timbre par type (feu qui crépite, eau qui fait « bloup »,
 * électricité qui grésille…) et une forme par comportement (tir bref, frappe lourde, souffle de cône,
 * rayon tenu, onde, éclairs en chaîne…). Le volume suit le réglage « Effets sonores ».
 *
 * Les attaques se déclenchent sans arrêt : chaque attaque a un délai minimum entre deux sons, et
 * quelques sons seulement peuvent démarrer en même temps, pour que le tout reste agréable.
 */

interface Voice {
  /** Oscillateur : forme, fréquence de départ, rapport d'arrivée (glissando). */
  wave?: OscillatorType;
  f?: number;
  glide?: number;
  /** Vibrato (Hz, profondeur en demi-tons) ou trémolo (Hz) pour les timbres vivants. */
  vib?: [number, number];
  trem?: number;
  /** Souffle de bruit filtré : type de filtre, fréquence de départ → d'arrivée, volume relatif. */
  noise?: [BiquadFilterType, number, number, number];
  /** Coup grave en plus (impacts). */
  thump?: number;
}

const VOICES: Record<TypeId, Voice> = {
  normal: { wave: 'square', f: 620, glide: 0.55, noise: ['bandpass', 2400, 1200, 0.4] },
  feu: { wave: 'sawtooth', f: 190, glide: 0.5, noise: ['lowpass', 2600, 700, 1] },
  eau: { wave: 'sine', f: 380, glide: 2.4, noise: ['bandpass', 900, 1800, 0.35] },
  plante: { wave: 'triangle', f: 640, glide: 0.75, noise: ['bandpass', 3800, 2200, 0.6] },
  electrik: { wave: 'square', f: 1500, glide: 0.35, trem: 38, noise: ['highpass', 5200, 3000, 0.7] },
  glace: { wave: 'triangle', f: 1900, glide: 1.25, vib: [9, 0.4], noise: ['highpass', 6500, 7500, 0.35] },
  combat: { wave: 'sine', f: 170, glide: 0.45, thump: 1, noise: ['lowpass', 1300, 500, 0.9] },
  poison: { wave: 'sine', f: 260, glide: 1.7, trem: 16, noise: ['bandpass', 700, 1100, 0.4] },
  sol: { wave: 'sine', f: 120, glide: 0.5, thump: 1, noise: ['lowpass', 800, 300, 1] },
  vol: { noise: ['bandpass', 600, 2400, 1.2], wave: 'sine', f: 500, glide: 1.4 },
  psy: { wave: 'sine', f: 760, glide: 1.35, vib: [7, 1.2] },
  insecte: { wave: 'square', f: 880, glide: 0.85, trem: 55 },
  roche: { wave: 'square', f: 115, glide: 0.6, thump: 1, noise: ['lowpass', 1100, 400, 1] },
  spectre: { wave: 'triangle', f: 420, glide: 0.62, vib: [5, 1.6], noise: ['bandpass', 500, 300, 0.3] },
  dragon: { wave: 'sawtooth', f: 150, glide: 0.7, vib: [6, 0.5], noise: ['lowpass', 1500, 600, 0.8] },
  // acier : « cling » métallique aigu qui résonne, avec un raclement
  acier: { wave: 'square', f: 1250, glide: 0.92, vib: [14, 0.25], noise: ['highpass', 7000, 4000, 0.55] },
  // ténèbres : souffle grave et inquiétant qui descend
  tenebres: { wave: 'sawtooth', f: 210, glide: 0.55, vib: [4, 0.9], noise: ['bandpass', 600, 260, 0.5] },
};

/** Forme du son selon le comportement : durée, volume, nombre de répétitions, hauteur. */
const SHAPES: Record<Behavior, { dur: number; vol: number; repeat?: number; pitch?: number }> = {
  projectile: { dur: 0.09, vol: 0.7 },
  homing: { dur: 0.12, vol: 0.65, pitch: 1.15 },
  boomerang: { dur: 0.16, vol: 0.6, pitch: 0.9 },
  bounce: { dur: 0.08, vol: 0.65, pitch: 1.2 },
  orbital: { dur: 0.28, vol: 0.6, pitch: 1.1 },
  chain: { dur: 0.07, vol: 0.6, repeat: 3, pitch: 1.2 },
  strike: { dur: 0.2, vol: 1, pitch: 0.75 },
  aura: { dur: 0.32, vol: 0.7, pitch: 0.6 },
  trail: { dur: 0.1, vol: 0.35 },
  cone: { dur: 0.2, vol: 0.85 },
  beam: { dur: 0.38, vol: 0.75 },
  wave: { dur: 0.3, vol: 0.85, pitch: 0.85 },
  mine: { dur: 0.08, vol: 0.55, pitch: 1.3 },
};

/** Volume de base (avant le réglage « Effets sonores ») : discret, les attaques sont fréquentes. */
const BASE = 0.045;
/** Délai minimum entre deux sons d'une même attaque (ms), plus long pour les traînées (déclenchées sans cesse). */
const MIN_GAP: Partial<Record<Behavior, number>> = { trail: 650 };
const DEFAULT_GAP = 110;
/** Sons qui démarrent ensemble : décalés de STAGGER s l'un après l'autre, au plus MAX_IN_WINDOW par fenêtre. */
const WINDOW_MS = 160;
const MAX_IN_WINDOW = 7;
const STAGGER = 0.035;

const lastById = new Map<string, number>();
/** Dernier son joué par chaque attaque (lecture seule : vérifications). */
export const lastAttackSound: ReadonlyMap<string, number> = lastById;
let recent: number[] = [];

let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(a: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function envelope(a: AudioContext, t: number, dur: number, vol: number): GainNode {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.012, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
}

function play(v: Voice, t: number, dur: number, vol: number, pitch: number): void {
  const a = audioContext()!;
  const out = sfxOutput()!;
  if (v.wave && v.f) {
    const o = a.createOscillator();
    o.type = v.wave;
    const f0 = v.f * pitch * (0.97 + Math.random() * 0.06); // légère variation : moins répétitif
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f0 * (v.glide ?? 1)), t + dur);
    const g = envelope(a, t, dur, vol * (v.wave === 'square' || v.wave === 'sawtooth' ? 0.55 : 1));
    let node: AudioNode = o;
    if (v.vib) {
      const lfo = a.createOscillator();
      const depth = a.createGain();
      lfo.frequency.value = v.vib[0];
      depth.gain.value = f0 * (Math.pow(2, v.vib[1] / 12) - 1);
      lfo.connect(depth).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.02);
    }
    if (v.trem) {
      const tg = a.createGain();
      const lfo = a.createOscillator();
      const depth = a.createGain();
      tg.gain.value = 0.5;
      lfo.frequency.value = v.trem;
      depth.gain.value = 0.5;
      lfo.connect(depth).connect(tg.gain);
      lfo.start(t);
      lfo.stop(t + dur + 0.02);
      node.connect(tg);
      node = tg;
    }
    node.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  if (v.noise) {
    const [type, from, to, amt] = v.noise;
    const src = a.createBufferSource();
    src.buffer = noiseBuffer(a);
    const f = a.createBiquadFilter();
    f.type = type;
    f.Q.value = type === 'bandpass' ? 1.4 : 0.7;
    f.frequency.setValueAtTime(from * pitch, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, to * pitch), t + dur);
    const g = envelope(a, t, dur, vol * amt * 0.9);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.03);
  }
  if (v.thump) {
    const o = a.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(140 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.14);
    const g = envelope(a, t, 0.16, vol * 1.6 * v.thump);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.2);
  }
}

/** Son d'une attaque qui se déclenche. `id` sert à espacer les sons d'une même attaque (au moins `gapMs` ms). */
export function attackSound(id: string, type: TypeId, behavior: Behavior, evolved = false, gapMs?: number): void {
  const a = audioContext();
  const out = sfxOutput();
  if (!a || !out || a.state !== 'running') return;
  const now = performance.now();
  if (now - (lastById.get(id) ?? -1e9) < (gapMs ?? MIN_GAP[behavior] ?? DEFAULT_GAP)) return;
  recent = recent.filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_IN_WINDOW) return;
  lastById.set(id, now);
  const offset = recent.length * STAGGER;
  recent.push(now);

  const v = VOICES[type] ?? VOICES.normal;
  const s = SHAPES[behavior] ?? SHAPES.projectile;
  // attaque évoluée : un peu plus forte et plus grave
  const vol = BASE * s.vol * (evolved ? 1.2 : 1);
  const pitch = (s.pitch ?? 1) * (evolved ? 0.9 : 1);
  const t = a.currentTime + 0.005 + offset;
  const n = s.repeat ?? 1;
  for (let k = 0; k < n; k++) play(v, t + k * s.dur * 0.9, s.dur, vol * (1 - k * 0.2), pitch * (1 + k * 0.08));
}
