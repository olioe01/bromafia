import { z } from 'zod';
import {
  avatarSchema,
  idSchema,
  playerNameSchema,
  roomCodeSchema,
  roomSettingsSchema,
} from './common';

/** Kliens → szerver esemény payload sémák. Minden eseményt a szerver ezekkel validál. */
export const clientEventSchemas = {
  'time:sync': z.object({ clientTime: z.number() }),
  'room:create': z.object({ name: playerNameSchema, avatar: avatarSchema }),
  'room:join': z.object({ code: roomCodeSchema, name: playerNameSchema, avatar: avatarSchema }),
  'room:resume': z.object({ code: roomCodeSchema, playerId: idSchema, token: z.string().min(10).max(128) }),
  'room:leave': z.object({}),
  'room:watch': z.object({ code: roomCodeSchema }),
  'lobby:ready': z.object({ ready: z.boolean() }),
  'lobby:profile': z.object({ name: playerNameSchema, avatar: avatarSchema }),
  'lobby:settings': z.object({ settings: roomSettingsSchema }),
  'lobby:kick': z.object({ playerId: idSchema }),
  'lobby:transferHost': z.object({ playerId: idSchema }),
  'lobby:lock': z.object({ locked: z.boolean() }),
  'match:start': z.object({}),
  'match:next': z.object({}),
  'match:end': z.object({}),
  'match:penalty': z.object({ choice: z.enum(['sip', 'soft', 'points', 'challenge']) }),
  'game:action': z.object({ action: z.object({ type: z.string().min(1).max(32) }).passthrough() }),
  'content:get': z.object({}),
  'content:save': z.object({
    kind: z.enum(['spyfall', 'fake-artist', 'fakin-it', 'drinking', 'games']),
    data: z.unknown(),
  }),
} as const;

export type ClientEventName = keyof typeof clientEventSchemas;
export type ClientEventPayload<E extends ClientEventName> = z.input<(typeof clientEventSchemas)[E]>;
