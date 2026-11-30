export const GAME_IDS = ['spyfall', 'fake-artist', 'fakin-it'] as const;
export type GameId = (typeof GAME_IDS)[number];

export const CONTENT_LEVELS = ['normal', 'spicy', 'brutal'] as const;
export type ContentLevel = (typeof CONTENT_LEVELS)[number];

export const MIN_PLAYERS = 3;
export const RECOMMENDED_MIN_PLAYERS = 4;
export const MAX_PLAYERS = 12;

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 5;

export const NAME_MAX_LENGTH = 16;
export const TEXT_ANSWER_MAX_LENGTH = 80;
export const IMPOSTOR_GUESS_MAX_LENGTH = 40;

/** Játékosszínek – a Fake Artist rajzolás is ezeket használja. */
export const PLAYER_COLORS = [
  '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899',
  '#14b8a6', '#f97316', '#84cc16', '#06b6d4', '#e11d48', '#eab308',
] as const;

export const AVATARS = [
  '🕵️', '🎩', '🦊', '🐺', '🐍', '🦁', '🐯', '🦅', '🃏', '💎', '🔥', '👑',
  '🥃', '🎲', '🌹', '💀', '🐙', '🦈', '🐻', '🦉', '🐸', '🦄', '🤠', '😈',
] as const;

export const HOST_GRACE_MS = 10_000;
export const LOBBY_DISCONNECT_REMOVE_MS = 3 * 60_000;
export const EMPTY_ROOM_TTL_MS = 30 * 60_000;

/** Rajzvászon képaránya (szélesség / magasság). A koordináták 0..1 között normalizáltak. */
export const CANVAS_ASPECT = 4 / 3;
export const MAX_STROKE_POINTS = 1500;
export type AvatarId = (typeof AVATARS)[number];
