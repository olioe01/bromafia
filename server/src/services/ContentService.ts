import { existsSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { z } from 'zod';
import { CONTENT_LEVELS, type ContentLevel, GAME_IDS, type GameId } from '@shared/constants/index';
import {
  contentSchemasByKind,
  drinkingContentSchema,
  fakeArtistContentSchema,
  fakinItPackSchema,
  gamesConfigSchema,
  spyfallContentSchema,
} from '@shared/schemas/content';
import type {
  ContentBundle,
  ContentKind,
  DrawWord,
  FakinItPack,
  FakinItQuestion,
  FakinItTaskType,
  PackSummary,
  SpyfallLocation,
} from '@shared/types/index';
import { GameError } from '../utils/errors';

export interface QuestionFilter {
  packIds: readonly string[];
  adultContent: boolean;
  maxLevel: ContentLevel;
  types: readonly FakinItTaskType[];
}

/**
 * JSON-alapú tartalomtár. Betöltéskor és mentéskor is zod-dal validál,
 * mentéskor atomikusan ír (ideiglenes fájl + rename).
 */
export class ContentService {
  private data!: ContentBundle;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly dir: string,
    private readonly lang = 'hu',
  ) {
    this.load();
  }

  private path(...parts: string[]): string {
    return join(this.dir, ...parts);
  }

  private readJson<S extends z.ZodType>(file: string, schema: S): z.output<S> {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`Hibás tartalomfájl: ${file}\n${parsed.error.message}`);
    }
    return parsed.data;
  }

  private writeJson(file: string, value: unknown): void {
    mkdirSync(join(file, '..'), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8');
    renameSync(tmp, file);
  }

  load(): void {
    const l = this.lang;
    const locations = this.readJson(this.path('spyfall', `locations.${l}.json`), spyfallContentSchema.pick({ locations: true }));
    const questions = this.readJson(this.path('spyfall', `questions.${l}.json`), spyfallContentSchema.pick({ questions: true }));
    const fakeArtist = this.readJson(this.path('fake-artist', `words.${l}.json`), fakeArtistContentSchema);
    const packDir = this.path('fakin-it');
    const fakinIt = readdirSync(packDir)
      .filter((f) => f.endsWith(`.${l}.json`))
      .sort()
      .map((f) => this.readJson(join(packDir, f), fakinItPackSchema));
    const drinking = this.readJson(this.path('drinking', `challenges.${l}.json`), drinkingContentSchema);
    const gamesFile = this.path('games.config.json');
    const games = existsSync(gamesFile)
      ? this.readJson(gamesFile, gamesConfigSchema)
      : { enabled: Object.fromEntries(GAME_IDS.map((id) => [id, true])) as Record<GameId, boolean> };

    this.data = {
      spyfall: { locations: locations.locations, questions: questions.questions },
      fakeArtist,
      fakinIt: this.sortPacks(fakinIt),
      drinking,
      games,
    };
  }

  private sortPacks(packs: FakinItPack[]): FakinItPack[] {
    const order = (p: FakinItPack) => (p.custom ? 10 : CONTENT_LEVELS.indexOf(p.level));
    return [...packs].sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id));
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  bundle(): ContentBundle {
    return structuredClone(this.data);
  }

  // ---- Lekérdezések a játékmódoknak ----

  spyfallLocations(): SpyfallLocation[] {
    return this.data.spyfall.locations.filter((l) => l.enabled);
  }

  spyfallQuestions(): string[] {
    return this.data.spyfall.questions;
  }

  drawWords(): DrawWord[] {
    return this.data.fakeArtist.words.filter((w) => w.enabled);
  }

  challenges(): string[] {
    return this.data.drinking.challenges;
  }

  enabledGames(): GameId[] {
    return GAME_IDS.filter((id) => this.data.games.enabled[id]);
  }

  static levelAllowed(level: ContentLevel, adult: boolean, max: ContentLevel): boolean {
    if (level === 'normal') return true;
    if (!adult) return false;
    return CONTENT_LEVELS.indexOf(level) <= CONTENT_LEVELS.indexOf(max);
  }

  fakinItQuestions(filter: QuestionFilter): FakinItQuestion[] {
    const packs = this.data.fakinIt.filter((p) => filter.packIds.includes(p.id));
    return packs
      .flatMap((p) => p.questions)
      .filter(
        (q) =>
          q.enabled &&
          filter.types.includes(q.type) &&
          ContentService.levelAllowed(q.level, filter.adultContent, filter.maxLevel),
      );
  }

  packSummaries(): PackSummary[] {
    return this.data.fakinIt.map((p) => ({
      id: p.id,
      name: p.name,
      level: p.level,
      custom: p.custom,
      questionCount: p.questions.filter((q) => q.enabled).length,
    }));
  }

  // ---- Szerkesztés (tartalomszerkesztő) ----

  save(kind: ContentKind, data: unknown): void {
    const schema = contentSchemasByKind[kind];
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw new GameError('CONTENT_INVALID');
    const l = this.lang;

    switch (kind) {
      case 'spyfall': {
        const v = parsed.data as ContentBundle['spyfall'];
        assertUniqueIds(v.locations);
        this.writeJson(this.path('spyfall', `locations.${l}.json`), { locations: v.locations });
        this.writeJson(this.path('spyfall', `questions.${l}.json`), { questions: v.questions });
        break;
      }
      case 'fake-artist': {
        const v = parsed.data as ContentBundle['fakeArtist'];
        assertUniqueIds(v.words);
        this.writeJson(this.path('fake-artist', `words.${l}.json`), v);
        break;
      }
      case 'fakin-it': {
        const packs = parsed.data as FakinItPack[];
        assertUniqueIds(packs);
        assertUniqueIds(packs.flatMap((p) => p.questions));
        // Beépített csomag nem törölhető, csak egyéni.
        for (const old of this.data.fakinIt) {
          if (!old.custom && !packs.some((p) => p.id === old.id)) throw new GameError('CONTENT_INVALID');
        }
        for (const pack of packs) this.writeJson(this.path('fakin-it', `${pack.id}.${l}.json`), pack);
        for (const old of this.data.fakinIt) {
          if (old.custom && !packs.some((p) => p.id === old.id)) {
            const file = this.path('fakin-it', `${old.id}.${l}.json`);
            if (existsSync(file)) unlinkSync(file);
          }
        }
        break;
      }
      case 'drinking':
        this.writeJson(this.path('drinking', `challenges.${l}.json`), parsed.data);
        break;
      case 'games':
        this.writeJson(this.path('games.config.json'), parsed.data);
        break;
    }
    this.load();
    for (const fn of this.listeners) fn();
  }
}

function assertUniqueIds(items: { id: string }[]): void {
  const seen = new Set<string>();
  for (const { id } of items) {
    if (seen.has(id)) throw new GameError('CONTENT_INVALID');
    seen.add(id);
  }
}
