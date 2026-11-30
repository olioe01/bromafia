/** Összehasonlításhoz normalizált szöveg: kisbetű, ékezet nélkül, csak betű/szám. */
export function normalizeGuess(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length]!;
}

/** Megengedő egyezés: ékezet/kisbetű független, hosszabb szavaknál 1 elütés belefér. */
export function guessMatches(guess: string, answers: string[]): boolean {
  const g = normalizeGuess(guess);
  if (!g) return false;
  return answers.some((a) => {
    const n = normalizeGuess(a);
    return n === g || (n.length >= 5 && levenshtein(n, g) <= 1);
  });
}
