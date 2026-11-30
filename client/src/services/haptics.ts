import { sessionStore } from './session';

let enabled = sessionStore.getBool('haptics', true);

export function setHaptics(on: boolean): void {
  enabled = on;
  sessionStore.setBool('haptics', on);
}

/** Rezgés támogatott telefonokon (iOS Safari nem támogatja – ott csendben kimarad). */
export function vibrate(pattern: number | number[]): void {
  if (!enabled || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}

export const haptic = {
  tap: () => vibrate(12),
  success: () => vibrate([30, 40, 60]),
  fail: () => vibrate([120, 60, 120]),
  turn: () => vibrate([60, 40, 60, 40, 60]),
  reveal: () => vibrate([20, 30, 20, 30, 200]),
};
