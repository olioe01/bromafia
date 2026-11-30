import { z } from 'zod';
import { GAME_IDS } from '../constants/index';
import { contentLevelSchema, idSchema, safeText, taskTypeSchema } from './common';

const difficulty = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const spyfallLocationSchema = z.object({
  id: idSchema,
  name: safeText(60),
  roles: z.array(safeText(60)).min(1).max(20),
  enabled: z.boolean().default(true),
});

export const spyfallContentSchema = z.object({
  locations: z.array(spyfallLocationSchema).max(1000),
  questions: z.array(safeText(160)).max(1000),
});

export const drawWordSchema = z.object({
  id: idSchema,
  word: safeText(40),
  category: safeText(40),
  aliases: z.array(safeText(40)).max(10).default([]),
  difficulty: difficulty.default(1),
  enabled: z.boolean().default(true),
});

export const fakeArtistContentSchema = z.object({
  words: z.array(drawWordSchema).max(5000),
});

export const fakinItQuestionSchema = z.object({
  id: idSchema,
  type: taskTypeSchema,
  prompt: safeText(240),
  impostorPrompt: safeText(240),
  category: safeText(40),
  difficulty: difficulty.default(1),
  level: contentLevelSchema,
  enabled: z.boolean().default(true),
});

export const fakinItPackSchema = z.object({
  id: idSchema,
  name: safeText(40),
  level: contentLevelSchema,
  custom: z.boolean().default(false),
  questions: z.array(fakinItQuestionSchema).max(5000),
});

export const fakinItPacksSchema = z.array(fakinItPackSchema).min(1).max(30);

export const drinkingContentSchema = z.object({
  challenges: z.array(safeText(200)).min(1).max(1000),
});

export const gamesConfigSchema = z.object({
  enabled: z.object(Object.fromEntries(GAME_IDS.map((id) => [id, z.boolean()])) as Record<
    (typeof GAME_IDS)[number],
    z.ZodBoolean
  >),
});

export const contentSchemasByKind = {
  spyfall: spyfallContentSchema,
  'fake-artist': fakeArtistContentSchema,
  'fakin-it': fakinItPacksSchema,
  drinking: drinkingContentSchema,
  games: gamesConfigSchema,
} as const;
