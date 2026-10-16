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
  /** Timbres (carré par défaut pour la mélodie et l'arpège, triangle pour la basse). */
  waves?: { lead?: OscillatorType; bass?: OscillatorType; arp?: OscillatorType };
  /** Écho sur la mélodie et l'arpège (0 = aucun, 0.3 = léger). */
  echo?: number;
  /** Vibrato de la mélodie (amplitude en demi-tons, ~0.15). */
  vibrato?: number;
}

export const TRACKS = {
  // Thème des menus : chaleureux et posé, fa majeur, registre médium ; 16 mesures (A A' B) pour ne pas tourner en rond.
  menu: {
    bpm: 100,
    lead: [
      'C5 - - A4 F4 - A4 C5',
      'D5 - C5 - A4 - G4 -',
      'A4 - - F4 D4 - F4 A4',
      'G4 - - - - . . .',
      'C5 - - A4 F4 - A4 C5',
      'D5 - F5 - E5 - D5 -',
      'C5 - A4 - G4 - E4 -',
      'F4 - - - - . . .',
      'A4 - Bb4 - C5 - - A4',
      'Bb4 - A4 - G4 - - .',
      'G4 - A4 - Bb4 - - G4',
      'A4 - G4 - F4 - - .',
      'D5 - - C5 Bb4 - A4 -',
      'G4 - - A4 Bb4 - C5 -',
      'A4 - G4 - E4 - - .',
      'F4 - - - - . . .',
    ],
    bass: [
      'F2 . C3 . A2 . C3 .',
      'Bb1 . F2 . D2 . F2 .',
      'D2 . A2 . F2 . A2 .',
      'C2 . G2 . E2 . G2 .',
      'F2 . C3 . A2 . C3 .',
      'Bb1 . F2 . D2 . F2 .',
      'C2 . G2 . E2 . G2 .',
      'F2 . C3 . F2 . . .',
      'Bb1 . F2 . D2 . F2 .',
      'F2 . C3 . A2 . C3 .',
      'G1 . D2 . Bb1 . D2 .',
      'F2 . C3 . A2 . C3 .',
      'Bb1 . F2 . D2 . F2 .',
      'C2 . G2 . E2 . G2 .',
      'D2 . A2 . F2 . A2 .',
      'C2 . G2 . C3 . . .',
    ],
    arp: [
      'F3 A3 C4 A3 F3 A3 C4 A3',
      'Bb3 D4 F4 D4 Bb3 D4 F4 D4',
      'D3 F3 A3 F3 D3 F3 A3 F3',
      'C3 E3 G3 E3 C3 E3 G3 E3',
      'F3 A3 C4 A3 F3 A3 C4 A3',
      'Bb3 D4 F4 D4 Bb3 D4 F4 D4',
      'C3 E3 G3 E3 C3 E3 G3 E3',
      'F3 A3 C4 A3 F3 A3 C4 A3',
      'Bb3 D4 F4 D4 Bb3 D4 F4 D4',
      'F3 A3 C4 A3 F3 A3 C4 A3',
      'G3 Bb3 D4 Bb3 G3 Bb3 D4 Bb3',
      'F3 A3 C4 A3 F3 A3 C4 A3',
      'Bb3 D4 F4 D4 Bb3 D4 F4 D4',
      'C3 E3 G3 E3 C3 E3 G3 E3',
      'D3 F3 A3 F3 D3 F3 A3 F3',
      'C3 E3 G3 E3 C3 E3 G3 E3',
    ],
    drums: ['k . . h s . . h', 'k . h . s . . h'],
    mix: { lead: 0.24, bass: 0.28, arp: 0.06, drums: 0.2 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.22,
    vibrato: 0.1,
  },
  // Booster Shop : magique et plein d'attente, la mineur / fa lydien ; clochettes scintillantes,
  // charleston continu (suspense) et mélodie en carillon, comme une machine à surprises.
  capture: {
    bpm: 120,
    lead: [
      'A5 - C6 - E6 - D6 C6', 'B5 - - G5 - D5 - .', 'E5 - G5 - B5 - A5 G5', 'A5 - - - E5 - - .',
      'F5 - A5 - D6 - C6 A5', 'B5 - D6 - G6 - F6 D6', 'E6 - D6 C6 B5 - G5 -', 'G#5 - - - B5 - - .',
      'C6 . A5 . C6 E6 - D6', 'D6 - B5 . G5 - B5 D6', 'G6 - E6 - B5 - E6 G6', 'A6 - - - E6 - C6 -',
      'D6 - F6 - A6 - F6 D6', 'B5 - D6 - G6 - F6 D6', 'C6 - E6 - G6 - E6 C6', 'B5 - G#5 - E5 - B4 .',
    ],
    bass: ['F2 . C3 . F2 . C3 E3', 'G2 . D3 . G2 . D3 .', 'E2 . B2 . E2 . B2 .', 'A2 . E3 . A2 . E3 .', 'D2 . A2 . D2 . A2 .', 'G2 . D3 . G2 . B2 .', 'C2 . G2 . C3 . G2 .', 'E2 . B2 . E2 . G#2 B2'],
    arp: [
      'F5 A5 C6 E6 C6 A5 F5 A5', 'G5 B5 D6 G6 D6 B5 G5 B5', 'E5 G5 B5 E6 B5 G5 E5 G5', 'A5 C6 E6 A6 E6 C6 A5 C6',
      'D5 F5 A5 D6 A5 F5 D5 F5', 'G5 B5 D6 G6 D6 B5 G5 B5', 'C5 E5 G5 B5 G5 E5 C5 E5', 'E5 G#5 B5 E6 B5 G#5 E5 G#5',
    ],
    drums: ['k h h h s h h h', 'k h h k s h h h', 'k h h h s h h h', 'k h s h s h s s'],
    mix: { lead: 0.1, bass: 0.26, arp: 0.055, drums: 0.18 },
    waves: { lead: 'square', arp: 'triangle' },
    echo: 0.28,
    vibrato: 0.12,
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

  // ================================================================ mondes de l'Aventure (et cartes de la Survie)

  // Prairie : route ensoleillée, sol majeur, entraînant.
  prairie: {
    bpm: 132,
    lead: ['D5 . G5 . A5 . B5 .', 'C6 - B5 . A5 . G5 .', 'E5 . G5 . A5 - G5 E5', 'D5 - - . B4 . D5 .', 'D5 . G5 . A5 . B5 .', 'C6 - D6 . E6 . D6 C6', 'B5 . A5 . G5 . A5 B5', 'G5 - - - . . . .'],
    bass: ['G2 . D3 . G2 . D3 .', 'C3 . G3 . C3 . G3 .', 'E2 . B2 . E2 . B2 .', 'D3 . A2 . D3 . F#3 .'],
    arp: ['G4 B4 D5 B4 G4 B4 D5 B4', 'C4 E4 G4 E4 C4 E4 G4 E4', 'E4 G4 B4 G4 E4 G4 B4 G4', 'D4 F#4 A4 F#4 D4 F#4 A4 F#4'],
    drums: ['k . h . s . h .', 'k k h . s . h h'],
    mix: { lead: 0.15, bass: 0.3, arp: 0.045, drums: 0.35 },
  },
  // Océan : houle tranquille, fa majeur, timbres doux et écho.
  ocean: {
    bpm: 108,
    lead: ['A5 - - G5 F5 - C5 -', 'D5 - F5 - A5 - - .', 'Bb5 - - A5 G5 - D5 -', 'E5 - G5 - C6 - - .', 'A5 - - G5 F5 - C5 -', 'D5 - F5 - A5 - D6 -', 'C6 - Bb5 - A5 - G5 -', 'F5 - - - - . . .'],
    bass: ['F2 . C3 . F3 . C3 .', 'D2 . A2 . D3 . A2 .', 'Bb2 . F3 . Bb3 . F3 .', 'C3 . G3 . C4 . G3 .'],
    arp: ['F4 A4 C5 F5 C5 A4 F4 A4', 'D4 F4 A4 D5 A4 F4 D4 F4', 'Bb3 D4 F4 Bb4 F4 D4 Bb3 D4', 'C4 E4 G4 C5 G4 E4 C4 E4'],
    drums: ['k . . h s . . h', 'k . . h s . h h'],
    mix: { lead: 0.22, bass: 0.3, arp: 0.08, drums: 0.25 },
    waves: { lead: 'triangle', arp: 'triangle' },
    echo: 0.3,
    vibrato: 0.12,
  },
  // Désert : mode oriental (mi phrygien dominant), dunes et mirages.
  desert: {
    bpm: 124,
    lead: ['E5 . F5 G#5 - . F5 E5', 'D5 . E5 - - . . .', 'E5 . F5 G#5 A5 . G#5 F5', 'G#5 - F5 E5 - . . .', 'B5 . C6 B5 A5 . G#5 .', 'A5 . G#5 F5 E5 . F5 .', 'G#5 . F5 E5 D5 . E5 F5', 'E5 - - - . . . .'],
    bass: ['E2 . E2 B2 E2 . E3 .', 'D2 . D2 A2 D2 . D3 .', 'C3 . C3 G3 C3 . C4 .', 'E2 . F2 . G#2 . B2 .'],
    arp: ['E4 G#4 B4 G#4 E4 G#4 B4 G#4', 'D4 F4 A4 F4 D4 F4 A4 F4', 'C4 E4 G4 E4 C4 E4 G4 E4', 'E4 F4 G#4 B4 G#4 F4 E4 F4'],
    drums: ['k . h k s . h .', 'k . h k s h k h'],
    mix: { lead: 0.14, bass: 0.3, arp: 0.045, drums: 0.35 },
    vibrato: 0.18,
  },
  // Centrale : électrique et nerveux, ré mineur, mélodie en dents de scie.
  centrale: {
    bpm: 156,
    lead: ['D5 D5 . F5 . D5 A5 .', 'G5 . F5 . E5 . C5 .', 'D5 D5 . F5 . D5 A5 .', 'C6 . A5 . G5 . A5 .', 'Bb5 . A5 . G5 . F5 .', 'E5 . F5 . G5 . A5 .', 'D6 . C6 . A5 . F5 .', 'E5 - - . A5 - - .'],
    bass: ['D2 D3 D2 D3 D2 D3 D2 D3', 'Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 Bb1 Bb2', 'C2 C3 C2 C3 C2 C3 C2 C3', 'A1 A2 A1 A2 A1 A2 C#3 E3'],
    arp: ['D5 F5 A5 D6 A5 F5 D5 A4', 'Bb4 D5 F5 Bb5 F5 D5 Bb4 F4', 'C5 E5 G5 C6 G5 E5 C5 G4', 'A4 C#5 E5 A5 E5 C#5 A4 E4'],
    drums: ['k h s h k h s h', 'k h s h k k s s'],
    mix: { lead: 0.09, bass: 0.3, arp: 0.04, drums: 0.4 },
    waves: { lead: 'sawtooth' },
  },
  // Roche : rock entraînant, mi mineur, basse qui martèle et batterie franche.
  roche: {
    bpm: 136,
    lead: [
      'E5 . G5 A5 B5 - A5 G5', 'E5 - - G5 - E5 D5 E5', 'D5 . G5 . B5 - A5 G5', 'A5 - - F#5 - D5 E5 F#5',
      'G5 . F#5 G5 B5 - E6 D6', 'C6 - B5 A5 G5 - E5 G5', 'A5 . B5 A5 F#5 - D5 F#5', 'D#5 - F#5 - B5 - - .',
      'E6 - D6 B5 - A5 B5 .', 'G5 - E5 G5 - A5 G5 E5', 'D5 - G5 B5 - D6 B5 G5', 'A5 - - F#5 A5 - D6 .',
      'B5 . A5 G5 E5 . G5 A5', 'C6 . B5 G5 E5 . G5 C6', 'B5 . A5 F#5 D5 . F#5 A5', 'B5 - A5 - F#5 - D#5 .',
    ],
    bass: [
      'E2 E2 B2 E2 E3 E2 B2 E2', 'C2 C2 G2 C2 C3 C2 G2 C2', 'G1 G1 D2 G1 G2 G1 D2 G1', 'D2 D2 A2 D2 D3 D2 A2 D2',
      'E2 E2 B2 E2 E3 E2 B2 E2', 'C2 C2 G2 C2 C3 C2 G2 C2', 'D2 D2 A2 D2 D3 D2 A2 D2', 'B1 B1 F#2 B1 B2 B1 D#2 F#2',
    ],
    arp: [
      'E4 B4 E5 B4 E4 B4 E5 B4', 'C4 G4 C5 G4 C4 G4 C5 G4', 'G3 D4 G4 D4 G3 D4 G4 D4', 'D4 A4 D5 A4 D4 A4 D5 A4',
      'E4 B4 E5 B4 E4 B4 E5 B4', 'C4 G4 C5 G4 C4 G4 C5 G4', 'D4 A4 D5 A4 D4 A4 D5 A4', 'B3 F#4 B4 F#4 B3 D#4 F#4 B4',
    ],
    drums: ['k h s h k k s h', 'k h s h k k s h', 'k h s h k k s h', 'k h s h k s s s'],
    mix: { lead: 0.12, bass: 0.32, arp: 0.035, drums: 0.42 },
    waves: { arp: 'triangle' },
    echo: 0.15,
    vibrato: 0.08,
  },
  // Volcan : brûlant et rapide, do mineur.
  volcan: {
    bpm: 164,
    lead: ['C5 . C5 Eb5 . G5 . F5', 'Eb5 . D5 . C5 . G4 .', 'Ab4 . C5 . Eb5 . D5 .', 'G4 - - . B4 . D5 .', 'C5 . C5 Eb5 . G5 . Bb5', 'Ab5 . G5 . F5 . Eb5 .', 'F5 . Eb5 . D5 . B4 .', 'C5 - - - G4 - - .'],
    bass: ['C2 C2 C3 C2 C2 C2 C3 C2', 'Ab1 Ab1 Ab2 Ab1 Ab1 Ab1 Ab2 Ab1', 'F1 F1 F2 F1 F1 F1 F2 F1', 'G1 G1 G2 G1 G1 G1 B1 D2'],
    arp: ['C4 Eb4 G4 Eb4 C4 Eb4 G4 Eb4', 'Ab3 C4 Eb4 C4 Ab3 C4 Eb4 C4', 'F3 Ab3 C4 Ab3 F3 Ab3 C4 Ab3', 'G3 B3 D4 B3 G3 B3 D4 B3'],
    drums: ['k k s h k k s h', 'k k s k k s s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.045, drums: 0.42 },
    waves: { lead: 'sawtooth' },
  },
  // Tour hantée : lent et inquiétant, notes aiguës et écho.
  tour: {
    bpm: 96,
    lead: ['C6 . G5 . B5 . F#5 .', 'C6 . G5 . B5 . F#5 .', 'C6 . G5 . B5 . E5 .', 'D#5 - - . E5 - - .', 'C6 . G5 . B5 . F#5 .', 'A5 . E5 . G#5 . D#5 .', 'G5 . D5 . F#5 . C#5 .', 'C5 - - - . . . .'],
    bass: ['C3 . . . G2 . . .', 'C3 . . . F#2 . . .', 'A2 . . . E2 . . .', 'B2 . . . G2 . . .'],
    arp: ['C5 E5 G5 B5 G5 E5 C5 E5', 'C5 Eb5 F#5 A5 F#5 Eb5 C5 Eb5', 'A4 C5 E5 G5 E5 C5 A4 C5', 'B4 D#5 F#5 A5 F#5 D#5 B4 D#5'],
    drums: ['. . . . h . . .', 'k . . . . . h .'],
    mix: { lead: 0.2, bass: 0.28, arp: 0.05, drums: 0.3 },
    waves: { lead: 'triangle' },
    echo: 0.35,
    vibrato: 0.2,
  },
  // Antre des dragons : épique, ré mineur.
  antre: {
    bpm: 140,
    lead: ['D5 - A5 - - . G5 F5', 'E5 - C5 - - . D5 E5', 'F5 - D6 - - . C6 Bb5', 'A5 - - - . . A5 .', 'Bb5 - A5 - G5 - F5 -', 'G5 - F5 - E5 - D5 -', 'C#5 - E5 - A5 - G5 E5', 'D5 - - - . . . .'],
    bass: ['D2 . D3 . D2 . D3 .', 'C2 . C3 . C2 . C3 .', 'Bb1 . Bb2 . Bb1 . Bb2 .', 'A1 . A2 . A1 . C#3 .'],
    arp: ['D4 F4 A4 D5 A4 F4 D4 F4', 'C4 E4 G4 C5 G4 E4 C4 E4', 'Bb3 D4 F4 Bb4 F4 D4 Bb3 D4', 'A3 C#4 E4 A4 E4 C#4 A3 C#4'],
    drums: ['k . s . k k s .', 'k . s . k k s s'],
    mix: { lead: 0.15, bass: 0.32, arp: 0.05, drums: 0.4 },
    vibrato: 0.1,
  },

  // ================================================================ Mondes de Johto

  // Bois aux Chênes : forêt mystérieuse et paisible, mi mineur, flûte et lucioles.
  bois_chenes: {
    bpm: 112,
    lead: ['E5 - G5 - B5 - A5 G5', 'E5 - - . C5 - D5 E5', 'A5 - G5 - E5 - C5 -', 'D#5 - - - F#5 - B4 .', 'G5 - B5 - E6 - D6 B5', 'C6 - B5 - G5 - E5 G5', 'A5 - C6 - B5 - A5 F#5', 'D#5 - F#5 - E5 - - .'],
    bass: ['E2 . B2 . E3 . B2 .', 'C2 . G2 . C3 . G2 .', 'A1 . E2 . A2 . E2 .', 'B1 . F#2 . B2 . D#3 .'],
    arp: ['E4 G4 B4 G4 E5 B4 G4 B4', 'C4 E4 G4 E4 C5 G4 E4 G4', 'A3 C4 E4 C4 A4 E4 C4 E4', 'B3 D#4 F#4 D#4 B4 F#4 D#4 F#4'],
    drums: ['k . . h . . s .', 'k . h . . h s h'],
    mix: { lead: 0.2, bass: 0.28, arp: 0.05, drums: 0.26 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.3,
    vibrato: 0.14,
  },
  // Îles Tourbillon : la mer qui tournoie autour de Lugia, ré dorien, arpèges en spirale.
  iles_tourbillon: {
    bpm: 120,
    lead: ['D5 - - E5 F5 - A5 -', 'G5 - F5 - D5 - - .', 'E5 - G5 - C6 - Bb5 A5', 'A5 - - - C#5 - E5 .', 'F5 - E5 F5 A5 - D6 -', 'C6 - Bb5 A5 F5 - D5 -', 'E5 - F5 G5 A5 - G5 E5', 'C#5 - - - A4 - - .'],
    bass: ['D2 . A2 D3 . A2 D2 .', 'Bb1 . F2 Bb2 . F2 Bb1 .', 'C2 . G2 C3 . G2 C2 .', 'A1 . E2 A2 . E2 C#3 .'],
    arp: ['D5 A4 F4 A4 D5 E5 F5 E5', 'D5 Bb4 F4 Bb4 D5 F5 G5 F5', 'E5 C5 G4 C5 E5 F5 G5 F5', 'E5 C#5 A4 C#5 E5 G5 A5 G5'],
    drums: ['k . h s . h k h', 'k . h s . h s s'],
    mix: { lead: 0.18, bass: 0.3, arp: 0.05, drums: 0.3 },
    waves: { lead: 'triangle' },
    echo: 0.35,
    vibrato: 0.1,
  },
  // Ruines d'Alpha : énigmatique et lent, la mineur, notes tenues qui résonnent dans la pierre.
  ruines_alpha: {
    bpm: 92,
    lead: ['A4 - - - E5 - - -', 'F5 - E5 - C5 - - -', 'D5 - - - A5 - F5 -', 'G#5 - - - B4 - - -', 'C6 - B5 - A5 - E5 -', 'A5 - - G5 F5 - - -', 'D5 - F5 - A5 - D6 -', 'B5 - - - G#5 - E5 -'],
    bass: ['A2 - - - E2 - - -', 'F2 - - - C3 - - -', 'D2 - - - A2 - - -', 'E2 - - - B1 - - -'],
    arp: ['A4 . E5 . C5 . B4 .', 'F4 . C5 . A4 . G4 .', 'D4 . A4 . F4 . E4 .', 'E4 . B4 . G#4 . D5 .'],
    drums: ['k . . . . . h .', '. . h . k . . .'],
    mix: { lead: 0.2, bass: 0.28, arp: 0.06, drums: 0.22 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.45,
    vibrato: 0.16,
  },
  // Ferme Meuh-Meuh : campagne joyeuse, do majeur, basse qui sautille et guitare en contretemps.
  ferme: {
    bpm: 144,
    lead: ['G5 . E5 G5 C6 . G5 .', 'A5 . F5 A5 C6 . A5 .', 'G5 . E5 . C5 . E5 G5', 'F5 . D5 . B4 . D5 .', 'E5 G5 C6 . E6 . D6 C6', 'D6 . C6 A5 F5 . A5 C6', 'E5 . G5 . C6 . B5 A5', 'G5 - D5 . B4 . . .'],
    bass: ['C2 . G2 . C2 . G2 .', 'F2 . C3 . F2 . C3 .', 'C2 . G2 . C2 . E2 .', 'G1 . D2 . G1 . B1 .'],
    arp: ['. C5 E5 . . C5 E5 .', '. C5 F5 . . C5 F5 .', '. C5 E5 . . C5 E5 .', '. B4 D5 . . B4 D5 .'],
    drums: ['k h s h k h s h', 'k h s h k k s h'],
    mix: { lead: 0.14, bass: 0.3, arp: 0.05, drums: 0.36 },
    vibrato: 0.06,
  },
  // Tour Cendrée : ruine encore fumante, la mineur harmonique, braises qui crépitent.
  tour_cendree: {
    bpm: 104,
    lead: ['A4 . C5 . E5 - D5 C5', 'A4 - - . F5 - E5 .', 'D5 . F5 . A5 - G#5 A5', 'B5 - - - G#5 - E5 .', 'E6 - D6 C6 B5 - C6 A5', 'F5 - - . A5 - C6 .', 'D6 . C6 . B5 . A5 .', 'G#5 - B5 - E5 - - .'],
    bass: ['A1 . A2 . E2 . A2 .', 'F1 . F2 . C2 . F2 .', 'D2 . D3 . A2 . D3 .', 'E2 . E3 . B2 . G#2 .'],
    arp: ['A4 E5 C5 E5 A4 E5 C5 E5', 'F4 C5 A4 C5 F4 C5 A4 C5', 'D4 A4 F4 A4 D4 A4 F4 A4', 'E4 B4 G#4 B4 E4 B4 D5 B4'],
    drums: ['k . s . k . s h', 'k k s . k . s s'],
    mix: { lead: 0.14, bass: 0.3, arp: 0.04, drums: 0.36 },
    echo: 0.25,
    vibrato: 0.15,
  },
  // Mont Argenté : l'ascension finale, si mineur, héroïque et rapide.
  mont_argente: {
    bpm: 150,
    lead: ['B4 - D5 - F#5 - - E5', 'D5 - B4 - G5 - F#5 E5', 'C#5 - E5 - A5 - G5 F#5', 'F#5 - - - A#4 - C#5 .', 'B5 - - A5 B5 - D6 -', 'G5 - - F#5 G5 - B5 -', 'A5 - G5 F#5 E5 - C#6 -', 'A#5 - - - F#5 - - .'],
    bass: ['B1 B1 F#2 B1 B2 B1 F#2 B1', 'G1 G1 D2 G1 G2 G1 D2 G1', 'A1 A1 E2 A1 A2 A1 E2 A1', 'F#1 F#1 C#2 F#1 F#2 F#1 A#1 C#2'],
    arp: ['B3 F#4 B4 D5 B4 F#4 B3 F#4', 'G3 D4 G4 B4 G4 D4 G3 D4', 'A3 E4 A4 C#5 A4 E4 A3 E4', 'F#3 C#4 F#4 A#4 F#4 C#4 F#3 C#4'],
    drums: ['k h s h k k s h', 'k h s k k k s s'],
    mix: { lead: 0.12, bass: 0.32, arp: 0.04, drums: 0.42 },
    waves: { lead: 'sawtooth' },
    echo: 0.2,
    vibrato: 0.1,
  },
  // Tour Carillon : la tour de Ho-Oh, gamme pentatonique et cloches, feuilles d'automne.
  tour_carillon: {
    bpm: 100,
    lead: ['A5 - - B5 A5 - F#5 -', 'D5 - E5 - F#5 - - .', 'B5 - A5 - F#5 - E5 D5', 'E5 - - - A4 - - .', 'F#5 - A5 - D6 - - B5', 'A5 - F#5 - B5 - A5 -', 'B5 - D6 - E6 - D6 B5', 'A5 - - - - . . .'],
    bass: ['D2 . . A2 D3 . . .', 'B1 . . F#2 B2 . . .', 'G1 . . D2 G2 . . .', 'A1 . . E2 A2 . . .'],
    arp: ['D6 . A5 . F#5 . A5 .', 'B5 . F#5 . D5 . F#5 .', 'G5 . D5 . B4 . D5 .', 'A5 . E5 . C#5 . E5 .'],
    drums: ['k . . . s . . h', 'k . h . s . . .'],
    mix: { lead: 0.2, bass: 0.28, arp: 0.06, drums: 0.24 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.4,
    vibrato: 0.18,
  },
  // Grotte de Glace : cristaux et courants d'air glacés, fa dièse mineur, arpèges aigus.
  grotte_glace: {
    bpm: 118,
    lead: ['C#6 - - A5 F#5 - - .', 'D6 - - A5 F#5 - E5 .', 'E5 - G#5 - B5 - E6 -', 'E#5 - - - G#5 - - .', 'A5 . C#6 . F#6 - E6 C#6', 'D6 . C#6 . A5 - F#5 A5', 'B5 . G#5 . E5 - G#5 B5', 'C#6 - - - B5 - G#5 .'],
    bass: ['F#2 . C#3 . F#2 . C#3 .', 'D2 . A2 . D2 . A2 .', 'E2 . B2 . E2 . B2 .', 'C#2 . G#2 . C#2 . E#2 .'],
    arp: ['F#5 A5 C#6 F#6 C#6 A5 F#5 C#5', 'D5 F#5 A5 D6 A5 F#5 D5 A4', 'E5 G#5 B5 E6 B5 G#5 E5 B4', 'C#5 E#5 G#5 C#6 G#5 E#5 C#5 G#4'],
    drums: ['k . h . s . h h', 'k . h . s h . h'],
    mix: { lead: 0.2, bass: 0.28, arp: 0.04, drums: 0.28 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.4,
    vibrato: 0.1,
  },

  // ================================================================ Mondes de Hoenn

  // Forêt Tropicale : pluie chaude et calypso, fa majeur, marimba en syncopes.
  foret_tropicale: {
    bpm: 128,
    lead: ['C5 . F5 . A5 F5 . C6', '. A5 F5 . D5 . F5 .', 'D6 . C6 Bb5 . F5 . D5', 'E5 . G5 . C6 - - .', 'A5 C6 . A5 F5 . A5 .', 'F5 A5 . F5 D5 . F5 .', 'G5 . Bb5 . D6 . C6 Bb5', 'G5 - E5 . C5 - - .'],
    bass: ['F2 . . F2 C3 . A2 .', 'D2 . . D2 A2 . F2 .', 'Bb1 . . Bb1 F2 . D2 .', 'C2 . . C2 G2 . E2 .'],
    arp: ['F4 . A4 C5 . A4 F4 .', 'D4 . F4 A4 . F4 D4 .', 'Bb3 . D4 F4 . D4 Bb3 .', 'C4 . E4 G4 . E4 C4 .'],
    drums: ['k . h k s . h h', 'k . h k s h k h'],
    mix: { lead: 0.15, bass: 0.3, arp: 0.07, drums: 0.34 },
    waves: { arp: 'triangle' },
    echo: 0.15,
    vibrato: 0.08,
  },
  // Fonds Marins : rêverie sous l'eau, mi bémol majeur, très lent, sons ronds et beaucoup d'écho.
  fonds_marins: {
    bpm: 84,
    lead: ['G5 - - - Bb5 - - -', 'C6 - - Bb5 G5 - - -', 'Ab5 - - - C6 - Eb6 -', 'D6 - - - - . . .', 'Eb6 - D6 - Bb5 - G5 -', 'G5 - - F5 Eb5 - - -', 'F5 - Ab5 - C6 - Bb5 -', 'Bb5 - - - - . . .'],
    bass: ['Eb2 - - - Bb2 - - -', 'C2 - - - G2 - - -', 'Ab1 - - - Eb2 - - -', 'Bb1 - - - F2 - - -'],
    arp: ['Eb4 G4 Bb4 D5 Bb4 G4 Eb4 G4', 'C4 Eb4 G4 Bb4 G4 Eb4 C4 Eb4', 'Ab3 C4 Eb4 G4 Eb4 C4 Ab3 C4', 'Bb3 D4 F4 Ab4 F4 D4 Bb3 D4'],
    drums: ['k . . . . . h .', '. . . . k . . h'],
    mix: { lead: 0.22, bass: 0.28, arp: 0.07, drums: 0.2 },
    waves: { lead: 'sine', arp: 'triangle' },
    echo: 0.45,
    vibrato: 0.2,
  },
  // Désert Tempête : tempête de sable, ré phrygien dominant, rapide et martelé.
  desert_tempete: {
    bpm: 158,
    lead: ['D5 Eb5 F#5 . A5 . G5 F#5', 'G5 - Eb5 - Bb4 - - .', 'C5 Eb5 G5 . C6 . Bb5 A5', 'A5 - F#5 - D5 - - .', 'D6 . C6 . Bb5 . A5 G5', 'G5 . Bb5 . Eb6 - D6 .', 'C6 . Bb5 A5 G5 . Eb5 .', 'F#5 - Eb5 - D5 - - .'],
    bass: ['D2 D2 A2 D2 D3 D2 A2 D2', 'Eb2 Eb2 Bb2 Eb2 Eb3 Eb2 Bb2 Eb2', 'C2 C2 G2 C2 C3 C2 G2 C2', 'D2 D2 A2 D2 D3 D2 F#2 A2'],
    arp: ['D5 A4 F#4 A4 D5 Eb5 D5 A4', 'Eb5 Bb4 G4 Bb4 Eb5 F5 Eb5 Bb4', 'C5 G4 Eb4 G4 C5 D5 C5 G4', 'D5 A4 F#4 A4 D5 Eb5 F#5 A5'],
    drums: ['k h k s . h k s', 'k h k s k h s s'],
    mix: { lead: 0.12, bass: 0.32, arp: 0.04, drums: 0.42 },
    waves: { lead: 'sawtooth' },
    vibrato: 0.2,
  },
  // Nouvelle Lavandia : centrale électrique abandonnée, sol mineur, synthés saccadés et étincelles.
  lavandia: {
    bpm: 148,
    lead: ['G5 . G5 . Bb5 . D6 .', 'C6 . Bb5 . G5 . Eb5 .', 'F5 . A5 . C6 . A5 F5', 'F#5 - - . A5 - D5 .', 'D6 D6 . Bb5 . G5 Bb5 D6', 'Eb6 . D6 . C6 . Bb5 G5', 'A5 . C6 . F6 . Eb6 C6', 'D6 - A5 - F#5 - - .'],
    bass: ['G1 G2 G1 G2 G1 G2 G1 G2', 'Eb2 Eb3 Eb2 Eb3 Eb2 Eb3 Eb2 Eb3', 'F1 F2 F1 F2 F1 F2 F1 F2', 'D2 D3 D2 D3 D2 D3 F#2 A2'],
    arp: ['G5 D5 Bb4 D5 G5 D5 Bb4 D5', 'Eb5 Bb4 G4 Bb4 Eb5 Bb4 G4 Bb4', 'F5 C5 A4 C5 F5 C5 A4 C5', 'D5 A4 F#4 A4 D5 A4 F#4 A4'],
    drums: ['k h s h k h s h', 'k h s s k h s k'],
    mix: { lead: 0.1, bass: 0.3, arp: 0.03, drums: 0.4 },
    waves: { arp: 'sawtooth' },
    echo: 0.1,
  },
  // Mont Chimnée : le volcan et son téléphérique, fa mineur, puissant.
  mont_chimnee: {
    bpm: 146,
    lead: ['F5 . Ab5 . C6 . Ab5 F5', 'F5 - Db5 - Ab4 - Db5 .', 'Eb5 . G5 . Bb5 . C6 Bb5', 'G5 - E5 - C5 - - .', 'C6 - - Ab5 F5 - Ab5 C6', 'Db6 - C6 - Ab5 - F5 -', 'G5 - Bb5 - Eb6 - Db6 C6', 'E5 - G5 - C6 - - .'],
    bass: ['F1 F1 C2 F1 F2 F1 C2 F1', 'Db2 Db2 Ab2 Db2 Db3 Db2 Ab2 Db2', 'Eb2 Eb2 Bb2 Eb2 Eb3 Eb2 Bb2 Eb2', 'C2 C2 G2 C2 C3 C2 E2 G2'],
    arp: ['F4 Ab4 C5 Ab4 F4 Ab4 C5 Ab4', 'Db4 F4 Ab4 F4 Db4 F4 Ab4 F4', 'Eb4 G4 Bb4 G4 Eb4 G4 Bb4 G4', 'C4 E4 G4 E4 C4 E4 G4 E4'],
    drums: ['k . s k k . s h', 'k k s . k k s s'],
    mix: { lead: 0.13, bass: 0.32, arp: 0.04, drums: 0.42 },
    waves: { lead: 'sawtooth' },
    echo: 0.12,
    vibrato: 0.12,
  },
  // Chute Météore : grotte et cascade sous les étoiles, la lydien, cosmique.
  chute_meteore: {
    bpm: 110,
    lead: ['E5 - A5 - C#6 - B5 A5', 'D#6 - - - B5 - F#5 .', 'F#5 - A5 - C#6 - E6 -', 'D6 - B5 - G#5 - E5 .', 'A5 . C#6 . E6 - D#6 E6', 'F#6 - D#6 - B5 - - .', 'C#6 - B5 A5 F#5 - A5 -', 'G#5 - - - B5 - - .'],
    bass: ['A2 . E3 . A2 . E3 .', 'B2 . F#3 . B2 . F#3 .', 'F#2 . C#3 . F#2 . C#3 .', 'E2 . B2 . E2 . G#2 .'],
    arp: ['A4 C#5 E5 A5 C#6 A5 E5 C#5', 'B4 D#5 F#5 B5 D#6 B5 F#5 D#5', 'F#4 A4 C#5 F#5 A5 F#5 C#5 A4', 'E4 G#4 B4 E5 G#5 E5 B4 G#4'],
    drums: ['k . h . s . h .', 'k . h k s . h h'],
    mix: { lead: 0.18, bass: 0.28, arp: 0.04, drums: 0.3 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.4,
    vibrato: 0.14,
  },
  // Mont Mémoria : le cimetière dans la brume, do dièse mineur, lent et recueilli.
  mont_memoria: {
    bpm: 88,
    lead: ['G#5 - - - E5 - C#5 -', 'E5 - - - A5 - - -', 'F#5 - G#5 - A5 - C#6 -', 'B#5 - - - G#5 - - -', 'C#6 - B5 - G#5 - E5 -', 'A5 - - - C#6 - B5 A5', 'A5 - - G#5 F#5 - - -', 'G#5 - - - - . . .'],
    bass: ['C#2 - - - G#2 - - -', 'A1 - - - E2 - - -', 'F#1 - - - C#2 - - -', 'G#1 - - - D#2 - B#1 -'],
    arp: ['C#5 . E5 . G#5 . E5 .', 'A4 . C#5 . E5 . C#5 .', 'F#4 . A4 . C#5 . A4 .', 'G#4 . B#4 . D#5 . B#4 .'],
    drums: ['k . . . . . . .', 'k . . . . . h .'],
    mix: { lead: 0.22, bass: 0.3, arp: 0.06, drums: 0.24 },
    waves: { lead: 'triangle', arp: 'triangle' },
    echo: 0.45,
    vibrato: 0.22,
  },
  // Pilier Céleste : la tour de Rayquaza au-dessus des nuages, ré mixolydien, envolée rapide.
  pilier_celeste: {
    bpm: 166,
    lead: ['D5 - F#5 - A5 - D6 -', 'E6 - - D6 C6 - G5 -', 'B5 - D6 - G6 - F#6 E6', 'E6 - - - C#6 - A5 -', 'F#6 - E6 D6 A5 - D6 F#6', 'G6 - E6 C6 G5 - C6 E6', 'D6 - B5 G5 D5 - G5 B5', 'C#6 - E6 - A6 - - .'],
    bass: ['D2 D2 D3 D2 D2 D2 D3 D2', 'C2 C2 C3 C2 C2 C2 C3 C2', 'G1 G1 G2 G1 G1 G1 G2 G1', 'A1 A1 A2 A1 A1 A1 C#2 E2'],
    arp: ['D5 F#5 A5 D6 A5 F#5 D5 A4', 'C5 E5 G5 C6 G5 E5 C5 G4', 'G4 B4 D5 G5 D5 B4 G4 D4', 'A4 C#5 E5 A5 E5 C#5 A4 E4'],
    drums: ['k h s h k k s h', 'k s k s k k s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.04, drums: 0.44 },
    waves: { lead: 'sawtooth' },
    echo: 0.2,
    vibrato: 0.1,
  },

  // ================================================================ Mondes de Sinnoh

  // Prés de Floraville : champs de fleurs, si bémol majeur, doux et chantant.
  pres_floraville: {
    bpm: 126,
    lead: ['F5 . D5 . F5 Bb5 - A5', 'G5 - D5 - Bb4 - - .', 'Eb5 . G5 . Bb5 . C6 Bb5', 'A5 - - G5 F5 - - .', 'D6 . C6 Bb5 F5 . Bb5 D6', 'D6 - Bb5 - G5 - Bb5 -', 'C6 . Bb5 G5 Eb5 . G5 A5', 'Bb5 - - - F5 - - .'],
    bass: ['Bb1 . F2 . D2 . F2 .', 'G1 . D2 . Bb1 . D2 .', 'Eb2 . Bb2 . G2 . Bb2 .', 'F2 . C3 . A2 . C3 .'],
    arp: ['Bb4 D5 F5 D5 Bb4 D5 F5 D5', 'G4 Bb4 D5 Bb4 G4 Bb4 D5 Bb4', 'Eb4 G4 Bb4 G4 Eb4 G4 Bb4 G4', 'F4 A4 C5 A4 F4 A4 C5 A4'],
    drums: ['k . h . s . h h', 'k . h k s . h .'],
    mix: { lead: 0.16, bass: 0.28, arp: 0.04, drums: 0.32 },
    waves: { arp: 'triangle' },
    echo: 0.15,
    vibrato: 0.1,
  },
  // Lac Vérité : lac dans la brume, sol lydien, suspendu et serein.
  lac_verite: {
    bpm: 96,
    lead: ['D5 - G5 - B5 - - A5', 'C#6 - - B5 A5 - E5 -', 'G5 - - - B5 - E6 -', 'D6 - - - A5 - - -', 'B5 - D6 - G6 - F#6 -', 'E6 - C#6 - A5 - - -', 'B5 - - A5 G5 - E5 -', 'F#5 - - - - . . .'],
    bass: ['G2 - - - D3 - - -', 'A2 - - - E3 - - -', 'E2 - - - B2 - - -', 'D2 - - - A2 - - -'],
    arp: ['G4 B4 D5 F#5 D5 B4 G4 B4', 'A4 C#5 E5 G5 E5 C#5 A4 C#5', 'E4 G4 B4 D5 B4 G4 E4 G4', 'D4 F#4 A4 C#5 A4 F#4 D4 F#4'],
    drums: ['k . . . h . . .', 'k . . h . . s .'],
    mix: { lead: 0.22, bass: 0.26, arp: 0.06, drums: 0.2 },
    waves: { lead: 'sine', arp: 'triangle' },
    echo: 0.45,
    vibrato: 0.16,
  },
  // Mine de Charbourg : wagonnets et pioches, la dorien, rythme de travail cadencé.
  mine_charbourg: {
    bpm: 138,
    lead: ['A4 . A4 C5 . E5 . D5', 'F#5 . E5 . D5 . A4 .', 'B4 . D5 G5 . F#5 . D5', 'E5 - - . G5 . E5 .', 'A5 . G5 A5 . C6 . A5', 'F#5 . A5 . D6 . C6 A5', 'B5 . A5 G5 . D5 . G5', 'E5 - - - B4 . . .'],
    bass: ['A1 . A1 A2 . A1 E2 .', 'D2 . D2 D3 . D2 A2 .', 'G1 . G1 G2 . G1 D2 .', 'E2 . E2 E3 . E2 B2 .'],
    arp: ['. A4 . E5 . A4 . E5', '. F#4 . D5 . F#4 . D5', '. G4 . D5 . G4 . D5', '. G4 . E5 . G4 . B4'],
    drums: ['k . s k . k s h', 'k h s k . k s s'],
    mix: { lead: 0.14, bass: 0.32, arp: 0.05, drums: 0.42 },
    waves: { arp: 'triangle' },
    echo: 0.1,
    vibrato: 0.06,
  },
  // Éoliennes de la Vallée : le vent dans les pales, ré majeur, aérien et fluide.
  eoliennes: {
    bpm: 134,
    lead: ['F#5 - A5 - D6 - C#6 B5', 'A5 - - - F#5 - C#5 -', 'D5 - G5 - B5 - A5 G5', 'E5 - - - C#5 - A4 -', 'D5 F#5 A5 . D6 . E6 F#6', 'E6 - C#6 - A5 - F#5 -', 'G5 - B5 - D6 - B5 G5', 'A5 - - - E5 - - .'],
    bass: ['D2 . A2 . D3 . A2 .', 'F#2 . C#3 . F#2 . C#3 .', 'G2 . D3 . G2 . D3 .', 'A2 . E3 . A2 . C#3 .'],
    arp: ['D5 E5 F#5 A5 F#5 E5 D5 A4', 'C#5 E5 F#5 A5 F#5 E5 C#5 A4', 'B4 D5 G5 B5 G5 D5 B4 G4', 'A4 C#5 E5 A5 E5 C#5 A4 E4'],
    drums: ['k . h . s h . h', 'k . h h s . h h'],
    mix: { lead: 0.16, bass: 0.28, arp: 0.045, drums: 0.32 },
    waves: { lead: 'triangle', arp: 'triangle' },
    echo: 0.25,
    vibrato: 0.12,
  },
  // Vieux Château : manoir hanté, fa mineur, clavecin grinçant et notes qui glissent.
  vieux_chateau: {
    bpm: 100,
    lead: ['C6 . B5 . C6 . Ab5 .', 'F5 - - . Db6 . C6 .', 'Bb5 . A5 . Bb5 . F5 .', 'E5 - - . G5 - - .', 'Ab5 . G5 . Ab5 . C6 .', 'F6 - Eb6 - Db6 - C6 -', 'Db6 - C6 - Bb5 - Ab5 -', 'G5 - - - E5 - - .'],
    bass: ['F2 . C3 . . . C3 .', 'Db2 . Ab2 . . . Ab2 .', 'Bb1 . F2 . . . F2 .', 'C2 . G2 . . . E2 .'],
    arp: ['F4 Ab4 C5 Ab4 F4 Ab4 B4 Ab4', 'Db4 F4 Ab4 F4 Db4 F4 Ab4 F4', 'Bb3 Db4 F4 Db4 Bb3 Db4 E4 Db4', 'C4 E4 G4 Bb4 G4 E4 C4 E4'],
    drums: ['k . . h . . s .', 'k . . h . h s .'],
    mix: { lead: 0.18, bass: 0.28, arp: 0.05, drums: 0.26 },
    waves: { lead: 'triangle' },
    echo: 0.38,
    vibrato: 0.24,
  },
  // Grand Marais : marécage chaud et lucioles, sol mixolydien, un peu blues.
  grand_marais: {
    bpm: 112,
    lead: ['G5 . Bb5 B5 . D6 . B5', 'Bb5 . G5 . E5 . G5 .', 'D5 . G5 . B5 - A5 G5', 'F#5 - A5 - C6 - A5 .', 'D6 . B5 D6 . G6 - F6', 'E6 . C6 . Bb5 . G5 .', 'B5 . A5 G5 . D5 . F5', 'F#5 - - - D5 - - .'],
    bass: ['G1 . B1 D2 E2 . D2 B1', 'C2 . E2 G2 A2 . G2 E2', 'G1 . B1 D2 E2 . D2 B1', 'D2 . F#2 A2 B2 . A2 F#2'],
    arp: ['. B4 . F5 . B4 . F5', '. Bb4 . E5 . Bb4 . E5', '. B4 . F5 . B4 . F5', '. C5 . F#5 . C5 . F#5'],
    drums: ['k . h k s . h .', 'k . h k s h . h'],
    mix: { lead: 0.15, bass: 0.32, arp: 0.04, drums: 0.32 },
    waves: { arp: 'triangle' },
    echo: 0.2,
    vibrato: 0.14,
  },
  // Route de Frimapic : blizzard sur la route enneigée, la mineur andalou, clochettes de glace.
  frimapic: {
    bpm: 132,
    lead: ['E6 - - D6 C6 - A5 -', 'B5 - - A5 G5 - D5 -', 'C6 - A5 - F5 - A5 C6', 'B5 - - - G#5 - - .', 'A5 . C6 . E6 . A6 .', 'G6 - F6 - D6 - B5 -', 'A5 . C6 . F6 . E6 D6', 'E6 - - - B5 - G#5 .'],
    bass: ['A1 . E2 . A2 . E2 .', 'G1 . D2 . G2 . D2 .', 'F1 . C2 . F2 . C2 .', 'E1 . B1 . E2 . G#2 .'],
    arp: ['A5 E6 C6 E6 A5 E6 C6 E6', 'G5 D6 B5 D6 G5 D6 B5 D6', 'F5 C6 A5 C6 F5 C6 A5 C6', 'E5 B5 G#5 B5 E5 B5 G#5 B5'],
    drums: ['k . h h s . h h', 'k . h h s h h h'],
    mix: { lead: 0.16, bass: 0.3, arp: 0.035, drums: 0.3 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.35,
    vibrato: 0.1,
  },
  // Mont Couronné : cristaux et montée vers les Colonnes Lances, mi bémol mineur, épique.
  mont_couronne: {
    bpm: 150,
    lead: ['Eb5 - Gb5 - Bb5 - Eb6 -', 'D#6 - - C#6 B5 - F#5 -', 'Gb5 - Bb5 - Db6 - Bb5 Gb5', 'F5 - - - D5 - Bb4 -', 'Bb5 . Eb6 . Gb6 - F6 Eb6', 'F#6 - D#6 - B5 - D#6 F#6', 'F6 - Db6 - Bb5 - Db6 F6', 'D6 - - - Bb5 - - .'],
    bass: ['Eb2 Eb2 Bb2 Eb2 Eb3 Eb2 Bb2 Eb2', 'B1 B1 F#2 B1 B2 B1 F#2 B1', 'Gb1 Gb1 Db2 Gb1 Gb2 Gb1 Db2 Gb1', 'Bb1 Bb1 F2 Bb1 Bb2 Bb1 D2 F2'],
    arp: ['Eb5 Gb5 Bb5 Eb6 Bb5 Gb5 Eb5 Bb4', 'B4 D#5 F#5 B5 F#5 D#5 B4 F#4', 'Gb4 Bb4 Db5 Gb5 Db5 Bb4 Gb4 Db4', 'Bb4 D5 F5 Bb5 F5 D5 Bb4 F4'],
    drums: ['k h s h k k s h', 'k h s k k s s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.04, drums: 0.42 },
    waves: { lead: 'sawtooth', arp: 'triangle' },
    echo: 0.25,
    vibrato: 0.1,
  },

  // ================================================================ Ligue : un thème par membre du Conseil, puis le Maître

  // Conseil Glace (Artikodin) : cristallin, si mineur, clochettes.
  league1: {
    bpm: 128,
    lead: ['F#5 . B5 . D6 . C#6 B5', 'A5 - F#5 . E5 . F#5 .', 'G5 . B5 . D6 . E6 D6', 'C#6 - - . A5 . C#6 .', 'F#6 . E6 D6 C#6 . B5 .', 'A5 . G5 F#5 E5 . D5 .', 'E5 . F#5 . G5 . A#5 .', 'B5 - - - . . . .'],
    bass: ['B1 . F#2 . B2 . F#2 .', 'D2 . A2 . D3 . A2 .', 'G1 . D2 . G2 . D2 .', 'F#1 . C#2 . F#2 . A#2 .'],
    arp: ['B5 D6 F#6 D6 B5 D6 F#6 D6', 'D5 F#5 A5 F#5 D5 F#5 A5 F#5', 'G5 B5 D6 B5 G5 B5 D6 B5', 'F#5 A#5 C#6 A#5 F#5 A#5 C#6 A#5'],
    drums: ['k . h . s . h .', 'k . h h s . h .'],
    mix: { lead: 0.2, bass: 0.3, arp: 0.07, drums: 0.35 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.3,
  },
  // Conseil Foudre (Électhor) : très rapide, mi mineur.
  league2: {
    bpm: 170,
    lead: ['E5 . E5 . G5 . E5 B5', 'A5 . G5 . F#5 . D5 .', 'E5 . E5 . G5 . B5 D6', 'C6 - B5 - A5 - B5 .', 'G5 . A5 . B5 . E6 .', 'D6 . C6 . B5 . A5 .', 'G5 . F#5 . E5 . D#5 .', 'E5 - - - B4 - D#5 .'],
    bass: ['E2 E3 E2 E3 E2 E3 E2 E3', 'C2 C3 C2 C3 C2 C3 C2 C3', 'G1 G2 G1 G2 G1 G2 G1 G2', 'B1 B2 B1 B2 B1 B2 D#3 F#3'],
    arp: ['E5 G5 B5 G5 E5 G5 B5 G5', 'C5 E5 G5 E5 C5 E5 G5 E5', 'G4 B4 D5 B4 G4 B4 D5 B4', 'B4 D#5 F#5 D#5 B4 D#5 F#5 D#5'],
    drums: ['k h s h k h s k', 'k h s h k k s s'],
    mix: { lead: 0.09, bass: 0.3, arp: 0.04, drums: 0.42 },
    waves: { lead: 'sawtooth' },
  },
  // Conseil Feu (Sulfura) : martelé, sol mineur.
  league3: {
    bpm: 150,
    lead: ['G5 . G5 Bb5 . D6 . C6', 'Bb5 . A5 . G5 . D5 .', 'Eb5 . G5 . Bb5 . A5 .', 'F#5 - - . A5 . D6 .', 'G5 . Bb5 . D6 . G6 .', 'F6 . Eb6 . D6 . C6 .', 'Bb5 . A5 . G5 . F#5 .', 'G5 - - - D5 - - .'],
    bass: ['G2 G2 G3 G2 G2 G2 G3 G2', 'Eb2 Eb2 Eb3 Eb2 Eb2 Eb2 Eb3 Eb2', 'C2 C2 C3 C2 C2 C2 C3 C2', 'D2 D2 D3 D2 D2 D2 F#2 A2'],
    arp: ['G4 Bb4 D5 Bb4 G4 Bb4 D5 Bb4', 'Eb4 G4 Bb4 G4 Eb4 G4 Bb4 G4', 'C4 Eb4 G4 Eb4 C4 Eb4 G4 Eb4', 'D4 F#4 A4 F#4 D4 F#4 A4 F#4'],
    drums: ['k k s h k k s h', 'k h s k k k s s'],
    mix: { lead: 0.14, bass: 0.32, arp: 0.045, drums: 0.42 },
  },
  // Conseil Psy (Mewtwo) : mystérieux, fa dièse mineur, écho.
  league4: {
    bpm: 118,
    lead: ['F#5 - - . A5 - G#5 .', 'C#6 - - - . . . .', 'D6 - - . C#6 - B5 .', 'A5 - G#5 - E#5 - - .', 'F#5 . A5 . C#6 . F#6 .', 'E6 . D6 . C#6 . A5 .', 'B5 . A5 . G#5 . E#5 .', 'F#5 - - - - . . .'],
    bass: ['F#2 . . F#2 C#3 . . .', 'D2 . . D2 A2 . . .', 'B1 . . B1 F#2 . . .', 'C#2 . . C#2 G#2 . E#2 .'],
    arp: ['F#4 A4 C#5 F#5 C#5 A4 F#4 C#5', 'D4 F#4 A4 D5 A4 F#4 D4 A4', 'B3 D4 F#4 B4 F#4 D4 B3 F#4', 'C#4 E#4 G#4 C#5 G#4 E#4 C#4 G#4'],
    drums: ['k . . h s . . h', 'k . h . s . . h'],
    mix: { lead: 0.17, bass: 0.3, arp: 0.06, drums: 0.32 },
    waves: { lead: 'triangle' },
    echo: 0.35,
    vibrato: 0.15,
  },
  // Maître de la Ligue (Mew) : grand final épique et haletant, do mineur, montée en tension.
  league5: {
    bpm: 172,
    lead: [
      'C5 - G5 - C6 - Eb6 D6', 'C6 - Ab5 - Eb5 - Ab5 C6', 'D6 - Bb5 - F5 - Bb5 D6', 'B5 - - - G5 B5 D6 F6',
      'Eb6 - D6 C6 G5 - C6 Eb6', 'Ab6 - G6 F6 Eb6 - C6 Ab5', 'F6 - Eb6 D6 C6 - Ab5 F5', 'G5 - B5 - D6 - F6 -',
      'Eb6 . Eb6 . Eb6 - C6 Ab5', 'F6 . F6 . F6 - D6 Bb5', 'G6 . G6 . G6 - Eb6 Bb5', 'C6 - - - - - G5 C6',
      'Eb6 D6 C6 Bb5 Ab5 G5 Ab5 C6', 'F6 Eb6 D6 C6 Bb5 Ab5 Bb5 D6', 'D6 Eb6 D6 B5 Ab5 B5 D6 F6', 'G6 - - - F6 - D6 B5',
    ],
    bass: [
      'C2 C2 C3 C2 C2 C2 C3 C2', 'Ab1 Ab1 Ab2 Ab1 Ab1 Ab1 Ab2 Ab1', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1', 'G1 G1 G2 G1 G1 G1 G2 G1',
      'C2 C2 C3 C2 C2 C2 C3 C2', 'Ab1 Ab1 Ab2 Ab1 Ab1 Ab1 Ab2 Ab1', 'F1 F1 F2 F1 F1 F1 F2 F1', 'G1 G1 G2 G1 G1 G1 B1 D2',
      'Ab1 Ab1 Ab2 Ab1 Ab1 Ab1 Ab2 Ab1', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1', 'Eb2 Eb2 Eb3 Eb2 Eb2 Eb2 Eb3 Eb2', 'C2 C2 C3 C2 C2 C2 C3 C2',
      'Ab1 Ab1 Ab2 Ab1 Ab1 Ab1 Ab2 Ab1', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1', 'G1 G1 G2 G1 G1 G1 G2 G1', 'G1 G2 G1 G2 Ab1 A1 B1 B1',
    ],
    arp: [
      'C4 Eb4 G4 C5 Eb5 C5 G4 Eb4', 'Ab3 C4 Eb4 Ab4 C5 Ab4 Eb4 C4', 'Bb3 D4 F4 Bb4 D5 Bb4 F4 D4', 'G3 B3 D4 G4 B4 G4 D4 B3',
      'C4 Eb4 G4 C5 Eb5 C5 G4 Eb4', 'Ab3 C4 Eb4 Ab4 C5 Ab4 Eb4 C4', 'F3 Ab3 C4 F4 Ab4 F4 C4 Ab3', 'G3 B3 D4 G4 B4 G4 D4 B3',
      'Ab3 C4 Eb4 Ab4 C5 Ab4 Eb4 C4', 'Bb3 D4 F4 Bb4 D5 Bb4 F4 D4', 'Eb4 G4 Bb4 Eb5 G5 Eb5 Bb4 G4', 'C4 Eb4 G4 C5 Eb5 C5 G4 Eb4',
      'Ab3 C4 Eb4 Ab4 C5 Ab4 Eb4 C4', 'Bb3 D4 F4 Bb4 D5 Bb4 F4 D4', 'B3 D4 F4 Ab4 B4 Ab4 F4 D4', 'G3 B3 D4 F4 G4 F4 D4 B3',
    ],
    drums: [
      'k h s k k h s h', 'k h s k k k s h', 'k h s k k h s h', 'k k s k k k s s',
      'k h s k k h s h', 'k h s k k k s h', 'k h s k k h s h', 'k s k s s s s s',
    ],
    mix: { lead: 0.1, bass: 0.32, arp: 0.045, drums: 0.44 },
    waves: { lead: 'sawtooth' },
    echo: 0.12,
    vibrato: 0.1,
  },
  // ================================================================ Ligue de Johto : un thème par combat

  // Raikou (Foudre) : galop électrique, la mineur, très rapide.
  johto1: {
    bpm: 168,
    lead: ['A5 . A5 C6 . E6 . D6', 'C6 . A5 . F5 . A5 .', 'G5 . G5 C6 . E6 . G6', 'F6 - E6 - D6 - B5 .', 'A5 . C6 . E6 . A6 .', 'G6 . F6 . E6 . C6 .', 'D6 . C6 . B5 . G5 .', 'A5 - - - E5 - G#5 .'],
    bass: ['A1 A2 A1 A2 A1 A2 A1 A2', 'F1 F2 F1 F2 F1 F2 F1 F2', 'C2 C3 C2 C3 C2 C3 C2 C3', 'G1 G2 G1 G2 E2 E3 G#2 B2'],
    arp: ['A4 C5 E5 C5 A4 C5 E5 C5', 'F4 A4 C5 A4 F4 A4 C5 A4', 'C5 E5 G5 E5 C5 E5 G5 E5', 'G4 B4 D5 B4 E4 G#4 B4 G#4'],
    drums: ['k h s h k h s k', 'k h s k k h s s'],
    mix: { lead: 0.09, bass: 0.3, arp: 0.04, drums: 0.42 },
    waves: { lead: 'sawtooth' },
  },
  // Entei (Feu) : martelé et brûlant, ré mineur.
  johto2: {
    bpm: 146,
    lead: ['D5 . D5 F5 . A5 . G5', 'F5 . E5 . D5 . A4 .', 'Bb4 . D5 . F5 . E5 .', 'C#5 - - . E5 . A5 .', 'D6 . C6 . Bb5 . A5 .', 'G5 . F5 . E5 . D5 .', 'Bb5 . A5 . G5 . E5 .', 'D5 - - - A4 - C#5 .'],
    bass: ['D2 D2 D3 D2 D2 D2 D3 D2', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1', 'G1 G1 G2 G1 G1 G1 G2 G1', 'A1 A1 A2 A1 A1 A1 C#2 E2'],
    arp: ['D4 F4 A4 F4 D4 F4 A4 F4', 'Bb3 D4 F4 D4 Bb3 D4 F4 D4', 'G3 Bb3 D4 Bb3 G3 Bb3 D4 Bb3', 'A3 C#4 E4 C#4 A3 C#4 E4 C#4'],
    drums: ['k k s h k k s h', 'k h s k k k s s'],
    mix: { lead: 0.14, bass: 0.32, arp: 0.045, drums: 0.42 },
  },
  // Suicune (Eau) : fluide et clair comme une source, mi majeur, écho.
  johto3: {
    bpm: 124,
    lead: ['E5 - G#5 - B5 - E6 -', 'D#6 - C#6 - B5 - G#5 .', 'A5 - C#6 - E6 - C#6 .', 'B5 - - - F#5 - - .', 'G#5 . B5 . E6 . G#6 .', 'F#6 . E6 . C#6 . B5 .', 'A5 . G#5 . F#5 . D#5 .', 'E5 - - - - . . .'],
    bass: ['E2 . B2 . E3 . B2 .', 'C#2 . G#2 . C#3 . G#2 .', 'A1 . E2 . A2 . E2 .', 'B1 . F#2 . B2 . D#3 .'],
    arp: ['E5 G#5 B5 E6 B5 G#5 E5 B4', 'C#5 E5 G#5 C#6 G#5 E5 C#5 G#4', 'A4 C#5 E5 A5 E5 C#5 A4 E4', 'B4 D#5 F#5 B5 F#5 D#5 B4 F#4'],
    drums: ['k . h . s . h .', 'k . h h s . h h'],
    mix: { lead: 0.2, bass: 0.3, arp: 0.06, drums: 0.32 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.3,
    vibrato: 0.1,
  },
  // Lugia (Abysses) : profond et majestueux, si mineur, lent, grand écho.
  johto4: {
    bpm: 108,
    lead: ['B4 - - - F#5 - - .', 'E5 - D5 - C#5 - - .', 'D5 - - - B4 - G4 .', 'A#4 - - - C#5 - F#5 .', 'B5 - - . A5 - F#5 .', 'G5 - F#5 - E5 - D5 .', 'E5 - D5 - C#5 - A#4 .', 'B4 - - - - . . .'],
    bass: ['B1 . . . F#2 . . .', 'G1 . . . D2 . . .', 'E1 . . . B1 . . .', 'F#1 . . . C#2 . A#1 .'],
    arp: ['B3 D4 F#4 B4 D5 B4 F#4 D4', 'G3 B3 D4 G4 B4 G4 D4 B3', 'E3 G3 B3 E4 G4 E4 B3 G3', 'F#3 A#3 C#4 F#4 A#4 F#4 C#4 A#3'],
    drums: ['k . . . s . . h', 'k . . h s . h .'],
    mix: { lead: 0.2, bass: 0.34, arp: 0.06, drums: 0.3 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.4,
    vibrato: 0.18,
  },
  // Maître de Johto (Celebi) : grand final lumineux, sol majeur, comme une forêt qui s'éveille.
  johto5: {
    bpm: 164,
    lead: ['G5 - D6 - G6 - F#6 E6', 'D6 - B5 - G5 - B5 D6', 'E6 - C6 - G5 - C6 E6', 'F#6 - - - D6 E6 F#6 A6', 'G6 - F#6 E6 D6 - B5 G5', 'C6 - B5 A5 G5 - E5 G5', 'A5 - B5 - C6 - D6 -', 'G6 - - - D6 - B5 -'],
    bass: ['G1 G1 G2 G1 G1 G1 G2 G1', 'E1 E1 E2 E1 E1 E1 E2 E1', 'C2 C2 C3 C2 C2 C2 C3 C2', 'D2 D2 D3 D2 D2 D2 F#2 A2'],
    arp: ['G4 B4 D5 G5 B5 G5 D5 B4', 'E4 G4 B4 E5 G5 E5 B4 G4', 'C4 E4 G4 C5 E5 C5 G4 E4', 'D4 F#4 A4 D5 F#5 D5 A4 F#4'],
    drums: ['k h s k k h s h', 'k k s k k k s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.045, drums: 0.44 },
    waves: { lead: 'sawtooth' },
    echo: 0.12,
    vibrato: 0.1,
  },

  // ================================================================ Ligue de Hoenn : un thème par combat

  // Golems (Regice, Registeel) : mécanique et ancien, do mineur, bips en pointillé.
  hoenn1: {
    bpm: 132,
    lead: ['C5 . C5 . G5 . C5 .', 'Eb5 . D5 . C5 . G4 .', 'Ab4 . C5 . Eb5 . Ab5 .', 'G5 . F5 . D5 . B4 .', 'C6 . G5 . Eb5 . C5 .', 'F5 . Ab5 . C6 . F6 .', 'Eb6 . D6 . C6 . B5 .', 'C6 - - . G5 . B4 .'],
    bass: ['C2 . C2 . C3 . C2 .', 'Ab1 . Ab1 . Ab2 . Ab1 .', 'F1 . F1 . F2 . F1 .', 'G1 . G1 . G2 . B1 .'],
    arp: ['C5 G5 C6 G5 C5 G5 C6 G5', 'Ab4 Eb5 Ab5 Eb5 Ab4 Eb5 Ab5 Eb5', 'F4 C5 F5 C5 F4 C5 F5 C5', 'G4 D5 G5 D5 B4 D5 G5 D5'],
    drums: ['k . h k s . h .', 'k . h k s h s .'],
    mix: { lead: 0.12, bass: 0.32, arp: 0.05, drums: 0.38 },
    echo: 0.2,
  },
  // Éon (Latios, Latias) : envolée au-dessus de la mer, ré majeur.
  hoenn2: {
    bpm: 140,
    lead: ['D5 - F#5 - A5 - D6 -', 'C#6 - B5 - A5 - F#5 .', 'G5 - B5 - D6 - G6 -', 'F#6 - E6 - - - A5 .', 'B5 . D6 . F#6 . E6 D6', 'C#6 . B5 . A5 . F#5 .', 'G5 . A5 . B5 . C#6 .', 'D6 - - - A5 - - .'],
    bass: ['D2 . A2 . D3 . A2 .', 'B1 . F#2 . B2 . F#2 .', 'G1 . D2 . G2 . D2 .', 'A1 . E2 . A2 . C#3 .'],
    arp: ['D5 F#5 A5 D6 A5 F#5 D5 A4', 'B4 D5 F#5 B5 F#5 D5 B4 F#4', 'G4 B4 D5 G5 D5 B4 G4 D4', 'A4 C#5 E5 A5 E5 C#5 A4 E4'],
    drums: ['k . h . s . h h', 'k h h . s . h k'],
    mix: { lead: 0.17, bass: 0.3, arp: 0.06, drums: 0.34 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.28,
    vibrato: 0.12,
  },
  // Terre (Regirock, Groudon) : lourd et tellurique, mi phrygien.
  hoenn3: {
    bpm: 138,
    lead: ['E5 . E5 F5 . E5 . B4', 'C5 . B4 . A4 . G4 .', 'E5 . G5 . F5 . E5 .', 'D5 - - . F5 . A5 .', 'B5 . C6 . B5 . G5 .', 'A5 . G5 . F5 . E5 .', 'F5 . E5 . D5 . C5 .', 'E5 - - - B4 - - .'],
    bass: ['E2 E2 E3 E2 E2 E2 E3 E2', 'F2 F2 F3 F2 F2 F2 F3 F2', 'E2 E2 E3 E2 E2 E2 E3 E2', 'D2 D2 D3 D2 D2 D2 F2 A2'],
    arp: ['E4 G4 B4 G4 E4 G4 B4 G4', 'F4 A4 C5 A4 F4 A4 C5 A4', 'E4 G4 B4 G4 E4 G4 B4 G4', 'D4 F4 A4 F4 D4 F4 A4 F4'],
    drums: ['k k s k k k s h', 'k k s k k s s s'],
    mix: { lead: 0.13, bass: 0.34, arp: 0.045, drums: 0.44 },
  },
  // Ciel (Kyogre, Rayquaza) : tempête dans les nuages, sol mineur, très rapide.
  hoenn4: {
    bpm: 176,
    lead: ['G5 . Bb5 . D6 . G6 F6', 'Eb6 . D6 . Bb5 . G5 .', 'Bb5 . D6 . F6 . Bb6 A6', 'A6 - G6 - F6 - D6 .', 'G6 . F6 . Eb6 . D6 .', 'C6 . Bb5 . A5 . G5 .', 'F5 . G5 . A5 . F#5 .', 'G5 - - - D5 - F#5 .'],
    bass: ['G1 G2 G1 G2 G1 G2 G1 G2', 'Eb1 Eb2 Eb1 Eb2 Eb1 Eb2 Eb1 Eb2', 'Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 Bb1 Bb2', 'F1 F2 F1 F2 D2 D3 F#2 A2'],
    arp: ['G4 Bb4 D5 Bb4 G4 Bb4 D5 Bb4', 'Eb4 G4 Bb4 G4 Eb4 G4 Bb4 G4', 'Bb4 D5 F5 D5 Bb4 D5 F5 D5', 'F4 A4 C5 A4 D4 F#4 A4 F#4'],
    drums: ['k h s h k h s k', 'k h s k k k s s'],
    mix: { lead: 0.09, bass: 0.3, arp: 0.04, drums: 0.42 },
    waves: { lead: 'sawtooth' },
    echo: 0.1,
  },
  // Maître de Hoenn (Jirachi, Deoxys) : étrange et cosmique, si bémol mineur, mélodie chromatique.
  hoenn5: {
    bpm: 170,
    lead: ['Bb5 . A5 . Bb5 . F6 .', 'E6 . F6 . Db6 . Bb5 .', 'Gb5 . F5 . Gb5 . Db6 .', 'C6 . Db6 . Bb5 . Gb5 .', 'Eb6 . D6 . Eb6 . Bb6 .', 'A6 . Bb6 . Gb6 . Eb6 .', 'F6 . E6 . F6 . C6 .', 'A5 - C6 - Eb6 - F6 -'],
    bass: ['Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1', 'Gb1 Gb1 Gb2 Gb1 Gb1 Gb1 Gb2 Gb1', 'Eb1 Eb1 Eb2 Eb1 Eb1 Eb1 Eb2 Eb1', 'F1 F1 F2 F1 F1 F1 A1 C2'],
    arp: ['Bb3 Db4 F4 Bb4 Db5 Bb4 F4 Db4', 'Gb3 Bb3 Db4 Gb4 Bb4 Gb4 Db4 Bb3', 'Eb3 Gb3 Bb3 Eb4 Gb4 Eb4 Bb3 Gb3', 'F3 A3 C4 F4 A4 F4 C4 A3'],
    drums: ['k h s k k h s h', 'k s k s k k s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.05, drums: 0.44 },
    echo: 0.25,
    vibrato: 0.2,
  },
  // ================================================================ Ligue de Sinnoh : un thème par duo de légendaires

  // Lacs Sacrés (Créhelf, Créfollet) : eau calme d'une caverne, do dièse mineur, cristallin.
  sinnoh1: {
    bpm: 116,
    lead: ['C#5 - E5 - G#5 - C#6 -', 'B5 - A5 - G#5 - E5 .', 'F#5 - A5 - C#6 - E6 -', 'D#6 - - - B5 - - .', 'E6 . D#6 . C#6 . G#5 .', 'A5 . G#5 . F#5 . E5 .', 'F#5 . G#5 . A5 . B#5 .', 'C#6 - - - - . . .'],
    bass: ['C#2 . G#2 . C#3 . G#2 .', 'A1 . E2 . A2 . E2 .', 'F#1 . C#2 . F#2 . C#2 .', 'G#1 . D#2 . G#2 . B#2 .'],
    arp: ['C#5 E5 G#5 C#6 G#5 E5 C#5 G#4', 'A4 C#5 E5 A5 E5 C#5 A4 E4', 'F#4 A4 C#5 F#5 C#5 A4 F#4 C#4', 'G#4 B#4 D#5 G#5 D#5 B#4 G#4 D#4'],
    drums: ['k . h . s . h .', 'k . h h s . . h'],
    mix: { lead: 0.2, bass: 0.3, arp: 0.06, drums: 0.3 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.35,
    vibrato: 0.12,
  },
  // Cauchemar (Cresselia, Darkrai) : inquiétant, mi mineur, chromatismes et basse qui rampe.
  sinnoh2: {
    bpm: 128,
    lead: ['E5 - - . G5 - F#5 .', 'B5 - - - A#5 - - .', 'C6 - B5 - A5 - G5 .', 'F#5 - - - D#5 - - .', 'E6 . D#6 . E6 . B5 .', 'C6 . B5 . A#5 . G5 .', 'A5 . G5 . F#5 . D#5 .', 'E5 - - - B4 - - .'],
    bass: ['E2 . . E2 F2 . . .', 'C2 . . C2 C#2 . . .', 'A1 . . A1 A#1 . . .', 'B1 . . B1 D#2 . F#2 .'],
    arp: ['E4 G4 B4 E5 B4 G4 E4 B3', 'C4 E4 G4 C5 G4 E4 C4 G3', 'A3 C4 E4 A4 E4 C4 A3 E3', 'B3 D#4 F#4 B4 F#4 D#4 B3 F#3'],
    drums: ['k . . h s . . h', 'k . h . s . h h'],
    mix: { lead: 0.17, bass: 0.34, arp: 0.05, drums: 0.32 },
    waves: { lead: 'triangle' },
    echo: 0.4,
    vibrato: 0.22,
  },
  // Magma (Regigigas, Heatran) : lourd et brûlant, do mineur, martelé.
  sinnoh3: {
    bpm: 152,
    lead: ['C5 . C5 Eb5 . G5 . F5', 'Eb5 . D5 . C5 . G4 .', 'Ab4 . C5 . Eb5 . D5 .', 'B4 - - . D5 . G5 .', 'C6 . Bb5 . Ab5 . G5 .', 'F5 . Eb5 . D5 . C5 .', 'Ab5 . G5 . F5 . D5 .', 'C5 - - - G4 - B4 .'],
    bass: ['C2 C2 C3 C2 C2 C2 C3 C2', 'Ab1 Ab1 Ab2 Ab1 Ab1 Ab1 Ab2 Ab1', 'F1 F1 F2 F1 F1 F1 F2 F1', 'G1 G1 G2 G1 G1 G1 B1 D2'],
    arp: ['C4 Eb4 G4 Eb4 C4 Eb4 G4 Eb4', 'Ab3 C4 Eb4 C4 Ab3 C4 Eb4 C4', 'F3 Ab3 C4 Ab3 F3 Ab3 C4 Ab3', 'G3 B3 D4 B3 G3 B3 D4 B3'],
    drums: ['k k s h k k s h', 'k h s k k k s s'],
    mix: { lead: 0.14, bass: 0.34, arp: 0.045, drums: 0.44 },
  },
  // Temps et Espace (Palkia, Dialga) : épique et vaste, ré mineur.
  sinnoh4: {
    bpm: 160,
    lead: ['D5 - A5 - D6 - F6 E6', 'D6 - Bb5 - F5 - Bb5 D6', 'C6 - G5 - E5 - G5 C6', 'C#6 - - - A5 C#6 E6 G6', 'F6 - E6 D6 A5 - D6 F6', 'Bb6 - A6 G6 F6 - D6 Bb5', 'G6 - F6 E6 D6 - C#6 E6', 'D6 - - - A5 - - -'],
    bass: ['D2 D2 D3 D2 D2 D2 D3 D2', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1', 'C2 C2 C3 C2 C2 C2 C3 C2', 'A1 A1 A2 A1 A1 A1 C#2 E2'],
    arp: ['D4 F4 A4 D5 F5 D5 A4 F4', 'Bb3 D4 F4 Bb4 D5 Bb4 F4 D4', 'C4 E4 G4 C5 E5 C5 G4 E4', 'A3 C#4 E4 A4 C#5 A4 E4 C#4'],
    drums: ['k h s k k h s h', 'k k s k k k s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.045, drums: 0.44 },
    waves: { lead: 'sawtooth' },
    echo: 0.15,
    vibrato: 0.1,
  },
  // Maître de Sinnoh (Giratina, Arceus) : grand final céleste, mi bémol majeur puis do mineur.
  sinnoh5: {
    bpm: 170,
    lead: ['Eb5 - Bb5 - Eb6 - G6 F6', 'Eb6 - C6 - Ab5 - C6 Eb6', 'F6 - D6 - Bb5 - D6 F6', 'G6 - - - F6 Eb6 D6 Bb5', 'C6 - Eb6 - G6 - Eb6 C6', 'Ab5 - C6 - Eb6 - Ab6 G6', 'F6 - Eb6 D6 Bb5 - D6 F6', 'Eb6 - - - Bb5 - G5 -'],
    bass: ['Eb2 Eb2 Eb3 Eb2 Eb2 Eb2 Eb3 Eb2', 'Ab1 Ab1 Ab2 Ab1 Ab1 Ab1 Ab2 Ab1', 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1', 'C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1'],
    arp: ['Eb4 G4 Bb4 Eb5 G5 Eb5 Bb4 G4', 'Ab3 C4 Eb4 Ab4 C5 Ab4 Eb4 C4', 'Bb3 D4 F4 Bb4 D5 Bb4 F4 D4', 'C4 Eb4 G4 C5 Bb4 F4 D4 Bb3'],
    drums: ['k h s k k h s h', 'k s k s k k s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.045, drums: 0.44 },
    waves: { lead: 'sawtooth' },
    echo: 0.15,
    vibrato: 0.12,
  },
  // ================================================================ Mondes d'Unys

  // Forêt d'Empoigne : sous-bois mystérieux, mi mineur, mélodie qui se faufile entre les arbres.
  bois_empoigne: {
    bpm: 120,
    lead: ['E5 - G5 - B5 - A5 G5', 'F#5 - - - D5 - B4 -', 'C5 - E5 - G5 - F#5 E5', 'D#5 - - - B4 - - .', 'E5 . G5 . B5 . E6 D6', 'C6 - B5 - A5 - G5 -', 'A5 . G5 . F#5 . E5 .', 'D#5 - - - E5 - - .'],
    bass: ['E2 . B2 . E3 . B2 .', 'D2 . A2 . D3 . A2 .', 'C2 . G2 . C3 . G2 .', 'B1 . F#2 . B2 . D#3 .'],
    arp: ['E4 G4 B4 G4 E4 G4 B4 G4', 'D4 F#4 A4 F#4 D4 F#4 A4 F#4', 'C4 E4 G4 E4 C4 E4 G4 E4', 'B3 D#4 F#4 D#4 B3 D#4 F#4 D#4'],
    drums: ['k . h . s . h .', 'k . h k s . h h'],
    mix: { lead: 0.2, bass: 0.28, arp: 0.05, drums: 0.3 },
    waves: { lead: 'triangle', arp: 'triangle' },
    echo: 0.3,
    vibrato: 0.12,
  },
  // Pont Sagiciel : la traversée du grand pont, sol majeur, large et lumineux.
  pont_sagiciel: {
    bpm: 140,
    lead: ['D5 - G5 - B5 - D6 -', 'C6 - B5 - A5 - G5 -', 'E5 - A5 - C6 - E6 -', 'D6 - - - B5 - A5 -', 'G5 . B5 . D6 . G6 F#6', 'E6 - D6 - C6 - B5 -', 'A5 - C6 - B5 - A5 -', 'G5 - - - D5 - - .'],
    bass: ['G2 . D3 . G2 . D3 .', 'E2 . B2 . E2 . B2 .', 'C2 . G2 . C2 . G2 .', 'D2 . A2 . D2 . F#2 .'],
    arp: ['G4 B4 D5 G5 D5 B4 G4 B4', 'E4 G4 B4 E5 B4 G4 E4 G4', 'C4 E4 G4 C5 G4 E4 C4 E4', 'D4 F#4 A4 D5 A4 F#4 D4 F#4'],
    drums: ['k . h . s . h h', 'k h h k s . h h'],
    mix: { lead: 0.15, bass: 0.3, arp: 0.045, drums: 0.36 },
    echo: 0.2,
    vibrato: 0.08,
  },
  // Désert Délassant : sable et ruines du Château Enfoui, la phrygien dominant, ondulant.
  desert_delassant: {
    bpm: 118,
    lead: ['A4 - Bb4 - C#5 - D5 -', 'E5 - - F5 E5 - D5 -', 'C#5 - D5 - E5 - G5 F5', 'E5 - - - - . . .', 'A5 - G5 F5 E5 - D5 -', 'C#5 - D5 - Bb4 - A4 -', 'Bb4 - C#5 - E5 - G5 -', 'A5 - - - E5 - - .'],
    bass: ['A1 . . A1 E2 . . .', 'Bb1 . . Bb1 F2 . . .', 'G1 . . G1 D2 . . .', 'A1 . . A1 E2 . C#2 .'],
    arp: ['A3 C#4 E4 A4 E4 C#4 A3 E3', 'Bb3 D4 F4 Bb4 F4 D4 Bb3 F3', 'G3 Bb3 D4 G4 D4 Bb3 G3 D3', 'A3 C#4 E4 A4 E4 C#4 A3 C#4'],
    drums: ['k . . h s . h .', 'k . h . s h . h'],
    mix: { lead: 0.18, bass: 0.3, arp: 0.05, drums: 0.3 },
    waves: { lead: 'triangle' },
    echo: 0.3,
    vibrato: 0.2,
  },
  // Fête de Méanville : manèges et lumières, do majeur, sautillant et joyeux.
  meanville: {
    bpm: 150,
    lead: ['G5 . E5 . G5 . C6 .', 'B5 . A5 . G5 . E5 .', 'F5 . A5 . C6 . A5 .', 'G5 - - . G5 . G5 .', 'E6 . D6 . C6 . G5 .', 'A5 . B5 . C6 . E6 .', 'D6 . C6 . B5 . D6 .', 'C6 - - - G5 . E5 .'],
    bass: ['C2 . G2 . C3 . G2 .', 'A1 . E2 . A2 . E2 .', 'F2 . C3 . F2 . C3 .', 'G2 . D3 . G2 . B2 .'],
    arp: ['C5 E5 G5 E5 C5 E5 G5 E5', 'A4 C5 E5 C5 A4 C5 E5 C5', 'F4 A4 C5 A4 F4 A4 C5 A4', 'G4 B4 D5 B4 G4 B4 D5 B4'],
    drums: ['k h s h k h s h', 'k h s k k h s s'],
    mix: { lead: 0.14, bass: 0.3, arp: 0.045, drums: 0.38 },
    waves: { bass: 'square' },
    echo: 0.1,
    vibrato: 0.05,
  },
  // Tour Céleste : la cloche des âmes, la mineur, lent et recueilli.
  tour_celeste: {
    bpm: 88,
    lead: ['A5 - - - E5 - - -', 'F5 - E5 - D5 - C5 -', 'D5 - - - A4 - - -', 'B4 - C5 - D5 - E5 -', 'A5 - - - C6 - B5 -', 'A5 - G5 - F5 - E5 -', 'F5 - - - D5 - E5 -', 'E5 - - - - . . .'],
    bass: ['A2 - - - E3 - - -', 'F2 - - - C3 - - -', 'D2 - - - A2 - - -', 'E2 - - - B2 - G#2 -'],
    arp: ['A4 C5 E5 A5 E5 C5 A4 E4', 'F4 A4 C5 F5 C5 A4 F4 C4', 'D4 F4 A4 D5 A4 F4 D4 A3', 'E4 G#4 B4 E5 B4 G#4 E4 B3'],
    drums: ['k . . . . . h .', 'k . . . s . . .'],
    mix: { lead: 0.24, bass: 0.26, arp: 0.06, drums: 0.18 },
    waves: { lead: 'sine', arp: 'sine' },
    echo: 0.5,
    vibrato: 0.15,
  },
  // Rues de Volucité : la grande ville, ré mineur, groove de jazz sous la pluie.
  volucite: {
    bpm: 132,
    lead: ['D5 . F5 . A5 - G5 F5', 'E5 . C5 . G5 - - .', 'Bb4 . D5 . F5 - E5 D5', 'C#5 . E5 . A5 - - .', 'D6 . C6 . A5 . F5 .', 'G5 . F5 . E5 . C5 .', 'F5 . E5 . D5 . Bb4 .', 'A4 - C#5 - E5 - D5 .'],
    bass: ['D2 . D2 F2 A2 . A2 .', 'C2 . C2 E2 G2 . G2 .', 'Bb1 . Bb1 D2 F2 . F2 .', 'A1 . A1 C#2 E2 . G2 .'],
    arp: ['. F4 . A4 . F4 . C5', '. E4 . G4 . E4 . Bb4', '. D4 . F4 . D4 . A4', '. C#4 . E4 . G4 . A4'],
    drums: ['k . h s . k h s', 'k h h s . k s h'],
    mix: { lead: 0.15, bass: 0.32, arp: 0.05, drums: 0.36 },
    waves: { lead: 'triangle', bass: 'square' },
    echo: 0.2,
    vibrato: 0.1,
  },
  // Mont Foré : galeries gelées, si mineur, notes cristallines suspendues.
  mont_fore: {
    bpm: 108,
    lead: ['B5 - F#5 - D5 - F#5 -', 'G5 - - - E5 - - -', 'A5 - E5 - C#5 - E5 -', 'F#5 - - - - . . .', 'D6 - C#6 - B5 - F#5 -', 'G5 - A5 - B5 - D6 -', 'C#6 - B5 - A5 - E5 -', 'F#5 - - - B4 - - .'],
    bass: ['B1 - - - F#2 - - -', 'G1 - - - D2 - - -', 'A1 - - - E2 - - -', 'F#1 - - - C#2 - A#1 -'],
    arp: ['B4 D5 F#5 B5 F#5 D5 B4 F#4', 'G4 B4 D5 G5 D5 B4 G4 D4', 'A4 C#5 E5 A5 E5 C#5 A4 E4', 'F#4 A#4 C#5 F#5 C#5 A#4 F#4 C#4'],
    drums: ['k . . h . . s .', 'k . h . . h s .'],
    mix: { lead: 0.22, bass: 0.26, arp: 0.06, drums: 0.24 },
    waves: { lead: 'triangle', arp: 'sine' },
    echo: 0.4,
    vibrato: 0.08,
  },
  // Tour Dragospire : tour antique des dragons, ré dorien, épique et ancien.
  tour_dragospire: {
    bpm: 146,
    lead: ['D5 - A5 - G5 - F5 E5', 'D5 - - - C5 - D5 -', 'F5 - C6 - B5 - A5 G5', 'A5 - - - - . . .', 'D6 . C6 . A5 . G5 .', 'F5 . G5 . A5 . B5 .', 'C6 - B5 - G5 - E5 -', 'D5 - - - A4 - - .'],
    bass: ['D2 D2 D3 D2 D2 D2 A2 D2', 'C2 C2 C3 C2 C2 C2 G2 C2', 'F1 F1 F2 F1 G1 G1 G2 G1', 'A1 A1 A2 A1 A1 A1 E2 A1'],
    arp: ['D4 F4 A4 D5 A4 F4 D4 A3', 'C4 E4 G4 C5 G4 E4 C4 G3', 'F3 A3 C4 F4 G4 B4 D5 B4', 'A3 C#4 E4 A4 E4 C#4 A3 E3'],
    drums: ['k h s h k k s h', 'k h s k k h s s'],
    mix: { lead: 0.11, bass: 0.32, arp: 0.045, drums: 0.42 },
    waves: { lead: 'sawtooth' },
    echo: 0.15,
    vibrato: 0.12,
  },
  // ================================================================ Ligue d'Unys : un thème par duo de légendaires

  // Justiciers (Cobaltium, Keldeo) : chevaleresque, la majeur, galop héroïque.
  unys1: {
    bpm: 156,
    lead: ['A5 . E5 . A5 . C#6 .', 'B5 . A5 . G#5 . E5 .', 'F#5 . A5 . D6 . F#6 .', 'E6 - - - C#6 - - .', 'D6 . C#6 . B5 . A5 .', 'G#5 . A5 . B5 . E6 .', 'C#6 . B5 . A5 . G#5 .', 'A5 - - - E5 - - .'],
    bass: ['A1 . A2 A1 . A1 A2 .', 'E2 . E3 E2 . E2 E3 .', 'D2 . D3 D2 . D2 D3 .', 'E2 . E3 E2 . E2 G#2 .'],
    arp: ['A4 C#5 E5 A5 E5 C#5 A4 E4', 'E4 G#4 B4 E5 B4 G#4 E4 B3', 'D4 F#4 A4 D5 A4 F#4 D4 A3', 'E4 G#4 B4 E5 B4 G#4 E4 G#4'],
    drums: ['k h s h k k s h', 'k h s k k h s s'],
    mix: { lead: 0.13, bass: 0.32, arp: 0.045, drums: 0.42 },
    echo: 0.15,
    vibrato: 0.1,
  },
  // Nuées (Boréas, Démétéros) : la tempête qui gronde, fa dièse mineur, rapide et tourbillonnant.
  unys2: {
    bpm: 168,
    lead: ['F#5 G#5 A5 . C#6 . F#6 .', 'E6 . D6 . C#6 . A5 .', 'D5 E5 F#5 . A5 . D6 .', 'C#6 - - - G#5 - - .', 'F#6 . E6 . F#6 . C#6 .', 'D6 . C#6 . D6 . A5 .', 'B5 . A5 . G#5 . E#5 .', 'F#5 - - - C#5 - - .'],
    bass: ['F#1 F#1 F#2 F#1 F#1 F#1 F#2 F#1', 'D1 D1 D2 D1 D1 D1 D2 D1', 'B1 B1 B2 B1 B1 B1 B2 B1', 'C#1 C#1 C#2 C#1 C#1 C#1 E#1 G#1'],
    arp: ['F#3 A3 C#4 F#4 A4 F#4 C#4 A3', 'D3 F#3 A3 D4 F#4 D4 A3 F#3', 'B2 D3 F#3 B3 D4 B3 F#3 D3', 'C#3 E#3 G#3 C#4 E#4 C#4 G#3 E#3'],
    drums: ['k h s k k h s h', 'k s k s k k s s'],
    mix: { lead: 0.11, bass: 0.32, arp: 0.05, drums: 0.44 },
    waves: { lead: 'sawtooth' },
    echo: 0.2,
    vibrato: 0.16,
  },
  // Victoire (Meloetta, Victini) : la chanson de la victoire, si bémol majeur, triomphal et chantant.
  unys3: {
    bpm: 150,
    lead: ['Bb5 - F5 - Bb5 - D6 -', 'C6 - Bb5 - A5 - F5 -', 'G5 - Bb5 - Eb6 - D6 C6', 'D6 - - - Bb5 - - .', 'F6 . Eb6 . D6 . Bb5 .', 'C6 . D6 . Eb6 . G6 .', 'F6 . D6 . C6 . A5 .', 'Bb5 - - - F5 - - .'],
    bass: ['Bb1 . F2 . Bb2 . F2 .', 'F1 . C2 . F2 . C2 .', 'Eb2 . Bb2 . Eb2 . G2 .', 'Bb1 . F2 . D2 . F2 .'],
    arp: ['Bb4 D5 F5 Bb5 F5 D5 Bb4 F4', 'F4 A4 C5 F5 C5 A4 F4 C4', 'Eb4 G4 Bb4 Eb5 Bb4 G4 Eb4 Bb3', 'Bb4 D5 F5 Bb5 F5 D5 Bb4 D5'],
    drums: ['k h s h k h s h', 'k h s k k h s s'],
    mix: { lead: 0.13, bass: 0.3, arp: 0.045, drums: 0.4 },
    waves: { arp: 'triangle' },
    echo: 0.15,
    vibrato: 0.14,
  },
  // Vérité et Idéal (Reshiram, Zekrom) : affrontement du noir et du blanc, sol mineur, dramatique.
  unys4: {
    bpm: 162,
    lead: ['G5 - D6 - Bb5 - A5 G5', 'F#5 - - - D5 - - .', 'Eb5 - G5 - C6 - Bb5 A5', 'D6 - - - - . . .', 'G6 . F6 . Eb6 . D6 .', 'C6 . Bb5 . A5 . G5 .', 'A5 . Bb5 . C6 . F#5 .', 'G5 - - - D5 - - .'],
    bass: ['G1 G1 G2 G1 G1 G1 G2 G1', 'D1 D1 D2 D1 D1 D1 F#1 A1', 'C2 C2 C3 C2 C2 C2 C3 C2', 'D2 D2 D3 D2 D2 D2 F#2 A2'],
    arp: ['G3 Bb3 D4 G4 Bb4 G4 D4 Bb3', 'D3 F#3 A3 D4 F#4 D4 A3 F#3', 'C3 Eb3 G3 C4 Eb4 C4 G3 Eb3', 'D3 F#3 A3 D4 F#4 D4 A3 F#3'],
    drums: ['k h s k k h s h', 'k k s k k k s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.045, drums: 0.44 },
    waves: { lead: 'sawtooth' },
    echo: 0.15,
    vibrato: 0.1,
  },
  // Maître d'Unys (Genesect, Kyurem) : grand final glacé, do dièse mineur puis mi majeur.
  unys5: {
    bpm: 172,
    lead: ['C#6 - G#5 - E5 - G#5 C#6', 'B5 - A5 - G#5 - E5 -', 'A5 - C#6 - E6 - D#6 C#6', 'B5 - - - G#5 - - .', 'E6 - B5 - G#5 - B5 E6', 'F#6 - E6 - D#6 - B5 -', 'C#6 - E6 - G#6 - F#6 E6', 'D#6 - - - B5 - G#5 -'],
    bass: ['C#2 C#2 C#3 C#2 C#2 C#2 C#3 C#2', 'A1 A1 A2 A1 A1 A1 A2 A1', 'E2 E2 E3 E2 E2 E2 E3 E2', 'B1 B1 B2 B1 B1 B1 D#2 F#2'],
    arp: ['C#4 E4 G#4 C#5 E5 C#5 G#4 E4', 'A3 C#4 E4 A4 C#5 A4 E4 C#4', 'E4 G#4 B4 E5 G#5 E5 B4 G#4', 'B3 D#4 F#4 B4 D#5 B4 F#4 D#4'],
    drums: ['k h s k k h s h', 'k s k s k k s s'],
    mix: { lead: 0.1, bass: 0.32, arp: 0.045, drums: 0.44 },
    waves: { lead: 'sawtooth', arp: 'triangle' },
    echo: 0.2,
    vibrato: 0.12,
  },
} satisfies Record<string, Track>;

export type TrackId = keyof typeof TRACKS;

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteFreq(n: string): number {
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
  /** Entrée de l'écho de la musique en cours (null : pas d'écho). */
  private echoIn: AudioNode | null = null;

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
    const t: Track = TRACKS[id];
    const bars = Math.max(t.lead.length, t.bass.length, t.arp?.length ?? 0, t.drums.length);
    this.voices = {
      lead: parseVoice(t.lead, bars),
      bass: parseVoice(t.bass, bars),
      arp: t.arp ? parseVoice(t.arp, bars) : [],
      drums: Array.from({ length: bars }, (_, b) => t.drums[b % t.drums.length].trim().split(/\s+/)).flat(),
    };
    this.steps = bars * 8;
    // écho : un retard réinjecté (un nouveau par musique, l'ancien s'éteint seul)
    this.echoIn = null;
    const echo = (t as Track).echo ?? 0;
    const out = musicOutput();
    if (echo > 0 && out) {
      const delay = a.createDelay(1);
      delay.delayTime.value = (60 / t.bpm) * 0.75;
      const fb = a.createGain();
      fb.gain.value = echo;
      const wet = a.createGain();
      wet.gain.value = echo;
      delay.connect(fb).connect(delay);
      delay.connect(wet).connect(out);
      this.echoIn = delay;
    }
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
    const t: Track = TRACKS[this.current];
    const stepDur = 60 / t.bpm / 2;
    const w = t.waves ?? {};
    // onglet en arrière-plan : on ne rattrape pas le retard
    if (this.nextTime < a.currentTime - 0.5) this.nextTime = a.currentTime + 0.05;
    while (this.nextTime < a.currentTime + 0.2) {
      const i = this.step % this.steps;
      const v = this.voices;
      const lead = v.lead[i];
      if (lead) this.note(out, lead.f, this.nextTime, lead.len * stepDur * 0.92, w.lead ?? 'square', t.mix.lead, true, t.vibrato ?? 0);
      const bass = v.bass[i];
      if (bass) this.note(out, bass.f, this.nextTime, bass.len * stepDur * 0.85, w.bass ?? 'triangle', t.mix.bass);
      const arp = v.arp[i];
      if (arp && t.mix.arp > 0) this.note(out, arp.f, this.nextTime, stepDur * 0.5, w.arp ?? 'square', t.mix.arp, true);
      this.drum(out, v.drums[i], this.nextTime, t.mix.drums);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  private note(out: AudioNode, f: number, t: number, dur: number, type: OscillatorType, vol: number, echo = false, vibrato = 0): void {
    const a = audioContext()!;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (vibrato > 0 && dur > 0.25) {
      // vibrato qui arrive après l'attaque des notes tenues
      const lfo = a.createOscillator();
      const depth = a.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(f * (Math.pow(2, vibrato / 12) - 1), t + Math.min(0.25, dur * 0.5));
      lfo.connect(depth).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.02);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + Math.max(0.02, dur - 0.04));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(out);
    if (echo && this.echoIn) g.connect(this.echoIn);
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
