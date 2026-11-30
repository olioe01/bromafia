import { describe, expect, it } from 'vitest';
import { content } from './helpers';

describe('Tartalombankok', () => {
  const b = content.bundle();

  it('legalább 60 Spyfall helyszín, mindegyiknek van szerepe', () => {
    expect(b.spyfall.locations.length).toBeGreaterThanOrEqual(60);
    expect(b.spyfall.locations.every((l) => l.roles.length >= 3)).toBe(true);
  });

  it('legalább 150 rajzolható szó, több kategóriában', () => {
    expect(b.fakeArtist.words.length).toBeGreaterThanOrEqual(150);
    expect(new Set(b.fakeArtist.words.map((w) => w.category)).size).toBeGreaterThanOrEqual(8);
  });

  it("Fakin' It: 60 NORMAL, 80 SPICY, 80 BRUTAL kérdés, minden típusból", () => {
    const count = (id: string) => b.fakinIt.find((p) => p.id === id)!.questions.length;
    expect(count('normal')).toBeGreaterThanOrEqual(60);
    expect(count('spicy')).toBeGreaterThanOrEqual(80);
    expect(count('brutal')).toBeGreaterThanOrEqual(80);
    for (const pack of b.fakinIt.filter((p) => !p.custom)) {
      expect(new Set(pack.questions.map((q) => q.type)).size).toBe(5);
      for (const q of pack.questions) {
        expect(q.impostorPrompt.length).toBeGreaterThan(0);
        if (q.type === 'TEXT') expect(q.impostorPrompt).not.toBe(q.prompt);
      }
    }
  });

  it('egyedi azonosítók minden csomagban', () => {
    const ids = b.fakinIt.flatMap((p) => p.questions.map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
