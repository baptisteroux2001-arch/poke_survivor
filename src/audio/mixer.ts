/**
 * Mixeur audio (Web Audio) : un volume pour la musique, un pour les effets.
 * Le navigateur ne joue aucun son avant une première action du joueur (clic ou touche) :
 * le contexte audio est réveillé à ce moment-là.
 */
let ctx: AudioContext | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicVolume = 0.5;
let sfxVolume = 0.7;
const listeners: (() => void)[] = [];

export function audioContext(): AudioContext | null {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
  } catch {
    return null;
  }
  const master = ctx.createDynamicsCompressor();
  master.connect(ctx.destination);
  musicBus = ctx.createGain();
  sfxBus = ctx.createGain();
  // la musique passe par un filtre doux : les sons carrés chiptune sont moins perçants dans les aigus
  const soften = ctx.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = 2600;
  soften.Q.value = 0.4;
  musicBus.connect(soften).connect(master);
  sfxBus.connect(master);
  applyVolumes();
  return ctx;
}

export function musicOutput(): GainNode | null {
  audioContext();
  return musicBus;
}

export function sfxOutput(): GainNode | null {
  audioContext();
  return sfxBus;
}

function applyVolumes(): void {
  if (!ctx || !musicBus || !sfxBus) return;
  // courbe douce : le milieu du curseur paraît vraiment « à moitié »
  musicBus.gain.setTargetAtTime(Math.pow(musicVolume, 2) * 0.55, ctx.currentTime, 0.05);
  sfxBus.gain.setTargetAtTime(Math.pow(sfxVolume, 2), ctx.currentTime, 0.05);
}

export function setVolumes(music: number, sfx: number): void {
  musicVolume = Math.min(1, Math.max(0, music));
  sfxVolume = Math.min(1, Math.max(0, sfx));
  applyVolumes();
}

/** Applique les réglages du joueur (volumes et boutons muet). */
export function applyAudioSettings(s: { musicVolume: number; sfxVolume: number; musicMuted: boolean; sfxMuted: boolean }): void {
  setVolumes(s.musicMuted ? 0 : s.musicVolume, s.sfxMuted ? 0 : s.sfxVolume);
}

/** Appelé quand le son devient disponible (première action du joueur). */
export function onAudioReady(fn: () => void): void {
  listeners.push(fn);
}

/** Réveille l'audio à la première interaction (et à chaque retour sur l'onglet). */
export function unlockAudioOnGesture(): void {
  const wake = () => {
    const a = audioContext();
    if (!a) return;
    if (a.state === 'suspended') void a.resume().then(() => listeners.forEach((f) => f()));
    else listeners.forEach((f) => f());
  };
  window.addEventListener('pointerdown', wake, { once: false });
  window.addEventListener('keydown', wake, { once: false });
}
