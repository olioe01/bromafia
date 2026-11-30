import type { ComponentType } from 'react';
import type { GameId } from '@shared/constants/index';
import type { GameStateMessage, PublicPlayer } from '@shared/types/index';

export interface GamePlayerProps<TPublic = unknown, TPrivate = unknown> {
  state: GameStateMessage<TPublic, TPrivate>;
  players: PublicPlayer[];
  meId: string;
  isHost: boolean;
}

export interface GameDisplayProps<TPublic = unknown> {
  state: GameStateMessage<TPublic, null>;
  players: PublicPlayer[];
}

/** Kliensoldali játékmód-modul: játékos nézet, TV nézet, opcionális eredmény-kiegészítő. */
export interface ClientGameModule {
  id: GameId;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Player: ComponentType<GamePlayerProps<any, any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Display: ComponentType<GameDisplayProps<any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ResultExtra?: ComponentType<GameDisplayProps<any>>;
}
