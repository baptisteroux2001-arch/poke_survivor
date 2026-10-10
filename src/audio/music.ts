import { audioContext, musicOutput, onAudioReady } from './mixer';

/**
 * Musiques chiptune générées (aucun fichier) : un petit séquenceur Web Audio
 * joue des boucles écrites note par note ci-dessous.
 *
 * Notation : une case = une croche. « C5 » = do 5, « F#4 » = fa dièse 4,
 * « . » = silence, « - » = on tient la note précédente.
 * Batterie : k = grosse caisse, s = caisse claire, h = charleston, . = rien.
 */
interface Track {
  bpm: number;
  lead: string[];
  bass: string[];
  arp?: string[];
  drums: string[];
  /** Volume de chaque voix (0 à 1). */
  mix: { lead: number; bass: number; arp: number; drums: number };
}

export type TrackId = 'menu' | 'battle';

const TRACKS: Record<TrackId, Track> = {
  // Thème des menus : ville paisible, do majeur.
  menu: {
    bpm: 112,
    lead: [
      'E5 . G5 . C6 - B5 A5',
      'G5 - E5 . C5 . E5 .',
      'F5 . A5 . C6 - A5 F5',
      'G5 - - . D5 . G5 .',
      'E5 . G5 . C6 - D6 E6',
      'D6 - C6 . A5 . E5 .',
      'F5 . A5 . G5 . F5 E5',
      'D5 - B4 . G4 - - .',
    ],
    bass: ['C3 . G3 . C3 . G3 .', 'A2 . E3 . A2 . E3 .', 'F2 . C3 . F2 . C3 .', 'G2 . D3 . G2 . B2 .'],
    arp: ['C4 E4 G4 E4 C4 E4 G4 E4', 'A3 C4 E4 C4 A3 C4 E4 C4', 'F3 A3 C4 A3 F3 A3 C4 A3', 'G3 B3 D4 B3 G3 B3 D4 B3'],
    drums: ['k . h . s . h .', 'k . h . s . h h'],
    mix: { lead: 0.16, bass: 0.32, arp: 0.05, drums: 0.35 },
  },
  // Thème de combat : énergique, la mineur.
  battle: {
    bpm: 150,
    lead: [
      'A5 . A5 C6 . E6 . D6',
      'C6 - A5 . F5 . A5 .',
      'B5 . B5 D6 . G6 . F6',
      'E6 - - . G#5 . B5 .',
      'A5 . C6 . E6 . A6 .',
      'G6 . F6 . E6 . C6 .',
      'D6 . B5 . G5 . B5 D6',
      'E6 - - - G#5 - B5 .',
    ],
    bass: ['A2 A2 A3 A2 A2 A2 A3 A2', 'F2 F2 F3 F2 F2 F2 F3 F2', 'G2 G2 G3 G2 G2 G2 G3 G2', 'E2 E2 E3 E2 E2 E2 G#2 B2'],
    arp: ['A4 C5 E5 C5 A4 C5 E5 C5', 'F4 A4 C5 A4 F4 A4 C5 A4', 'G4 B4 D5 B4 G4 B4 D5 B4', 'E4 G#4 B4 G#4 E4 G#4 B4 G#4'],
    drums: ['k h s h k k s h', 'k h s h k k s s'],
    mix: { lead: 0.15, bass: 0.3, arp: 0.045, drums: 0.4 },
  },
};

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteFreq(n: string): number {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n);
  if (!m) return 0;
  const semi = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Découpe une voix en notes : [fréquence, durée en croches] par case de départ. */
function parseVoice(bars: string[], totalBars: number): ({ f: number; len: number } | null)[] {
  const cells: string[] = [];
  for (let b = 0; b < totalBars; b++) cells.push(...bars[b % bars.length].trim().split(/\s+/));
  const out: ({ f: number; len: number } | null)[] = cells.map(() => null);
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c === '.' || c === '-') continue;
    let len = 1;
    while (cells[i + len] === '-') len++;
    out[i] = { f: noteFreq(c), len };
  }
  return out;
}

class MusicPlayer {
  private current: TrackId | null = null;
  private wanted: TrackId | null = null;
  private timer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private voices: { lead: ReturnType<typeof parseVoice>; bass: ReturnType<typeof parseVoice>; arp: ReturnType<typeof parseVoice>; drums: string[] } | null = null;
  private steps = 0;
  private noise: AudioBuffer | null = null;

  constructor() {
    onAudioReady(() => {
      if (this.wanted && this.current !== this.wanted) this.start(this.wanted);
    });
  }

  /** Joue une musique en boucle (ne fait rien si elle joue déjà). */
  play(id: TrackId): void {
    this.wanted = id;
    if (this.current === id) return;
    const a = audioContext();
    if (!a || a.state !== 'running') return; // démarrera à la première action du joueur
    this.start(id);
  }

  stop(): void {
    this.wanted = null;
    this.current = null;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private start(id: TrackId): void {
    const a = audioContext();
    if (!a) return;
    if (this.timer !== null) window.clearInterval(this.timer);
    const t = TRACKS[id];
    const bars = Math.max(t.lead.length, t.bass.length, t.arp?.length ?? 0, t.drums.length);
    this.voices = {
      lead: parseVoice(t.lead, bars),
      bass: parseVoice(t.bass, bars),
      arp: t.arp ? parseVoice(t.arp, bars) : [],
      drums: Array.from({ length: bars }, (_, b) => t.drums[b % t.drums.length].trim().split(/\s+/)).flat(),
    };
    this.steps = bars * 8;
    this.current = id;
    this.step = 0;
    this.nextTime = a.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  /** Programme les notes des 200 prochaines millisecondes. */
  private schedule(): void {
    const a = audioContext();
    const out = musicOutput();
    if (!a || !out || !this.current || !this.voices) return;
    const t = TRACKS[this.current];
    const stepDur = 60 / t.bpm / 2;
    // onglet en arrière-plan : on ne rattrape pas le retard
    if (this.nextTime < a.currentTime - 0.5) this.nextTime = a.currentTime + 0.05;
    while (this.nextTime < a.currentTime + 0.2) {
      const i = this.step % this.steps;
      const v = this.voices;
      const lead = v.lead[i];
      if (lead) this.note(out, lead.f, this.nextTime, lead.len * stepDur * 0.92, 'square', t.mix.lead);
      const bass = v.bass[i];
      if (bass) this.note(out, bass.f, this.nextTime, bass.len * stepDur * 0.85, 'triangle', t.mix.bass);
      const arp = v.arp[i];
      if (arp) this.note(out, arp.f, this.nextTime, stepDur * 0.5, 'square', t.mix.arp);
      this.drum(out, v.drums[i], this.nextTime, t.mix.drums);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private note(out: AudioNode, f: number, t: number, dur: number, type: OscillatorType, vol: number): void {
    const a = audioContext()!;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + Math.max(0.02, dur - 0.04));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private drum(out: AudioNode, kind: string | undefined, t: number, vol: number): void {
    if (!kind || kind === '.') return;
    const a = audioContext()!;
    if (kind === 'k') {
      const o = a.createOscillator();
      const g = a.createGain();
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(vol * 1.4, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.16);
      return;
    }
    this.noise ??= this.makeNoise(a);
    const src = a.createBufferSource();
    src.buffer = this.noise;
    const filter = a.createBiquadFilter();
    const g = a.createGain();
    const len = kind === 's' ? 0.12 : 0.04;
    filter.type = kind === 's' ? 'bandpass' : 'highpass';
    filter.frequency.value = kind === 's' ? 1800 : 7000;
    g.gain.setValueAtTime(vol * (kind === 's' ? 0.8 : 0.35), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(filter).connect(g).connect(out);
    src.start(t);
    src.stop(t + len + 0.01);
  }

  private makeNoise(a: AudioContext): AudioBuffer {
    const buf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
}

export const music = new MusicPlayer();
