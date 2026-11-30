import { type Dictionary, hu } from './hu';

/**
 * Egyszerű, típusos i18n: minden nyelv egy azonos szerkezetű szótár.
 * Új nyelv: `en.ts` a `Dictionary` típussal, majd felvétel ide.
 */
const dictionaries: Record<string, Dictionary> = { hu };

let current: Dictionary = hu;

export function setLanguage(lang: string): void {
  current = dictionaries[lang] ?? hu;
  document.documentElement.lang = lang;
}

export function useT(): Dictionary {
  return current;
}

export const t = (): Dictionary => current;

export function errorText(code: string): string {
  const errors = current.errors as Record<string, string>;
  return errors[code] ?? errors.INTERNAL ?? code;
}
