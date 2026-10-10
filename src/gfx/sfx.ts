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

export const sfx = {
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
  /** Petit son pour tester le volume dans les paramètres. */
  test(): void {
    tone(660, 0, 0.1, 'square', 0.06);
    tone(990, 0.09, 0.14, 'square', 0.05);
  },
};
