import { audioContext, sfxOutput } from '../audio/mixer';

/** Petits sons générés (Web Audio), sans fichier. Leur volume suit le réglage « Effets sonores ». */
function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.06): void {
  const a = audioContext();
  const out = sfxOutput();
  if (!a || !out || a.state !== 'running') return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Glissando de fréquence (montée d'énergie, chute…). */
function sweep(from: number, to: number, start: number, dur: number, type: OscillatorType = 'sawtooth', vol = 0.04): void {
  const a = audioContext();
  const out = sfxOutput();
  if (!a || !out || a.state !== 'running') return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.08);
}

let noiseBuf: AudioBuffer | null = null;
/** Souffle de bruit filtré (explosions, parasites). */
function noise(start: number, dur: number, freq: number, vol = 0.12, type: BiquadFilterType = 'lowpass'): void {
  const a = audioContext();
  const out = sfxOutput();
  if (!a || !out || a.state !== 'running') return;
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime + start;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/**
 * Sons très fréquents (coups, Pokémon vaincus, butin) : discrets et espacés d'au moins `gap` ms,
 * pour donner du retour sans devenir envahissants.
 */
const lastAt: Record<string, number> = {};
function throttled(key: string, gap: number): boolean {
  const now = performance.now();
  if (now - (lastAt[key] ?? -1e9) < gap) return false;
  lastAt[key] = now;
  return true;
}
/** Gemmes ramassées à la suite : chaque gemme monte un peu plus haut (série). */
let gemStreak = 0;
let gemLast = -1e9;
const jitter = (f: number) => f * (0.96 + Math.random() * 0.08);

export const sfx = {
  /** Coup porté à un Pokémon sauvage : petit « tac » (plus brillant sur un critique ou un super efficace). */
  hit(strong = false): void {
    if (!throttled('hit', strong ? 40 : 55)) return;
    noise(0, 0.035, jitter(strong ? 3200 : 2200), strong ? 0.035 : 0.022, 'bandpass');
    tone(jitter(strong ? 520 : 300), 0, 0.04, 'triangle', strong ? 0.03 : 0.018);
  },
  /** Pokémon sauvage vaincu : petit « pouf ». */
  kill(): void {
    if (!throttled('kill', 70)) return;
    sweep(jitter(620), 150, 0, 0.08, 'sine', 0.05);
    noise(0, 0.07, jitter(1400), 0.025);
  },
  /** Gemme d'XP ramassée : note claire qui monte quand on en ramasse plusieurs à la suite. */
  gem(): void {
    const now = performance.now();
    gemStreak = now - gemLast < 450 ? Math.min(gemStreak + 1, 14) : 0;
    gemLast = now;
    if (!throttled('gem', 38)) return;
    const f = 880 * Math.pow(2, gemStreak / 12);
    tone(f, 0, 0.06, 'triangle', 0.028);
    tone(f * 2, 0.012, 0.04, 'sine', 0.012);
  },
  /** Pièce ramassée : petit « ding » à deux notes. */
  coin(): void {
    if (!throttled('coin', 70)) return;
    tone(jitter(1976), 0, 0.05, 'square', 0.014);
    tone(2637, 0.045, 0.12, 'square', 0.014);
  },
  levelUp(): void {
    [523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.12));
  },
  pick(): void {
    tone(880, 0, 0.08, 'triangle', 0.05);
  },
  /** Évolution max : arpège montant + accord final. */
  evolve(): void {
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.16, 'square', 0.05));
    [1047, 1319, 1568].forEach((f) => tone(f, 0.45, 0.5, 'triangle', 0.05));
  },
  /** Capture : petit « clic » de la Poké Ball qui tremble. */
  wiggle(): void {
    tone(330, 0, 0.05, 'square', 0.04);
    tone(220, 0.04, 0.05, 'square', 0.03);
  },
  /** Booster : froissement de l'aluminium quand il tremble. */
  crinkle(): void {
    noise(0, 0.07, jitter(3200), 0.05, 'bandpass');
    noise(0.03, 0.05, jitter(5200), 0.03, 'highpass');
  },
  /** Booster : la bande du haut se déchire (crépitement qui monte, puis arrachement). */
  tear(): void {
    for (let i = 0; i < 9; i++) noise(i * 0.022, 0.03, jitter(2200 + i * 380), 0.05 + i * 0.006, 'bandpass');
    noise(0.2, 0.14, 4800, 0.09, 'highpass');
  },
  /** Montée d'énergie (plus longue et plus aiguë selon la rareté). */
  charge(dur = 0.8, top = 1200): void {
    sweep(110, top, 0, dur, 'sawtooth', 0.03);
    sweep(220, top * 1.5, 0, dur, 'square', 0.015);
  },
  /** Impact sourd + souffle (ouverture, explosion). */
  boom(big = false): void {
    sweep(big ? 160 : 220, 40, 0, big ? 0.5 : 0.25, 'sine', big ? 0.22 : 0.14);
    noise(0, big ? 0.6 : 0.3, big ? 900 : 1500, big ? 0.16 : 0.08);
  },
  /** Scintillement (cartes rares). */
  sparkle(level = 1): void {
    const notes = [1319, 1568, 1976, 2349, 2637];
    for (let i = 0; i < 2 + level; i++) tone(notes[i % notes.length], i * 0.05, 0.12, 'triangle', 0.035);
  },
  /** Fanfare (Légendaire) ; `grand` ajoute une seconde phrase (Secret). */
  fanfare(grand = false): void {
    const mel: [number, number, number][] = [
      [523, 0, 0.12],
      [659, 0.12, 0.12],
      [784, 0.24, 0.12],
      [1047, 0.36, 0.5],
    ];
    for (const [f, t, d] of mel) {
      tone(f, t, d, 'square', 0.05);
      tone(f / 2, t, d, 'triangle', 0.06);
    }
    [1047, 1319, 1568].forEach((f) => tone(f, 0.36, 0.7, 'triangle', 0.04));
    if (grand) {
      [[784, 0.9], [988, 1.0], [1175, 1.1], [1568, 1.2]].forEach(([f, t]) => tone(f, t, 0.14, 'square', 0.05));
      [1568, 1976, 2349, 3136].forEach((f) => tone(f, 1.32, 0.9, 'triangle', 0.035));
    }
  },
  /** Parasites électroniques (Secret). */
  glitch(): void {
    for (let i = 0; i < 6; i++) {
      noise(i * 0.07, 0.05, 2000 + Math.random() * 5000, 0.07, 'bandpass');
      tone(80 + Math.random() * 900, i * 0.07, 0.04, 'square', 0.03);
    }
  },
  /** Crépitement électrique (petits éclairs). */
  zap(): void {
    noise(0, 0.09, 3500, 0.06, 'highpass');
    sweep(1800, 300, 0, 0.08, 'square', 0.02);
  },
  /** Coup de tonnerre (gros éclair qui frappe). */
  thunder(): void {
    noise(0, 0.12, 4000, 0.12, 'highpass');
    noise(0.04, 0.9, 380, 0.22);
    sweep(140, 32, 0.02, 0.7, 'sine', 0.2);
  },
  /** Battement de cœur grave (suspense). */
  heartbeat(): void {
    sweep(90, 45, 0, 0.14, 'sine', 0.25);
    sweep(80, 40, 0.18, 0.14, 'sine', 0.18);
  },
  /** Alerte : un mini-boss ou un boss arrive. */
  bossAlarm(big = false): void {
    for (let i = 0; i < (big ? 4 : 2); i++) {
      tone(big ? 440 : 523, i * 0.36, 0.16, 'square', 0.05);
      tone(big ? 330 : 392, i * 0.36 + 0.18, 0.16, 'square', 0.05);
    }
  },
  /** Charge d'un boss (souffle rapide). */
  dash(): void {
    noise(0, 0.25, 700, 0.08, 'bandpass');
    sweep(300, 120, 0, 0.25, 'sawtooth', 0.03);
  },
  /** Ouverture d'un coffre. */
  /** Coffre ouvert : grincement du couvercle, déclic, puis petite cascade de notes scintillantes. */
  chest(): void {
    sweep(140, 260, 0, 0.18, 'sawtooth', 0.018);
    noise(0, 0.18, 700, 0.05, 'bandpass');
    noise(0.18, 0.05, 2500, 0.09, 'bandpass');
    tone(196, 0.18, 0.08, 'square', 0.04);
    [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.26 + i * 0.055, 0.16, 'triangle', 0.045));
    tone(2637, 0.55, 0.35, 'sine', 0.025);
  },
  /** Aimant ramassé : tout le butin arrive. */
  magnet(): void {
    sweep(200, 1400, 0, 0.45, 'square', 0.03);
  },
  /** Petit son pour tester le volume dans les paramètres. */
  test(): void {
    tone(660, 0, 0.1, 'square', 0.06);
    tone(990, 0.09, 0.14, 'square', 0.05);
  },
};
