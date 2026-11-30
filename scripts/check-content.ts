/** Tartalomfájlok ellenőrzése: `npm run content:check` – séma, darabszámok, duplikátumok. */
import { resolve } from 'node:path';
import { ContentService } from '../server/src/services/ContentService';

const dir = resolve(process.argv[2] ?? 'content');
try {
  const c = new ContentService(dir);
  const b = c.bundle();
  console.log(`✓ Spyfall helyszínek: ${b.spyfall.locations.length}, kérdésötletek: ${b.spyfall.questions.length}`);
  console.log(`✓ Rajzolható szavak: ${b.fakeArtist.words.length}`);
  for (const p of b.fakinIt) console.log(`✓ Fakin' It ${p.name}: ${p.questions.length} kérdés`);
  console.log(`✓ Kihívások: ${b.drinking.challenges.length}`);
  const ids = b.fakinIt.flatMap((p) => p.questions.map((q) => q.id));
  if (new Set(ids).size !== ids.length) throw new Error("Duplikált Fakin' It kérdésazonosító!");
  console.log('Minden tartalomfájl érvényes.');
} catch (err) {
  console.error('✗', err instanceof Error ? err.message : err);
  process.exit(1);
}
