/**
 * Fejlesztői tesztmódban egy böngészőben több játékos fut (iframe-ekben).
 * A `?slot=N` paramétert a `window.name`-be mentjük, így újratöltés után is megmarad.
 */
function detectSlot(): string {
  const param = new URLSearchParams(window.location.search).get('slot');
  if (param && /^[0-9]{1,2}$/.test(param)) {
    window.name = `bromafia-slot-${param}`;
    return param;
  }
  const m = /^bromafia-slot-(\d{1,2})$/.exec(window.name);
  return m?.[1] ?? '';
}

export const slot = detectSlot();
export const storageKey = (key: string) => (slot ? `bromafia.${slot}.${key}` : `bromafia.${key}`);
