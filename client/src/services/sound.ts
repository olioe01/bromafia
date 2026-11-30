import { sessionStore } from './session';

/**
 * Szintetizált hanghatások WebAudio-val – nincs letöltendő hangfájl, offline is működik.
 * Mobilon az első érintés "oldja fel" a hangot (böngészőszabály).
 */
let ctx: AudioContext | null = null;
let muted = !sessionStore.getBool('sound', true);
const listeners = new Set<(muted: boolean) => void>();

function audio(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio(): void {
  audio();
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  sessionStore.setBool('sound', !m);
  for (const fn of listeners) fn(m);
}

export function onMuteChange(fn: (m: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

interface ToneOpts {
  freq: number;
  to?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}

function tone({ freq, to, dur, type = 'sine', gain = 0.15, delay = 0 }: ToneOpts): void {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur: number, gain = 0.08, delay = 0): void {
  const ac = audio();
  if (!ac) return;
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  const g = ac.createGain();
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  g.gain.value = gain;
  src.buffer = buf;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(ac.currentTime + delay);
}

export const sfx = {
  tap: () => tone({ freq: 660, dur: 0.06, type: 'triangle', gain: 0.08 }),
  tick: () => tone({ freq: 880, dur: 0.08, type: 'square', gain: 0.05 }),
  tickFinal: () => tone({ freq: 1320, dur: 0.12, type: 'square', gain: 0.07 }),
  go: () => {
    tone({ freq: 523, dur: 0.12, type: 'sawtooth', gain: 0.08 });
    tone({ freq: 784, dur: 0.25, type: 'sawtooth', gain: 0.08, delay: 0.1 });
  },
  reveal: () => {
    noise(0.5, 0.05);
    tone({ freq: 110, to: 440, dur: 0.6, type: 'sawtooth', gain: 0.06 });
    tone({ freq: 220, to: 880, dur: 0.6, type: 'triangle', gain: 0.06, delay: 0.05 });
  },
  vote: () => tone({ freq: 300, to: 180, dur: 0.15, type: 'triangle', gain: 0.12 }),
  join: () => {
    tone({ freq: 587, dur: 0.1, type: 'triangle' });
    tone({ freq: 880, dur: 0.15, type: 'triangle', delay: 0.08 });
  },
  yourTurn: () => {
    for (let i = 0; i < 3; i++) tone({ freq: 988, dur: 0.09, type: 'square', gain: 0.06, delay: i * 0.13 });
  },
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', gain: 0.12, delay: i * 0.12 }));
    tone({ freq: 1568, dur: 0.6, type: 'sine', gain: 0.08, delay: 0.5 });
  },
  lose: () => {
    [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, dur: 0.35, type: 'sawtooth', gain: 0.07, delay: i * 0.18 }));
  },
  drumroll: () => {
    for (let i = 0; i < 14; i++) noise(0.05, 0.04 + i * 0.004, i * 0.07);
  },
};
