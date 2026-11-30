import { z } from 'zod';
import {
  AVATARS,
  CONTENT_LEVELS,
  GAME_IDS,
  MAX_PLAYERS,
  NAME_MAX_LENGTH,
  ROOM_CODE_LENGTH,
} from '../constants/index';
import { FAKIN_IT_TASK_TYPES } from '../types/room';

/** Vezérlőkarakterek, zero-width és bidi-karakterek eltávolítása, szóközök összevonása. */
export function sanitizeText(input: string): string {
  return input
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁠-⁯﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const safeText = (max: number, min = 1) =>
  z
    .string()
    .max(max * 4)
    .transform(sanitizeText)
    .pipe(z.string().min(min).max(max));

export const playerNameSchema = safeText(NAME_MAX_LENGTH);
export const avatarSchema = z.enum(AVATARS);
export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(ROOM_CODE_LENGTH)
  .regex(/^[A-Z0-9]+$/);
export const idSchema = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
export const gameIdSchema = z.enum(GAME_IDS);
export const contentLevelSchema = z.enum(CONTENT_LEVELS);
export const taskTypeSchema = z.enum(FAKIN_IT_TASK_TYPES);

const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const roomSettingsSchema = z.object({
  mode: z.enum(['quick', 'championship']),
  quickGame: gameIdSchema,
  rounds: int(1, 20),
  championshipGames: z.array(gameIdSchema).min(1).max(GAME_IDS.length),
  impostorCount: int(1, Math.floor(MAX_PLAYERS / 3)),
  adultContent: z.boolean(),
  maxContentLevel: contentLevelSchema,
  drinkingMode: z.boolean(),
  rotateImpostors: z.boolean(),
  scoring: z.object({
    impostorSurvive: int(0, 10),
    impostorSpecialWin: int(0, 10),
    correctVote: int(0, 10),
    crewWin: int(0, 10),
  }),
  games: z.object({
    spyfall: z.object({
      showRoles: z.boolean(),
      questioningSec: int(60, 1200),
    }),
    'fake-artist': z.object({
      turnsPerPlayer: int(1, 3),
      turnTimeSec: int(10, 90),
      discussionSec: int(15, 300),
    }),
    'fakin-it': z.object({
      tasksPerRound: int(1, 8),
      taskTypes: z.array(taskTypeSchema).min(1).max(FAKIN_IT_TASK_TYPES.length),
      packs: z.array(idSchema).min(1).max(30),
      explainSec: int(10, 300),
      textAnswerSec: int(15, 180),
    }),
  }),
});
